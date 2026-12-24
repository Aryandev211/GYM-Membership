import { StyleSheet } from "react-native";

export const colors = {
  background: "#0d100e",
  surface: "#171c18",
  surfaceRaised: "#202721",
  border: "#2b332d",
  text: "#f5f7f3",
  muted: "#929b94",
  accent: "#c9f36a",
  accentDark: "#29391e",
  orange: "#f4b477",
  red: "#f17f78",
  blue: "#8bbdf2",
};

export const radius = {
  card: 24,
  control: 16,
  pill: 999,
};

export const commonStyles = StyleSheet.create({
  page: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 32,
    gap: 26,
  },
  section: {
    gap: 15,
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 19,
    fontWeight: "700",
    letterSpacing: -0.5,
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
    overflow: "hidden",
  },
  eyebrow: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
});
