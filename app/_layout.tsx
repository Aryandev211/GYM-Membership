import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { GoogleSans_400Regular } from "@expo-google-fonts/google-sans/400Regular";
import { GoogleSans_500Medium } from "@expo-google-fonts/google-sans/500Medium";
import { GoogleSans_700Bold } from "@expo-google-fonts/google-sans/700Bold";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFonts } from "expo-font";
import { View } from "react-native";
import { ActivityIndicator, PaperProvider } from "react-native-paper";
import { AuthProvider } from "../src/auth";
import { ThemeProvider, useAppTheme } from "../src/theme-context";

export default function RootLayout() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ThemedNavigation />
      </AuthProvider>
    </ThemeProvider>
  );
}

function ThemedNavigation() {
  const { colors, mode, paperTheme } = useAppTheme();
  const [fontsLoaded, fontError] = useFonts({
    GoogleSans_400Regular,
    GoogleSans_500Medium,
    GoogleSans_700Bold,
  });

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
      <StatusBar style={mode === "dark" ? "light" : "dark"} />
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
