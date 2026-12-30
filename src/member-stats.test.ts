import { describe, expect, it } from "vitest";
import {
  getMembershipStatus,
  getMonthCalendarDays,
  getVisitDateKeys,
  getWeeklyVisitStreak,
  MemberVisit,
} from "./member-stats";

describe("membership expiry", () => {
  it("uses the current local day and marks expiration after the expiry date", () => {
    const today = new Date(2026, 11, 30, 18);
    expect(getMembershipStatus("2026-12-30", today)).toBe("Due soon");
    expect(getMembershipStatus("2027-01-06", today)).toBe("Due soon");
    expect(getMembershipStatus("2027-01-07", today)).toBe("Active");
    expect(getMembershipStatus("2026-12-29", today)).toBe("Expired");
  });
});

describe("visit history", () => {
  const visits: MemberVisit[] = [
    { id: "1", checkedInAt: new Date(2026, 11, 28, 12).toISOString() },
    { id: "2", checkedInAt: new Date(2026, 11, 21, 12).toISOString() },
    { id: "3", checkedInAt: new Date(2026, 11, 21, 13).toISOString() },
  ];

  it("counts unique visit days and consecutive weeks, not duplicate visits", () => {
    expect(getVisitDateKeys(visits).size).toBe(2);
    expect(getWeeklyVisitStreak(visits, new Date(2026, 11, 30))).toBe(2);
    expect(getWeeklyVisitStreak(visits, new Date(2027, 0, 5))).toBe(0);
  });

  it("returns a Monday-first calendar grid for the selected month", () => {
    const days = getMonthCalendarDays(new Date(2026, 10, 15));
    expect(days[0]).toBeNull();
    expect(days.filter(Boolean)).toHaveLength(30);
  });
});
