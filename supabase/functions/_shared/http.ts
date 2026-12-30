const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value.trim());
}

export function corsHeadersFor(request?: Request): Record<string, string> {
  const configured = Deno.env.get("ALLOWED_ORIGINS");
  let allowOrigin = "*";
  if (configured && request) {
    const origins = configured
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    const requestOrigin = request.headers.get("origin");
    if (requestOrigin && origins.includes(requestOrigin)) {
      allowOrigin = requestOrigin;
    } else if (origins.length > 0) {
      allowOrigin = origins[0];
    }
  }

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, idempotency-key",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    ...(allowOrigin !== "*" ? { Vary: "Origin" } : {}),
  };
}

export function jsonResponse(
  body: unknown,
  status = 200,
  request?: Request,
  extraHeaders: Record<string, string> = {},
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeadersFor(request),
      "Content-Type": "application/json",
      ...extraHeaders,
    },
  });
}

export function clientIpFrom(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return (
    request.headers.get("cf-connecting-ip")?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "unknown"
  );
}

export class UpstreamTimeoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UpstreamTimeoutError";
  }
}

export async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 10_000,
): Promise<Response> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (error) {
    if (timedOut) {
      throw new UpstreamTimeoutError(
        `Upstream request timed out after ${Math.round(timeoutMs / 1000)}s.`,
      );
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export function constantTimeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}
