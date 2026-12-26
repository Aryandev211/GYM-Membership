import { StyleSheet } from "react-native";

export const colors = {
  background: "#090d12",
  surface: "#171e28",
  surfaceRaised: "#202a36",
  border: "rgba(227,236,248,0.13)",
  text: "#f5f7fb",
  muted: "#a2adbb",
  accent: "#cafa72",
  accentDark: "#2a3a20",
  orange: "#f5ba83",
  red: "#ff8c86",
  blue: "#92c8ff",
  glassTint: "#202a36",
};

export const radius = {
  card: 26,
  control: 18,
  pill: 999,
};

export const commonStyles = StyleSheet.create({
  page: {
    paddingHorizontal: 22,
    paddingTop: 16,
    paddingBottom: 40,
    gap: 28,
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
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.6,
  },
  sectionAction: {
    color: colors.accent,
    fontSize: 13,
    fontWeight: "700",
  },
  panel: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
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
