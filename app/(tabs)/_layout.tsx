import { Stack } from "expo-router";
import { colors } from "../../src/theme";

export default function WorkspaceLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="members" />
      <Stack.Screen name="checkin" />
      <Stack.Screen name="plans" />
    </Stack>
  );
}
