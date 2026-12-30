import { MaterialCommunityIcons } from "@expo/vector-icons";
import { ComponentRef, createElement, ReactNode, useEffect, useRef, useState } from "react";
import {
  Image,
  ImageResizeMode,
  ImageStyle,
  Platform,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";
import { Text } from "react-native-paper";
import { SkeletonBlock } from "./skeleton";
import { radius } from "./theme";
import { useAppTheme } from "./theme-context";

/**
 * Gates mounting of offscreen heavy elements (such as remote images or video players)
 * on web until they enter/approach the viewport via IntersectionObserver.
 */
export function LazyViewportGate({
  children,
  placeholder,
  style,
  rootMargin = "280px",
}: {
  children: ReactNode;
  placeholder?: ReactNode;
  style?: StyleProp<ViewStyle>;
  rootMargin?: string;
}) {
  const hostRef = useRef<ComponentRef<typeof View> | null>(null);
  const [entered, setEntered] = useState(
    Platform.OS !== "web" ||
      typeof window === "undefined" ||
      !("IntersectionObserver" in window),
  );

  useEffect(() => {
    if (entered || Platform.OS !== "web") return;
    const node = hostRef.current as unknown;
    if (!(node instanceof Element)) {
      setEntered(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setEntered(true);
            observer.disconnect();
            break;
          }
        }
      },
      { rootMargin, threshold: 0.01 },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [entered, rootMargin]);

  return (
    <View ref={hostRef} style={style}>
      {entered ? children : (placeholder ?? <SkeletonBlock width="100%" height={220} />)}
    </View>
  );
}

/**
 * Lazy-loaded image with skeleton placeholder, native browser `loading="lazy"` on web,
 * viewport IntersectionObserver gating, and clean error fallback.
 */
export function LazyImage({
  uri,
  style,
  resizeMode = "cover",
  accessibilityLabel,
  fallbackIcon = "image-off-outline",
}: {
  uri: string;
  style?: StyleProp<ImageStyle>;
  resizeMode?: ImageResizeMode;
  accessibilityLabel?: string;
  fallbackIcon?: keyof typeof MaterialCommunityIcons.glyphMap;
}) {
  const { colors } = useAppTheme();
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setLoaded(false);
    setFailed(false);
  }, [uri]);

  const flat = StyleSheet.flatten(style) ?? {};
  const boxRadius = typeof flat.borderRadius === "number" ? flat.borderRadius : radius.medium;

  if (failed || !uri) {
    return (
      <View
        style={[
          style as ViewStyle,
          styles.fallback,
          { backgroundColor: colors.surfaceContainer, borderRadius: boxRadius },
        ]}
      >
        <MaterialCommunityIcons name={fallbackIcon} size={26} color={colors.onSurfaceVariant} />
        <Text variant="bodySmall" style={{ color: colors.onSurfaceVariant }}>
          Media unavailable
        </Text>
      </View>
    );
  }

  return (
    <LazyViewportGate
      style={[style as ViewStyle, styles.container, { borderRadius: boxRadius }]}
      placeholder={
        <SkeletonBlock
          width="100%"
          height={typeof flat.height === "number" ? flat.height : 220}
          borderRadius={boxRadius}
        />
      }
    >
      <View style={[styles.inner, { borderRadius: boxRadius }]}>
        {!loaded ? (
          <SkeletonBlock
            width="100%"
            height={typeof flat.height === "number" ? flat.height : 220}
            borderRadius={boxRadius}
            style={StyleSheet.absoluteFill}
          />
        ) : null}

        {Platform.OS === "web" ? (
          createElement("img", {
            src: uri,
            alt: accessibilityLabel ?? "",
            loading: "lazy",
            decoding: "async",
            onLoad: () => setLoaded(true),
            onError: () => setFailed(true),
            style: {
              width: "100%",
              height: "100%",
              objectFit: resizeMode === "contain" ? "contain" : "cover",
              display: "block",
              opacity: loaded ? 1 : 0,
              transition: "opacity 220ms ease",
              borderRadius: boxRadius,
            },
          })
        ) : (
          <Image
            source={{ uri }}
            accessibilityLabel={accessibilityLabel}
            resizeMode={resizeMode}
            onLoadEnd={() => setLoaded(true)}
            onError={() => setFailed(true)}
            style={[StyleSheet.absoluteFill, { opacity: loaded ? 1 : 0 }]}
          />
        )}
      </View>
    </LazyViewportGate>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: "hidden",
    position: "relative",
  },
  inner: {
    width: "100%",
    height: "100%",
    overflow: "hidden",
    position: "relative",
  },
  fallback: {
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
});
