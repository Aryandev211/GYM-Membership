import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.121.0";
import { jsonResponse } from "./http.ts";
import { redisFixedWindowRateLimit } from "./redis.ts";

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

export async function enforceRateLimit(input: {
  serviceClient: SupabaseClient;
  bucket: string;
  subjectKey: string;
  maxHits: number;
  windowSeconds: number;
}): Promise<RateLimitResult> {
  const redisResult = await redisFixedWindowRateLimit(
    input.bucket,
    input.subjectKey,
    input.maxHits,
    input.windowSeconds,
  );
  if (redisResult) return redisResult;

  const { data, error } = await input.serviceClient.rpc("check_rate_limit", {
    p_bucket: input.bucket,
    p_subject_key: input.subjectKey,
    p_max_hits: input.maxHits,
    p_window_seconds: input.windowSeconds,
  });

  if (error || !Array.isArray(data) || !data[0]) {
    console.warn("Rate-limit RPC failed, allowing request:", error?.message ?? "No data");
    return { allowed: true, remaining: input.maxHits, retryAfterSeconds: 0 };
  }

  const row = data[0] as {
    allowed?: boolean;
    remaining?: number;
    retry_after_seconds?: number;
  };
  return {
    allowed: row.allowed !== false,
    remaining: typeof row.remaining === "number" ? row.remaining : 0,
    retryAfterSeconds: typeof row.retry_after_seconds === "number" ? row.retry_after_seconds : 60,
  };
}

export function rateLimitExceededResponse(request: Request, retryAfterSeconds: number) {
  return jsonResponse(
    {
      error: `Too many requests. Please try again in ${retryAfterSeconds} seconds.`,
      retryAfterSeconds,
    },
    429,
    request,
    {
      "Retry-After": String(retryAfterSeconds),
      "X-RateLimit-Remaining": "0",
    },
  );
}
