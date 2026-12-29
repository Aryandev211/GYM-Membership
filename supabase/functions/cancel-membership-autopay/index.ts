import { createClient } from "https://esm.sh/@supabase/supabase-js@2.121.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const keyId = Deno.env.get("RAZORPAY_KEY_ID");
  const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET");
  if (!supabaseUrl || !anonKey || !serviceRoleKey || !keyId || !keySecret) {
    console.error("Auto-pay cancellation environment is incomplete.");
    return jsonResponse({ error: "Auto-pay management is not configured on the server." }, 503);
  }

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return jsonResponse({ error: "Sign in before managing auto-pay." }, 401);
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authorization } },
  });
  const { data: userResult, error: userError } = await userClient.auth.getUser();
  if (userError || !userResult.user) {
    return jsonResponse({ error: "Your session is invalid. Sign in again." }, 401);
  }

  let requestBody: unknown;
  try {
    requestBody = await request.json();
  } catch {
    return jsonResponse({ error: "Request body must be valid JSON." }, 400);
  }
  if (!requestBody || typeof requestBody !== "object" || Array.isArray(requestBody)) {
    return jsonResponse({ error: "Choose an auto-pay membership to cancel." }, 400);
  }
  const input = requestBody as { orderId?: unknown };
  if (typeof input.orderId !== "string") {
    return jsonResponse({ error: "Choose an auto-pay membership to cancel." }, 400);
  }

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: order, error: orderError } = await serviceClient
    .from("membership_orders")
    .select("id, status, auto_renew, auto_renew_status, razorpay_subscription_id")
    .eq("id", input.orderId)
    .eq("auth_user_id", userResult.user.id)
    .maybeSingle();
  if (orderError) {
    console.error("Could not load auto-pay order:", orderError.message);
    return jsonResponse({ error: "Could not load your auto-pay details." }, 500);
  }
  if (!order?.auto_renew || !order.razorpay_subscription_id) {
    return jsonResponse({ error: "This order has no active auto-pay subscription." }, 404);
  }
  if (["cancel_at_cycle_end", "cancelled", "halted"].includes(order.auto_renew_status)) {
    return jsonResponse({ error: "Auto-pay is already stopped or scheduled to stop." }, 409);
  }

  const cancelAtCycleEnd = order.status === "paid";
  let response: Response;
  let razorpayResult: unknown;
  try {
    response = await fetch(
      `https://api.razorpay.com/v1/subscriptions/${encodeURIComponent(order.razorpay_subscription_id)}/cancel`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${btoa(`${keyId}:${keySecret}`)}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ cancel_at_cycle_end: cancelAtCycleEnd }),
      },
    );
    razorpayResult = await response.json().catch(() => null);
  } catch (requestError) {
    const message = requestError instanceof Error ? requestError.message : "Network request failed.";
    console.error("Could not reach Razorpay to cancel auto-pay:", message);
    return jsonResponse({ error: "Could not reach Razorpay to cancel auto-pay. Try again." }, 502);
  }
  if (!response.ok) {
    const errorPayload = razorpayResult && typeof razorpayResult === "object"
      ? (razorpayResult as { error?: { description?: unknown } }).error
      : undefined;
    const message = typeof errorPayload?.description === "string"
      ? errorPayload.description
      : "Razorpay could not cancel auto-pay.";
    console.error("Razorpay auto-pay cancellation failed:", message);
    return jsonResponse({ error: message }, 502);
  }

  const { error: updateError } = await serviceClient
    .from("membership_orders")
    .update({
      auto_renew_status: cancelAtCycleEnd ? "cancel_at_cycle_end" : "cancelled",
      status: cancelAtCycleEnd ? order.status : "cancelled",
    })
    .eq("id", order.id);
  if (updateError) {
    console.error("Could not update auto-pay status:", updateError.message);
    return jsonResponse({ error: "Razorpay scheduled cancellation, but the account status could not be updated." }, 500);
  }

  return jsonResponse({ cancelled: true, cancelAtCycleEnd });
});
