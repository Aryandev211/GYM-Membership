import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { colors } from "../../src/theme";

const icons = {
  index: ["grid", "grid-outline"],
  members: ["people", "people-outline"],
  checkin: ["scan", "scan-outline"],
  plans: ["layers", "layers-outline"],
} as const;

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={({ route }) => {
        const [active, inactive] = icons[route.name as keyof typeof icons] ?? ["ellipse", "ellipse-outline"];
        return {
          headerShown: false,
          tabBarActiveTintColor: colors.accent,
          tabBarInactiveTintColor: colors.muted,
          tabBarLabelStyle: { fontSize: 10, fontWeight: "600", marginTop: -2 },
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? active : inactive} size={size} color={color} />
          ),
          tabBarStyle: {
            height: 84,
            paddingTop: 10,
            paddingBottom: 22,
            backgroundColor: "#101612",
            borderTopColor: colors.border,
          },
        };
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Overview" }} />
      <Tabs.Screen name="members" options={{ title: "Members" }} />
      <Tabs.Screen name="checkin" options={{ title: "Check in" }} />
      <Tabs.Screen name="plans" options={{ title: "Plans" }} />
    </Tabs>
  );
}
