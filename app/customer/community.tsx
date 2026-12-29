import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { Redirect, useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Image, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ActivityIndicator, Avatar, Text, TextInput } from "react-native-paper";
import { VideoView, useVideoPlayer } from "expo-video";
import {
  addCommunityComment,
  CommunityFeedPost,
  createCommunityPost,
  deleteCommunityPost,
  getCommunityFeed,
  getMemberPortalAccount,
  MemberPortalAccount,
  toggleCommunityLike,
  uploadMemberMedia,
} from "../../src/backend";
import { useAuth } from "../../src/auth";
import { PageHeader, Panel } from "../../src/components";
import { LiquidGlassButton } from "../../src/liquid-glass";
import { MotionSpringPress } from "../../src/motion";
import { requireSupabase } from "../../src/supabase";
import { createCommonStyles, Palette, radius, withAlpha } from "../../src/theme";
import { useAppTheme } from "../../src/theme-context";

type SelectedMedia = {
  uri: string;
  type: "image" | "video";
  mimeType: string;
  fileSize?: number;
};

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
  const commonStyles = useMemo(() => createCommonStyles(colors), [colors]);
  const { session, isAdmin, memberId, loading: authLoading } = useAuth();
  const [account, setAccount] = useState<MemberPortalAccount | null>(null);
  const [posts, setPosts] = useState<CommunityFeedPost[]>([]);
  const [selectedMedia, setSelectedMedia] = useState<SelectedMedia | null>(null);
  const [caption, setCaption] = useState("");
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);
  const [busyPostId, setBusyPostId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!session) return;
    setError(null);
    setLoading(true);
    try {
      const nextAccount = await getMemberPortalAccount();
      setAccount(nextAccount);
      setPosts(
        nextAccount && nextAccount.status !== "Expired"
          ? await getCommunityFeed()
          : [],
      );
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load the community feed.");
    } finally {
      setLoading(false);
    }
  }, [session]);

  useFocusEffect(useCallback(() => void refresh(), [refresh]));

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
      const mimeType = asset.mimeType ?? (type === "video" ? "video/mp4" : "image/jpeg");
      if (![
        "image/jpeg",
        "image/png",
        "image/webp",
        "image/heic",
        "image/heif",
        "video/mp4",
        "video/quicktime",
      ].includes(mimeType)) {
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
      setNotice("Your workout has been shared with members.");
      await refresh();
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
    if (!currentMemberId) return;
    setBusyPostId(post.id);
    setError(null);
    try {
      await toggleCommunityLike({
        postId: post.id,
        memberId: currentMemberId,
        liked: post.likedByMe,
      });
      await refresh();
    } catch (likeError) {
      setError(likeError instanceof Error ? likeError.message : "Could not update your like.");
    } finally {
      setBusyPostId(null);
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
      await refresh();
    } catch (commentError) {
      setError(commentError instanceof Error ? commentError.message : "Could not add your comment.");
    } finally {
      setBusyPostId(null);
    }
  };

  const removePost = async (post: CommunityFeedPost) => {
    setBusyPostId(post.id);
    setError(null);
    try {
      await deleteCommunityPost(post.id);
      await refresh();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Could not delete the post.");
    } finally {
      setBusyPostId(null);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <ScrollView contentContainerStyle={[commonStyles.page, commonStyles.pageWide]} keyboardShouldPersistTaps="handled">
        <PageHeader
          eyebrow="Pulse Club members"
          title="Workout community"
          subtitle="Share progress with other active members."
          action={<LiquidGlassButton variant="ghost" onPress={() => router.replace("/customer/portal")}>Back to account</LiquidGlassButton>}
        />

        {!activeMembership ? (
          <Panel style={styles.lockedPanel}>
            <MaterialCommunityIcons name="lock-outline" size={28} color={colors.primary} />
            <Text variant="titleMedium" style={styles.title}>An active membership is required</Text>
            <Text variant="bodyMedium" style={styles.subtitle}>Renew your membership to view and share in the community.</Text>
            <LiquidGlassButton variant="primary" onPress={() => router.push("/customer")}>View memberships</LiquidGlassButton>
          </Panel>
        ) : (
          <>
            <Panel style={styles.composer}>
              <View style={styles.composerHeader}>
                <View style={styles.composerIcon}>
                  <MaterialCommunityIcons name="image-plus" size={21} color={colors.primary} />
                </View>
                <View style={styles.composerCopy}>
                  <Text variant="titleMedium" style={styles.title}>Share a workout</Text>
                  <Text variant="bodySmall" style={styles.subtitle}>Visible to active Pulse Club members.</Text>
                </View>
              </View>
              {selectedMedia ? (
                <View style={styles.preview}>
                  {selectedMedia.type === "video" ? (
                    <FeedVideo uri={selectedMedia.uri} style={styles.previewMedia} />
                  ) : (
                    <Image source={{ uri: selectedMedia.uri }} style={styles.previewMedia} />
                  )}
                  <LiquidGlassButton variant="ghost" onPress={() => setSelectedMedia(null)}>Remove media</LiquidGlassButton>
                </View>
              ) : null}
              <TextInput
                label="Caption"
                value={caption}
                onChangeText={setCaption}
                mode="outlined"
                multiline
                maxLength={1000}
                placeholder="What are you working on?"
                style={styles.captionInput}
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
            </Panel>

            {notice ? <Text variant="bodySmall" style={styles.success}>{notice}</Text> : null}
            {error ? <Text variant="bodySmall" style={styles.error}>{error}</Text> : null}
            {loading ? (
              <Panel style={styles.statePanel}><ActivityIndicator color={colors.primary} /></Panel>
            ) : !posts.length ? (
              <Panel style={styles.emptyPanel}>
                <MaterialCommunityIcons name="camera-outline" size={30} color={colors.primary} />
                <Text variant="titleMedium" style={styles.title}>Start the community feed</Text>
                <Text variant="bodyMedium" style={styles.subtitle}>Share the first workout photo or video.</Text>
              </Panel>
            ) : (
              <View style={styles.feed}>
                {posts.map((post) => (
                  <Panel key={post.id} style={styles.post}>
                    <View style={styles.postHeader}>
                      {post.authorAvatarUrl ? (
                        <Image source={{ uri: post.authorAvatarUrl }} style={styles.authorAvatar} />
                      ) : (
                        <Avatar.Text
                          size={42}
                          label={post.authorName.split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase()}
                          style={{ backgroundColor: withAlpha(colors.primary, 0.12) }}
                          color={colors.primary}
                        />
                      )}
                      <View style={styles.authorCopy}>
                        <Text variant="titleSmall" style={styles.title}>{post.authorName}</Text>
                        <Text variant="bodySmall" style={styles.subtitle}>
                          {post.authorUsername || new Date(post.createdAt).toLocaleDateString()}
                        </Text>
                      </View>
                      {post.authorMemberId === currentMemberId ? (
                        <LiquidGlassButton
                          size="small"
                          variant="ghost"
                          loading={busyPostId === post.id}
                          onPress={() => void removePost(post)}
                        >
                          Delete
                        </LiquidGlassButton>
                      ) : null}
                    </View>
                    {post.mediaType === "video" ? (
                      <FeedVideo uri={post.mediaUrl} style={styles.postMedia} />
                    ) : (
                      <Image source={{ uri: post.mediaUrl }} style={styles.postMedia} resizeMode="cover" />
                    )}
                    {post.caption ? <Text variant="bodyMedium" style={styles.caption}>{post.caption}</Text> : null}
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
                            size={21}
                            color={post.likedByMe ? colors.error : colors.onSurfaceVariant}
                          />
                          <Text variant="labelLarge" style={styles.subtitle}>{post.likeCount}</Text>
                        </View>
                      </MotionSpringPress>
                      <View style={styles.likeAction}>
                        <MaterialCommunityIcons name="comment-outline" size={20} color={colors.onSurfaceVariant} />
                        <Text variant="labelLarge" style={styles.subtitle}>{post.comments.length}</Text>
                      </View>
                    </View>
                    {post.comments.map((comment) => (
                      <View key={comment.id} style={styles.comment}>
                        <Text variant="labelMedium" style={styles.commentAuthor}>{comment.authorName}</Text>
                        <Text variant="bodySmall" style={styles.commentText}>{comment.body}</Text>
                      </View>
                    ))}
                    <View style={styles.commentInputRow}>
                      <TextInput
                        value={commentDrafts[post.id] ?? ""}
                        onChangeText={(value) => setCommentDrafts((current) => ({ ...current, [post.id]: value }))}
                        placeholder="Write a comment"
                        mode="outlined"
                        dense
                        maxLength={2000}
                        style={styles.commentInput}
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
                  </Panel>
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (palette: Palette) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: "transparent" },
  composer: { padding: 20, gap: 14, marginBottom: 20 },
  composerHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  composerIcon: { width: 42, height: 42, borderRadius: radius.medium, backgroundColor: withAlpha(palette.primary, 0.1), alignItems: "center", justifyContent: "center" },
  composerCopy: { flex: 1 },
  title: { color: palette.onSurface, fontWeight: "700" },
  subtitle: { color: palette.onSurfaceVariant },
  preview: { gap: 10 },
  previewMedia: { width: "100%", height: 260, borderRadius: radius.medium },
  captionInput: { backgroundColor: palette.surfaceContainerLowest, minHeight: 56 },
  composerActions: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 10 },
  lockedPanel: { alignItems: "flex-start", gap: 14, padding: 24 },
  statePanel: { padding: 24, alignItems: "center" },
  emptyPanel: { padding: 32, alignItems: "center", gap: 12 },
  feed: { gap: 18 },
  post: { overflow: "hidden", padding: 18, gap: 14 },
  postHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  authorAvatar: { width: 42, height: 42, borderRadius: radius.pill },
  authorCopy: { flex: 1 },
  postMedia: { width: "100%", height: 340, borderRadius: radius.medium, backgroundColor: palette.surfaceContainer },
  caption: { color: palette.onSurface, lineHeight: 22 },
  postActions: { flexDirection: "row", alignItems: "center", gap: 20 },
  likeAction: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 4 },
  comment: { flexDirection: "row", flexWrap: "wrap", gap: 6, paddingHorizontal: 2 },
  commentAuthor: { color: palette.onSurface },
  commentText: { color: palette.onSurfaceVariant, flexShrink: 1 },
  commentInputRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  commentInput: { flex: 1, backgroundColor: palette.surfaceContainerLowest },
  success: { color: palette.success, marginBottom: 12 },
  error: { color: palette.error, marginBottom: 12 },
});
