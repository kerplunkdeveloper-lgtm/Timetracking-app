// Shared pose types + geometry for AI Analysis (MediaPipe / ML Kit 33-point layout).

/** One tracked body point. x/y are 0..1 across the camera frame as displayed. */
export interface Pt {
  x: number;
  y: number;
  /** Confidence 0..1 (0 = not detected). */
  v: number;
}

/** A tracked body: 33 points + the displayed frame's width/height ratio. */
export interface Pose {
  pts: Pt[];
  aspect: number;
}

export const L = {
  nose: 0,
  lEye: 2,
  rEye: 5,
  lEar: 7,
  rEar: 8,
  lShoulder: 11,
  rShoulder: 12,
  lElbow: 13,
  rElbow: 14,
  lWrist: 15,
  rWrist: 16,
  lHip: 23,
  rHip: 24,
  lKnee: 25,
  rKnee: 26,
  lAnkle: 27,
  rAnkle: 28,
  lHeel: 29,
  rHeel: 30,
  lToe: 31,
  rToe: 32,
} as const;

/** Skeleton bones drawn over the camera (body only — face reduced to ears/nose). */
export const BONES: [number, number][] = [
  [L.lEar, L.lEye], [L.lEye, L.nose], [L.nose, L.rEye], [L.rEye, L.rEar],
  [L.lShoulder, L.rShoulder],
  [L.lShoulder, L.lElbow], [L.lElbow, L.lWrist],
  [L.rShoulder, L.rElbow], [L.rElbow, L.rWrist],
  [L.lShoulder, L.lHip], [L.rShoulder, L.rHip], [L.lHip, L.rHip],
  [L.lHip, L.lKnee], [L.lKnee, L.lAnkle], [L.lAnkle, L.lHeel], [L.lHeel, L.lToe], [L.lAnkle, L.lToe],
  [L.rHip, L.rKnee], [L.rKnee, L.rAnkle], [L.rAnkle, L.rHeel], [L.rHeel, L.rToe], [L.rAnkle, L.rToe],
];

/** Joints shown as dots (the 33-point set minus inner face/hand points). */
export const JOINTS = [0, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32];

export const MIN_VIS = 0.35;

export const visible = (p: Pt | undefined) => !!p && p.v >= MIN_VIS;

/** Points in square units (x scaled by aspect) so angles are true angles. */
export function sq(pose: Pose, i: number) {
  const p = pose.pts[i];
  return { x: p.x * pose.aspect, y: p.y, v: p.v };
}

export function mid(a: { x: number; y: number }, b: { x: number; y: number }) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export function dist(a: { x: number; y: number }, b: { x: number; y: number }) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Angle ABC in degrees (vertex B). */
export function angle(a: { x: number; y: number }, b: { x: number; y: number }, c: { x: number; y: number }) {
  const v1x = a.x - b.x;
  const v1y = a.y - b.y;
  const v2x = c.x - b.x;
  const v2y = c.y - b.y;
  const d = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
  if (d === 0) return 180;
  const cos = Math.min(1, Math.max(-1, (v1x * v2x + v1y * v2y) / d));
  return (Math.acos(cos) * 180) / Math.PI;
}

/** Angle of segment a→b away from vertical, in degrees (0 = perfectly vertical). */
export function fromVertical(a: { x: number; y: number }, b: { x: number; y: number }) {
  return (Math.atan2(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) * 180) / Math.PI;
}

/** Angle of segment a→b away from horizontal, in degrees. */
export function fromHorizontal(a: { x: number; y: number }, b: { x: number; y: number }) {
  return (Math.atan2(Math.abs(b.y - a.y), Math.abs(b.x - a.x)) * 180) / Math.PI;
}

/** True when the core body (shoulders, hips, knees, ankles on at least one side) is in view. */
export function bodyInFrame(pose: Pose | null) {
  if (!pose) return false;
  const side = (s: number, h: number, k: number, a: number) => [s, h, k, a].every((i) => visible(pose.pts[i]));
  return side(L.lShoulder, L.lHip, L.lKnee, L.lAnkle) || side(L.rShoulder, L.rHip, L.rKnee, L.rAnkle);
}

