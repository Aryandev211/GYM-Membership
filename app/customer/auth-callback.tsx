import { useLocalSearchParams, useRouter } from "expo-router";
import * as Linking from "expo-linking";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { ActivityIndicator, Text } from "react-native-paper";
import { completeCustomerAuthCallback } from "../../src/customer-auth";
import { useAppTheme } from "../../src/theme-context";

export default function CustomerAuthCallbackScreen() {
  const router = useRouter();
  const { source } = useLocalSearchParams<{ source?: string }>();
  const url = Linking.useURL();
  const { colors } = useAppTheme();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!url || source === "google") return;
    let active = true;
    void (async () => {
      try {
        const result = await completeCustomerAuthCallback(url);
        if (result.error) throw result.error;
        if (!result.data.user) throw new Error("The callback did not include a signed-in user.");
        if (!active) return;
        router.replace(
          result.data.user.phone_confirmed_at ? "/customer/portal" : "/customer/verify",
        );
      } catch (callbackError) {
        if (active) {
          setError(callbackError instanceof Error ? callbackError.message : "Could not complete sign-in.");
        }
      }
    })();
    return () => { active = false; };
  }, [router, source, url]);

  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: colors.background }}>
      {error ? <Text style={{ color: colors.error }}>{error}</Text> : <ActivityIndicator color={colors.primary} />}
    </View>
  );
}
