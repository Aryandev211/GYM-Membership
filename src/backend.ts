import { Member, MemberStatus, MembershipPlan } from "./data";
import { requireSupabase } from "./supabase";

type PlanRow = {
  id: string;
  name: string;
  description: string;
  price_cents: number;
  billing_period: string;
  features: string[];
  featured: boolean;
  sort_order: number;
};

type MemberRow = {
  id: string;
  name: string;
  email: string;
  plan_id: string;
  membership_expires_at: string;
  color: string;
};

export type CheckIn = {
  id: string;
  member_id: string;
  checked_in_at: string;
};

const avatarColors = ["#7557d9", "#357d70", "#c56b49", "#4978b7", "#bd5b82", "#a77d38"];
const CACHE_TTL_MS = 30_000;

type CacheEntry<T> = {
  value: T;
  expiresAt: number;
};

type AsyncCache<T> = {
  get: (load: () => Promise<T>) => Promise<T>;
  invalidate: () => void;
};

function createAsyncCache<T>(): AsyncCache<T> {
  let entry: CacheEntry<T> | null = null;
  let pending: Promise<T> | null = null;
  let generation = 0;

  return {
    get(load) {
      if (entry && entry.expiresAt > Date.now()) return Promise.resolve(entry.value);
      if (pending) return pending;

      const requestGeneration = generation;
      let request: Promise<T>;
      request = load()
        .then((value) => {
          if (generation === requestGeneration) {
            entry = { value, expiresAt: Date.now() + CACHE_TTL_MS };
          }
          return value;
        })
        .finally(() => {
          if (pending === request) pending = null;
        });
      pending = request;
      return request;
    },
    invalidate() {
      generation += 1;
      entry = null;
      pending = null;
    },
  };
}

const membersCache = createAsyncCache<Member[]>();
const plansCache = createAsyncCache<MembershipPlan[]>();
const checkInsCaches = new Map<string, AsyncCache<CheckIn[]>>();

function invalidateMembersCache() {
  membersCache.invalidate();
}

function invalidatePlansCache() {
  plansCache.invalidate();
}

function invalidateCheckInsCaches() {
  for (const cache of checkInsCaches.values()) cache.invalidate();
}

export function invalidateBackendCache() {
  invalidateMembersCache();
  invalidatePlansCache();
  invalidateCheckInsCaches();
}

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function statusFor(expiration: string): MemberStatus {
  const daysUntilExpiration = Math.ceil(
    (new Date(`${expiration}T00:00:00`).getTime() - new Date(new Date().toDateString()).getTime()) / 86_400_000,
  );
  if (daysUntilExpiration < 0) return "Expired";
  if (daysUntilExpiration <= 7) return "Due soon";
  return "Active";
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" })
    .format(new Date(`${value}T00:00:00`));
}

function formatVisit(value: string | undefined) {
  if (!value) return "No visits yet";
  const date = new Date(value);
  if (date.toDateString() === new Date().toDateString()) {
    return `Today, ${new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(date)}`;
  }
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(date);
}

async function fetchMembers(): Promise<Member[]> {
  const client = requireSupabase();
  const [membersResult, plansResult, lastCheckInsResult] = await Promise.all([
    client.from("members").select("id, name, email, plan_id, membership_expires_at, color").order("name"),
    client.from("plans").select("id, name"),
    client.from("member_last_check_ins").select("member_id, checked_in_at"),
  ]);
  if (membersResult.error) throw membersResult.error;
  if (plansResult.error) throw plansResult.error;
  if (lastCheckInsResult.error) throw lastCheckInsResult.error;

  const planNames = new Map(plansResult.data.map((plan) => [plan.id, plan.name]));
  const lastVisits = new Map<string, string>();
  for (const checkIn of lastCheckInsResult.data) lastVisits.set(checkIn.member_id, checkIn.checked_in_at);

  return (membersResult.data as MemberRow[]).map((member) => ({
    id: member.id,
    name: member.name,
    email: member.email,
    planId: member.plan_id,
    plan: planNames.get(member.plan_id) ?? "Unknown plan",
    status: statusFor(member.membership_expires_at),
    nextBilling: formatDate(member.membership_expires_at),
    lastVisit: formatVisit(lastVisits.get(member.id)),
    initials: initials(member.name),
    color: member.color,
  }));
}

export function getMembers(): Promise<Member[]> {
  return membersCache.get(fetchMembers);
}

