import { Stack } from "expo-router";
import { useAppTheme } from "../../src/theme-context";

export default function CustomerLayout() {
  const { colors } = useAppTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "none",
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="signup" />
      <Stack.Screen name="login" />
      <Stack.Screen name="auth-callback" />
      <Stack.Screen name="verify" />
      <Stack.Screen name="portal" />
      <Stack.Screen name="profile" />
      <Stack.Screen name="community" />
    </Stack>
  );
}
