import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { Redirect, useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import { Alert, Image, Platform, StyleSheet, View } from "react-native";
import { ActivityIndicator, Avatar, Text, TextInput } from "react-native-paper";
import { VideoView, useVideoPlayer } from "expo-video";
import {
  addCommunityComment,
  CommunityFeedPost,
  blockCommunityMember,
  createCommunityPost,
  deleteCommunityPost,
  getCommunityFeed,
  getMyBlockedCommunityMembers,
  getMemberPortalAccount,
  MemberPortalAccount,
  reportCommunityPost,
  toggleCommunityLike,
  unblockCommunityMember,
  uploadMemberMedia,
} from "../../src/backend";
import { useAuth } from "../../src/auth";
import { AppleBentoCard } from "../../src/apple-ui";
import { Panel } from "../../src/components";
import { HairlineFigure } from "../../src/hairline";
import { LiquidGlassButton, LiquidGlassIconButton } from "../../src/liquid-glass";
import { MemberAppShell } from "../../src/member-shell";
import { AppleScrollReveal, motionDuration, MotionFadeSlide, MotionSpringPress } from "../../src/motion";
import { CommunitySkeleton } from "../../src/skeleton";
import { hapticLike } from "../../src/haptics";
import { requireSupabase } from "../../src/supabase";
import { fontFamilies, Palette, radius, withAlpha } from "../../src/theme";
import { useAppTheme } from "../../src/theme-context";

type SelectedMedia = {
  uri: string;
  type: "image" | "video";
  mimeType: string;
  fileSize?: number;
};

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "video/mp4",
  "video/quicktime",
]);

function resolvePickedMimeType(asset: ImagePicker.ImagePickerAsset, mediaType: "image" | "video") {
  let raw = asset.mimeType?.split(";")[0]?.trim().toLowerCase() ?? "";
  if (!raw && asset.uri.startsWith("data:")) {
    const match = /^data:([^;,]+)/i.exec(asset.uri);
    raw = match?.[1]?.trim().toLowerCase() ?? "";
  }
  if (raw === "image/jpg") raw = "image/jpeg";
  if (!raw) return mediaType === "video" ? "video/mp4" : "image/jpeg";
  return raw;
}

function FeedVideo({ uri, style }: { uri: string; style: object }) {
  const player = useVideoPlayer(uri, (videoPlayer) => {
    videoPlayer.loop = false;
  });
  return <VideoView player={player} style={style} contentFit="cover" nativeControls />;
}

