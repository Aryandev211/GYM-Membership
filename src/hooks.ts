import { useEffect, useState } from "react";

/**
 * Debounces rapidly changing values (such as search box input) so downstream
 * queries/filtering do not run on every single keystroke. Clears immediately when
 * an empty string is passed so reset actions feel instantaneous.
 */
export function useDebouncedValue<T>(value: T, delayMs = 280): T {
  const [debounced, setDebounced] = useState<T>(value);

  useEffect(() => {
    if (typeof value === "string" && value === "") {
      setDebounced(value);
      return;
    }
    const timer = setTimeout(() => {
      setDebounced(value);
    }, delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}

/**
 * Tracks a per-second client cooldown countdown (e.g. OTP / resend throttling).
 */
export function useCooldownSeconds() {
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((current) => (current <= 1 ? 0 : current - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsLeft > 0]);

  return {
    secondsLeft,
    startCooldown: (seconds = 30) => setSecondsLeft(Math.max(0, Math.ceil(seconds))),
  };
}
