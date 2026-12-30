import { createElement, useEffect, useMemo, useRef, useState } from "react";
import { Platform, StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { useReducedMotion } from "./motion";
import { useAppTheme } from "./theme-context";

export type HairlineFigureKind =
  | "barbell"
  | "billing"
  | "pulse"
  | "shield"
  | "checkin";

type HairlineTone = "hi" | "edge" | "mid" | "lo";

type Point3 = [number, number, number];

type IsoPolygon = {
  kind: "poly";
  points: Point3[];
  fill: boolean;
  tone: HairlineTone;
};

type IsoLine = {
  kind: "line";
  from: Point3;
  to: Point3;
  tone: HairlineTone;
  dashed?: boolean;
};

type IsoPath = IsoPolygon | IsoLine;

const VIEWBOX_W = 400;
const VIEWBOX_H = 320;
const CENTER_X = 200;
const CENTER_Y = 166;
const BASE_SCALE = 1.05;

/**
 * Shared Hairline Cam(45, 0.5, S) isometric 2:1 projection with gentle pointer tilt.
 */
function projectIso(
  [x, y, z]: Point3,
  tiltX: number,
  tiltY: number,
  scale = BASE_SCALE,
): [number, number] {
  const yaw = tiltX * 0.14;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const rx = x * cos - y * sin;
  const ry = x * sin + y * cos;
  const pitch = 0.5 + tiltY * 0.08;
  const sx = CENTER_X + (rx - ry) * scale;
  const sy = CENTER_Y + (rx + ry) * pitch * scale - z * scale;
  return [Number(sx.toFixed(2)), Number(sy.toFixed(2))];
}

function isoBox(
  cx: number,
  cy: number,
  cz: number,
  w: number,
  d: number,
  h: number,
  topTone: HairlineTone = "edge",
  sideTone: HairlineTone = "mid",
): IsoPath[] {
  const hx = w / 2;
  const hy = d / 2;
  const x0 = cx - hx;
  const x1 = cx + hx;
  const y0 = cy - hy;
  const y1 = cy + hy;
  const z0 = cz;
  const z1 = cz + h;

  // Painter's order for Cam(45, 0.5): right-front (+x), left-front (+y), top (+z)
  return [
    {
      kind: "poly",
      points: [
        [x1, y0, z0],
        [x1, y1, z0],
        [x1, y1, z1],
        [x1, y0, z1],
      ],
      fill: true,
      tone: sideTone,
    },
    {
      kind: "poly",
      points: [
        [x0, y1, z0],
        [x1, y1, z0],
        [x1, y1, z1],
        [x0, y1, z1],
      ],
      fill: true,
      tone: sideTone,
    },
    {
      kind: "poly",
      points: [
        [x0, y0, z1],
        [x1, y0, z1],
        [x1, y1, z1],
        [x0, y1, z1],
      ],
      fill: true,
      tone: topTone,
    },
  ];
}

function buildFloorGrid(size = 110, step = 27.5): IsoPath[] {
  const lines: IsoPath[] = [];
  for (let p = -size; p <= size; p += step) {
    lines.push({ kind: "line", from: [p, -size, 0], to: [p, size, 0], tone: "lo" });
    lines.push({ kind: "line", from: [-size, p, 0], to: [size, p, 0], tone: "lo" });
  }
  return lines;
}

function buildFigurePaths(kind: HairlineFigureKind): IsoPath[] {
  const grid = buildFloorGrid(105, 35);

  if (kind === "barbell") {
    return [
      ...grid,
      // Isometric lifting platform base
      ...isoBox(0, 0, 0, 150, 96, 10, "mid", "lo"),
      // Left upright & plate stack
      ...isoBox(-48, 0, 10, 14, 14, 72, "edge", "mid"),
      ...isoBox(-60, 0, 32, 8, 42, 42, "edge", "mid"),
      ...isoBox(-70, 0, 38, 6, 32, 30, "hi", "mid"),
      // Right upright & plate stack
      ...isoBox(48, 0, 10, 14, 14, 72, "edge", "mid"),
      ...isoBox(60, 0, 32, 8, 42, 42, "edge", "mid"),
      ...isoBox(70, 0, 38, 6, 32, 30, "hi", "mid"),
      // Barbell shaft + pulse centerline
      ...isoBox(0, 0, 51, 154, 4, 4, "hi", "edge"),
      // Floor bench prism
      ...isoBox(0, 28, 10, 62, 24, 18, "edge", "lo"),
    ];
  }

  if (kind === "billing") {
    return [
      ...grid,
      // Four stepped isometric term cards (1, 3, 6, 12 months)
      ...isoBox(-60, 16, 0, 34, 52, 22, "mid", "lo"),
      ...isoBox(-20, 8, 0, 34, 52, 40, "edge", "mid"),
      ...isoBox(20, 0, 0, 34, 52, 58, "edge", "mid"),
      ...isoBox(60, -8, 0, 34, 52, 82, "hi", "edge"),
      // Top cadence connector line
      { kind: "line", from: [-60, 16, 28], to: [-20, 8, 46], tone: "hi" },
      { kind: "line", from: [-20, 8, 46], to: [20, 0, 64], tone: "hi" },
      { kind: "line", from: [20, 0, 64], to: [60, -8, 88], tone: "hi" },
    ];
  }

  if (kind === "pulse") {
    return [
      ...grid,
      // Raised studio telemetry deck
      ...isoBox(0, 0, 0, 136, 92, 12, "mid", "lo"),
      // Activity pillars
      ...isoBox(-44, 0, 12, 16, 16, 28, "mid", "lo"),
      ...isoBox(-16, 0, 12, 16, 16, 52, "edge", "mid"),
      ...isoBox(12, 0, 12, 16, 16, 38, "mid", "lo"),
      ...isoBox(40, 0, 12, 16, 16, 74, "hi", "edge"),
      // Pulse waveform floating above deck
      { kind: "line", from: [-54, -22, 48], to: [-28, -22, 48], tone: "edge" },
      { kind: "line", from: [-28, -22, 48], to: [-14, -22, 76], tone: "hi" },
      { kind: "line", from: [-14, -22, 76], to: [2, -22, 34], tone: "hi" },
      { kind: "line", from: [2, -22, 34], to: [18, -22, 88], tone: "hi" },
      { kind: "line", from: [18, -22, 88], to: [32, -22, 56], tone: "hi" },
      { kind: "line", from: [32, -22, 56], to: [54, -22, 56], tone: "edge" },
    ];
  }

  if (kind === "shield") {
    return [
      ...grid,
      // Base security pedestal
      ...isoBox(0, 0, 0, 110, 110, 12, "mid", "lo"),
      ...isoBox(0, 0, 12, 76, 76, 14, "edge", "mid"),
      // Elevated isometric lock prism
      ...isoBox(0, 0, 26, 46, 46, 44, "hi", "edge"),
      // Verification arc lines
      { kind: "line", from: [-14, 0, 70], to: [-14, 0, 88], tone: "edge" },
      { kind: "line", from: [-14, 0, 88], to: [14, 0, 88], tone: "hi" },
      { kind: "line", from: [14, 0, 88], to: [14, 0, 70], tone: "edge" },
    ];
  }

  // checkin
  return [
    ...grid,
    // Check-in scanner pedestal & terminal deck
    ...isoBox(0, 12, 0, 92, 68, 14, "mid", "lo"),
    ...isoBox(0, -10, 14, 62, 16, 62, "edge", "mid"),
    // Active pass card floating in front
    ...isoBox(0, 18, 34, 48, 8, 34, "hi", "edge"),
    { kind: "line", from: [-16, 22, 54], to: [16, 22, 54], tone: "hi" },
    { kind: "line", from: [-16, 22, 46], to: [8, 22, 46], tone: "edge" },
  ];
}

// Shared rAF coordinator so multiple Hairline figures share one loop and idle when settled.
type RafSubscriber = () => boolean;
const subscribers = new Set<RafSubscriber>();
let rafId: number | null = null;

function tickSubscribers() {
  for (const fn of [...subscribers]) {
    if (!fn()) {
      subscribers.delete(fn);
    }
  }
  if (subscribers.size > 0 && typeof requestAnimationFrame !== "undefined") {
    rafId = requestAnimationFrame(tickSubscribers);
  } else {
    rafId = null;
  }
}

function subscribeRaf(fn: RafSubscriber) {
  subscribers.add(fn);
  if (rafId === null && typeof requestAnimationFrame !== "undefined") {
    rafId = requestAnimationFrame(tickSubscribers);
  }
}

/**
 * Pointer-reactive isometric SVG line figure adhering to lucasmarkes/hairline rules:
 * - Cam(45, 0.5, S) projection inside 400x320 viewBox
 * - 0.9px uniform hairline stroke
 * - Opaque --hairline-plate fill matching surrounding surface
 * - Single accent stroke (--hairline-hi)
 */
export function HairlineFigure({
  kind,
  plateColor,
  height = 200,
  style,
}: {
  kind: HairlineFigureKind;
  plateColor?: string;
  height?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useAppTheme();
  const reducedMotion = useReducedMotion();
  const [tilt, setTilt] = useState<[number, number]>([0, 0]);
  const currentRef = useRef<[number, number]>([0, 0]);
  const targetRef = useRef<[number, number]>([0, 0]);
  const activeRef = useRef(false);

  const paths = useMemo(() => buildFigurePaths(kind), [kind]);
  const resolvedPlate = plateColor ?? colors.surfaceContainerHigh;

  const paletteMap: Record<HairlineTone, string> = useMemo(
    () => ({
      hi: colors.primary, // #5256F5
      edge: "rgba(20, 22, 46, 0.58)",
      mid: "rgba(20, 22, 46, 0.24)",
      lo: "rgba(20, 22, 46, 0.09)",
    }),
    [colors.primary],
  );

  const wakeLoop = () => {
    if (reducedMotion || Platform.OS !== "web" || activeRef.current) return;
    activeRef.current = true;
    subscribeRaf(() => {
      const [cx, cy] = currentRef.current;
      const [tx, ty] = targetRef.current;
      const nx = cx + (tx - cx) * 0.14;
      const ny = cy + (ty - cy) * 0.14;
      currentRef.current = [nx, ny];
      setTilt([nx, ny]);
      if (Math.abs(tx - nx) < 0.002 && Math.abs(ty - ny) < 0.002) {
        currentRef.current = [tx, ty];
        setTilt([tx, ty]);
        activeRef.current = false;
        return false;
      }
      return true;
    });
  };

  useEffect(() => {
    return () => {
      activeRef.current = false;
    };
  }, []);

  if (Platform.OS !== "web") {
    // Clean geometric hairline fallback on native iOS/Android (zero extra SVG dependencies)
    return (
      <View
        style={[
          nativeStyles.box,
          { height, backgroundColor: resolvedPlate, borderColor: paletteMap.lo },
          style,
        ]}
      >
        <View style={[nativeStyles.frame, { borderColor: paletteMap.mid }]}>
          <View style={[nativeStyles.accentBar, { backgroundColor: paletteMap.hi }]} />
          <View style={[nativeStyles.subBar, { backgroundColor: paletteMap.edge }]} />
        </View>
      </View>
    );
  }

  const handlePointerMove = (event: { currentTarget: EventTarget; clientX: number; clientY: number }) => {
    if (reducedMotion) return;
    const rect = (event.currentTarget as Element).getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    targetRef.current = [Math.max(-1, Math.min(1, nx)), Math.max(-1, Math.min(1, ny))];
    wakeLoop();
  };

  const handlePointerLeave = () => {
    targetRef.current = [0, 0];
    wakeLoop();
  };

  const svgChildren = paths.map((item, idx) => {
    const stroke = paletteMap[item.tone];
    if (item.kind === "line") {
      const [x1, y1] = projectIso(item.from, tilt[0], tilt[1]);
      const [x2, y2] = projectIso(item.to, tilt[0], tilt[1]);
      return createElement("line", {
        key: `l-${idx}`,
        x1,
        y1,
        x2,
        y2,
        stroke,
        strokeWidth: 0.9,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        strokeDasharray: item.dashed ? "3 4" : undefined,
      });
    }

    const pts = item.points
      .map((pt) => projectIso(pt, tilt[0], tilt[1]).join(","))
      .join(" ");
    return createElement("polygon", {
      key: `p-${idx}`,
      points: pts,
      fill: item.fill ? resolvedPlate : "none",
      stroke,
      strokeWidth: 0.9,
      strokeLinejoin: "round",
    });
  });

  return (
    <View style={[{ height, width: "100%", alignItems: "center", justifyContent: "center" }, style]}>
      {createElement(
        "svg",
        {
          viewBox: `0 0 ${VIEWBOX_W} ${VIEWBOX_H}`,
          width: "100%",
          height: "100%",
          preserveAspectRatio: "xMidYMid meet",
          role: "img",
          "aria-hidden": true,
          onPointerMove: handlePointerMove,
          onPointerLeave: handlePointerLeave,
          style: {
            display: "block",
            maxHeight: `${height}px`,
            overflow: "visible",
          },
        },
        svgChildren,
      )}
    </View>
  );
}

const nativeStyles = StyleSheet.create({
  box: {
    width: "100%",
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  frame: {
    width: "68%",
    height: "62%",
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    gap: 10,
    padding: 16,
  },
  accentBar: {
    width: "55%",
    height: 1.5,
    borderRadius: 1,
  },
  subBar: {
    width: "75%",
    height: 1,
    borderRadius: 1,
  },
});