export default function MemberCommunityScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const inputTheme = useMemo(
    () => ({ colors: { background: colors.surfaceContainerLowest } }),
    [colors.surfaceContainerLowest],
  );
  const { session, isAdmin, memberId, loading: authLoading } = useAuth();
  const [account, setAccount] = useState<MemberPortalAccount | null>(null);
  const [posts, setPosts] = useState<CommunityFeedPost[]>([]);
  const [blockedMembers, setBlockedMembers] = useState<Array<{ memberId: string; name: string }>>([]);
  const [selectedMedia, setSelectedMedia] = useState<SelectedMedia | null>(null);
  const [caption, setCaption] = useState("");
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [posting, setPosting] = useState(false);
  const [busyPostId, setBusyPostId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const hasLoadedRef = useRef(false);

  const refresh = useCallback(async (silent = false) => {
    if (!session) return;
    setError(null);
    if (!silent && !hasLoadedRef.current) setLoading(true);
    else if (!silent) setRefreshing(true);

    try {
      const nextAccount = await getMemberPortalAccount();
      setAccount(nextAccount);
      if (nextAccount && nextAccount.status !== "Expired") {
        const [nextPosts, nextBlockedMembers] = await Promise.all([
          getCommunityFeed(),
          getMyBlockedCommunityMembers(),
        ]);
        setPosts(nextPosts);
        setBlockedMembers(nextBlockedMembers);
      } else {
        setPosts([]);
        setBlockedMembers([]);
      }
      hasLoadedRef.current = true;
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load the community feed.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [session]);

  useFocusEffect(useCallback(() => {
    void refresh(hasLoadedRef.current);
  }, [refresh]));

  if (!authLoading && isAdmin) return <Redirect href="/(tabs)" />;
  if (!authLoading && !session) return <Redirect href="/customer/login" />;

  const activeMembership = Boolean(account && account.status !== "Expired");
  const currentMemberId = account?.id ?? memberId;

  const chooseMedia = async () => {
    setError(null);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setError("Allow photo library access to choose a workout photo or video.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images", "videos"],
        quality: 0.85,
        videoMaxDuration: 120,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset) return;
      if (asset.fileSize && asset.fileSize > 50 * 1024 * 1024) {
        setError("Choose a media file smaller than 50 MB.");
        return;
      }
      const type = asset.type === "video" || asset.mimeType?.startsWith("video/")
        ? "video"
        : "image";
      const mimeType = resolvePickedMimeType(asset, type);
      if (!ALLOWED_MIME_TYPES.has(mimeType)) {
        setError("Use JPEG, PNG, WebP, HEIC, MP4, or QuickTime media.");
        return;
      }
      setSelectedMedia({
        uri: asset.uri,
        type,
        mimeType,
        fileSize: asset.fileSize,
      });
    } catch (pickError) {
      setError(pickError instanceof Error ? pickError.message : "Could not select media.");
    }
  };

  const publishPost = async () => {
    setError(null);
    setNotice(null);
    if (!session || !currentMemberId) {
      setError("Complete email and phone verification before posting.");
      return;
    }
    if (!selectedMedia) {
      setError("Choose a workout photo or video first.");
      return;
    }
    setPosting(true);
    let uploadedPath: string | null = null;
    try {
      uploadedPath = await uploadMemberMedia({
        uri: selectedMedia.uri,
        userId: session.user.id,
        folder: "posts",
        contentType: selectedMedia.mimeType,
      });
      await createCommunityPost({
        mediaPath: uploadedPath,
        mediaType: selectedMedia.type,
        caption,
        authorMemberId: currentMemberId,
      });
      setCaption("");
      setSelectedMedia(null);
      setNotice("Your workout has been shared.");
      await refresh(true);
    } catch (postError) {
      const message = postError instanceof Error ? postError.message : "Could not publish the post.";
      if (uploadedPath) {
        const { error: cleanupError } = await requireSupabase()
          .storage.from("member-media")
          .remove([uploadedPath]);
        if (cleanupError) {
          setError(`${message} Media cleanup failed: ${cleanupError.message}`);
        } else {
          setError(message);
        }
      } else {
        setError(message);
      }
    } finally {
      setPosting(false);
    }
  };

  const toggleLike = async (post: CommunityFeedPost) => {
    if (!currentMemberId || busyPostId === post.id) return;
    setError(null);
    const nextLiked = !post.likedByMe;
    const prevPosts = posts;
    setPosts((current) =>
      current.map((item) =>
        item.id === post.id
          ? {
              ...item,
              likedByMe: nextLiked,
              likeCount: Math.max(0, item.likeCount + (nextLiked ? 1 : -1)),
            }
          : item,
      ),
    );
    try {
      await toggleCommunityLike({
        postId: post.id,
        memberId: currentMemberId,
        liked: post.likedByMe,
      });
      if (nextLiked) hapticLike();
    } catch (likeError) {
      setPosts(prevPosts);
      setError(likeError instanceof Error ? likeError.message : "Could not update your like.");
    }
  };

  const submitComment = async (postId: string) => {
    if (!currentMemberId) return;
    const body = commentDrafts[postId]?.trim() ?? "";
    if (!body) return;
    setBusyPostId(postId);
    setError(null);
    try {
      await addCommunityComment({ postId, authorMemberId: currentMemberId, body });
      setCommentDrafts((current) => ({ ...current, [postId]: "" }));
      await refresh(true);
    } catch (commentError) {
      setError(commentError instanceof Error ? commentError.message : "Could not add your comment.");
    } finally {
      setBusyPostId(null);
    }
  };

  const removePost = (post: CommunityFeedPost) => {
    const runDelete = async () => {
      setBusyPostId(post.id);
      setError(null);
      try {
        await deleteCommunityPost(post.id);
        setPosts((current) => current.filter((item) => item.id !== post.id));
      } catch (deleteError) {
        setError(deleteError instanceof Error ? deleteError.message : "Could not delete the post.");
      } finally {
        setBusyPostId(null);
      }
    };

    if (Platform.OS === "web") {
      if (window.confirm("Delete this workout post?")) void runDelete();
      return;
    }

    Alert.alert("Delete post", "Delete this workout post?", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => void runDelete() },
    ]);
  };

  const submitPostReport = async (
    post: CommunityFeedPost,
    reason: "spam" | "harassment" | "inappropriate" | "other",
  ) => {
    setError(null);
    try {
      await reportCommunityPost({ postId: post.id, reason, details: "" });
      setNotice("Thanks. Your report was sent to gym staff.");
    } catch (reportError) {
      setError(
        reportError && typeof reportError === "object" && "code" in reportError && reportError.code === "23505"
          ? "You have already reported this post."
          : reportError instanceof Error
            ? reportError.message
            : "Could not report this post.",
      );
    }
  };

  const requestPostReport = (post: CommunityFeedPost) => {
    const reasons = ["spam", "harassment", "inappropriate", "other"] as const;
    if (Platform.OS === "web") {
      const selected = window.prompt("Choose a report reason: spam, harassment, inappropriate, or other", "other");
      if (selected && reasons.includes(selected.trim().toLowerCase() as typeof reasons[number])) {
        void submitPostReport(post, selected.trim().toLowerCase() as typeof reasons[number]);
      }
      return;
    }
    Alert.alert("Report this post", "Choose the reason that best describes the issue.", [
      { text: "Spam", onPress: () => void submitPostReport(post, "spam") },
      { text: "Harassment", onPress: () => void submitPostReport(post, "harassment") },
      { text: "Inappropriate", onPress: () => void submitPostReport(post, "inappropriate") },
      { text: "Other", onPress: () => void submitPostReport(post, "other") },
      { text: "Cancel", style: "cancel" },
    ]);
  };

  const requestPostBlock = (post: CommunityFeedPost) => {
    const runBlock = async () => {
      setError(null);
      try {
        await blockCommunityMember(post.authorMemberId);
        setNotice(`${post.authorName} is blocked. Their posts and comments are hidden from you.`);
        await refresh(true);
      } catch (blockError) {
        setError(blockError instanceof Error ? blockError.message : "Could not block this member.");
      }
    };
    if (Platform.OS === "web") {
      if (window.confirm(`Block ${post.authorName}? Their content will be hidden from your community feed.`)) {
        void runBlock();
      }
      return;
    }
    Alert.alert("Block member?", `${post.authorName}'s posts and comments will be hidden from your feed.`, [
      { text: "Cancel", style: "cancel" },
      { text: "Block", style: "destructive", onPress: () => void runBlock() },
    ]);
  };

  const unblockMember = async (memberId: string) => {
    setError(null);
    try {
      await unblockCommunityMember(memberId);
      await refresh(true);
    } catch (unblockError) {
      setError(unblockError instanceof Error ? unblockError.message : "Could not unblock this member.");
    }
  };

  return (
    <MemberAppShell
      eyebrow="Workouts"
      title="Workout community"
      subtitle="Share training photos, videos, and milestones with active members."
      maxWidth={820}
      action={
        <LiquidGlassIconButton
          icon="refresh"
          size={36}
          iconSize={18}
          accessibilityLabel="Refresh workout community"
          onPress={() => void refresh(false)}
        />
      }
    >
      {loading || authLoading ? (
        <CommunitySkeleton />
      ) : error && !account ? (
        <Panel style={styles.statePanel}>
          <MaterialCommunityIcons name="cloud-alert-outline" size={28} color={colors.error} />
          <Text style={styles.title}>Could not load workout community</Text>
          <Text style={styles.error}>{error}</Text>
          <LiquidGlassButton variant="tinted" onPress={() => void refresh(false)}>Try again</LiquidGlassButton>
        </Panel>
      ) : !activeMembership ? (
        <MotionFadeSlide delay={40} duration={motionDuration.long1} offset={16}>
          <AppleBentoCard style={styles.lockedPanel}>
            <HairlineFigure kind="shield" plateColor={colors.surfaceContainerHigh} height={140} />
            <Text style={styles.title}>Active membership required</Text>
            <Text style={styles.subtitle}>
              Start or renew a membership to post and view workouts in the member feed.
            </Text>
            <LiquidGlassButton variant="primary" onPress={() => router.push("/customer")}>
              View memberships
            </LiquidGlassButton>
          </AppleBentoCard>
        </MotionFadeSlide>
      ) : (
        <>
          <MotionFadeSlide delay={40} duration={motionDuration.long1} offset={14}>
            <AppleBentoCard style={styles.composer}>
              <View style={styles.composerHeader}>
                <View style={styles.composerIcon}>
                  <MaterialCommunityIcons name="image-plus" size={21} color={colors.onPrimaryContainer} />
                </View>
                <View style={styles.composerCopy}>
                  <Text style={styles.title}>Share a workout</Text>
                  <Text style={styles.subtitle}>Visible to active Pulse Club members.</Text>
                </View>
              </View>
              {selectedMedia ? (
                <View style={styles.preview}>
                  {selectedMedia.type === "video" ? (
                    <FeedVideo uri={selectedMedia.uri} style={styles.previewMedia} />
                  ) : (
                    <Image source={{ uri: selectedMedia.uri }} style={styles.previewMedia} resizeMode="cover" />
                  )}
                  <LiquidGlassButton variant="ghost" size="small" onPress={() => setSelectedMedia(null)}>
                    Remove media
                  </LiquidGlassButton>
                </View>
              ) : null}
              <TextInput
                label="Caption"
                value={caption}
                onChangeText={setCaption}
                mode="outlined"
                theme={inputTheme}
                multiline
                maxLength={1000}
                placeholder="What are you working on today?"
                style={styles.captionInput}
                outlineStyle={styles.inputOutline}
              />
              <View style={styles.composerActions}>
                <LiquidGlassButton variant="tinted" icon="image-multiple-outline" onPress={() => void chooseMedia()}>
                  Add photo or video
                </LiquidGlassButton>
                <LiquidGlassButton
                  variant="primary"
                  loading={posting}
                  disabled={posting || !selectedMedia}
                  onPress={() => void publishPost()}
                >
                  Share post
                </LiquidGlassButton>
              </View>
            </AppleBentoCard>
          </MotionFadeSlide>

          {refreshing ? (
            <View style={styles.syncRow}>
              <ActivityIndicator size={14} color={colors.primary} />
              <Text style={styles.subtitle}>Refreshing feed...</Text>
            </View>
          ) : null}
          {notice ? <Text style={styles.success}>{notice}</Text> : null}
          {error ? <Text style={styles.error}>{error}</Text> : null}

          {!posts.length ? (
            <AppleBentoCard style={styles.emptyPanel}>
              <HairlineFigure kind="barbell" plateColor={colors.surfaceContainerHigh} height={150} />
              <Text style={styles.title}>Start the workout feed</Text>
              <Text style={[styles.subtitle, styles.centeredText]}>
                Share the first workout photo or video from your session.
              </Text>
            </AppleBentoCard>
          ) : (
            <View style={styles.feed}>
              {posts.map((post, idx) => (
                <AppleScrollReveal key={post.id} delay={Math.min(idx * 50, 200)} offset={20}>
                  <AppleBentoCard style={styles.post}>
                    <View style={styles.postHeader}>
                      {post.authorAvatarUrl ? (
                        <Image source={{ uri: post.authorAvatarUrl }} style={styles.authorAvatar} />
                      ) : (
                        <Avatar.Text
                          size={40}
                          label={post.authorName.split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase() || "M"}
                          style={{ backgroundColor: withAlpha(colors.onPrimaryContainer, 0.16) }}
                          color={colors.onPrimaryContainer}
                        />
                      )}
                      <View style={styles.authorCopy}>
                        <Text style={styles.authorName}>{post.authorName}</Text>
                        <Text style={styles.subtitle}>
                          {post.authorUsername || new Date(post.createdAt).toLocaleDateString()}
                        </Text>
                      </View>
                      {post.authorMemberId === currentMemberId ? (
                        <LiquidGlassButton
                          size="small"
                          variant="ghost"
                          loading={busyPostId === post.id}
                          onPress={() => removePost(post)}
                        >
                          Delete
                        </LiquidGlassButton>
                      ) : null}
                    </View>
                    {post.authorMemberId !== currentMemberId ? (
                      <View style={styles.safetyActions}>
                        <LiquidGlassButton
                          size="small"
                          variant="ghost"
                          onPress={() => requestPostReport(post)}
                        >
                          Report
                        </LiquidGlassButton>
                        <LiquidGlassButton
                          size="small"
                          variant="ghost"
                          onPress={() => requestPostBlock(post)}
                        >
                          Block member
                        </LiquidGlassButton>
                      </View>
                    ) : null}

                    {post.mediaUrl ? (
                      post.mediaType === "video" ? (
                        <FeedVideo uri={post.mediaUrl} style={styles.postMedia} />
                      ) : (
                        <Image source={{ uri: post.mediaUrl }} style={styles.postMedia} resizeMode="cover" />
                      )
                    ) : (
                      <View style={[styles.postMedia, styles.mediaFallback]}>
                        <MaterialCommunityIcons name="image-off-outline" size={28} color={colors.onSurfaceVariant} />
                        <Text style={styles.subtitle}>Media unavailable</Text>
                      </View>
                    )}

                    {post.caption ? <Text style={styles.caption}>{post.caption}</Text> : null}

                    <View style={styles.postActions}>
                      <MotionSpringPress
                        onPress={() => void toggleLike(post)}
                        accessibilityRole="button"
                        accessibilityLabel={post.likedByMe ? "Unlike workout" : "Like workout"}
                        accessibilityState={{ selected: post.likedByMe, disabled: busyPostId === post.id }}
                      >
                        <View style={styles.likeAction}>
                          <MaterialCommunityIcons
                            name={post.likedByMe ? "heart" : "heart-outline"}
                            size={20}
                            color={post.likedByMe ? colors.error : colors.onSurfaceVariant}
                          />
                          <Text style={styles.actionCount}>{post.likeCount}</Text>
                        </View>
                      </MotionSpringPress>
                      <View style={styles.likeAction}>
                        <MaterialCommunityIcons name="comment-outline" size={19} color={colors.onSurfaceVariant} />
                        <Text style={styles.actionCount}>{post.comments.length}</Text>
                      </View>
                    </View>

                    {post.comments.map((comment) => (
                      <View key={comment.id} style={styles.comment}>
                        <Text style={styles.commentAuthor}>{comment.authorName}</Text>
                        <Text style={styles.commentText}>{comment.body}</Text>
                      </View>
                    ))}

                    <View style={styles.commentInputRow}>
                      <TextInput
                        value={commentDrafts[post.id] ?? ""}
                        onChangeText={(value) => setCommentDrafts((current) => ({ ...current, [post.id]: value }))}
                        onSubmitEditing={() => void submitComment(post.id)}
                        returnKeyType="send"
                        placeholder="Write a comment"
                        mode="outlined"
                        theme={inputTheme}
                        dense
                        maxLength={2000}
                        style={styles.commentInput}
                        outlineStyle={styles.inputOutline}
                      />
                      <LiquidGlassButton
                        size="small"
                        variant="tinted"
                        disabled={!commentDrafts[post.id]?.trim() || busyPostId === post.id}
                        loading={busyPostId === post.id}
                        onPress={() => void submitComment(post.id)}
                      >
                        Send
                      </LiquidGlassButton>
                    </View>
                  </AppleBentoCard>
                </AppleScrollReveal>
              ))}
            </View>
          )}

          {blockedMembers.length ? (
            <AppleBentoCard style={styles.blockedPanel}>
              <Text style={styles.title}>Blocked members</Text>
              {blockedMembers.map((member) => (
                <View key={member.memberId} style={styles.blockedRow}>
                  <Text style={styles.subtitle}>{member.name}</Text>
                  <LiquidGlassButton
                    size="small"
                    variant="tinted"
                    onPress={() => void unblockMember(member.memberId)}
                  >
                    Unblock
                  </LiquidGlassButton>
                </View>
              ))}
            </AppleBentoCard>
          ) : null}
        </>
      )}
    </MemberAppShell>
  );
}

