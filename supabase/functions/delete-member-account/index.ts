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
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    console.error("Account deletion environment is incomplete.");
    return jsonResponse({ error: "Account deletion is not configured on the server." }, 503);
  }

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return jsonResponse({ error: "Sign in before deleting your account." }, 401);
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authorization } },
  });
  const { data: userResult, error: userError } = await userClient.auth.getUser();
  if (userError || !userResult.user) {
    return jsonResponse({ error: "Your session is invalid. Sign in again." }, 401);
  }
  const { data: isAdmin, error: roleError } = await userClient.rpc("is_gym_admin");
  if (roleError) {
    console.error("Could not verify account deletion role:", roleError.message);
    return jsonResponse({ error: "Could not verify account access." }, 500);
  }
  if (isAdmin === true) {
    return jsonResponse({ error: "Gym staff accounts must be managed by the gym owner." }, 403);
  }

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const keyId = Deno.env.get("RAZORPAY_KEY_ID");
  const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET");
  const userId = userResult.user.id;

  const { data: orders, error: ordersError } = await serviceClient
    .from("membership_orders")
    .select("id, status, auto_renew_status, razorpay_subscription_id")
    .eq("auth_user_id", userId)
    .eq("auto_renew", true);
  if (ordersError) {
    console.error("Could not load subscriptions for account deletion:", ordersError.message);
    return jsonResponse({ error: "Could not verify auto-pay before deleting your account." }, 500);
  }

  for (const order of orders) {
    if (["cancelled", "halted", "cancel_at_cycle_end"].includes(order.auto_renew_status)) continue;
    if (order.razorpay_subscription_id) {
      if (!keyId || !keySecret) {
        return jsonResponse({ error: "Auto-pay must be stopped before this account can be deleted." }, 503);
      }

      let response: Response;
      try {
        response = await fetch(
          `https://api.razorpay.com/v1/subscriptions/${encodeURIComponent(order.razorpay_subscription_id)}/cancel`,
          {
            method: "POST",
            headers: {
              Authorization: `Basic ${btoa(`${keyId}:${keySecret}`)}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ cancel_at_cycle_end: order.status === "paid" }),
          },
        );
      } catch (cancelError) {
        const message = cancelError instanceof Error ? cancelError.message : "Network request failed.";
        console.error("Could not cancel Razorpay subscription for account deletion:", message);
        return jsonResponse({ error: "Could not reach Razorpay to stop auto-pay. Try again." }, 502);
      }
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        const providerMessage = body && typeof body === "object" && "error" in body
          ? (body.error as { description?: unknown }).description
          : null;
        console.error("Razorpay subscription cancellation failed:", response.status);
        return jsonResponse({
          error: typeof providerMessage === "string"
            ? providerMessage
            : "Razorpay could not stop auto-pay. Try again.",
        }, 502);
      }

      const { error: updateError } = await serviceClient
        .from("membership_orders")
        .update({
          auto_renew_status: order.status === "paid" ? "cancel_at_cycle_end" : "cancelled",
          status: order.status === "paid" ? "paid" : "cancelled",
        })
        .eq("id", order.id);
      if (updateError) {
        console.error("Could not persist subscription cancellation:", updateError.message);
        return jsonResponse({ error: "Auto-pay was stopped, but the account update failed. Retry deletion." }, 500);
      }
    } else {
      const { error: updateError } = await serviceClient
        .from("membership_orders")
        .update({ auto_renew_status: "cancelled", status: "cancelled" })
        .eq("id", order.id);
      if (updateError) {
        console.error("Could not cancel pending auto-pay order:", updateError.message);
        return jsonResponse({ error: "Could not stop pending auto-pay. Retry deletion." }, 500);
      }
    }
  }

  const { data: member, error: memberError } = await serviceClient
    .from("members")
    .select("id")
    .eq("auth_user_id", userId)
    .maybeSingle();
  if (memberError) {
    console.error("Could not locate member for account deletion:", memberError.message);
    return jsonResponse({ error: "Could not load member data for deletion." }, 500);
  }

  const storagePaths: string[] = [];
  if (member) {
    const [{ data: posts, error: postsError }, { data: profile, error: profileError }] =
      await Promise.all([
        serviceClient
          .from("community_posts")
          .select("media_path")
          .eq("author_member_id", member.id),
        serviceClient
          .from("member_profiles")
          .select("avatar_path")
          .eq("member_id", member.id)
          .maybeSingle(),
      ]);
    if (postsError || profileError) {
      console.error("Could not list member media for deletion:", postsError?.message ?? profileError?.message);
      return jsonResponse({ error: "Could not prepare member media for deletion." }, 500);
    }
    storagePaths.push(...(posts ?? []).map((post) => post.media_path));
    if (profile?.avatar_path) storagePaths.push(profile.avatar_path);
  }

  if (storagePaths.length) {
    const { error: storageError } = await serviceClient.storage
      .from("member-media")
      .remove([...new Set(storagePaths)]);
    if (storageError) {
      console.error("Could not remove member media:", storageError.message);
      return jsonResponse({ error: "Could not remove your profile media. Retry account deletion." }, 500);
    }
  }

  const { error: anonymizeError } = await serviceClient.rpc("anonymize_member_account", {
    p_user_id: userId,
  });
  if (anonymizeError) {
    console.error("Could not anonymize member account data:", anonymizeError.message);
    return jsonResponse({ error: "Could not remove your profile and community data." }, 500);
  }

  const { error: deletionError } = await serviceClient.auth.admin.deleteUser(userId);
  if (deletionError) {
    console.error("Could not delete authentication user:", deletionError.message);
    return jsonResponse({ error: "Your profile was anonymized, but sign-in deletion failed. Retry account deletion." }, 500);
  }

  return jsonResponse({ deleted: true });
});
