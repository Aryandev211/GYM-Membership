import AsyncStorage from "@react-native-async-storage/async-storage";
import { randomUUID } from "expo-crypto";
import { CachedValue, readLocalCache, writeLocalCache } from "./local-cache";
import {
  appendQueuedCheckIn,
  CachedStaffMember,
  createQueuedCheckIn,
  QueuedCheckIn,
} from "./offline-checkin-logic";

export type { CachedStaffMember, QueuedCheckIn } from "./offline-checkin-logic";

const STAFF_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const PENDING_CHECK_INS_KEY = "pulse-club-checkins-pending";
let queueMutation = Promise.resolve();

export function newQueuedCheckIn(
  memberId: string,
  checkedInAt = new Date().toISOString(),
  id = randomUUID(),
): QueuedCheckIn {
  return createQueuedCheckIn(memberId, checkedInAt, id);
}

export { appendQueuedCheckIn };

export async function saveStaffMemberCache(
  staffUserId: string,
  members: CachedStaffMember[],
): Promise<string> {
  return writeLocalCache(`staff-roster:${staffUserId}`, members);
}

export async function readStaffMemberCache(
  staffUserId: string,
): Promise<CachedValue<CachedStaffMember[]> | null> {
  const cached = await readLocalCache<unknown>(`staff-roster:${staffUserId}`, STAFF_CACHE_TTL_MS);
  if (!cached) return null;
  if (
    !Array.isArray(cached.value) ||
    !cached.value.every((member) =>
      member &&
      typeof member === "object" &&
      typeof member.id === "string" &&
      typeof member.name === "string" &&
      typeof member.membershipExpiresAt === "string" &&
      Number.isFinite(Date.parse(member.membershipExpiresAt)),
    )
  ) {
    throw new Error("Offline roster cache is invalid. Reconnect and refresh the member list.");
  }
  return cached as CachedValue<CachedStaffMember[]>;
}

export async function getQueuedCheckIns(): Promise<QueuedCheckIn[]> {
  const raw = await AsyncStorage.getItem(PENDING_CHECK_INS_KEY);
  if (!raw) return [];
  let value: unknown;
  try {
    value = JSON.parse(raw) as unknown;
  } catch {
    throw new Error("Offline check-in queue could not be read. Keep this device and contact support.");
  }
  if (
    !Array.isArray(value) ||
    !value.every((item) =>
      item &&
      typeof item === "object" &&
      typeof item.id === "string" &&
      typeof item.memberId === "string" &&
      Number.isFinite(Date.parse(item.checkedInAt)) &&
      (item.status === "pending" || item.status === "rejected") &&
      (item.error === undefined || typeof item.error === "string"),
    )
  ) {
    throw new Error("Offline check-in queue is invalid. Keep this device and contact support.");
  }
  return value;
}

export async function saveQueuedCheckIns(queue: QueuedCheckIn[]): Promise<void> {
  await AsyncStorage.setItem(PENDING_CHECK_INS_KEY, JSON.stringify(queue));
}

export function updateQueuedCheckIns(
  update: (queue: QueuedCheckIn[]) => QueuedCheckIn[],
): Promise<QueuedCheckIn[]> {
  const transaction = queueMutation.then(async () => {
    const current = await getQueuedCheckIns();
    const next = update(current);
    await saveQueuedCheckIns(next);
    return next;
  });
  queueMutation = transaction.then(() => undefined, () => undefined);
  return transaction;
}
