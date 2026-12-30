import { File } from "expo-file-system";
import { randomUUID } from "expo-crypto";
import { Platform } from "react-native";
import { Member, MemberStatus, MembershipPlan } from "./data";
import { getMembershipStatus, MemberVisit } from "./member-stats";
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

export type CustomerPlanTerm = {
  id: string;
  durationMonths: 1 | 3 | 6 | 12;
  pricePaise: number | null;
  autoRenewEnabled: boolean;
};

export type CustomerPlan = {
  id: string;
  name: string;
  description: string;
  features: string[];
  featured: boolean;
  terms: CustomerPlanTerm[];
};

export type MemberPortalAccount = {
  id: string;
  name: string;
  email: string;
  plan: string;
  membershipExpiresAt: string;
  status: MemberStatus;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
};

export type MembershipOrderSummary = {
  id: string;
  status: "pending" | "paid" | "failed" | "cancelled";
  autoRenew: boolean;
  autoRenewStatus: "not_enabled" | "pending" | "active" | "cancel_at_cycle_end" | "cancelled" | "halted";
  createdAt: string;
};

export type MemberPaymentReceipt = {
  id: string;
  orderId: string;
  paymentId: string;
  amountPaise: number;
  paidAt: string;
  planName: string;
  durationMonths: number;
};

export type CommunityReport = {
  id: string;
  postId: string | null;
  reporterName: string;
  authorName: string;
  caption: string;
  reason: "spam" | "harassment" | "inappropriate" | "other";
  details: string;
  status: "open" | "reviewed" | "actioned" | "dismissed";
  createdAt: string;
};

