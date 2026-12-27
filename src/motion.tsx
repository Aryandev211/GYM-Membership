import { PropsWithChildren, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleProp,
  ViewStyle,
} from "react-native";

/**
 * Official Material Design 3 Duration Tokens (ms)
 * https://m3.material.io/styles/motion/easing-and-duration
 */
export const motionDuration = {
  short1: 50,
  short2: 100,
  short3: 150,
  short4: 200,
  medium1: 250,
  medium2: 300,
  medium3: 350,
  medium4: 400,
  long1: 450,
  long2: 500,
} as const;

/**
 * Official Material Design 3 Easing Curves
 * https://m3.material.io/styles/motion/easing-and-duration
 */
export const motionEasing = {
  standard: Easing.bezier(0.2, 0, 0, 1),
  standardDecelerate: Easing.bezier(0, 0, 0, 1),
  standardAccelerate: Easing.bezier(0.3, 0, 1, 1),
  emphasizedDecelerate: Easing.bezier(0.05, 0.7, 0.1, 1),
  emphasizedAccelerate: Easing.bezier(0.3, 0, 0.8, 0.15),
} as const;

const useNativeDriver = Platform.OS !== "web";

/**
 * Respects OS/browser reduced-motion preferences (`prefers-reduced-motion`).
 */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (active) setReduced(enabled);
      })
      .catch(() => {
        // Leave default false if platform doesn't report
      });

    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (enabled) => {
        if (active) setReduced(enabled);
      },
    );

    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return reduced;
}

/**
 * GPU-friendly entrance animation using opacity + translateY
 * with M3 emphasized-decelerate easing.
 */
export function MotionFadeSlide({
  children,
  delay = 0,
  duration = motionDuration.medium2,
  offset = 10,
  style,
}: PropsWithChildren<{
  delay?: number;
  duration?: number;
  offset?: number;
  style?: StyleProp<ViewStyle>;
}>) {
  const reducedMotion = useReducedMotion();
  const opacity = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const translateY = useRef(new Animated.Value(reducedMotion ? 0 : offset)).current;

  useEffect(() => {
    if (reducedMotion) {
      opacity.setValue(1);
      translateY.setValue(0);
      return;
    }

    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration,
        delay,
        easing: motionEasing.emphasizedDecelerate,
        useNativeDriver,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration,
        delay,
        easing: motionEasing.emphasizedDecelerate,
        useNativeDriver,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [delay, duration, opacity, reducedMotion, translateY]);

  return (
    <Animated.View style={[style, { opacity, transform: [{ translateY }] }]}>
      {children}
    </Animated.View>
  );
}

/**
 * Subtle tactile press micro-interaction for cards and interactive surfaces.
 */
export function MotionScalePress({
  children,
  onPress,
  style,
  scaleTo = 0.985,
  accessibilityLabel,
  accessibilityRole = "button",
}: PropsWithChildren<{
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
  accessibilityLabel?: string;
  accessibilityRole?: "button" | "link" | "tab";
}>) {
  const reducedMotion = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;

  const animateTo = (value: number, duration: number, easing = motionEasing.standard) => {
    if (reducedMotion) {
      scale.setValue(1);
      return;
    }
    Animated.timing(scale, {
      toValue: value,
      duration,
      easing,
      useNativeDriver,
    }).start();
  };

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityRole}
      onPress={onPress}
      onPressIn={() => animateTo(scaleTo, motionDuration.short2, motionEasing.standardAccelerate)}
      onPressOut={() => animateTo(1, motionDuration.short4, motionEasing.standardDecelerate)}
    >
      <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

/**
 * Animated active navigation pill indicator with M3 scale/opacity entrance.
 */
export function MotionActivePill({
  active,
  backgroundColor,
  style,
  children,
}: PropsWithChildren<{
  active: boolean;
  backgroundColor: string;
  style?: StyleProp<ViewStyle>;
}>) {
  const reducedMotion = useReducedMotion();
  const progress = useRef(new Animated.Value(active ? 1 : 0)).current;

  useEffect(() => {
    if (reducedMotion) {
      progress.setValue(active ? 1 : 0);
      return;
    }
    Animated.timing(progress, {
      toValue: active ? 1 : 0,
      duration: active ? motionDuration.short4 : motionDuration.short3,
      easing: active ? motionEasing.emphasizedDecelerate : motionEasing.standardAccelerate,
      useNativeDriver,
    }).start();
  }, [active, progress, reducedMotion]);

  const scaleX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.55, 1],
  });

  return (
    <Animated.View style={[{ position: "relative", alignItems: "center", justifyContent: "center" }, style]}>
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            borderRadius: 999,
            backgroundColor,
            opacity: progress,
            transform: [{ scaleX }],
          },
        ]}
      />
      {children}
    </Animated.View>
  );
}

/**
 * Subtle live status pulse dot (disabled automatically when reduced motion is preferred).
 */
export function MotionPulseDot({
  color,
  size = 7,
}: {
  color: string;
  size?: number;
}) {
  const reducedMotion = useReducedMotion();
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (reducedMotion) {
      opacity.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.35,
          duration: 1200,
          easing: motionEasing.standard,
          useNativeDriver,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 1200,
          easing: motionEasing.standard,
          useNativeDriver,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, reducedMotion]);

  return (
    <Animated.View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        opacity,
      }}
    />
  );
}

/**
 * Animated vertical bar for charts using GPU-composited opacity/height transition.
 */
export function MotionBar({
  targetPercent,
  color,
  delay = 0,
  style,
}: {
  targetPercent: number;
  color: string;
  delay?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const reducedMotion = useReducedMotion();
  const scaleY = useRef(new Animated.Value(reducedMotion ? 1 : 0.08)).current;
  const opacity = useRef(new Animated.Value(reducedMotion ? 1 : 0.3)).current;

  useEffect(() => {
    if (reducedMotion) {
      scaleY.setValue(1);
      opacity.setValue(1);
      return;
    }
    scaleY.setValue(0.08);
    opacity.setValue(0.3);
    const anim = Animated.parallel([
      Animated.timing(scaleY, {
        toValue: 1,
        duration: motionDuration.long1,
        delay,
        easing: motionEasing.emphasizedDecelerate,
        useNativeDriver,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: motionDuration.medium2,
        delay,
        easing: motionEasing.standardDecelerate,
        useNativeDriver,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [delay, opacity, reducedMotion, scaleY, targetPercent]);

  return (
    <Animated.View
      style={[
        style,
        {
          height: `${targetPercent}%`,
          backgroundColor: color,
          opacity,
          transformOrigin: "bottom",
          transform: [{ scaleY }],
        },
      ]}
    />
  );
}