async function fetchPlans(): Promise<MembershipPlan[]> {
  const client = requireSupabase();
  const [plansResult, memberCountsResult] = await Promise.all([
    client.from("plans").select("id, name, description, price_cents, billing_period, features, featured, sort_order").eq("is_active", true).order("sort_order"),
    client.from("member_plan_counts").select("plan_id, member_count"),
  ]);
  if (plansResult.error) throw plansResult.error;
  if (memberCountsResult.error) throw memberCountsResult.error;

  const memberCounts = new Map(
    memberCountsResult.data.map((item) => [item.plan_id, Number(item.member_count)]),
  );

  return (plansResult.data as PlanRow[]).map((plan) => ({
    id: plan.id,
    name: plan.name,
    description: plan.description,
    price: new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 })
      .format(plan.price_cents / 100),
    period: `/ ${plan.billing_period}`,
    members: memberCounts.get(plan.id) ?? 0,
    icon: plan.name.toLowerCase().includes("access")
      ? "flash-outline"
      : plan.name.toLowerCase().includes("performance")
        ? "weight-lifter"
        : "dumbbell",
    featured: plan.featured,
    features: plan.features,
  }));
}

export function getPlans(): Promise<MembershipPlan[]> {
  return plansCache.get(fetchPlans);
}

async function fetchCheckInsSince(start: Date): Promise<CheckIn[]> {
  const { data, error } = await requireSupabase()
    .from("check_ins")
    .select("id, member_id, checked_in_at")
    .gte("checked_in_at", start.toISOString())
    .order("checked_in_at", { ascending: false });
  if (error) throw error;
  return data;
}

export function getCheckInsSince(start: Date): Promise<CheckIn[]> {
  const key = start.toISOString();
  let cache = checkInsCaches.get(key);
  if (!cache) {
    cache = createAsyncCache<CheckIn[]>();
    checkInsCaches.set(key, cache);
  }
  return cache.get(() => fetchCheckInsSince(start));
}

export async function createMember(input: {
  name: string;
  email: string;
  planId: string;
}): Promise<void> {
  const client = requireSupabase();
  const paletteIndex = [...input.name.trim()].reduce(
    (index, character) => (index + character.charCodeAt(0)) % avatarColors.length,
    0,
  );
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 30);

  const { error } = await client.from("members").insert({
    name: input.name.trim(),
    email: input.email.trim(),
    plan_id: input.planId,
    membership_expires_at: expiresAt.toISOString().slice(0, 10),
    color: avatarColors[paletteIndex],
  });
  if (error) throw error;
  invalidateMembersCache();
  invalidatePlansCache();
}

export async function updateMember(memberId: string, input: {
  name: string;
  email: string;
  planId: string;
}): Promise<void> {
  const { error } = await requireSupabase()
    .from("members")
    .update({
      name: input.name.trim(),
      email: input.email.trim(),
      plan_id: input.planId,
    })
    .eq("id", memberId)
    .select("id")
    .single();
  if (error) throw error;
  invalidateMembersCache();
  invalidatePlansCache();
}

export async function renewMembership(memberId: string): Promise<void> {
  const client = requireSupabase();
  const { data, error: lookupError } = await client
    .from("members")
    .select("membership_expires_at")
    .eq("id", memberId)
    .single();
  if (lookupError) throw lookupError;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const currentExpiration = new Date(`${data.membership_expires_at}T00:00:00`);
  const renewedUntil = new Date(currentExpiration > today ? currentExpiration : today);
  renewedUntil.setDate(renewedUntil.getDate() + 30);
  const expirationDate = [
    renewedUntil.getFullYear(),
    String(renewedUntil.getMonth() + 1).padStart(2, "0"),
    String(renewedUntil.getDate()).padStart(2, "0"),
  ].join("-");

  const { error } = await client
    .from("members")
    .update({ membership_expires_at: expirationDate })
    .eq("id", memberId)
    .select("id")
    .single();
  if (error) throw error;
  invalidateMembersCache();
}

export async function deleteMember(memberId: string): Promise<void> {
  const { error } = await requireSupabase()
    .from("members")
    .delete()
    .eq("id", memberId)
    .select("id")
    .single();
  if (error) throw error;
  invalidateMembersCache();
  invalidatePlansCache();
  invalidateCheckInsCaches();
}

export async function createCheckIn(memberId: string): Promise<void> {
  const { error } = await requireSupabase().from("check_ins").insert({ member_id: memberId });
  if (error) throw error;
  invalidateMembersCache();
  invalidateCheckInsCaches();
}
