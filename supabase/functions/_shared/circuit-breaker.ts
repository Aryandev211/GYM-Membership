import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.121.0";
import { UpstreamTimeoutError } from "./http.ts";

export class CircuitBreakerOpenError extends Error {
  readonly retryAfterSeconds: number;

  constructor(serviceName: string, retryAfterSeconds = 30) {
    super(`${serviceName} is temporarily unavailable. Please try again in a moment.`);
    this.name = "CircuitBreakerOpenError";
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export class UpstreamHttpError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "UpstreamHttpError";
    this.status = status;
  }
}

function shouldTripUpstreamFailure(error: unknown): boolean {
  if (error instanceof UpstreamTimeoutError) return true;
  if (error instanceof UpstreamHttpError) {
    return error.status >= 500 || error.status === 429 || error.status === 408;
  }
  if (error instanceof TypeError) return true;
  return false;
}

export async function executeWithCircuitBreaker<T>(input: {
  serviceClient: SupabaseClient;
  serviceName: string;
  failureThreshold?: number;
  cooldownSeconds?: number;
  operation: () => Promise<T>;
}): Promise<T> {
  const { data: stateRows, error: stateError } = await input.serviceClient.rpc(
    "get_circuit_breaker_state",
    { p_service_name: input.serviceName },
  );

  if (!stateError && Array.isArray(stateRows) && stateRows[0]) {
    const row = stateRows[0] as { state?: string; opened_until?: string | null };
    if (row.state === "OPEN") {
      const remainingMs = row.opened_until
        ? Math.max(1_000, new Date(row.opened_until).getTime() - Date.now())
        : 30_000;
      throw new CircuitBreakerOpenError(input.serviceName, Math.ceil(remainingMs / 1000));
    }
  }

  try {
    const result = await input.operation();
    await input.serviceClient.rpc("record_circuit_breaker_outcome", {
      p_service_name: input.serviceName,
      p_success: true,
      p_error: null,
      p_failure_threshold: input.failureThreshold ?? 5,
      p_cooldown_seconds: input.cooldownSeconds ?? 30,
    });
    return result;
  } catch (error) {
    if (shouldTripUpstreamFailure(error)) {
      const message = error instanceof Error ? error.message : "Upstream failure";
      await input.serviceClient.rpc("record_circuit_breaker_outcome", {
        p_service_name: input.serviceName,
        p_success: false,
        p_error: message,
        p_failure_threshold: input.failureThreshold ?? 5,
        p_cooldown_seconds: input.cooldownSeconds ?? 30,
      });
    } else {
      // Upstream answered cleanly with a 4xx business error, so service is healthy.
      await input.serviceClient.rpc("record_circuit_breaker_outcome", {
        p_service_name: input.serviceName,
        p_success: true,
        p_error: null,
        p_failure_threshold: input.failureThreshold ?? 5,
        p_cooldown_seconds: input.cooldownSeconds ?? 30,
      });
    }
    throw error;
  }
}
