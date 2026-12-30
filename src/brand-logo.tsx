import { Animated, ImageStyle, StyleProp } from "react-native";

export function BrandLogo({
  size = 38,
  mergeProgress,
  style,
}: {
  size?: number;
  mergeProgress?: Animated.Value;
  style?: StyleProp<ImageStyle>;
}) {
  const scale = mergeProgress
    ? mergeProgress.interpolate({ inputRange: [0, 1], outputRange: [0.84, 1] })
    : 1;
  const opacity = mergeProgress
    ? mergeProgress.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 1, 1] })
    : 1;

  return (
    <Animated.Image
      accessibilityLabel="Pulse Club logo"
      source={require("../assets/pulse-club-icon.png")}
      resizeMode="contain"
      style={[
        {
          width: size,
          height: size,
          borderRadius: size * 0.28,
          opacity,
          transform: [{ scale }],
        },
        style,
      ]}
    />
  );
}
