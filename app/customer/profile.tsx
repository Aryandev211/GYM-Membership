import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { Redirect, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Image, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ActivityIndicator, Avatar, Text, TextInput } from "react-native-paper";
import {
  getMemberPortalAccount,
  MemberPortalAccount,
  updateMemberProfile,
  uploadMemberMedia,
} from "../../src/backend";
import { useAuth } from "../../src/auth";
import { PageHeader, Panel } from "../../src/components";
import { LiquidGlassButton, LiquidGlassSurface } from "../../src/liquid-glass";
import { createCommonStyles, Palette, radius, withAlpha } from "../../src/theme";
import { useAppTheme } from "../../src/theme-context";

export default function CustomerProfileScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const commonStyles = useMemo(() => createCommonStyles(colors), [colors]);
  const { session, isAdmin, loading: authLoading } = useAuth();
  const [account, setAccount] = useState<MemberPortalAccount | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [avatarPath, setAvatarPath] = useState<string | undefined>();
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!session || !authLoading && isAdmin) return;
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
      const path = await uploadMemberMedia({
        uri: asset.uri,
        userId: session!.user.id,
        folder: "avatars",
        contentType: asset.mimeType ?? "image/jpeg",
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

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <ScrollView contentContainerStyle={[commonStyles.page, commonStyles.pageWide]} keyboardShouldPersistTaps="handled">
        <PageHeader
          eyebrow="Member account"
          title="Your profile"
          subtitle="Keep your member details and community profile up to date."
          action={<LiquidGlassButton variant="ghost" onPress={() => router.replace("/customer/portal")}>Back to account</LiquidGlassButton>}
        />
        <Panel style={styles.form}>
          {loading ? (
            <ActivityIndicator color={colors.primary} />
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
                    label={displayName.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase()}
                    style={{ backgroundColor: withAlpha(colors.primary, 0.14) }}
                    color={colors.primary}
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
                autoCapitalize="words"
                style={styles.input}
              />
              <TextInput
                label="Username"
                value={username}
                onChangeText={setUsername}
                mode="outlined"
                autoCapitalize="none"
                autoCorrect={false}
                left={<TextInput.Icon icon="at" />}
                style={styles.input}
              />
              <TextInput
                label="About you"
                value={bio}
                onChangeText={setBio}
                mode="outlined"
                multiline
                maxLength={280}
                style={[styles.input, styles.bio]}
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
                <LiquidGlassSurface effect="clear" tintColor={withAlpha(colors.error, 0.1)} style={styles.message}>
                  <Text variant="bodySmall" style={styles.error}>{error}</Text>
                </LiquidGlassSurface>
              ) : null}
              {notice ? <Text variant="bodySmall" style={styles.success}>{notice}</Text> : null}
              <LiquidGlassButton variant="primary" loading={saving} disabled={saving} onPress={() => void save()}>
                Save profile
              </LiquidGlassButton>
            </>
          )}
        </Panel>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (palette: Palette) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: "transparent" },
  form: { padding: 24, gap: 16, maxWidth: 760, width: "100%", alignSelf: "center" },
  title: { color: palette.onSurface, fontWeight: "700" },
  subtitle: { color: palette.onSurfaceVariant },
  input: { backgroundColor: palette.surfaceContainerLowest },
  bio: { minHeight: 100 },
  avatarRow: { flexDirection: "row", alignItems: "center", gap: 16, marginBottom: 8 },
  avatar: { width: 76, height: 76, borderRadius: radius.pill },
  avatarCopy: { flex: 1, alignItems: "flex-start", gap: 5 },
  verifiedRows: { flexDirection: "row", flexWrap: "wrap", gap: 14 },
  verified: { flexDirection: "row", alignItems: "center", gap: 6 },
  message: { padding: 10 },
  error: { color: palette.error },
  success: { color: palette.success },
  empty: { gap: 14, alignItems: "flex-start" },
});
