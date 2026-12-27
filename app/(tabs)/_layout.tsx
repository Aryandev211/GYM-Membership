import { Redirect, Stack } from "expo-router";
import { useWindowDimensions, View } from "react-native";
import { ActivityIndicator } from "react-native-paper";
import { useAuth } from "../../src/auth";
import { useAppTheme } from "../../src/theme-context";
import { WorkspaceSidebar } from "../../src/components";

export default function WorkspaceLayout() {
  const { session, isAdmin, loading } = useAuth();
  const { colors } = useAppTheme();
  const { width } = useWindowDimensions();
  const wideLayout = width >= 960;

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }
  if (!session || !isAdmin) return <Redirect href="/login" />;

  return (
    <View style={{ flex: 1, flexDirection: wideLayout ? "row" : "column", backgroundColor: colors.background }}>
      {wideLayout ? <WorkspaceSidebar /> : null}
      <Stack
        screenOptions={{
          headerShown: false,
          animation: "fade_from_bottom",
          animationDuration: 260,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="members" />
        <Stack.Screen name="checkin" />
        <Stack.Screen name="plans" />
      </Stack>
    </View>
  );
}
