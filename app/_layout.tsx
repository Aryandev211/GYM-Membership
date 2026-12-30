import * as Notifications from "expo-notifications";
import { Stack, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { GoogleSans_400Regular } from "@expo-google-fonts/google-sans/400Regular";
import { GoogleSans_500Medium } from "@expo-google-fonts/google-sans/500Medium";
import { GoogleSans_700Bold } from "@expo-google-fonts/google-sans/700Bold";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFonts } from "expo-font";
import { useEffect, useRef } from "react";
import { Platform, View } from "react-native";
import { ActivityIndicator, PaperProvider } from "react-native-paper";
import * as Sentry from "@sentry/react-native";
import "../src/sentry";
import { AuthProvider } from "../src/auth";
import { ThemeProvider, useAppTheme } from "../src/theme-context";

function RootLayout() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ThemedNavigation />
      </AuthProvider>
    </ThemeProvider>
  );
}

export default Sentry.wrap(RootLayout);

function ThemedNavigation() {
  const { colors, paperTheme } = useAppTheme();
  const router = useRouter();
  const handledNotificationId = useRef<string | null>(null);
  const [fontsLoaded, fontError] = useFonts({
    GoogleSans_400Regular,
    GoogleSans_500Medium,
    GoogleSans_700Bold,
  });

  useEffect(() => {
    if (Platform.OS === "web") return;
    const handleNotificationResponse = (response: Notifications.NotificationResponse) => {
      const requestId = response.notification.request.identifier;
      if (handledNotificationId.current === requestId) return;
      handledNotificationId.current = requestId;
      if (response.notification.request.content.data?.path === "/customer") {
        router.push("/customer");
      }
      void Notifications.clearLastNotificationResponseAsync().catch((clearError: unknown) => {
        console.error("Could not clear the handled notification response:", clearError);
      });
    };
    const subscription = Notifications.addNotificationResponseReceivedListener(handleNotificationResponse);
    void Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (response) handleNotificationResponse(response);
      })
      .catch((notificationError: unknown) => {
        console.error("Could not read the last notification response:", notificationError);
      });
    return () => subscription.remove();
  }, [router]);

  if (fontError) throw fontError;
  if (!fontsLoaded) {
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

  return (
    <PaperProvider
      theme={paperTheme}
      settings={{
        icon: ({ name, size, color }) => (
          <MaterialCommunityIcons name={name} size={size} color={color} />
        ),
      }}
    >
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: "fade_from_bottom",
          animationDuration: 260,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="login" />
        <Stack.Screen name="(tabs)" />
      </Stack>
    </PaperProvider>
  );
}
