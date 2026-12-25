import React from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";

import { PIC_BG, PICS, type SvgPrimitive } from "@/shared/moreum";

interface PicIllustrationProps {
  id: string;
  index: 0 | 1;
  width?: number | `${number}%`;
  height?: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

function renderPrimitive(p: SvgPrimitive, idx: number) {
  if (p.kind === "circle") {
    return <Circle key={idx} cx={p.cx} cy={p.cy} r={p.r} fill={p.fill} />;
  }
  if (p.kind === "rect") {
    return (
      <Rect
        key={idx}
        x={p.x}
        y={p.y}
        width={p.w}
        height={p.h}
        rx={p.rx ?? 0}
        fill={p.fill}
      />
    );
  }
  return (
    <Path
      key={idx}
      d={p.d}
      fill="none"
      stroke={p.stroke}
      strokeWidth={p.strokeWidth ?? 5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

export function PicIllustration({
  id,
  index,
  width = "100%",
  height,
  borderRadius = 14,
  style,
}: PicIllustrationProps) {
  const pair = PICS[id];
  if (!pair) return null;
  const shapes = pair[index].shapes;

  return (
    <View
      style={[
        {
          width,
          ...(height ? { height } : { aspectRatio: 4 / 3 }),
          borderRadius,
          overflow: "hidden",
          backgroundColor: PIC_BG,
        },
        style,
      ]}
    >
      <Svg width="100%" height="100%" viewBox="0 0 120 90">
        <Rect x={0} y={0} width={120} height={90} fill={PIC_BG} />
        {shapes.map(renderPrimitive)}
      </Svg>
    </View>
  );
}
