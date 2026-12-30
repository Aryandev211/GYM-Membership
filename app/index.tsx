import { Redirect } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { View } from "react-native";
import { BrandLogo } from "../src/brand-logo";
import { useAuth } from "../src/auth";
import { brandWaveColors } from "../src/theme";

export default function IndexScreen() {
  const { session, isAdmin, loading } = useAuth();

  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: brandWaveColors.splashIndigo,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <StatusBar style="light" />
        <BrandLogo size={44} />
      </View>
    );
  }

  if (session?.user && isAdmin) return <Redirect href="/(tabs)" />;
  if (session) {
    return (
      <Redirect
        href={session.user.phone_confirmed_at ? "/customer/portal" : "/customer/verify"}
      />
    );
  }
  return <Redirect href="/customer/login" />;
}
