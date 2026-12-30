import { ComponentRef, PropsWithChildren, useEffect, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";

/**
 * Duration tokens (ms) aligned with Apple.com's deliberate reveal & physics cadence.
 */
export const motionDuration = {
  short1: 80,
  short2: 140,
  short3: 200,
  short4: 260,
  medium1: 320,
  medium2: 420,
  medium3: 520,
  medium4: 620,
  long1: 720,
  long2: 840,
} as const;

/**
 * Smooth cubic-bezier curves aligned with Apple.com web animations.
 */
export const motionEasing = {
  standard: Easing.bezier(0.16, 1, 0.3, 1),
  standardDecelerate: Easing.bezier(0, 0, 0.2, 1),
  standardAccelerate: Easing.bezier(0.4, 0, 1, 1),
  emphasizedDecelerate: Easing.bezier(0.05, 0.7, 0.1, 1),
  emphasizedAccelerate: Easing.bezier(0.3, 0, 0.8, 0.15),
  liquidSpring: Easing.bezier(0.16, 1, 0.3, 1),
  appleReveal: Easing.bezier(0.16, 1, 0.3, 1),
  appleHover: Easing.bezier(0.25, 1, 0.5, 1),
} as const;

const useNativeDriver = Platform.OS !== "web";

const OUTER_LAYOUT_KEYS = new Set<keyof ViewStyle>([
  "flex",
  "flexGrow",
  "flexShrink",
  "flexBasis",
  "width",
  "minWidth",
  "maxWidth",
  "height",
  "minHeight",
  "maxHeight",
  "alignSelf",
  "margin",
  "marginTop",
  "marginBottom",
  "marginLeft",
  "marginRight",
  "marginHorizontal",
  "marginVertical",
  "marginStart",
  "marginEnd",
  "position",
  "top",
  "bottom",
  "left",
  "right",
  "zIndex",
]);

function splitPressableStyles(style?: StyleProp<ViewStyle>) {
  const flat = StyleSheet.flatten(style) as Record<string, unknown> | undefined;
  if (!flat) return { outerStyle: undefined, innerStyle: undefined };

  const outer: Record<string, unknown> = {};
  const inner: Record<string, unknown> = {};
  let hasOuterSize = false;

  for (const [key, val] of Object.entries(flat)) {
    if (val === undefined) continue;
    if (OUTER_LAYOUT_KEYS.has(key as keyof ViewStyle)) {
      outer[key] = val;
      if (key === "flex" || key === "flexGrow" || key === "width" || key === "height") {
        hasOuterSize = true;
      }
    } else {
      inner[key] = val;
    }
  }

  if (hasOuterSize) {
    if (outer.flex !== undefined || outer.flexGrow !== undefined) {
      inner.flex = 1;
    }
    if (outer.width !== undefined) {
      inner.width = "100%";
    }
    if (outer.height !== undefined) {
      inner.height = "100%";
    }
  }

  return {
    outerStyle: Object.keys(outer).length ? (outer as ViewStyle) : undefined,
    innerStyle: Object.keys(inner).length ? (inner as ViewStyle) : undefined,
  };
}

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
 * GPU-composited entrance animation using opacity + translateY + subtle scale.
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
  const scale = useRef(new Animated.Value(reducedMotion ? 1 : 0.99)).current;

  useEffect(() => {
    if (reducedMotion) {
      opacity.setValue(1);
      translateY.setValue(0);
      scale.setValue(1);
      return;
    }

    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration,
        delay,
        easing: motionEasing.liquidSpring,
        useNativeDriver,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration,
        delay,
        easing: motionEasing.liquidSpring,
        useNativeDriver,
      }),
      Animated.timing(scale, {
        toValue: 1,
        duration,
        delay,
        easing: motionEasing.liquidSpring,
        useNativeDriver,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [delay, duration, opacity, reducedMotion, scale, translateY]);

  return (
    <Animated.View style={[style, { opacity, transform: [{ translateY }, { scale }] }]}>
      {children}
    </Animated.View>
  );
}

/**
 * Apple.com scroll-triggered viewport reveal (IntersectionObserver on Web, immediate entrance on Native).
 */
export function AppleScrollReveal({
  children,
  delay = 0,
  duration = motionDuration.long1,
  offset = 24,
  style,
}: PropsWithChildren<{
  delay?: number;
  duration?: number;
  offset?: number;
  style?: StyleProp<ViewStyle>;
}>) {
  const reducedMotion = useReducedMotion();
  const [revealed, setRevealed] = useState(reducedMotion);
  const hostRef = useRef<ComponentRef<typeof Animated.View> | null>(null);
  const opacity = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const translateY = useRef(new Animated.Value(reducedMotion ? 0 : offset)).current;
  const scale = useRef(new Animated.Value(reducedMotion ? 1 : 0.985)).current;

  useEffect(() => {
    if (reducedMotion) {
      setRevealed(true);
      opacity.setValue(1);
      translateY.setValue(0);
      scale.setValue(1);
      return;
    }

    if (Platform.OS !== "web" || typeof window === "undefined" || !("IntersectionObserver" in window)) {
      setRevealed(true);
      return;
    }

    const node = hostRef.current as unknown;
    if (!(node instanceof Element)) {
      setRevealed(true);
      return;
    }

    const rect = node.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.95) {
      setRevealed(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setRevealed(true);
          observer.disconnect();
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -32px 0px" },
    );

    observer.observe(node);
    const safetyTimer = window.setTimeout(() => setRevealed(true), 1200 + delay);

    return () => {
      observer.disconnect();
      window.clearTimeout(safetyTimer);
    };
  }, [delay, opacity, reducedMotion, scale, translateY]);

  useEffect(() => {
    if (!revealed || reducedMotion) return;
    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration,
        delay,
        easing: motionEasing.appleReveal,
        useNativeDriver,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration,
        delay,
        easing: motionEasing.appleReveal,
        useNativeDriver,
      }),
      Animated.timing(scale, {
        toValue: 1,
        duration,
        delay,
        easing: motionEasing.appleReveal,
        useNativeDriver,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [delay, duration, opacity, reducedMotion, revealed, scale, translateY]);

  return (
    <Animated.View ref={hostRef} style={[style, { opacity, transform: [{ translateY }, { scale }] }]}>
      {children}
    </Animated.View>
  );
}

/**
 * Spring press interaction that preserves flex/width sizing on Pressable.
 */
export function MotionSpringPress({
  children,
  onPress,
  disabled = false,
  style,
  scaleTo = 0.98,
  hoverScale = 1.008,
  accessibilityLabel,
  accessibilityRole = "button",
  accessibilityState,
}: PropsWithChildren<{
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
  hoverScale?: number;
  accessibilityLabel?: string;
  accessibilityRole?: "button" | "link" | "tab";
  accessibilityState?: { selected?: boolean; disabled?: boolean };
}>) {
  const reducedMotion = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const { outerStyle, innerStyle } = useMemo(() => splitPressableStyles(style), [style]);

  const springTo = (value: number, tension = 280, friction = 18) => {
    if (reducedMotion) {
      scale.setValue(1);
      return;
    }
    Animated.spring(scale, {
      toValue: value,
      tension,
      friction,
      useNativeDriver,
    }).start();
  };

  const triggerPressIn = () => {
    if (disabled) return;
    springTo(scaleTo, 340, 20);
  };

  const triggerPressOut = () => {
    springTo(1, 240, 15);
  };

  return (
    <Pressable
      disabled={disabled}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityRole}
      accessibilityState={{ ...accessibilityState, disabled }}
      onPress={onPress}
      onPressIn={triggerPressIn}
      onPressOut={triggerPressOut}
      onHoverIn={() => {
        if (!disabled && Platform.OS === "web") springTo(hoverScale, 250, 18);
      }}
      onHoverOut={() => {
        if (Platform.OS === "web") springTo(1, 230, 16);
      }}
      style={({ pressed }) => [
        outerStyle,
        Platform.OS === "web" && !disabled ? ({ cursor: "pointer" } as unknown as ViewStyle) : undefined,
        disabled ? { opacity: 0.52 } : undefined,
        pressed && reducedMotion ? { opacity: 0.85 } : undefined,
      ]}
    >
      <Animated.View style={[innerStyle, { transform: [{ scale }] }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

/**
 * Tactile press micro-interaction for cards and interactive surfaces.
 */
export function MotionScalePress({
  children,
  onPress,
  style,
  scaleTo = 0.98,
  accessibilityLabel,
  accessibilityRole = "button",
}: PropsWithChildren<{
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
  accessibilityLabel?: string;
  accessibilityRole?: "button" | "link" | "tab";
}>) {
  return (
    <MotionSpringPress
      onPress={onPress}
      style={style}
      scaleTo={scaleTo}
      hoverScale={1.006}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityRole}
    >
      {children}
    </MotionSpringPress>
  );
}

/**
 * Animated active navigation pill indicator with iOS spring expansion.
 */
export function MotionActivePill({
  active,
  backgroundColor,
  borderColor,
  style,
  children,
}: PropsWithChildren<{
  active: boolean;
  backgroundColor: string;
  borderColor?: string;
  style?: StyleProp<ViewStyle>;
}>) {
  const reducedMotion = useReducedMotion();
  const progress = useRef(new Animated.Value(active ? 1 : 0)).current;

  useEffect(() => {
    if (reducedMotion) {
      progress.setValue(active ? 1 : 0);
      return;
    }
    Animated.spring(progress, {
      toValue: active ? 1 : 0,
      tension: 230,
      friction: 18,
      useNativeDriver,
    }).start();
  }, [active, progress, reducedMotion]);

  const scaleX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.62, 1],
  });
  const scaleY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.84, 1],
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
            borderColor: borderColor ?? "transparent",
            borderWidth: borderColor ? StyleSheet.hairlineWidth : 0,
            opacity: progress,
            transform: [{ scaleX }, { scaleY }],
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
  size = 8,
}: {
  color: string;
  size?: number;
}) {
  const reducedMotion = useReducedMotion();
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) {
      pulse.setValue(0.5);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 1300,
          easing: motionEasing.standard,
          useNativeDriver,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 1300,
          easing: motionEasing.standard,
          useNativeDriver,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, reducedMotion]);

  const opacity = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.45, 1],
  });
  const scale = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.9, 1.15],
  });

  return (
    <Animated.View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        opacity,
        transform: [{ scale }],
      }}
    />
  );
}

/**
 * Animated vertical bar for charts with GPU-composited spring-like expansion.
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
  const scaleY = useRef(new Animated.Value(reducedMotion ? 1 : 0.06)).current;
  const opacity = useRef(new Animated.Value(reducedMotion ? 1 : 0.25)).current;

  useEffect(() => {
    if (reducedMotion) {
      scaleY.setValue(1);
      opacity.setValue(1);
      return;
    }
    scaleY.setValue(0.06);
    opacity.setValue(0.25);
    const anim = Animated.parallel([
      Animated.timing(scaleY, {
        toValue: 1,
        duration: motionDuration.long1,
        delay,
        easing: motionEasing.liquidSpring,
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