const createStyles = (palette: Palette) => StyleSheet.create({
  composer: { padding: 20, gap: 14 },
  composerHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  composerIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.small,
    backgroundColor: withAlpha(palette.onPrimaryContainer, 0.16),
    alignItems: "center",
    justifyContent: "center",
  },
  composerCopy: { flex: 1 },
  title: { color: palette.onSurface, fontFamily: fontFamilies.bold, fontSize: 18, fontWeight: "700" },
  subtitle: { color: palette.onSurfaceVariant, fontFamily: fontFamilies.regular, fontSize: 13 },
  centeredText: { textAlign: "center", maxWidth: 340 },
  preview: { gap: 10 },
  previewMedia: { width: "100%", height: 260, borderRadius: radius.medium, backgroundColor: palette.surfaceContainer },
  captionInput: { backgroundColor: palette.surfaceContainerLowest, minHeight: 56 },
  inputOutline: { borderRadius: radius.control },
  composerActions: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 10 },
  lockedPanel: { alignItems: "center", gap: 14, padding: 28 },
  statePanel: { padding: 28, alignItems: "center", gap: 12 },
  emptyPanel: { padding: 28, alignItems: "center", gap: 12 },
  syncRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  feed: { gap: 16 },
  post: { overflow: "hidden", padding: 18, gap: 14 },
  postHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  safetyActions: { flexDirection: "row", justifyContent: "flex-end", gap: 4, marginTop: -8 },
  blockedPanel: { padding: 18, gap: 10 },
  blockedRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  authorAvatar: { width: 40, height: 40, borderRadius: radius.pill },
  authorCopy: { flex: 1 },
  authorName: { color: palette.onSurface, fontFamily: fontFamilies.medium, fontSize: 15, fontWeight: "600" },
  postMedia: { width: "100%", height: 340, borderRadius: radius.medium, backgroundColor: palette.surfaceContainer },
  mediaFallback: { alignItems: "center", justifyContent: "center", gap: 8 },
  caption: { color: palette.onSurface, fontFamily: fontFamilies.regular, fontSize: 15, lineHeight: 22 },
  postActions: { flexDirection: "row", alignItems: "center", gap: 20 },
  likeAction: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 4 },
  actionCount: { color: palette.onSurfaceVariant, fontFamily: fontFamilies.medium, fontSize: 13, fontVariant: ["tabular-nums"] },
  comment: { flexDirection: "row", flexWrap: "wrap", gap: 6, paddingHorizontal: 2 },
  commentAuthor: { color: palette.onSurface, fontFamily: fontFamilies.medium, fontSize: 13, fontWeight: "600" },
  commentText: { color: palette.onSurfaceVariant, fontFamily: fontFamilies.regular, fontSize: 13, flexShrink: 1 },
  commentInputRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  commentInput: { flex: 1, backgroundColor: palette.surfaceContainerLowest },
  success: { color: palette.success, fontSize: 13 },
  error: { color: palette.error, fontSize: 13 },
});
