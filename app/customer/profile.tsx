import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { Redirect, useRouter } from "expo-router";
import * as Sentry from "@sentry/react-native";
import { useEffect, useMemo, useState } from "react";
import { Alert, Image, Platform, StyleSheet, View } from "react-native";
import { Avatar, Text, TextInput } from "react-native-paper";
import {
  getMemberPortalAccount,
  MemberPortalAccount,
  deleteMemberAccount,
  updateMemberProfile,
  uploadMemberMedia,
} from "../../src/backend";
import { useAuth } from "../../src/auth";
import { AppleBentoCard } from "../../src/apple-ui";
import { LiquidGlassButton, LiquidGlassSurface } from "../../src/liquid-glass";
import { MemberAppShell } from "../../src/member-shell";
import { motionDuration, MotionFadeSlide } from "../../src/motion";
import { ProfileSkeleton } from "../../src/skeleton";
import { fontFamilies, Palette, radius, withAlpha } from "../../src/theme";
import { useAppTheme } from "../../src/theme-context";

export default function CustomerProfileScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const inputTheme = useMemo(
    () => ({ colors: { background: colors.surfaceContainerLowest } }),
    [colors.surfaceContainerLowest],
  );
  const { session, isAdmin, loading: authLoading, signOut } = useAuth();
  const [account, setAccount] = useState<MemberPortalAccount | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [avatarPath, setAvatarPath] = useState<string | undefined>();
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!session || (!authLoading && isAdmin)) return;
    let active = true;
    void getMemberPortalAccount().then((nextAccount) => {
      if (!active) return;
      setAccount(nextAccount);
      setDisplayName(nextAccount?.displayName ?? "");
      setUsername(nextAccount?.username ?? "");
      setBio(nextAccount?.bio ?? "");
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof Error ? loadError.message : "Could not load your profile.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [authLoading, isAdmin, session]);

  if (!authLoading && isAdmin) return <Redirect href="/(tabs)" />;
  if (!authLoading && !session) return <Redirect href="/customer/login" />;

  const chooseAvatar = async () => {
    setError(null);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setError("Allow photo library access to choose a profile picture.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset) return;
      if (asset.fileSize && asset.fileSize > 50 * 1024 * 1024) {
        setError("Choose an image smaller than 50 MB.");
        return;
      }
      const rawMime = (asset.mimeType ?? "image/jpeg").split(";")[0].trim().toLowerCase().replace("image/jpg", "image/jpeg");
      const path = await uploadMemberMedia({
        uri: asset.uri,
        userId: session!.user.id,
        folder: "avatars",
        contentType: rawMime,
      });
      setAvatarPath(path);
      setAvatarPreview(asset.uri);
    } catch (pickError) {
      setError(pickError instanceof Error ? pickError.message : "Could not select the profile picture.");
    }
  };

  const save = async () => {
    setError(null);
    setNotice(null);
    if (!account) {
      setError("Complete a membership purchase before editing your member profile.");
      return;
    }
    if (!displayName.trim()) {
      setError("Enter your display name.");
      return;
    }
    if (username.trim() && !/^[a-zA-Z0-9_]{3,24}$/.test(username.trim())) {
      setError("Username must be 3–24 letters, numbers, or underscores.");
      return;
    }
    setSaving(true);
    try {
      await updateMemberProfile({
        memberId: account.id,
        displayName,
        username,
        bio,
        avatarPath,
      });
      setNotice("Profile saved.");
      setAccount(await getMemberPortalAccount());
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save your profile.");
    } finally {
      setSaving(false);
    }
  };

  const avatar = avatarPreview ?? account?.avatarUrl;

  const runDeleteAccount = async () => {
    setDeleteError(null);
    setDeletingAccount(true);
    try {
      await deleteMemberAccount();
      await signOut(true);
      router.replace("/customer/login");
    } catch (deleteError) {
      setDeleteError(deleteError instanceof Error ? deleteError.message : "Could not delete your account.");
    } finally {
      setDeletingAccount(false);
    }
  };

  const confirmDeleteAccount = () => {
    const message = "This permanently deletes your sign-in, profile, and community content. Membership payment and visit records are anonymized and retained, and any auto-pay is stopped.";
    if (Platform.OS === "web") {
      if (window.confirm(`${message}\n\nContinue?`)) void runDeleteAccount();
      return;
    }
    Alert.alert("Delete your account?", message, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete account", style: "destructive", onPress: () => void runDeleteAccount() },
    ]);
  };

  return (
    <MemberAppShell
      eyebrow="Profile"
      title="Your profile"
      subtitle="Keep your member details and community handle up to date."
      maxWidth={780}
    >
      <MotionFadeSlide delay={40} duration={motionDuration.long1} offset={16}>
        <AppleBentoCard style={styles.form}>
          {loading ? (
            <ProfileSkeleton />
          ) : !account ? (
            <View style={styles.empty}>
              <Text variant="titleMedium" style={styles.title}>No membership profile yet</Text>
              <Text variant="bodyMedium" style={styles.subtitle}>Choose a membership to finish setting up your account.</Text>
              <LiquidGlassButton variant="primary" onPress={() => router.push("/customer")}>Browse memberships</LiquidGlassButton>
            </View>
          ) : (
            <>
              <View style={styles.avatarRow}>
                {avatar ? (
                  <Image source={{ uri: avatar }} style={styles.avatar} />
                ) : (
                  <Avatar.Text
                    size={76}
                    label={displayName.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase() || "M"}
                    style={{ backgroundColor: withAlpha(colors.primary, 0.2) }}
                    color={colors.onPrimaryContainer}
                  />
                )}
                <View style={styles.avatarCopy}>
                  <Text variant="titleMedium" style={styles.title}>{displayName || account.displayName}</Text>
                  <Text variant="bodySmall" style={styles.subtitle}>{account.email}</Text>
                  <LiquidGlassButton size="small" variant="tinted" onPress={() => void chooseAvatar()}>
                    {avatar ? "Change photo" : "Add profile photo"}
                  </LiquidGlassButton>
                </View>
              </View>
              <TextInput
                label="Display name"
                value={displayName}
                onChangeText={setDisplayName}
                mode="outlined"
                theme={inputTheme}
                autoCapitalize="words"
                style={styles.input}
                outlineStyle={styles.inputOutline}
              />
              <TextInput
                label="Username"
                value={username}
                onChangeText={setUsername}
                mode="outlined"
                theme={inputTheme}
                autoCapitalize="none"
                autoCorrect={false}
                left={<TextInput.Icon icon="at" />}
                style={styles.input}
                outlineStyle={styles.inputOutline}
              />
              <TextInput
                label="About you"
                value={bio}
                onChangeText={setBio}
                mode="outlined"
                theme={inputTheme}
                multiline
                maxLength={280}
                style={[styles.input, styles.bio]}
                outlineStyle={styles.inputOutline}
              />
              <View style={styles.verifiedRows}>
                <View style={styles.verified}>
                  <MaterialCommunityIcons name="email-check-outline" size={18} color={colors.success} />
                  <Text variant="bodySmall" style={styles.subtitle}>Email verified</Text>
                </View>
                <View style={styles.verified}>
                  <MaterialCommunityIcons name="cellphone-check" size={18} color={colors.success} />
                  <Text variant="bodySmall" style={styles.subtitle}>Phone verified</Text>
                </View>
              </View>
              {error ? (
                <LiquidGlassSurface effect="clear" borderRadius={radius.small} tintColor={withAlpha(colors.error, 0.18)} style={styles.message}>
                  <Text variant="bodySmall" style={styles.error}>{error}</Text>
                </LiquidGlassSurface>
              ) : null}
              {notice ? <Text variant="bodySmall" style={styles.success}>{notice}</Text> : null}
              <LiquidGlassButton variant="primary" loading={saving} disabled={saving} onPress={() => void save()}>
                Save profile
              </LiquidGlassButton>
              <LiquidGlassButton
                variant="outline"
                onPress={() => Sentry.captureException(new Error("Sentry setup test"))}
              >
                Send Sentry test (remove after testing)
              </LiquidGlassButton>
            </>
          )}
        </AppleBentoCard>
      </MotionFadeSlide>
      <AppleBentoCard style={styles.deleteCard}>
        <Text variant="titleMedium" style={styles.title}>Delete account</Text>
        <Text variant="bodySmall" style={styles.subtitle}>
          Your sign-in, profile, and community posts are removed. Payment and attendance history is anonymized and retained.
        </Text>
        {deleteError ? <Text variant="bodySmall" style={styles.error}>{deleteError}</Text> : null}
        <LiquidGlassButton
          variant="outline"
          loading={deletingAccount}
          disabled={deletingAccount || saving}
          onPress={confirmDeleteAccount}
        >
          Delete my account
        </LiquidGlassButton>
      </AppleBentoCard>
    </MemberAppShell>
  );
}

const createStyles = (palette: Palette) => StyleSheet.create({
  form: { padding: 26, gap: 16, width: "100%", alignSelf: "center" },
  deleteCard: { padding: 22, gap: 12, borderColor: withAlpha(palette.error, 0.45), borderWidth: 1 },
  title: { color: palette.onSurface, fontFamily: fontFamilies.bold, fontWeight: "700" },
  subtitle: { color: palette.onSurfaceVariant },
  input: { backgroundColor: palette.surfaceContainerLowest },
  inputOutline: { borderRadius: radius.control },
  bio: { minHeight: 100 },
  avatarRow: { flexDirection: "row", alignItems: "center", gap: 16, marginBottom: 4 },
  avatar: { width: 76, height: 76, borderRadius: radius.pill },
  avatarCopy: { flex: 1, alignItems: "flex-start", gap: 6 },
  verifiedRows: { flexDirection: "row", flexWrap: "wrap", gap: 14 },
  verified: { flexDirection: "row", alignItems: "center", gap: 6 },
  message: { padding: 10 },
  error: { color: palette.error },
  success: { color: palette.success },
  empty: { gap: 14, alignItems: "flex-start" },
});
