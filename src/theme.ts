import { StyleSheet } from "react-native";

export const colors = {
  background: "#0b100d",
  surface: "#131a15",
  surfaceRaised: "#19221b",
  border: "#263229",
  text: "#f2f5ef",
  muted: "#89958b",
  accent: "#d3ff63",
  accentDark: "#26351a",
  orange: "#ffad70",
  red: "#ff7777",
  blue: "#8fc7ff",
};

export const radius = {
  card: 22,
  control: 14,
  pill: 999,
};

export const commonStyles = StyleSheet.create({
  page: {
    paddingHorizontal: 22,
    paddingTop: 14,
    paddingBottom: 32,
    gap: 24,
  },
  section: {
    gap: 14,
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: -0.4,
  },
  sectionAction: {
    color: colors.accent,
    fontSize: 13,
    fontWeight: "700",
  },
  panel: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.card,
  },
  eyebrow: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
});
