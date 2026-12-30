import { Redirect, Stack } from "expo-router";
import { View } from "react-native";
import { ActivityIndicator } from "react-native-paper";
import { useAuth } from "../../src/auth";
import { MobileBottomBar, useResponsiveLayout, WorkspaceSidebar } from "../../src/components";
import { LiquidGlassCanvas } from "../../src/liquid-glass";
import { useAppTheme } from "../../src/theme-context";

export default function WorkspaceLayout() {
  const { session, isAdmin, loading } = useAuth();
  const { colors } = useAppTheme();
  const { isWide } = useResponsiveLayout();

  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.background,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }
  if (!session || !isAdmin) return <Redirect href="/login" />;

  return (
    <LiquidGlassCanvas overlay={!isWide ? <MobileBottomBar /> : null}>
      <View
        style={{
          flex: 1,
          flexDirection: isWide ? "row" : "column",
        }}
      >
        {isWide ? <WorkspaceSidebar /> : null}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Stack
            screenOptions={{
              headerShown: false,
              animation: "none",
              contentStyle: { backgroundColor: colors.background },
            }}
          >
            <Stack.Screen name="index" />
            <Stack.Screen name="members" />
            <Stack.Screen name="checkin" />
            <Stack.Screen name="plans" />
            <Stack.Screen name="moderation" />
            <Stack.Screen name="profile" />
          </Stack>
        </View>
      </View>
    </LiquidGlassCanvas>
  );
}
