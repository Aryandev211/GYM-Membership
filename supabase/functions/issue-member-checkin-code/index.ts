import { createClient } from "https://esm.sh/@supabase/supabase-js@2.121.0";
import { enforceRateLimit, rateLimitExceededResponse } from "../_shared/rate-limit.ts";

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

function createCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function hashCode(code: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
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
    console.error("Member check-in code service is not configured.");
    return jsonResponse({ error: "Check-in codes are not configured on the server." }, 503);
  }

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return jsonResponse({ error: "Sign in before requesting a check-in code." }, 401);
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authorization } },
  });
  const { data: userResult, error: userError } = await userClient.auth.getUser();
  if (userError || !userResult.user) {
    return jsonResponse({ error: "Your session is invalid. Sign in again." }, 401);
  }

  const [{ data: active, error: activeError }, { data: memberId, error: memberError }] =
    await Promise.all([
      userClient.rpc("is_active_member"),
      userClient.rpc("current_member_id"),
    ]);
  if (activeError || memberError) {
    console.error("Could not verify member eligibility for a QR check-in.");
    return jsonResponse({ error: "Could not verify your membership." }, 500);
  }
  if (!active || typeof memberId !== "string") {
    return jsonResponse({ error: "An active, verified membership is required for a check-in pass." }, 403);
  }

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const limit = await enforceRateLimit({
    serviceClient,
    bucket: "member_checkin_issue",
    subjectKey: userResult.user.id,
    maxHits: 5,
    windowSeconds: 60,
  });
  if (!limit.allowed) return rateLimitExceededResponse(request, limit.retryAfterSeconds);

  const code = createCode();
  const expiresAt = new Date(Date.now() + 30_000).toISOString();
  const { error: saveError } = await serviceClient
    .from("member_checkin_codes")
    .upsert(
      {
        member_id: memberId,
        token_hash: await hashCode(code),
        expires_at: expiresAt,
        consumed_at: null,
      },
      { onConflict: "member_id" },
    );
  if (saveError) {
    console.error("Could not save a member check-in code:", saveError.message);
    return jsonResponse({ error: "Could not create a check-in code." }, 500);
  }

  return jsonResponse({ code, expiresAt });
});
