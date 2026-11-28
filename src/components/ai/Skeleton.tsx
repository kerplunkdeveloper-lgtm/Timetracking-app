import { memo } from 'react';
import Svg, { Circle, G, Line } from 'react-native-svg';

import { GRADE_COLOR, type Grade } from '@/ai/analyze';
import { BONES, JOINTS, MIN_VIS, type Pose } from '@/ai/pose';

interface Props {
  pose: Pose | null;
  width: number;
  height: number;
  /** Per-joint grade colours (default: healthy green). */
  marks?: Record<number, Grade>;
  color?: string;
}

/** Glowing 33-point skeleton drawn over the camera feed. */
export const Skeleton = memo(function Skeleton({ pose, width, height, marks = {}, color = '#3DFF8A' }: Props) {
  if (!pose || !width || !height) return null;
  const P = pose.pts;
  const X = (i: number) => P[i].x * width;
  const Y = (i: number) => P[i].y * height;
  const ok = (i: number) => (P[i]?.v ?? 0) >= MIN_VIS;
  const tint = (i: number) => (marks[i] ? GRADE_COLOR[marks[i]] : color);
  const r = Math.max(3.5, width / 70);
  return (
    <Svg width={width} height={height} style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
      {/* glow pass */}
      <G opacity={0.35}>
        {BONES.map(([a, b], k) =>
          ok(a) && ok(b) ? <Line key={k} x1={X(a)} y1={Y(a)} x2={X(b)} y2={Y(b)} stroke={marks[a] || marks[b] ? tint(marks[a] ? a : b) : color} strokeWidth={r * 2.6} strokeLinecap="round" /> : null,
        )}
      </G>
      {BONES.map(([a, b], k) =>
        ok(a) && ok(b) ? <Line key={k} x1={X(a)} y1={Y(a)} x2={X(b)} y2={Y(b)} stroke="#FFFFFF" strokeOpacity={0.92} strokeWidth={r * 0.7} strokeLinecap="round" /> : null,
      )}
      {JOINTS.map((i) =>
        ok(i) ? (
          <G key={i}>
            <Circle cx={X(i)} cy={Y(i)} r={r * 1.9} fill={tint(i)} opacity={marks[i] ? 0.45 : 0.25} />
            <Circle cx={X(i)} cy={Y(i)} r={r} fill={tint(i)} stroke="#FFFFFF" strokeWidth={1.4} />
          </G>
        ) : null,
      )}
    </Svg>
  );
});
