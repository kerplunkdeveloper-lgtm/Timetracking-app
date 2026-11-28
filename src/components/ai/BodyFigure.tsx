import { memo } from 'react';
import Svg, { Circle, Defs, Ellipse, Line, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';

import { GRADE_COLOR, type Grade } from '@/ai/analyze';
import { isFrontView, L, mid, nearSide, type Pose, sideIds, sq, visible } from '@/ai/pose';
import { BODY, fills, type Gender, J, OPACITY, shapes } from '@/workout/figure';

const STAND_FRONT = [50, 16, 50, 25, 50, 50, 41, 37, 40, 49, 59, 37, 60, 49, 46, 69, 46, 88, 54, 69, 54, 88];
const STAND_SIDE = [50, 16, 50, 25, 50, 50, 48.7, 36.9, 49.2, 48.9, 51.3, 36.9, 50.8, 48.9, 50, 69, 50, 88, 49, 69, 48.3, 88];

/** Converts 33 landmarks into the illustrated athlete's 11-joint frame (0-100 box, feet on 88). */
export function poseToFrame(pose: Pose): { frame: number[]; front: boolean } {
  const front = isFrontView(pose);
  const P = (i: number) => sq(pose, i);
  const s = sideIds(nearSide(pose));
  const o = sideIds(s.shoulder === L.lShoulder ? 'r' : 'l');
  const ears = visible(pose.pts[L.lEar]) && visible(pose.pts[L.rEar]) ? mid(P(L.lEar), P(L.rEar)) : P(L.nose);
  const neck = mid(P(L.lShoulder), P(L.rShoulder));
  const hip = mid(P(L.lHip), P(L.rHip));
  const n = front ? sideIds('l') : s;
  const f = front ? sideIds('r') : o;
  const raw = [ears, neck, hip, P(n.elbow), P(n.wrist), P(f.elbow), P(f.wrist), P(n.knee), P(n.ankle), P(f.knee), P(f.ankle)];
  const xs = raw.map((p) => p.x);
  const ys = raw.map((p) => p.y);
  const spanY = Math.max(0.05, Math.max(...ys) - Math.min(...ys));
  const spanX = Math.max(0.05, Math.max(...xs) - Math.min(...xs));
  const k = Math.min(72 / spanY, 84 / spanX);
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2;
  const floor = Math.max(...ys);
  const frame: number[] = [];
  for (const p of raw) frame.push(50 + (p.x - cx) * k, 88 - (floor - p.y) * k);
  return { frame, front };
}

interface Props {
  pose: Pose | null;
  size: number;
  variant?: 'current' | 'ideal' | 'issues';
  gender?: Gender;
  /** Joints to flag (issues variant) keyed by figure joint index. */
  flags?: { joint: number; grade: Grade }[];
  plumb?: boolean;
}

/** The illustrated athlete posed from real tracked landmarks (or the ideal stance). */
export const BodyFigure = memo(function BodyFigure({ pose, size, variant = 'current', gender = 'male', flags = [], plumb = true }: Props) {
  const b = BODY[gender];
  const conv = pose ? poseToFrame(pose) : { frame: STAND_SIDE, front: false };
  const front = conv.front;
  const frame = variant === 'ideal' ? (front ? STAND_FRONT : STAND_SIDE) : conv.frame;
  const id = `bf-${variant}-${gender}`;
  const d = shapes((j, axis) => frame[j * 2 + axis], b, front, gender === 'female');
  const fl = fills(b, id);
  const lineColor = variant === 'ideal' ? '#22C55E' : variant === 'issues' ? '#EF4444' : '#94A3B8';
  const fx = (j: number) => frame[j * 2];
  const fy = (j: number) => frame[j * 2 + 1];
  return (
    <Svg width={size} height={size * 1.05} viewBox="0 3 100 92">
      <Defs>
        <RadialGradient id={`head-${id}`} cx="36%" cy="32%" r="72%">
          <Stop offset="0" stopColor={b.skinLight} />
          <Stop offset="0.55" stopColor={b.skin} />
          <Stop offset="1" stopColor={b.skinShade} />
        </RadialGradient>
        <LinearGradient id={`top-${id}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={b.top} />
          <Stop offset="1" stopColor={b.topShade} />
        </LinearGradient>
      </Defs>
      {plumb && <Line x1={50} y1={6} x2={50} y2={90} stroke={lineColor} strokeWidth={0.6} strokeDasharray="2 2" opacity={0.7} />}
      <Ellipse cx={50} cy={90} rx={16} ry={1.8} fill="rgba(0,0,0,0.14)" />
      {d.map((path, i) => (
        <Path key={i} d={path} fill={fl[i]} opacity={(OPACITY[i] ?? 1) * (variant === 'issues' ? 0.85 : 1)} />
      ))}
      {variant === 'issues' &&
        flags.map((f, i) => (
          <Circle key={i} cx={fx(f.joint)} cy={fy(f.joint)} r={4.2} fill={GRADE_COLOR[f.grade]} opacity={0.45} stroke={GRADE_COLOR[f.grade]} strokeWidth={0.8} />
        ))}
    </Svg>
  );
});

/** Maps posture metrics to the figure joints that show the problem. */
export const METRIC_FIGURE_JOINT: Record<string, number> = {
  head: J.head,
  shoulder: J.neck,
  spine: J.neck,
  hip: J.hip,
  knee: J.nKnee,
  ankle: J.nFoot,
  symmetry: J.hip,
};
