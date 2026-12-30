import { createClient } from "https://esm.sh/@supabase/supabase-js@2.121.0";
import { clientIpFrom, corsHeadersFor, jsonResponse } from "../_shared/http.ts";
import { enforceRateLimit, rateLimitExceededResponse } from "../_shared/rate-limit.ts";
import { isRedisConfigured, redisDel, redisGetJson, redisSetJson } from "../_shared/redis.ts";

const PLANS_CACHE_KEY = "public_plans:v1";
const PLANS_CACHE_TTL_SECONDS = 120;

type CustomerPlan = {
  id: string;
  name: string;
  description: string;
  features: string[];
  featured: boolean;
  terms: Array<{
    id: string;
    durationMonths: 1 | 3 | 6 | 12;
    pricePaise: number | null;
    autoRenewEnabled: boolean;
  }>;
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeadersFor(request) });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return jsonResponse({ error: "Plans service is not configured." }, 503, request);
  }

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  if (request.method === "POST") {
    const body = (await request.json().catch(() => null)) as { action?: unknown } | null;
    if (body?.action === "invalidate") {
      const authorization = request.headers.get("Authorization");
      if (!authorization?.startsWith("Bearer ")) {
        return jsonResponse({ error: "Authentication required." }, 401, request);
      }
      const userClient = createClient(supabaseUrl, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { headers: { Authorization: authorization } },
      });
      const { data: isAdmin, error: adminError } = await userClient.rpc("is_gym_admin");
      if (adminError || isAdmin !== true) {
        return jsonResponse({ error: "Administrator access required." }, 403, request);
      }
      await redisDel(PLANS_CACHE_KEY);
      return jsonResponse({ invalidated: true }, 200, request);
    }
  }

  if (request.method !== "GET" && request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405, request);
  }

  const rateLimit = await enforceRateLimit({
    serviceClient,
    bucket: "public_plans_ip",
    subjectKey: clientIpFrom(request),
    maxHits: 120,
    windowSeconds: 60,
  });
  if (!rateLimit.allowed) {
    return rateLimitExceededResponse(request, rateLimit.retryAfterSeconds);
  }

  if (isRedisConfigured()) {
    const cached = await redisGetJson<CustomerPlan[]>(PLANS_CACHE_KEY);
    if (cached) {
      return jsonResponse(
        { plans: cached, cache: "HIT" },
        200,
        request,
        {
          "Cache-Control": "public, max-age=30, s-maxage=120, stale-while-revalidate=300",
          "X-Cache": "HIT",
        },
      );
    }
  }

  const [plansResult, termsResult] = await Promise.all([
    serviceClient
      .from("plans")
      .select("id, name, description, features, featured")
      .eq("is_active", true)
      .order("sort_order"),
    serviceClient
      .from("plan_terms")
      .select("id, plan_id, duration_months, price_paise, auto_renew_enabled")
      .eq("is_active", true)
      .order("duration_months"),
  ]);

  if (plansResult.error || termsResult.error) {
    console.error(
      "Could not load public plans:",
      plansResult.error?.message ?? termsResult.error?.message,
    );
    return jsonResponse({ error: "Could not load memberships." }, 500, request);
  }

  const termsByPlan = new Map<string, CustomerPlan["terms"]>();
  for (const term of termsResult.data ?? []) {
    const list = termsByPlan.get(term.plan_id) ?? [];
    list.push({
      id: term.id,
      durationMonths: term.duration_months,
      pricePaise: term.price_paise,
      autoRenewEnabled: term.auto_renew_enabled,
    });
    termsByPlan.set(term.plan_id, list);
  }

  const plans: CustomerPlan[] = (plansResult.data ?? []).map((plan) => ({
    id: plan.id,
    name: plan.name,
    description: plan.description,
    features: plan.features,
    featured: plan.featured,
    terms: termsByPlan.get(plan.id) ?? [],
  }));

  const stored = isRedisConfigured()
    ? await redisSetJson(PLANS_CACHE_KEY, plans, PLANS_CACHE_TTL_SECONDS)
    : false;

  return jsonResponse(
    { plans, cache: stored ? "MISS" : "BYPASS" },
    200,
    request,
    {
      "Cache-Control": "public, max-age=30, s-maxage=120, stale-while-revalidate=300",
      "X-Cache": stored ? "MISS" : "BYPASS",
    },
  );
});
