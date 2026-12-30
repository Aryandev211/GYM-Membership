import { LinearGradient } from "expo-linear-gradient";
import { createElement, useEffect, useId, useRef } from "react";
import { Animated, Easing, Platform, StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { useReducedMotion } from "./motion";
import { brandWaveColors } from "./theme";

const useNativeDriver = Platform.OS !== "web";

/**
 * Animated two-piece interlocking crescent crest inspired by the video's splash & header mark.
 * Animates from separated halves (`mergeProgress = 0`) into a unified glowing orb (`mergeProgress = 1`).
 */
export function PulseCrestGlyph({
  size = 38,
  mergeProgress,
  style,
}: {
  size?: number;
  mergeProgress?: Animated.Value;
  style?: StyleProp<ViewStyle>;
}) {
  const uid = useId().replace(/:/g, "");

  if (Platform.OS === "web") {
    const topGradId = `pulseTop-${uid}`;
    const botGradId = `pulseBot-${uid}`;
    const glowId = `pulseGlow-${uid}`;

    const topPetal = createElement(
      "svg",
      {
        viewBox: "0 0 100 100",
        width: size,
        height: size,
        style: { display: "block", overflow: "visible" },
      },
      [
        createElement(
          "defs",
          { key: "defs" },
          [
            createElement(
              "linearGradient",
              { key: "tg", id: topGradId, x1: "0%", y1: "0%", x2: "100%", y2: "100%" },
              [
                createElement("stop", { key: "s1", offset: "0%", stopColor: "#FFFFFF" }),
                createElement("stop", { key: "s2", offset: "65%", stopColor: "#E4EEFF" }),
                createElement("stop", { key: "s3", offset: "100%", stopColor: "#A9C5FF" }),
              ],
            ),
            createElement(
              "filter",
              { key: "gl", id: glowId, x: "-30%", y: "-30%", width: "160%", height: "160%" },
              createElement("feDropShadow", {
                dx: 0,
                dy: 2,
                stdDeviation: 3,
                floodColor: "#141645",
                floodOpacity: 0.25,
              }),
            ),
          ],
        ),
        createElement("path", {
          key: "p1",
          d: "M 16 54 C 16 27 36 11 63 14 C 75 15.5 84 22 86 29 C 74 28 60 33 49 44 C 38 55 31 66 25 69 C 19 66 16 60 16 54 Z",
          fill: `url(#${topGradId})`,
          filter: `url(#${glowId})`,
        }),
      ],
    );

    const bottomPetal = createElement(
      "svg",
      {
        viewBox: "0 0 100 100",
        width: size,
        height: size,
        style: { display: "block", overflow: "visible" },
      },
      [
        createElement(
          "defs",
          { key: "defs" },
          createElement(
            "linearGradient",
            { id: botGradId, x1: "0%", y1: "0%", x2: "100%", y2: "100%" },
            [
              createElement("stop", { key: "s1", offset: "0%", stopColor: "#89ADFF" }),
              createElement("stop", { key: "s2", offset: "55%", stopColor: "#B794FF" }),
              createElement("stop", { key: "s3", offset: "100%", stopColor: "#E8A4FF" }),
            ],
          ),
        ),
        createElement("path", {
          key: "p2",
          d: "M 84 46 C 84 73 64 89 37 86 C 25 84.5 16 78 14 71 C 26 72 40 67 51 56 C 62 45 69 34 75 31 C 81 34 84 40 84 46 Z",
          fill: `url(#${botGradId})`,
        }),
      ],
    );

    if (!mergeProgress) {
      return (
        <View style={[{ width: size, height: size, position: "relative" }, style]}>
          <View style={StyleSheet.absoluteFill}>{bottomPetal}</View>
          <View style={StyleSheet.absoluteFill}>{topPetal}</View>
        </View>
      );
    }

    const topTx = mergeProgress.interpolate({ inputRange: [0, 1], outputRange: [-size * 0.24, 0] });
    const topTy = mergeProgress.interpolate({ inputRange: [0, 1], outputRange: [-size * 0.14, 0] });
    const topRot = mergeProgress.interpolate({ inputRange: [0, 1], outputRange: ["-26deg", "0deg"] });
    const botTx = mergeProgress.interpolate({ inputRange: [0, 1], outputRange: [size * 0.24, 0] });
    const botTy = mergeProgress.interpolate({ inputRange: [0, 1], outputRange: [size * 0.14, 0] });
    const botRot = mergeProgress.interpolate({ inputRange: [0, 1], outputRange: ["26deg", "0deg"] });
    const petalOpacity = mergeProgress.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 1, 1] });

    return (
      <View style={[{ width: size, height: size, position: "relative" }, style]}>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: petalOpacity,
              transform: [{ translateX: botTx }, { translateY: botTy }, { rotate: botRot }],
            },
          ]}
        >
          {bottomPetal}
        </Animated.View>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: petalOpacity,
              transform: [{ translateX: topTx }, { translateY: topTy }, { rotate: topRot }],
            },
          ]}
        >
          {topPetal}
        </Animated.View>
      </View>
    );
  }

  // Native iOS/Android dual-crescent crest built with LinearGradient arcs
  const ringRadius = size * 0.5;
  const topTx = mergeProgress
    ? mergeProgress.interpolate({ inputRange: [0, 1], outputRange: [-size * 0.22, 0] })
    : 0;
  const botTx = mergeProgress
    ? mergeProgress.interpolate({ inputRange: [0, 1], outputRange: [size * 0.22, 0] })
    : 0;
  const topRot = mergeProgress
    ? mergeProgress.interpolate({ inputRange: [0, 1], outputRange: ["-32deg", "-12deg"] })
    : "-12deg";
  const botRot = mergeProgress
    ? mergeProgress.interpolate({ inputRange: [0, 1], outputRange: ["32deg", "168deg"] })
    : "168deg";

  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: ringRadius,
          alignItems: "center",
          justifyContent: "center",
        },
        style,
      ]}
    >
      <Animated.View
        style={{
          position: "absolute",
          width: size * 0.86,
          height: size * 0.44,
          borderTopLeftRadius: size * 0.46,
          borderTopRightRadius: size * 0.46,
          borderBottomLeftRadius: size * 0.14,
          borderBottomRightRadius: size * 0.36,
          overflow: "hidden",
          top: size * 0.1,
          left: size * 0.06,
          transform: [{ translateX: topTx }, { rotate: topRot }],
        }}
      >
        <LinearGradient
          colors={["#FFFFFF", "#CFE0FF"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
      <Animated.View
        style={{
          position: "absolute",
          width: size * 0.86,
          height: size * 0.44,
          borderTopLeftRadius: size * 0.46,
          borderTopRightRadius: size * 0.46,
          borderBottomLeftRadius: size * 0.14,
          borderBottomRightRadius: size * 0.36,
          overflow: "hidden",
          bottom: size * 0.1,
          right: size * 0.06,
          transform: [{ translateX: botTx }, { rotate: botRot }],
        }}
      >
        <LinearGradient
          colors={["#8AB1FF", "#DE95FF"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );
}

/**
 * Multi-layered diagonal curved ribbon wave backdrop from the video.
 * Renders crisp cubic Bezier ribbons on Web and layered sweeping gradient arcs on Native.
 */
export function WaveRibbonBackground({
  animated = true,
  style,
}: {
  animated?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const uid = useId().replace(/:/g, "");
  const reducedMotion = useReducedMotion();
  const drift = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!animated || reducedMotion) {
      drift.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(drift, {
          toValue: 1,
          duration: 6500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver,
        }),
        Animated.timing(drift, {
          toValue: 0,
          duration: 6500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [animated, drift, reducedMotion]);

  const driftX = drift.interpolate({ inputRange: [0, 1], outputRange: [-10, 12] });
  const driftY = drift.interpolate({ inputRange: [0, 1], outputRange: [6, -8] });

  if (Platform.OS === "web") {
    const bgId = `waveBg-${uid}`;
    const r1Id = `waveR1-${uid}`;
    const r2Id = `waveR2-${uid}`;
    const r3Id = `waveR3-${uid}`;
    const r4Id = `waveR4-${uid}`;

    const svgNode = createElement(
      "svg",
      {
        viewBox: "0 0 430 420",
        width: "100%",
        height: "100%",
        preserveAspectRatio: "xMidYMid slice",
        "aria-hidden": true,
        style: { display: "block", width: "100%", height: "100%" },
      },
      [
        createElement("defs", { key: "defs" }, [
          createElement(
            "linearGradient",
            { key: "bg", id: bgId, x1: "0%", y1: "0%", x2: "100%", y2: "100%" },
            [
              createElement("stop", { key: "1", offset: "0%", stopColor: "#1F2487" }),
              createElement("stop", { key: "2", offset: "55%", stopColor: "#2F35B5" }),
              createElement("stop", { key: "3", offset: "100%", stopColor: "#1B1E66" }),
            ],
          ),
          createElement(
            "linearGradient",
            { key: "r1", id: r1Id, x1: "0%", y1: "0%", x2: "100%", y2: "80%" },
            [
              createElement("stop", { key: "1", offset: "0%", stopColor: "#3D46F2" }),
              createElement("stop", { key: "2", offset: "55%", stopColor: "#5463FA" }),
              createElement("stop", { key: "3", offset: "100%", stopColor: "#7E6AFA" }),
            ],
          ),
          createElement(
            "linearGradient",
            { key: "r2", id: r2Id, x1: "0%", y1: "20%", x2: "100%", y2: "70%" },
            [
              createElement("stop", { key: "1", offset: "0%", stopColor: "#5B84FA" }),
              createElement("stop", { key: "2", offset: "55%", stopColor: "#7B9BFC" }),
              createElement("stop", { key: "3", offset: "100%", stopColor: "#A97FFA" }),
            ],
          ),
          createElement(
            "linearGradient",
            { key: "r3", id: r3Id, x1: "0%", y1: "30%", x2: "100%", y2: "65%" },
            [
              createElement("stop", { key: "1", offset: "0%", stopColor: "#9779FA" }),
              createElement("stop", { key: "2", offset: "55%", stopColor: "#C182FB" }),
              createElement("stop", { key: "3", offset: "100%", stopColor: "#DF84FC" }),
            ],
          ),
          createElement(
            "linearGradient",
            { key: "r4", id: r4Id, x1: "0%", y1: "0%", x2: "100%", y2: "100%" },
            [
              createElement("stop", { key: "1", offset: "0%", stopColor: "#262B8D" }),
              createElement("stop", { key: "2", offset: "100%", stopColor: "#464DF0" }),
            ],
          ),
        ]),
        createElement("rect", { key: "base", x: 0, y: 0, width: 430, height: 420, fill: `url(#${bgId})` }),
        // Upper right deep-cobalt wave fold
        createElement("path", {
          key: "w0",
          d: "M 135 -40 C 205 60 285 95 450 55 L 450 -40 Z",
          fill: `url(#${r4Id})`,
          opacity: 0.9,
        }),
        // Main vibrant indigo ribbon sweeping down from left to bottom right
        createElement("path", {
          key: "w1",
          d: "M -40 85 C 85 105 185 45 275 110 C 350 165 405 170 465 145 L 465 360 L -40 360 Z",
          fill: `url(#${r1Id})`,
          opacity: 0.95,
        }),
        // Bright sky-periwinkle diagonal wave band
        createElement("path", {
          key: "w2",
          d: "M -40 165 C 75 175 170 110 265 150 C 345 185 405 190 465 155 L 465 255 C 395 290 315 275 235 245 C 145 210 65 245 -40 245 Z",
          fill: `url(#${r2Id})`,
          opacity: 0.92,
        }),
        // Orchid-violet ribbon crest
        createElement("path", {
          key: "w3",
          d: "M -40 240 C 60 220 145 195 235 230 C 325 265 395 255 465 215 L 465 320 C 380 340 295 315 205 295 C 115 275 45 305 -40 315 Z",
          fill: `url(#${r3Id})`,
          opacity: 0.9,
        }),
        // Deep royal foreground wave hugging the bottom edge behind the white sheet
        createElement("path", {
          key: "w4",
          d: "M -40 295 C 75 255 185 270 285 305 C 365 332 420 315 465 290 L 465 430 L -40 430 Z",
          fill: "#1E2279",
          opacity: 0.94,
        }),
      ],
    );

    return (
      <View style={[StyleSheet.absoluteFill, { overflow: "hidden", backgroundColor: brandWaveColors.deepMidnight }, style]}>
        <Animated.View
          style={{
            position: "absolute",
            top: -12,
            bottom: -12,
            left: -18,
            right: -18,
            transform: [{ translateX: driftX }, { translateY: driftY }],
          }}
        >
          {svgNode}
        </Animated.View>
      </View>
    );
  }

  // Native smooth curved wave layers
  return (
    <View style={[StyleSheet.absoluteFill, { overflow: "hidden", backgroundColor: brandWaveColors.deepMidnight }, style]}>
      <LinearGradient
        colors={["#1E227D", "#3B43EC", "#1A1D63"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <Animated.View
        style={{
          position: "absolute",
          top: -30,
          left: "-18%",
          width: "136%",
          height: "95%",
          borderRadius: 240,
          overflow: "hidden",
          transform: [{ translateX: driftX }, { rotate: "-11deg" }],
        }}
      >
        <LinearGradient
          colors={["#3B44EF", "#6C9DFC", "#9A7DFA"]}
          start={{ x: 0, y: 0.2 }}
          end={{ x: 1, y: 0.9 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
      <Animated.View
        style={{
          position: "absolute",
          top: "32%",
          left: "-22%",
          width: "144%",
          height: "66%",
          borderRadius: 260,
          overflow: "hidden",
          transform: [{ translateY: driftY }, { rotate: "8deg" }],
        }}
      >
        <LinearGradient
          colors={["#7BA2FC", "#B882FA", "#DE84FC"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
      <View
        style={{
          position: "absolute",
          bottom: -55,
          left: "-15%",
          width: "135%",
          height: "44%",
          borderRadius: 220,
          backgroundColor: "#1E2279",
          opacity: 0.92,
          transform: [{ rotate: "-5deg" }],
        }}
      />
    </View>
  );
}

/**
 * Organic white convex curved sheet top edge matching the video's transition from wave header to white form sheet.
 */
export function CurvedSheetTop({
  fill = "#FFFFFF",
  height = 34,
}: {
  fill?: string;
  height?: number;
}) {
  if (Platform.OS === "web") {
    return (
      <View style={{ width: "100%", height, overflow: "hidden", marginBottom: -1 }} pointerEvents="none">
        {createElement(
          "svg",
          {
            viewBox: "0 0 430 40",
            width: "100%",
            height: "100%",
            preserveAspectRatio: "none",
            "aria-hidden": true,
            style: { display: "block" },
          },
          createElement("path", {
            d: "M 0 34 C 95 36 165 6 290 6 C 365 6 405 15 430 24 L 430 41 L 0 41 Z",
            fill,
          }),
        )}
      </View>
    );
  }

  return (
    <View style={{ width: "100%", height, overflow: "hidden", marginBottom: -1 }} pointerEvents="none">
      <View
        style={{
          position: "absolute",
          top: 4,
          left: "-12%",
          right: "-12%",
          height: height * 2.8,
          borderTopLeftRadius: 220,
          borderTopRightRadius: 190,
          backgroundColor: fill,
        }}
      />
    </View>
  );
}
