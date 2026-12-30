import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.121.0";
import { executeWithCircuitBreaker, UpstreamHttpError } from "../_shared/circuit-breaker.ts";
import { constantTimeEqual, fetchWithTimeout, jsonResponse } from "../_shared/http.ts";

type BackgroundJobRow = {
  id: string;
  job_type: string;
  payload: Record<string, unknown>;
  attempts: number;
};

async function handleDeleteStorageObject(
  serviceClient: SupabaseClient,
  payload: Record<string, unknown>,
) {
  const bucket = typeof payload.bucket === "string" ? payload.bucket : "";
  const path = typeof payload.path === "string" ? payload.path : "";
  if (!bucket || !path) throw new Error("Missing storage bucket or path.");
  const { error } = await serviceClient.storage.from(bucket).remove([path]);
  if (error) throw error;
}

async function handlePaymentReceipt(payload: Record<string, unknown>) {
  const receiptWebhook = Deno.env.get("RECEIPT_WEBHOOK_URL")?.trim();
  if (!receiptWebhook) return;
  const response = await fetchWithTimeout(
    receiptWebhook,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event: "membership_payment_receipt", ...payload }),
    },
    8_000,
  );
  if (!response.ok) {
    throw new UpstreamHttpError(`Receipt hook responded ${response.status}`, response.status);
  }
}

async function handleReconcilePendingOrder(
  serviceClient: SupabaseClient,
  payload: Record<string, unknown>,
) {
  const orderId = typeof payload.order_id === "string" ? payload.order_id : "";
  if (!orderId) return;

  const { data: order, error } = await serviceClient
    .from("membership_orders")
    .select("id, status, amount_paise, razorpay_payment_link_id")
    .eq("id", orderId)
    .maybeSingle();
  if (error) throw error;
  if (!order || order.status !== "pending" || !order.razorpay_payment_link_id) return;

  const keyId = Deno.env.get("RAZORPAY_KEY_ID");
  const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET");
  if (!keyId || !keySecret) return;

  const link = await executeWithCircuitBreaker({
    serviceClient,
    serviceName: "razorpay",
    operation: async () => {
      const res = await fetchWithTimeout(
        `https://api.razorpay.com/v1/payment_links/${encodeURIComponent(order.razorpay_payment_link_id)}`,
        {
          headers: { Authorization: `Basic ${btoa(`${keyId}:${keySecret}`)}` },
        },
        10_000,
      );
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new UpstreamHttpError("Razorpay reconcile check failed.", res.status);
      return body as { status?: string; amount_paid?: number; payments?: Array<{ payment_id?: string }> };
    },
  });

  if (link.status === "paid") {
    const paymentId = link.payments?.[0]?.payment_id;
    const amountPaid = link.amount_paid;
    if (typeof paymentId === "string" && typeof amountPaid === "number") {
      const { error: settleError } = await serviceClient.rpc("complete_membership_payment", {
        p_order_id: order.id,
        p_payment_id: paymentId,
        p_amount_paise: amountPaid,
      });
      if (settleError) throw settleError;
    }
  } else if (link.status === "expired" || link.status === "cancelled") {
    await serviceClient
      .from("membership_orders")
      .update({ status: "failed" })
      .eq("id", order.id)
      .eq("status", "pending");
  }
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const cronSecret = Deno.env.get("CRON_SECRET");
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: "Worker environment is incomplete." }, 503);
  }

  const bearer = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "").trim() ?? "";
  const headerSecret = request.headers.get("x-cron-secret")?.trim() ?? "";
  const authorizedByServiceKey = Boolean(bearer) && constantTimeEqual(bearer, serviceRoleKey);
  const authorizedByCronSecret = Boolean(cronSecret && headerSecret) && constantTimeEqual(headerSecret, cronSecret!);
  if (!authorizedByServiceKey && !authorizedByCronSecret) {
    return jsonResponse({ error: "Unauthorized worker invocation." }, 401);
  }

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: jobs, error: claimError } = await serviceClient.rpc("claim_background_jobs", {
    p_limit: 10,
  });
  if (claimError) {
    console.error("Could not claim background jobs:", claimError.message);
    return jsonResponse({ error: "Could not claim queued jobs." }, 500);
  }

  const claimed = (jobs ?? []) as BackgroundJobRow[];
  let completed = 0;
  let failed = 0;

  for (const job of claimed) {
    try {
      if (job.job_type === "delete_storage_object") {
        await handleDeleteStorageObject(serviceClient, job.payload);
      } else if (job.job_type === "membership_payment_receipt") {
        await handlePaymentReceipt(job.payload);
      } else if (job.job_type === "reconcile_pending_order") {
        await handleReconcilePendingOrder(serviceClient, job.payload);
      }
      await serviceClient.rpc("complete_background_job", { p_job_id: job.id });
      completed += 1;
    } catch (jobError) {
      const message = jobError instanceof Error ? jobError.message : "Job execution failed.";
      await serviceClient.rpc("fail_background_job", { p_job_id: job.id, p_error: message });
      failed += 1;
    }
  }

  return jsonResponse({ claimed: claimed.length, completed, failed });
});