/** Which side faces the camera better (side views), by summed confidence. */
export function nearSide(pose: Pose): 'l' | 'r' {
  const s = (ids: number[]) => ids.reduce((t, i) => t + (pose.pts[i]?.v ?? 0), 0);
  return s([L.lShoulder, L.lHip, L.lKnee, L.lAnkle, L.lEar]) >= s([L.rShoulder, L.rHip, L.rKnee, L.rAnkle, L.rEar]) ? 'l' : 'r';
}

export function sideIds(side: 'l' | 'r') {
  return side === 'l'
    ? { ear: L.lEar, shoulder: L.lShoulder, elbow: L.lElbow, wrist: L.lWrist, hip: L.lHip, knee: L.lKnee, ankle: L.lAnkle, toe: L.lToe }
    : { ear: L.rEar, shoulder: L.rShoulder, elbow: L.rElbow, wrist: L.rWrist, hip: L.rHip, knee: L.rKnee, ankle: L.rAnkle, toe: L.rToe };
}

/** Front view when shoulders are wide relative to the torso; otherwise a side view. */
export function isFrontView(pose: Pose) {
  const ls = sq(pose, L.lShoulder);
  const rs = sq(pose, L.rShoulder);
  const lh = sq(pose, L.lHip);
  const rh = sq(pose, L.rHip);
  const torso = dist(mid(ls, rs), mid(lh, rh));
  return torso > 0 && Math.abs(ls.x - rs.x) / torso > 0.42;
}

/**
 * Exponential smoothing per point: steadies the skeleton without lag on big
 * moves (the blend speeds up when a point jumps).
 */
export function smoother() {
  let prev: Pt[] | null = null;
  return (pose: Pose | null): Pose | null => {
    if (!pose) {
      prev = null;
      return null;
    }
    if (!prev || prev.length !== pose.pts.length) {
      prev = pose.pts.map((p) => ({ ...p }));
      return { ...pose, pts: prev };
    }
    const out = pose.pts.map((p, i) => {
      const q = prev![i];
      const jump = Math.hypot(p.x - q.x, p.y - q.y);
      const k = Math.min(0.85, 0.45 + jump * 4);
      return { x: q.x + (p.x - q.x) * k, y: q.y + (p.y - q.y) * k, v: p.v };
    });
    prev = out;
    return { ...pose, pts: out };
  };
}

/** Compact storage form for reports: [x, y, v] rounded. */
export function packPose(pose: Pose): { a: number; p: number[][] } {
  const r = (n: number) => Math.round(n * 1000) / 1000;
  return { a: r(pose.aspect), p: pose.pts.map((p) => [r(p.x), r(p.y), r(p.v)]) };
}

export function unpackPose(s: { a: number; p: number[][] } | undefined): Pose | null {
  if (!s || !Array.isArray(s.p)) return null;
  return { aspect: s.a || 0.75, pts: s.p.map(([x, y, v]) => ({ x, y, v })) };
}

/**
 * Maps a pose (normalised to the camera frame) onto a view that shows the
 * frame with "cover" scaling, so the skeleton lines up after cropping.
 */
export function toView(pose: Pose, viewW: number, viewH: number): Pose {
  if (!viewW || !viewH) return pose;
  const va = pose.aspect;
  const ca = viewW / viewH;
  if (Math.abs(va - ca) < 0.01) return pose;
  if (va > ca) {
    // frame is wider than the view: sides are cropped
    const dispW = viewH * va;
    const off = (dispW - viewW) / 2;
    return { aspect: ca, pts: pose.pts.map((p) => ({ x: (p.x * dispW - off) / viewW, y: p.y, v: p.v })) };
  }
  const dispH = viewW / va;
  const off = (dispH - viewH) / 2;
  return { aspect: ca, pts: pose.pts.map((p) => ({ x: p.x, y: (p.y * dispH - off) / viewH, v: p.v })) };
}
