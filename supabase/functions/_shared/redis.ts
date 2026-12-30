import { fetchWithTimeout } from "./http.ts";

function getRedisConfig() {
  const url = Deno.env.get("UPSTASH_REDIS_REST_URL")?.trim().replace(/\/+$/, "");
  const token = Deno.env.get("UPSTASH_REDIS_REST_TOKEN")?.trim();
  if (!url || !token) return null;
  return { url, token };
}

export function isRedisConfigured(): boolean {
  return getRedisConfig() !== null;
}

async function redisCommand<T>(args: Array<string | number>): Promise<T | null> {
  const config = getRedisConfig();
  if (!config) return null;

  try {
    const response = await fetchWithTimeout(
      config.url,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(args),
      },
      2_500,
    );
    if (!response.ok) return null;
    const payload = (await response.json().catch(() => null)) as { result?: T; error?: string } | null;
    if (!payload || payload.error) return null;
    return payload.result ?? null;
  } catch (error) {
    console.warn("Redis command failed, using fallback:", error instanceof Error ? error.message : String(error));
    return null;
  }
}

async function redisPipeline(commands: Array<Array<string | number>>): Promise<Array<{ result?: unknown; error?: string }> | null> {
  const config = getRedisConfig();
  if (!config) return null;

  try {
    const response = await fetchWithTimeout(
      `${config.url}/pipeline`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(commands),
      },
      2_500,
    );
    if (!response.ok) return null;
    const payload = (await response.json().catch(() => null)) as Array<{ result?: unknown; error?: string }> | null;
    return Array.isArray(payload) ? payload : null;
  } catch (error) {
    console.warn("Redis pipeline failed, using fallback:", error instanceof Error ? error.message : String(error));
    return null;
  }
}

export async function redisGetJson<T>(key: string): Promise<T | null> {
  const raw = await redisCommand<string>(["GET", key]);
  if (typeof raw !== "string" || !raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function redisSetJson(key: string, value: unknown, ttlSeconds: number): Promise<boolean> {
  const result = await redisCommand<string>(["SET", key, JSON.stringify(value), "EX", Math.max(1, Math.trunc(ttlSeconds))]);
  return result === "OK";
}

export async function redisDel(key: string): Promise<void> {
  await redisCommand(["DEL", key]);
}

export async function redisFixedWindowRateLimit(
  bucket: string,
  subjectKey: string,
  maxHits: number,
  windowSeconds: number,
): Promise<{ allowed: boolean; remaining: number; retryAfterSeconds: number } | null> {
  const fullKey = `rl:${bucket}:${subjectKey}`;
  const results = await redisPipeline([
    ["INCR", fullKey],
    ["TTL", fullKey],
  ]);
  if (!results || results.length < 2) return null;

  const hits = typeof results[0]?.result === "number" ? results[0].result : null;
  let ttl = typeof results[1]?.result === "number" ? results[1].result : -1;
  if (hits === null) return null;

  if (ttl < 0) {
    await redisCommand(["EXPIRE", fullKey, Math.max(1, Math.trunc(windowSeconds))]);
    ttl = windowSeconds;
  }

  if (hits > maxHits) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, ttl),
    };
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxHits - hits),
    retryAfterSeconds: 0,
  };
}
