import { Redirect } from "expo-router";
import { View } from "react-native";
import { ActivityIndicator } from "react-native-paper";
import { useAuth } from "../src/auth";
import { useAppTheme } from "../src/theme-context";

export default function IndexScreen() {
  const { session, isAdmin, loading } = useAuth();
  const { colors } = useAppTheme();

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  if (session?.user && isAdmin) return <Redirect href="/(tabs)" />;
  if (session) return <Redirect href="/customer/portal" />;
  return <Redirect href="/customer" />;
}