export type CommunityFeedPost = {
  id: string;
  authorMemberId: string;
  authorName: string;
  authorUsername: string;
  authorAvatarUrl: string | null;
  mediaUrl: string;
  mediaType: "image" | "video";
  caption: string;
  createdAt: string;
  likeCount: number;
  likedByMe: boolean;
  comments: Array<{
    id: string;
    authorName: string;
    body: string;
    createdAt: string;
  }>;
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
    status: getMembershipStatus(member.membership_expires_at),
    membershipExpiresAt: member.membership_expires_at,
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

export async function getCustomerPlans(): Promise<CustomerPlan[]> {
  const client = requireSupabase();
  const [plansResult, termsResult] = await Promise.all([
    client
      .from("plans")
      .select("id, name, description, features, featured")
      .eq("is_active", true)
      .order("sort_order"),
    client
      .from("plan_terms")
      .select("id, plan_id, duration_months, price_paise, auto_renew_enabled")
      .eq("is_active", true)
      .order("duration_months"),
  ]);
  if (plansResult.error) throw plansResult.error;
  if (termsResult.error) throw termsResult.error;

  const termsByPlan = new Map<string, CustomerPlanTerm[]>();
  for (const term of termsResult.data) {
    const terms = termsByPlan.get(term.plan_id) ?? [];
    terms.push({
      id: term.id,
      durationMonths: term.duration_months,
      pricePaise: term.price_paise,
      autoRenewEnabled: term.auto_renew_enabled,
    });
    termsByPlan.set(term.plan_id, terms);
  }

  return plansResult.data.map((plan) => ({
    id: plan.id,
    name: plan.name,
    description: plan.description,
    features: plan.features,
    featured: plan.featured,
    terms: termsByPlan.get(plan.id) ?? [],
  }));
}

export async function updatePlanTermPrice(input: {
  planTermId: string;
  priceRupees: number | null;
}): Promise<void> {
  const pricePaise =
    input.priceRupees === null ? null : Math.round(input.priceRupees * 100);
  if (pricePaise !== null && (!Number.isSafeInteger(pricePaise) || pricePaise < 100)) {
    throw new Error("Enter a plan price of at least ₹1.00.");
  }

  const { error } = await requireSupabase()
    .from("plan_terms")
    .update({ price_paise: pricePaise, razorpay_plan_id: null })
    .eq("id", input.planTermId)
    .select("id")
    .single();
  if (error) throw error;
}

export async function getMemberPortalAccount(): Promise<MemberPortalAccount | null> {
  const client = requireSupabase();
  const { data: userResult, error: userError } = await client.auth.getUser();
  if (userError) throw userError;
  const user = userResult.user;
  if (!user) return null;

  const { data: member, error: memberError } = await client
    .from("members")
    .select("id, name, email, plan_id, membership_expires_at")
    .eq("auth_user_id", user.id)
    .maybeSingle();
  if (memberError) throw memberError;
  if (!member) return null;

  const [{ data: plan, error: planError }, { data: profile, error: profileError }] =
    await Promise.all([
      client.from("plans").select("name").eq("id", member.plan_id).maybeSingle(),
      client
        .from("member_profiles")
        .select("username, display_name, bio, avatar_path")
        .eq("member_id", member.id)
        .maybeSingle(),
    ]);
  if (planError) throw planError;
  if (profileError) throw profileError;

  let avatarUrl: string | null = null;
  if (profile?.avatar_path) {
    const { data, error } = await client.storage
      .from("member-media")
      .createSignedUrl(profile.avatar_path, 3600);
    if (error) {
      console.warn("Could not sign member avatar URL:", error.message);
    } else {
      avatarUrl = data.signedUrl;
    }
  }

  return {
    id: member.id,
    name: member.name,
    email: member.email,
    plan: plan?.name ?? "Membership",
    membershipExpiresAt: member.membership_expires_at,
    status: getMembershipStatus(member.membership_expires_at),
    username: profile?.username ?? "",
    displayName: profile?.display_name ?? member.name,
    bio: profile?.bio ?? "",
    avatarUrl,
  };
}

export async function updateMemberProfile(input: {
  memberId: string;
  username: string;
  displayName: string;
  bio: string;
  avatarPath?: string;
}): Promise<void> {
  const update: {
    username: string | null;
    display_name: string;
    bio: string;
    avatar_path?: string;
    updated_at: string;
  } = {
    username: input.username.trim() || null,
    display_name: input.displayName.trim(),
    bio: input.bio.trim(),
    updated_at: new Date().toISOString(),
  };
  if (input.avatarPath !== undefined) update.avatar_path = input.avatarPath;

  const { error } = await requireSupabase()
    .from("member_profiles")
    .update(update)
    .eq("member_id", input.memberId)
    .select("member_id")
    .single();
  if (error) throw error;
}

export async function getCommunityFeed(): Promise<CommunityFeedPost[]> {
  const client = requireSupabase();
  const [
    { data: posts, error: postsError },
    { data: currentMemberId, error: memberIdError },
  ] = await Promise.all([
    client
      .from("community_posts")
      .select("id, author_member_id, media_path, media_type, caption, created_at")
      .order("created_at", { ascending: false })
      .limit(30),
    client.rpc("current_member_id"),
  ]);
  if (postsError) throw postsError;
  if (memberIdError) throw memberIdError;
  if (!posts?.length) return [];

  const postIds = posts.map((post) => post.id);
  const authorIds = [...new Set(posts.map((post) => post.author_member_id))];
  const [
    { data: likes, error: likesError },
    { data: comments, error: commentsError },
  ] = await Promise.all([
    client.from("community_post_likes").select("post_id, member_id").in("post_id", postIds),
    client
      .from("community_comments")
      .select("id, post_id, author_member_id, body, created_at")
      .in("post_id", postIds)
      .order("created_at"),
  ]);
  if (likesError) throw likesError;
  if (commentsError) throw commentsError;

  const participantIds = [
    ...new Set([
      ...authorIds,
      ...(comments ?? []).map((comment) => comment.author_member_id),
    ]),
  ];
  const { data: profiles, error: profilesError } = await client
    .from("member_profiles")
    .select("member_id, username, display_name, avatar_path")
    .in("member_id", participantIds);
  if (profilesError) throw profilesError;
  const safeProfiles = profiles ?? [];
  const profileByMember = new Map(safeProfiles.map((profile) => [profile.member_id, profile]));

  const [mediaResults, avatarResults] = await Promise.all([
    Promise.all(
      posts.map(({ media_path }) =>
        client.storage.from("member-media").createSignedUrl(media_path, 3600),
      ),
    ),
    Promise.all(
      safeProfiles.map((profile) =>
        profile.avatar_path
          ? client.storage.from("member-media").createSignedUrl(profile.avatar_path, 3600)
          : Promise.resolve({ data: null, error: null }),
      ),
    ),
  ]);
  const mediaUrls = new Map(
    posts.map((post, index) => {
      const res = mediaResults[index];
      if (res?.error) {
        console.warn("Could not sign community post media URL:", res.error.message);
      }
      return [post.id, res?.error ? "" : (res?.data?.signedUrl ?? "")];
    }),
  );
  const avatarUrls = new Map(
    safeProfiles.map((profile, index) => {
      const res = avatarResults[index];
      if (res?.error) {
        console.warn("Could not sign profile avatar URL:", res.error.message);
      }
      return [profile.member_id, res?.error ? null : (res?.data?.signedUrl ?? null)];
    }),
  );

  const safeLikes = likes ?? [];
  const safeComments = comments ?? [];

  return posts.map((post) => {
    const profile = profileByMember.get(post.author_member_id);
    return {
      id: post.id,
      authorMemberId: post.author_member_id,
      authorName: profile?.display_name || "Member",
      authorUsername: profile?.username ? `@${profile.username}` : "",
      authorAvatarUrl: avatarUrls.get(post.author_member_id) ?? null,
      mediaUrl: mediaUrls.get(post.id) ?? "",
      mediaType: post.media_type,
      caption: post.caption,
      createdAt: post.created_at,
      likeCount: safeLikes.filter((like) => like.post_id === post.id).length,
      likedByMe: safeLikes.some(
        (like) => like.post_id === post.id && like.member_id === currentMemberId,
      ),
      comments: safeComments
        .filter((comment) => comment.post_id === post.id)
        .map((comment) => ({
          id: comment.id,
          authorName: profileByMember.get(comment.author_member_id)?.display_name ?? "Member",
          body: comment.body,
          createdAt: comment.created_at,
        })),
    };
  });
}

export async function uploadMemberMedia(input: {
  uri: string;
  userId: string;
  folder: "avatars" | "posts";
  contentType: string;
}): Promise<string> {
  let fileBody: ArrayBuffer | ArrayBufferView | Blob;
  let fileSize: number;
  if (Platform.OS === "web") {
    const response = await fetch(input.uri);
    if (!response.ok) throw new Error("Could not read the selected media file.");
    const blob = await response.blob();
    fileBody = blob;
    fileSize = blob.size;
  } else {
    const localFile = new File(input.uri);
    fileSize = localFile.size;
    if (fileSize > 50 * 1024 * 1024) {
      throw new Error("Choose a media file smaller than 50 MB.");
    }
    try {
      const bytes = await localFile.bytes();
      fileBody = bytes;
      fileSize = bytes.byteLength;
    } catch {
      throw new Error("Could not read the selected media file. Choose a local copy and try again.");
    }
  }
  if (!fileSize) throw new Error("The selected media file is empty.");
  if (fileSize > 50 * 1024 * 1024) {
    throw new Error("Choose a media file smaller than 50 MB.");
  }
  const normalizedMime = input.contentType
    .split(";")[0]
    .trim()
    .toLowerCase()
    .replace("image/jpg", "image/jpeg");
  const extensionMap: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/heic": "heic",
    "image/heif": "heif",
    "video/mp4": "mp4",
    "video/quicktime": "mov",
  };
  const extension = extensionMap[normalizedMime] ?? (normalizedMime.split("/")[1] || "bin");
  const path = `${input.userId}/${input.folder}/${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;
  const { error } = await requireSupabase()
    .storage.from("member-media")
    .upload(path, fileBody, { contentType: normalizedMime, upsert: false });
  if (error) throw error;
  return path;
}

export async function createCommunityPost(input: {
  mediaPath: string;
  mediaType: "image" | "video";
  caption: string;
  authorMemberId: string;
}): Promise<void> {
  const { error } = await requireSupabase().from("community_posts").insert({
    author_member_id: input.authorMemberId,
    media_path: input.mediaPath,
    media_type: input.mediaType,
    caption: input.caption.trim(),
  });
  if (error) throw error;
}

export async function deleteCommunityPost(postId: string): Promise<void> {
  const client = requireSupabase();
  const { data: post, error: postError } = await client
    .from("community_posts")
    .select("media_path")
    .eq("id", postId)
    .single();
  if (postError) throw postError;

  const { error: deleteError } = await client
    .from("community_posts")
    .delete()
    .eq("id", postId);
  if (deleteError) throw deleteError;

  const { error: mediaError } = await client.storage
    .from("member-media")
    .remove([post.media_path]);
  if (mediaError) throw mediaError;
}

export async function toggleCommunityLike(input: {
  postId: string;
  memberId: string;
  liked: boolean;
}): Promise<void> {
  const client = requireSupabase();
  const result = input.liked
    ? await client
        .from("community_post_likes")
        .delete()
        .eq("post_id", input.postId)
        .eq("member_id", input.memberId)
    : await client.from("community_post_likes").insert({
        post_id: input.postId,
        member_id: input.memberId,
      });
  if (result.error) throw result.error;
}

export async function addCommunityComment(input: {
  postId: string;
  authorMemberId: string;
  body: string;
}): Promise<void> {
  const { error } = await requireSupabase().from("community_comments").insert({
    post_id: input.postId,
    author_member_id: input.authorMemberId,
    body: input.body.trim(),
  });
  if (error) throw error;
}

export async function blockCommunityMember(memberId: string): Promise<void> {
  const client = requireSupabase();
  const { data: currentMemberId, error: memberError } = await client.rpc("current_member_id");
  if (memberError) throw memberError;
  if (typeof currentMemberId !== "string") throw new Error("Complete member verification before blocking.");
  const { error } = await client.from("community_blocks").insert({
    blocker_member_id: currentMemberId,
    blocked_member_id: memberId,
  });
  if (error && error.code !== "23505") throw error;
}

export async function unblockCommunityMember(memberId: string): Promise<void> {
  const client = requireSupabase();
  const { data: currentMemberId, error: memberError } = await client.rpc("current_member_id");
  if (memberError) throw memberError;
  const { error } = await client
    .from("community_blocks")
    .delete()
    .eq("blocker_member_id", currentMemberId)
    .eq("blocked_member_id", memberId);
  if (error) throw error;
}

export async function getMyBlockedCommunityMembers(): Promise<Array<{
  memberId: string;
  name: string;
}>> {
  const client = requireSupabase();
  const { data: blocks, error: blocksError } = await client
    .from("community_blocks")
    .select("blocked_member_id")
    .order("created_at", { ascending: false });
  if (blocksError) throw blocksError;
  if (!blocks.length) return [];

  const memberIds = blocks.map((block) => block.blocked_member_id);
  const { data: profiles, error: profilesError } = await client
    .from("member_profiles")
    .select("member_id, display_name")
    .in("member_id", memberIds);
  if (profilesError) throw profilesError;
  const profileNames = new Map(profiles.map((profile) => [profile.member_id, profile.display_name]));
  return memberIds.map((memberId) => ({
    memberId,
    name: profileNames.get(memberId) ?? "Member",
  }));
}

export async function reportCommunityPost(input: {
  postId: string;
  reason: CommunityReport["reason"];
  details: string;
}): Promise<void> {
  const client = requireSupabase();
  const { data: memberId, error: memberError } = await client.rpc("current_member_id");
  if (memberError) throw memberError;
  if (typeof memberId !== "string") throw new Error("Complete member verification before reporting.");
  const { error } = await client.from("community_reports").insert({
    reporter_member_id: memberId,
    post_id: input.postId,
    reason: input.reason,
    details: input.details.trim(),
  });
  if (error) throw error;
}

export async function getCommunityReports(): Promise<CommunityReport[]> {
  const client = requireSupabase();
  const { data: reports, error: reportsError } = await client
    .from("community_reports")
    .select("id, post_id, reporter_member_id, reason, details, status, created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  if (reportsError) throw reportsError;
  if (!reports.length) return [];

  const postIds = [...new Set(reports.flatMap((report) => report.post_id ? [report.post_id] : []))];
  const memberIds = [...new Set(reports.map((report) => report.reporter_member_id))];
  const [postsResult, membersResult, profilesResult] = await Promise.all([
    postIds.length
      ? client.from("community_posts").select("id, author_member_id, caption").in("id", postIds)
      : Promise.resolve({ data: [], error: null }),
    client.from("members").select("id, name").in("id", memberIds),
    client.from("member_profiles").select("member_id, display_name").in("member_id", memberIds),
  ]);
  if (postsResult.error) throw postsResult.error;
  if (membersResult.error) throw membersResult.error;
  if (profilesResult.error) throw profilesResult.error;

  const postById = new Map((postsResult.data ?? []).map((post) => [post.id, post]));
  const memberName = new Map((membersResult.data ?? []).map((member) => [member.id, member.name]));
  const profileName = new Map(
    (profilesResult.data ?? []).map((profile) => [profile.member_id, profile.display_name]),
  );
  const authorIds = [...new Set(
    [...postById.values()].map((post) => post.author_member_id),
  )];
  const { data: authors, error: authorsError } = authorIds.length
    ? await client.from("member_profiles").select("member_id, display_name").in("member_id", authorIds)
    : { data: [], error: null };
  if (authorsError) throw authorsError;
  const authorNames = new Map(
    (authors ?? []).map((profile) => [profile.member_id, profile.display_name]),
  );

  return reports.map((report) => {
    const post = report.post_id ? postById.get(report.post_id) : undefined;
    return {
      id: report.id,
      postId: report.post_id,
      reporterName: profileName.get(report.reporter_member_id)
        ?? memberName.get(report.reporter_member_id)
        ?? "Member",
      authorName: post
        ? authorNames.get(post.author_member_id)
          ?? memberName.get(post.author_member_id)
          ?? "Member"
        : "Post removed",
      caption: post?.caption ?? "",
      reason: report.reason,
      details: report.details,
      status: report.status,
      createdAt: report.created_at,
    };
  });
}

export async function updateCommunityReportStatus(
  reportId: string,
  status: CommunityReport["status"],
): Promise<void> {
  const { error } = await requireSupabase()
    .from("community_reports")
    .update({ status })
    .eq("id", reportId);
  if (error) throw error;
}

export async function createMembershipCheckout(input: {
  planTermId: string;
  autoRenew: boolean;
}): Promise<{ orderId: string; checkoutUrl: string }> {
  const { data, error } = await requireSupabase().functions.invoke("create-membership-checkout", {
    body: input,
  });
  if (error) throw error;
  if (
    typeof data?.orderId !== "string" ||
    typeof data?.checkoutUrl !== "string"
  ) {
    throw new Error("The checkout service returned an invalid response.");
  }
  return data;
}

export async function deleteMemberAccount(): Promise<void> {
  const { data, error } = await requireSupabase().functions.invoke("delete-member-account", {
    body: {},
  });
  if (error) await throwFunctionInvocationError(error);
  if (data?.deleted !== true) throw new Error("Account deletion could not be confirmed.");
}

export async function getMembershipOrderStatus(orderId: string): Promise<string> {
  const { data, error } = await requireSupabase()
    .from("membership_orders")
    .select("status")
    .eq("id", orderId)
    .single();
  if (error) throw error;
  return data.status;
}

export async function getMyMembershipOrders(): Promise<MembershipOrderSummary[]> {
  const { data, error } = await requireSupabase()
    .from("membership_orders")
    .select("id, status, auto_renew, auto_renew_status, created_at")
    .order("created_at", { ascending: false })
    .limit(10);
  if (error) throw error;
  return data.map((order) => ({
    id: order.id,
    status: order.status,
    autoRenew: order.auto_renew,
    autoRenewStatus: order.auto_renew_status,
    createdAt: order.created_at,
  }));
}

export async function cancelMembershipAutoPay(orderId: string): Promise<{ cancelAtCycleEnd: boolean }> {
  const { data, error } = await requireSupabase().functions.invoke("cancel-membership-autopay", {
    body: { orderId },
  });
  if (error) throw error;
  if (typeof data?.cancelAtCycleEnd !== "boolean") {
    throw new Error("Auto-pay cancellation returned an invalid response.");
  }
  return { cancelAtCycleEnd: data.cancelAtCycleEnd };
}

export async function getMemberVisitHistory(memberId: string): Promise<{
  visits: MemberVisit[];
  totalVisits: number;
}> {
  const client = requireSupabase();
  const [visitResult, countResult] = await Promise.all([
    client
      .from("check_ins")
      .select("id, checked_in_at")
      .eq("member_id", memberId)
      .order("checked_in_at", { ascending: false })
      .limit(366),
    client
      .from("check_ins")
      .select("id", { count: "exact", head: true })
      .eq("member_id", memberId),
  ]);
  if (visitResult.error) throw visitResult.error;
  if (countResult.error) throw countResult.error;
  return {
    visits: visitResult.data.map((visit) => ({
      id: visit.id,
      checkedInAt: visit.checked_in_at,
    })),
    totalVisits: countResult.count ?? 0,
  };
}

export async function getMyPaymentReceipts(): Promise<MemberPaymentReceipt[]> {
  const client = requireSupabase();
  const { data: payments, error: paymentError } = await client
    .from("membership_payments")
    .select("id, membership_order_id, razorpay_payment_id, amount_paise, paid_at")
    .order("paid_at", { ascending: false });
  if (paymentError) throw paymentError;
  if (!payments.length) return [];

  const orderIds = [...new Set(payments.map((payment) => payment.membership_order_id))];
  const { data: orders, error: ordersError } = await client
    .from("membership_orders")
    .select("id, plan_term_id")
    .in("id", orderIds);
  if (ordersError) throw ordersError;

  const termIds = [...new Set(orders.map((order) => order.plan_term_id))];
  const { data: terms, error: termsError } = await client
    .from("plan_terms")
    .select("id, plan_id, duration_months")
    .in("id", termIds);
  if (termsError) throw termsError;

  const planIds = [...new Set(terms.map((term) => term.plan_id))];
  const { data: plans, error: plansError } = await client
    .from("plans")
    .select("id, name")
    .in("id", planIds);
  if (plansError) throw plansError;

  const orderById = new Map(orders.map((order) => [order.id, order]));
  const termById = new Map(terms.map((term) => [term.id, term]));
  const planById = new Map(plans.map((plan) => [plan.id, plan]));
  return payments.flatMap((payment) => {
    const order = orderById.get(payment.membership_order_id);
    const term = order ? termById.get(order.plan_term_id) : undefined;
    const plan = term ? planById.get(term.plan_id) : undefined;
    if (!order || !term || !plan) return [];
    return [{
      id: payment.id,
      orderId: order.id,
      paymentId: payment.razorpay_payment_id,
      amountPaise: payment.amount_paise,
      paidAt: payment.paid_at,
      planName: plan.name,
      durationMonths: term.duration_months,
    }];
  });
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

export async function createCheckIn(
  memberId: string,
  idempotencyKey = randomUUID(),
  checkedInAt = new Date().toISOString(),
): Promise<string> {
  const { data, error } = await requireSupabase().rpc("record_check_in", {
    p_member_id: memberId,
    p_idempotency_key: idempotencyKey,
    p_checked_in_at: checkedInAt,
  });
  if (error) throw error;
  invalidateMembersCache();
  invalidateCheckInsCaches();
  if (typeof data !== "string") throw new Error("The check-in service returned an invalid result.");
  return data;
}

async function throwFunctionInvocationError(error: {
  message: string;
  context?: unknown;
}): Promise<never> {
  const response = error.context instanceof Response ? error.context : null;
  if (response) {
    let payload: unknown = null;
    try {
      payload = await response.clone().json();
    } catch {
      // Fall through to the SDK error when the response body is not JSON.
    }
    if (
      payload &&
      typeof payload === "object" &&
      "error" in payload &&
      typeof payload.error === "string"
    ) {
      throw new Error(payload.error);
    }
  }
  throw new Error(error.message);
}

export async function createMemberCheckInCode(): Promise<{
  code: string;
  expiresAt: string;
}> {
  const { data, error } = await requireSupabase().functions.invoke("issue-member-checkin-code");
  if (error) await throwFunctionInvocationError(error);
  if (
    !data ||
    typeof data.code !== "string" ||
    typeof data.expiresAt !== "string"
  ) {
    throw new Error("The check-in service returned an invalid code.");
  }
  return { code: data.code, expiresAt: data.expiresAt };
}

export async function redeemMemberCheckInCode(code: string): Promise<{
  memberId: string;
  checkInId: string;
  memberName: string;
  checkedInAt: string;
}> {
  const { data, error } = await requireSupabase().functions.invoke(
    "redeem-member-checkin-code",
    { body: { code } },
  );
  if (error) await throwFunctionInvocationError(error);
  if (
    !data ||
    typeof data.memberId !== "string" ||
    typeof data.checkInId !== "string" ||
    typeof data.memberName !== "string" ||
    typeof data.checkedInAt !== "string"
  ) {
    throw new Error("The check-in service returned an invalid result.");
  }
  invalidateMembersCache();
  invalidateCheckInsCaches();
  return {
    memberId: data.memberId,
    checkInId: data.checkInId,
    memberName: data.memberName,
    checkedInAt: data.checkedInAt,
  };
}
