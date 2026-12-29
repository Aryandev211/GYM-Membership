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

async function razorpayRequest<T>(
  path: string,
  method: "GET" | "POST",
  body?: Record<string, unknown>,
) {
  const keyId = Deno.env.get("RAZORPAY_KEY_ID");
  const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET");
  if (!keyId || !keySecret) throw new Error("Razorpay server credentials are not configured.");

  const response = await fetch(`https://api.razorpay.com/v1/${path}`, {
    method,
    headers: {
      Authorization: `Basic ${btoa(`${keyId}:${keySecret}`)}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const description =
      typeof result?.error?.description === "string"
        ? result.error.description
        : "Razorpay could not create the checkout.";
    throw new Error(description);
  }
  return result as T;
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    console.error("Supabase Edge Function environment is incomplete.");
    return jsonResponse({ error: "Checkout is not configured on the server." }, 503);
  }

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return jsonResponse({ error: "Sign in before starting checkout." }, 401);
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authorization } },
  });
  const { data: userResult, error: userError } = await userClient.auth.getUser();
  if (userError || !userResult.user) {
    return jsonResponse({ error: "Your session is invalid. Sign in again." }, 401);
  }
  const user = userResult.user;
  if (!user.email || !user.email_confirmed_at || !user.phone_confirmed_at) {
    return jsonResponse({ error: "Verify your email and phone before checkout." }, 403);
  }

  let requestBody: unknown;
  try {
    requestBody = await request.json();
  } catch {
    return jsonResponse({ error: "Request body must be valid JSON." }, 400);
  }
  if (!requestBody || typeof requestBody !== "object" || Array.isArray(requestBody)) {
    return jsonResponse({ error: "Choose a membership term and auto-pay preference." }, 400);
  }
  const input = requestBody as { planTermId?: unknown; autoRenew?: unknown };
  if (typeof input.planTermId !== "string" || typeof input.autoRenew !== "boolean") {
    return jsonResponse({ error: "Choose a membership term and auto-pay preference." }, 400);
  }

  const razorpayKeyId = Deno.env.get("RAZORPAY_KEY_ID");
  const razorpayKeySecret = Deno.env.get("RAZORPAY_KEY_SECRET");
  if (!razorpayKeyId || !razorpayKeySecret) {
    return jsonResponse({ error: "Razorpay checkout has not been configured by the gym." }, 503);
  }

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: term, error: termError } = await serviceClient
    .from("plan_terms")
    .select("id, plan_id, duration_months, price_paise, auto_renew_enabled, razorpay_plan_id")
    .eq("id", input.planTermId)
    .eq("is_active", true)
    .maybeSingle();
  if (termError) {
    console.error("Could not load checkout term:", termError.message);
    return jsonResponse({ error: "Could not load the selected membership." }, 500);
  }
  if (!term || !term.price_paise) {
    return jsonResponse({ error: "This membership term is not priced yet." }, 409);
  }
  if (!Number.isSafeInteger(term.price_paise) || term.price_paise < 100) {
    console.error("Configured plan term has an invalid INR price.", term.id);
    return jsonResponse({ error: "This membership price is invalid. Ask the gym to update it." }, 409);
  }
  if (input.autoRenew && !term.auto_renew_enabled) {
    return jsonResponse({ error: "Auto-pay is not available for this membership term." }, 400);
  }

  const { data: plan, error: planError } = await serviceClient
    .from("plans")
    .select("name, is_active")
    .eq("id", term.plan_id)
    .maybeSingle();
  if (planError || !plan?.is_active) {
    console.error("Could not load active plan:", planError?.message ?? "Plan is inactive.");
    return jsonResponse({ error: "This membership is no longer available." }, 409);
  }

  const displayName =
    (typeof user.user_metadata?.full_name === "string" && user.user_metadata.full_name) ||
    (typeof user.user_metadata?.name === "string" && user.user_metadata.name) ||
    user.email.split("@")[0];
  const { data: order, error: orderError } = await serviceClient
    .from("membership_orders")
    .insert({
      auth_user_id: user.id,
      plan_term_id: term.id,
      amount_paise: term.price_paise,
      currency: "INR",
      auto_renew: input.autoRenew,
      auto_renew_status: input.autoRenew ? "pending" : "not_enabled",
    })
    .select("id")
    .single();
  if (orderError || !order) {
    console.error("Could not create membership order:", orderError?.message ?? "No order returned.");
    return jsonResponse({ error: "Could not create your membership order." }, 500);
  }

  try {
    let checkoutUrl: string;
    if (input.autoRenew) {
      let razorpayPlanId = term.razorpay_plan_id;
      if (!razorpayPlanId) {
        const razorpayPlan = await razorpayRequest<{ id: string }>("plans", "POST", {
          period: "monthly",
          interval: term.duration_months,
          item: {
            name: `${plan.name} membership`,
            amount: term.price_paise,
            currency: "INR",
            description: `${term.duration_months}-month Pulse Club membership`,
          },
        });
        if (typeof razorpayPlan?.id !== "string") {
          throw new Error("Razorpay did not return a recurring plan reference.");
        }
        razorpayPlanId = razorpayPlan.id;
        const { error: savePlanError } = await serviceClient
          .from("plan_terms")
          .update({ razorpay_plan_id: razorpayPlanId })
          .eq("id", term.id);
        if (savePlanError) throw new Error(`Could not save Razorpay plan reference: ${savePlanError.message}`);
      }

      const subscription = await razorpayRequest<{ id: string; short_url: string }>(
        "subscriptions",
        "POST",
        {
          plan_id: razorpayPlanId,
          total_count: 999,
          quantity: 1,
          customer_notify: true,
          notes: {
            membership_order_id: order.id,
            auth_user_id: user.id,
          },
        },
      );
      if (typeof subscription?.id !== "string" || typeof subscription.short_url !== "string") {
        throw new Error("Razorpay did not return a subscription checkout link.");
      }
      const { error: subscriptionSaveError } = await serviceClient
        .from("membership_orders")
        .update({ razorpay_subscription_id: subscription.id })
        .eq("id", order.id);
      if (subscriptionSaveError) throw new Error(`Could not save subscription reference: ${subscriptionSaveError.message}`);
      checkoutUrl = subscription.short_url;
    } else {
      const link = await razorpayRequest<{ id: string; short_url: string }>(
        "payment_links",
        "POST",
        {
          amount: term.price_paise,
          currency: "INR",
          accept_partial: false,
          reference_id: order.id,
          description: `${plan.name} ${term.duration_months}-month membership`,
          customer: {
            name: displayName,
            contact: user.phone,
            email: user.email,
          },
          notify: { sms: false, email: false },
          reminder_enable: false,
          notes: {
            membership_order_id: order.id,
            auth_user_id: user.id,
          },
        },
      );
      if (typeof link?.id !== "string" || typeof link.short_url !== "string") {
        throw new Error("Razorpay did not return a payment link.");
      }
      const { error: linkSaveError } = await serviceClient
        .from("membership_orders")
        .update({ razorpay_payment_link_id: link.id })
        .eq("id", order.id);
      if (linkSaveError) throw new Error(`Could not save payment link reference: ${linkSaveError.message}`);
      checkoutUrl = link.short_url;
    }

    return jsonResponse({ orderId: order.id, checkoutUrl });
  } catch (checkoutError) {
    const message = checkoutError instanceof Error ? checkoutError.message : "Razorpay could not start checkout.";
    console.error("Membership checkout creation failed:", message);
    const { error: updateError } = await serviceClient
      .from("membership_orders")
      .update({ status: "failed" })
      .eq("id", order.id)
      .eq("status", "pending");
    if (updateError) console.error("Could not mark failed membership order:", updateError.message);
    return jsonResponse({ error: message }, 502);
  }
});
