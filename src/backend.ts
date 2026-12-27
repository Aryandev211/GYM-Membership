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

export async function getMembers(): Promise<Member[]> {
  const client = requireSupabase();
  const [membersResult, plansResult, checkInsResult] = await Promise.all([
    client.from("members").select("id, name, email, plan_id, membership_expires_at, color").order("name"),
    client.from("plans").select("id, name"),
    client.from("check_ins").select("member_id, checked_in_at").order("checked_in_at", { ascending: false }),
  ]);
  if (membersResult.error) throw membersResult.error;
  if (plansResult.error) throw plansResult.error;
  if (checkInsResult.error) throw checkInsResult.error;

  const planNames = new Map(plansResult.data.map((plan) => [plan.id, plan.name]));
  const lastVisits = new Map<string, string>();
  for (const checkIn of checkInsResult.data) {
    if (!lastVisits.has(checkIn.member_id)) lastVisits.set(checkIn.member_id, checkIn.checked_in_at);
  }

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

export async function getPlans(): Promise<MembershipPlan[]> {
  const client = requireSupabase();
  const [plansResult, membersResult] = await Promise.all([
    client.from("plans").select("id, name, description, price_cents, billing_period, features, featured, sort_order").eq("is_active", true).order("sort_order"),
    client.from("members").select("plan_id"),
  ]);
  if (plansResult.error) throw plansResult.error;
  if (membersResult.error) throw membersResult.error;

  const memberCounts = new Map<string, number>();
  for (const member of membersResult.data) {
    memberCounts.set(member.plan_id, (memberCounts.get(member.plan_id) ?? 0) + 1);
  }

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

export async function getCheckInsSince(start: Date): Promise<CheckIn[]> {
  const { data, error } = await requireSupabase()
    .from("check_ins")
    .select("id, member_id, checked_in_at")
    .gte("checked_in_at", start.toISOString())
    .order("checked_in_at", { ascending: false });
  if (error) throw error;
  return data;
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
}

export async function deleteMember(memberId: string): Promise<void> {
  const { error } = await requireSupabase()
    .from("members")
    .delete()
    .eq("id", memberId)
    .select("id")
    .single();
  if (error) throw error;
}

export async function createCheckIn(memberId: string): Promise<void> {
  const { error } = await requireSupabase().from("check_ins").insert({ member_id: memberId });
  if (error) throw error;
}
