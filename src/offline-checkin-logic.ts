export type CachedStaffMember = {
  id: string;
  name: string;
  membershipExpiresAt: string;
};

export type QueuedCheckIn = {
  id: string;
  memberId: string;
  checkedInAt: string;
  status: "pending" | "rejected";
  error?: string;
};

export function createQueuedCheckIn(
  memberId: string,
  checkedInAt: string,
  id: string,
): QueuedCheckIn {
  if (!memberId || !id || !Number.isFinite(Date.parse(checkedInAt))) {
    throw new Error("Offline check-in details are invalid.");
  }
  return { id, memberId, checkedInAt, status: "pending" };
}

export function appendQueuedCheckIn(
  queue: QueuedCheckIn[],
  entry: QueuedCheckIn,
): QueuedCheckIn[] {
  return queue.some((item) => item.id === entry.id) ? queue : [...queue, entry];
}
