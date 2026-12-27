import { Redirect, Stack } from "expo-router";
import { View } from "react-native";
import { ActivityIndicator } from "react-native-paper";
import { useAuth } from "../../src/auth";
import { MobileBottomBar, useResponsiveLayout, WorkspaceSidebar } from "../../src/components";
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
    <View
      style={{
        flex: 1,
        flexDirection: isWide ? "row" : "column",
        backgroundColor: colors.background,
      }}
    >
      {isWide ? <WorkspaceSidebar /> : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Stack
          screenOptions={{
            headerShown: false,
            animation: "fade",
            animationDuration: 220,
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen name="members" />
          <Stack.Screen name="checkin" />
          <Stack.Screen name="plans" />
        </Stack>
      </View>
      {!isWide ? <MobileBottomBar /> : null}
    </View>
  );
}
