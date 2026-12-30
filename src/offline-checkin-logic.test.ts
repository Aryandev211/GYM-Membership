import { describe, expect, it } from "vitest";
import { appendQueuedCheckIn, createQueuedCheckIn } from "./offline-checkin-logic";

describe("offline check-in queue", () => {
  it("keeps the original unique ID and timestamp when a retry is appended", () => {
    const first = createQueuedCheckIn("member-1", "2026-12-30T10:00:00.000Z", "checkin-1");
    const retry = createQueuedCheckIn("member-1", "2026-12-30T10:00:00.000Z", "checkin-1");
    const queue = appendQueuedCheckIn([first], retry);

    expect(queue).toHaveLength(1);
    expect(queue[0]).toEqual(first);
  });

  it("rejects malformed or incomplete offline check-ins", () => {
    expect(() => createQueuedCheckIn("", "2026-12-30T10:00:00.000Z", "checkin-1")).toThrow();
    expect(() => createQueuedCheckIn("member-1", "bad-time", "checkin-1")).toThrow();
  });
});
