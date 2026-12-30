export class RequestTimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(message = "The request timed out. Please try again.", timeoutMs = 15_000) {
    super(message);
    this.name = "RequestTimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

export class CircuitOpenError extends Error {
  readonly serviceName: string;
  readonly retryAfterMs: number;

  constructor(serviceName: string, retryAfterMs: number) {
    const seconds = Math.max(1, Math.ceil(retryAfterMs / 1000));
    super(
      `${serviceName} is temporarily unavailable. Please try again in ${seconds}s.`,
    );
    this.name = "CircuitOpenError";
    this.serviceName = serviceName;
    this.retryAfterMs = retryAfterMs;
  }
}

export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  label = "Request",
): Promise<T> {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) return promise;

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new RequestTimeoutError(`${label} timed out after ${timeoutMs}ms.`, timeoutMs));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

export async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit = {},
  timeoutMs = 15_000,
): Promise<Response> {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    return fetch(input, init);
  }

  const controller = new AbortController();
  let timedOut = false;

  const externalSignal = init.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } catch (error) {
    if (timedOut) {
      throw new RequestTimeoutError(
        `Network request timed out after ${Math.round(timeoutMs / 1000)}s.`,
        timeoutMs,
      );
    }
    throw error;
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}

export type CircuitState = "CLOSED" | "OPEN" | "HALF_OPEN";

export type CircuitBreakerOptions = {
  serviceName: string;
  failureThreshold?: number;
  resetTimeoutMs?: number;
  shouldTrip?: (error: unknown) => boolean;
  now?: () => number;
};

export function defaultShouldTripCircuit(error: unknown): boolean {
  if (error instanceof RequestTimeoutError) return true;
  if (error instanceof CircuitOpenError) return false;
  if (error && typeof error === "object") {
    const maybeStatus = (error as { status?: unknown }).status;
    if (typeof maybeStatus === "number") {
      return maybeStatus >= 500 || maybeStatus === 408;
    }
    const maybeCode = (error as { code?: unknown }).code;
    if (typeof maybeCode === "string") {
      // Postgres / PostgREST connection or server codes start with 08, 53, 57, or PGRST3/PGRST0
      if (/^(08|53|57)/.test(maybeCode)) return true;
      // Normal constraint / auth / RLS errors should not open the circuit
      if (/^(22|23|42|PGRST1|PGRST2)/.test(maybeCode)) return false;
    }
  }
  if (error instanceof TypeError) return true;
  const message = error instanceof Error ? error.message.toLowerCase() : "";
  return (
    message.includes("network") ||
    message.includes("fetch") ||
    message.includes("timeout") ||
    message.includes("temporarily unavailable") ||
    message.includes("502") ||
    message.includes("503") ||
    message.includes("504")
  );
}

export class CircuitBreaker {
  private readonly serviceName: string;
  private readonly failureThreshold: number;
  private readonly resetTimeoutMs: number;
  private readonly shouldTrip: (error: unknown) => boolean;
  private readonly now: () => number;

  private state: CircuitState = "CLOSED";
  private consecutiveFailures = 0;
  private openedAt = 0;
  private halfOpenProbeInFlight = false;

  constructor(options: CircuitBreakerOptions) {
    this.serviceName = options.serviceName;
    this.failureThreshold = options.failureThreshold ?? 4;
    this.resetTimeoutMs = options.resetTimeoutMs ?? 20_000;
    this.shouldTrip = options.shouldTrip ?? defaultShouldTripCircuit;
    this.now = options.now ?? (() => Date.now());
  }

  getState(): CircuitState {
    if (this.state === "OPEN" && this.now() - this.openedAt >= this.resetTimeoutMs) {
      return "HALF_OPEN";
    }
    return this.state;
  }

  reset() {
    this.state = "CLOSED";
    this.consecutiveFailures = 0;
    this.openedAt = 0;
    this.halfOpenProbeInFlight = false;
  }

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    const currentState = this.getState();
    if (currentState === "OPEN") {
      const remaining = Math.max(0, this.resetTimeoutMs - (this.now() - this.openedAt));
      throw new CircuitOpenError(this.serviceName, remaining);
    }

    if (currentState === "HALF_OPEN") {
      if (this.halfOpenProbeInFlight) {
        throw new CircuitOpenError(this.serviceName, 1_500);
      }
      this.state = "HALF_OPEN";
      this.halfOpenProbeInFlight = true;
    }

    try {
      const result = await operation();
      this.reset();
      return result;
    } catch (error) {
      this.halfOpenProbeInFlight = false;
      if (this.shouldTrip(error)) {
        if (this.state === "HALF_OPEN") {
          this.state = "OPEN";
          this.openedAt = this.now();
          this.consecutiveFailures = this.failureThreshold;
        } else {
          this.consecutiveFailures += 1;
          if (this.consecutiveFailures >= this.failureThreshold) {
            this.state = "OPEN";
            this.openedAt = this.now();
          }
        }
      } else if (this.state === "HALF_OPEN") {
        // Upstream responded (e.g. 4xx business error), so service is reachable again.
        this.reset();
      }
      throw error;
    }
  }
}

export function createIdempotencyKey(prefix = "req"): string {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.randomUUID === "function") {
    return `${prefix}_${cryptoObj.randomUUID()}`;
  }
  if (cryptoObj && typeof cryptoObj.getRandomValues === "function") {
    const bytes = new Uint8Array(16);
    cryptoObj.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    return `${prefix}_${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

export function escapeIlikePattern(raw: string): string {
  return raw.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export function clampPageSize(limit: number | undefined, min = 1, max = 50, fallback = 15): number {
  if (typeof limit !== "number" || !Number.isFinite(limit)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(limit)));
}

export class ActionCooldown {
  private readonly timestamps = new Map<string, number>();
  private readonly now: () => number;

  constructor(now: () => number = () => Date.now()) {
    this.now = now;
  }

  remainingMs(key: string, cooldownMs: number): number {
    const last = this.timestamps.get(key);
    if (last === undefined) return 0;
    const elapsed = this.now() - last;
    return elapsed >= cooldownMs ? 0 : cooldownMs - elapsed;
  }

  tryConsume(key: string, cooldownMs: number): { allowed: boolean; remainingMs: number } {
    const remaining = this.remainingMs(key, cooldownMs);
    if (remaining > 0) return { allowed: false, remainingMs: remaining };
    this.timestamps.set(key, this.now());
    return { allowed: true, remainingMs: 0 };
  }
}
