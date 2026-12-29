import { createClient } from "https://esm.sh/@supabase/supabase-js@2.121.0";

type RazorpayEvent = {
  event?: string;
  payload?: {
    payment_link?: { entity?: Record<string, unknown> };
    payment?: { entity?: Record<string, unknown> };
    subscription?: { entity?: Record<string, unknown> };
  };
};

function constantTimeEqual(left: string, right: string) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

async function signatureFor(body: string, secret: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signed = new Uint8Array(
    await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body)),
  );
  return Array.from(signed, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405);

  const webhookSecret = Deno.env.get("RAZORPAY_WEBHOOK_SECRET");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const signature = request.headers.get("x-razorpay-signature");
  if (!webhookSecret || !supabaseUrl || !serviceRoleKey) {
    console.error("Razorpay webhook environment is incomplete.");
    return jsonResponse({ error: "Webhook is not configured." }, 503);
  }
  if (!signature) return jsonResponse({ error: "Missing Razorpay signature." }, 401);

  const rawBody = await request.text();
  const expectedSignature = await signatureFor(rawBody, webhookSecret);
  if (!constantTimeEqual(signature, expectedSignature)) {
    return jsonResponse({ error: "Invalid Razorpay signature." }, 401);
  }

  let eventValue: unknown;
  try {
    eventValue = JSON.parse(rawBody) as unknown;
  } catch {
    return jsonResponse({ error: "Webhook body must be valid JSON." }, 400);
  }
  if (!eventValue || typeof eventValue !== "object" || Array.isArray(eventValue)) {
    return jsonResponse({ error: "Webhook body must be a JSON object." }, 400);
  }
  const event = eventValue as RazorpayEvent;

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const paymentLink = event.payload?.payment_link?.entity;
  const payment = event.payload?.payment?.entity;
  const subscription = event.payload?.subscription?.entity;

  try {
    if (event.event === "payment_link.paid") {
      const orderId = paymentLink?.reference_id;
      const paymentId = payment?.id ?? paymentLink?.payment_id;
      const amount = paymentLink?.amount_paid;
      if (
        typeof orderId !== "string" ||
        typeof paymentId !== "string" ||
        typeof amount !== "number"
      ) {
        return jsonResponse({ error: "Payment link webhook is missing settlement details." }, 400);
      }
      const { error } = await serviceClient.rpc("complete_membership_payment", {
        p_order_id: orderId,
        p_payment_id: paymentId,
        p_amount_paise: amount,
      });
      if (error) throw error;
    } else if (event.event === "subscription.activated" && typeof subscription?.id === "string") {
      const { error } = await serviceClient
        .from("membership_orders")
        .update({ auto_renew_status: "active" })
        .eq("razorpay_subscription_id", subscription.id)
        .eq("auto_renew", true);
      if (error) throw error;
    } else if (event.event === "subscription.charged") {
      const subscriptionId = subscription?.id;
      const paymentId = payment?.id;
      const amount = payment?.amount;
      if (
        typeof subscriptionId !== "string" ||
        typeof paymentId !== "string" ||
        typeof amount !== "number"
      ) {
        return jsonResponse({ error: "Subscription webhook is missing settlement details." }, 400);
      }
      const { data: order, error: orderError } = await serviceClient
        .from("membership_orders")
        .select("id")
        .eq("razorpay_subscription_id", subscriptionId)
        .maybeSingle();
      if (orderError) throw orderError;
      if (!order) throw new Error("No membership order matches this Razorpay subscription.");

      const { error: settleError } = await serviceClient.rpc("complete_membership_payment", {
        p_order_id: order.id,
        p_payment_id: paymentId,
        p_amount_paise: amount,
      });
      if (settleError) throw settleError;
      const { error: statusError } = await serviceClient
        .from("membership_orders")
        .update({ auto_renew_status: "active" })
        .eq("id", order.id);
      if (statusError) throw statusError;
    } else if (
      (event.event === "subscription.cancelled" || event.event === "subscription.halted") &&
      typeof subscription?.id === "string"
    ) {
      const { error } = await serviceClient
        .from("membership_orders")
        .update({
          auto_renew_status: event.event === "subscription.cancelled" ? "cancelled" : "halted",
        })
        .eq("razorpay_subscription_id", subscription.id);
      if (error) throw error;
    } else if (event.event === "payment_link.expired" && typeof paymentLink?.id === "string") {
      const { error } = await serviceClient
        .from("membership_orders")
        .update({ status: "failed" })
        .eq("razorpay_payment_link_id", paymentLink.id)
        .eq("status", "pending");
      if (error) throw error;
    }

    return jsonResponse({ received: true });
  } catch (settlementError) {
    const message = settlementError instanceof Error ? settlementError.message : "Could not settle payment.";
    console.error("Razorpay webhook settlement failed:", message);
    return jsonResponse({ error: "Payment event could not be applied." }, 500);
  }
});
