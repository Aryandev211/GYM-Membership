export type MemberStatus = "Active" | "Due soon" | "Expired";

export type MemberVisit = {
  id: string;
  checkedInAt: string;
};

const DAY_MS = 24 * 60 * 60 * 1000;

export function getMembershipStatus(
  expiresOn: string,
  today = new Date(),
): MemberStatus {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(expiresOn);
  if (!parts) throw new Error("Membership expiry date is invalid.");
  const [, yearText, monthText, dayText] = parts;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const expiry = new Date(Date.UTC(year, month - 1, day));
  if (
    expiry.getUTCFullYear() !== year ||
    expiry.getUTCMonth() !== month - 1 ||
    expiry.getUTCDate() !== day
  ) {
    throw new Error("Membership expiry date is invalid.");
  }
  const expiryDay = Date.UTC(year, month - 1, day);
  const todayDay = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const daysUntilExpiration = Math.round((expiryDay - todayDay) / DAY_MS);
  if (daysUntilExpiration < 0) return "Expired";
  if (daysUntilExpiration <= 7) return "Due soon";
  return "Active";
}

export function getLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getVisitDateKeys(visits: MemberVisit[]): Set<string> {
  return new Set(
    visits.map((visit) => {
      const date = new Date(visit.checkedInAt);
      if (!Number.isFinite(date.getTime())) throw new Error("Visit timestamp is invalid.");
      return getLocalDateKey(date);
    }),
  );
}

function weekStart(date: Date): Date {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const daysSinceMonday = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - daysSinceMonday);
  return start;
}

export function getWeeklyVisitStreak(
  visits: MemberVisit[],
  today = new Date(),
): number {
  const visitedWeeks = new Set(
    visits.map((visit) => {
      const date = new Date(visit.checkedInAt);
      if (!Number.isFinite(date.getTime())) throw new Error("Visit timestamp is invalid.");
      return getLocalDateKey(weekStart(date));
    }),
  );
  let streak = 0;
  const currentWeek = weekStart(today);
  for (let week = 0; week < visitedWeeks.size; week += 1) {
    const date = new Date(currentWeek);
    date.setDate(date.getDate() - week * 7);
    if (!visitedWeeks.has(getLocalDateKey(date))) break;
    streak += 1;
  }
  return streak;
}

export function getMonthCalendarDays(month: Date): Array<Date | null> {
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1);
  const lastDay = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  const offset = (firstDay.getDay() + 6) % 7;
  return [
    ...Array.from({ length: offset }, () => null),
    ...Array.from({ length: lastDay.getDate() }, (_, index) =>
      new Date(month.getFullYear(), month.getMonth(), index + 1),
    ),
  ];
}
