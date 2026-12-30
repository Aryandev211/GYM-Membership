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
    console.error("Member check-in redemption service is not configured.");
    return jsonResponse({ error: "Check-in redemption is not configured on the server." }, 503);
  }

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return jsonResponse({ error: "Sign in as gym staff before scanning a check-in code." }, 401);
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
    console.error("Could not verify the staff role for QR check-in:", roleError.message);
    return jsonResponse({ error: "Could not verify staff access." }, 500);
  }
  if (!isAdmin) {
    return jsonResponse({ error: "Only gym staff can redeem a member check-in code." }, 403);
  }

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const limit = await enforceRateLimit({
    serviceClient,
    bucket: "member_checkin_redeem",
    subjectKey: userResult.user.id,
    maxHits: 60,
    windowSeconds: 60,
  });
  if (!limit.allowed) return rateLimitExceededResponse(request, limit.retryAfterSeconds);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Request body must be valid JSON." }, 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return jsonResponse({ error: "A check-in code is required." }, 400);
  }
  const code = (body as { code?: unknown }).code;
  if (typeof code !== "string" || !/^[0-9a-f]{64}$/.test(code)) {
    return jsonResponse({ error: "This QR code is invalid. Ask the member to refresh their pass." }, 400);
  }

  const { data, error } = await userClient.rpc("redeem_member_checkin_code", {
    p_token_hash: await hashCode(code),
  });
  if (error) {
    if (error.message.includes("Check-in code is invalid, expired, or already used.")) {
      return jsonResponse({ error: "This QR code expired or was already used. Ask the member to refresh their pass." }, 409);
    }
    if (error.message.includes("Member membership is expired.")) {
      return jsonResponse({ error: "This member's membership has expired." }, 409);
    }
    console.error("Could not redeem a member check-in code:", error.message);
    return jsonResponse({ error: "Could not record this check-in." }, 500);
  }

  const checkIn = Array.isArray(data) ? data[0] : null;
  if (
    !checkIn ||
    typeof checkIn.member_id !== "string" ||
    typeof checkIn.check_in_id !== "string" ||
    typeof checkIn.member_name !== "string" ||
    typeof checkIn.checked_in_at !== "string"
  ) {
    console.error("QR check-in returned an invalid response.");
    return jsonResponse({ error: "Could not confirm this check-in." }, 500);
  }

  return jsonResponse({
    memberId: checkIn.member_id,
    checkInId: checkIn.check_in_id,
    memberName: checkIn.member_name,
    checkedInAt: checkIn.checked_in_at,
  });
});
