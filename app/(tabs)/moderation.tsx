import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Alert, Platform, ScrollView, StyleSheet, View } from "react-native";
import { ActivityIndicator, Text } from "react-native-paper";
import {
  CommunityReport,
  deleteCommunityPost,
  getCommunityReports,
  updateCommunityReportStatus,
} from "../../src/backend";
import {
  EmptyState,
  PageHeader,
  Panel,
  SectionHeading,
  useResponsiveLayout,
} from "../../src/components";
import { LiquidGlassButton, LiquidGlassIconButton } from "../../src/liquid-glass";
import { MotionFadeSlide, motionDuration } from "../../src/motion";
import { createCommonStyles, fontFamilies, Palette } from "../../src/theme";
import { useAppTheme } from "../../src/theme-context";

export default function CommunityModerationScreen() {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const commonStyles = useMemo(() => createCommonStyles(colors), [colors]);
  const { isWide } = useResponsiveLayout();
  const [reports, setReports] = useState<CommunityReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyReportId, setBusyReportId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      setReports(await getCommunityReports());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load community reports.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => void refresh(), [refresh]));

  const setStatus = async (report: CommunityReport, status: CommunityReport["status"]) => {
    setBusyReportId(report.id);
    setError(null);
    setNotice(null);
    try {
      await updateCommunityReportStatus(report.id, status);
      setReports((current) =>
        current.map((item) => item.id === report.id ? { ...item, status } : item),
      );
      setNotice(status === "dismissed" ? "Report dismissed." : "Report status updated.");
    } catch (statusError) {
      setError(statusError instanceof Error ? statusError.message : "Could not update this report.");
    } finally {
      setBusyReportId(null);
    }
  };

  const removeReportedPost = async (report: CommunityReport) => {
    if (!report.postId) {
      setError("This post has already been removed.");
      return;
    }
    setBusyReportId(report.id);
    setError(null);
    setNotice(null);
    try {
      await deleteCommunityPost(report.postId);
      await updateCommunityReportStatus(report.id, "actioned");
      setReports((current) =>
        current.map((item) => item.id === report.id
          ? { ...item, postId: null, status: "actioned" }
          : item),
      );
      setNotice("Reported post removed and report marked actioned.");
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : "Could not remove the reported post.");
      await refresh();
    } finally {
      setBusyReportId(null);
    }
  };

  const confirmRemoval = (report: CommunityReport) => {
    if (Platform.OS === "web") {
      if (window.confirm("Remove this post from the community?")) void removeReportedPost(report);
      return;
    }
    Alert.alert("Remove reported post?", "The post will be deleted from the community feed.", [
      { text: "Cancel", style: "cancel" },
      { text: "Remove post", style: "destructive", onPress: () => void removeReportedPost(report) },
    ]);
  };

  return (
    <ScrollView
      contentContainerStyle={[commonStyles.page, isWide && commonStyles.pageWide]}
      showsVerticalScrollIndicator={false}
    >
      <PageHeader
        eyebrow="Safety"
        title="Community reports"
        subtitle="Review member reports and remove content that violates gym rules."
        action={
          <LiquidGlassIconButton
            icon="refresh"
            size={36}
            iconSize={18}
            accessibilityLabel="Refresh reports"
            onPress={() => void refresh()}
          />
        }
      />

      {error ? (
        <Panel style={styles.message}>
          <MaterialCommunityIcons name="alert-circle-outline" size={18} color={colors.error} />
          <Text style={styles.error}>{error}</Text>
        </Panel>
      ) : null}
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}

      {loading ? (
        <Panel style={styles.statePanel}>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.secondary}>Loading reports...</Text>
        </Panel>
      ) : reports.length === 0 ? (
        <Panel style={styles.statePanel}>
          <EmptyState
            icon="shield-check-outline"
            title="No reports"
            description="New member reports will appear here for staff review."
          />
        </Panel>
      ) : (
        <View style={styles.reportList}>
          {reports.map((report, index) => (
            <MotionFadeSlide key={report.id} delay={Math.min(index * 45, 180)} duration={motionDuration.medium2}>
              <Panel style={styles.reportCard}>
                <View style={styles.reportHeader}>
                  <View style={styles.reportHeading}>
                    <SectionHeading title={report.reason.replace("_", " ")} />
                    <Text variant="bodySmall" style={styles.secondary}>
                      {new Date(report.createdAt).toLocaleString()} · {report.status}
                    </Text>
                  </View>
                  <MaterialCommunityIcons name="flag-outline" size={20} color={colors.error} />
                </View>
                <Text variant="bodySmall" style={styles.secondary}>
                  Reported by {report.reporterName} · Post by {report.authorName}
                </Text>
                {report.caption ? <Text style={styles.caption}>{report.caption}</Text> : null}
                {report.details ? <Text style={styles.secondary}>{report.details}</Text> : null}
                <View style={styles.actions}>
                  {report.postId ? (
                    <LiquidGlassButton
                      size="small"
                      variant="outline"
                      loading={busyReportId === report.id}
                      disabled={busyReportId !== null}
                      onPress={() => confirmRemoval(report)}
                    >
                      Remove post
                    </LiquidGlassButton>
                  ) : null}
                  {report.status === "open" ? (
                    <>
                      <LiquidGlassButton
                        size="small"
                        variant="tinted"
                        disabled={busyReportId !== null}
                        onPress={() => void setStatus(report, "reviewed")}
                      >
                        Mark reviewed
                      </LiquidGlassButton>
                      <LiquidGlassButton
                        size="small"
                        variant="ghost"
                        disabled={busyReportId !== null}
                        onPress={() => void setStatus(report, "dismissed")}
                      >
                        Dismiss
                      </LiquidGlassButton>
                    </>
                  ) : null}
                </View>
              </Panel>
            </MotionFadeSlide>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const createStyles = (palette: Palette) => StyleSheet.create({
  statePanel: { minHeight: 180, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 },
  reportList: { gap: 12 },
  reportCard: { padding: 18, gap: 12 },
  reportHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  reportHeading: { flex: 1, gap: 3 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
  caption: { color: palette.onSurface, fontFamily: fontFamilies.regular, lineHeight: 20 },
  secondary: { color: palette.onSurfaceVariant },
  notice: { color: palette.success },
  message: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12 },
  error: { color: palette.error, flex: 1 },
});
