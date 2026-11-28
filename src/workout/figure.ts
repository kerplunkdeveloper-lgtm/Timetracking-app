// Geometry for the illustrated athlete (pure functions, worklet-safe).

export type Gender = 'male' | 'female';

/* ------------------------------------------------------------------ style */
export interface Body {
  skin: string;
  skinShade: string;
  skinLight: string;
  top: string;
  topShade: string;
  topLight: string;
  shorts: string;
  shortsLight: string;
  shoe: string;
  sole: string;
  hair: string;
  // widths (viewBox units)
  shoulder: number;
  chest: number;
  waist: number;
  hips: number;
  upperArm: [number, number];
  forearm: [number, number];
  thigh: [number, number];
  calf: [number, number];
  hand: number;
}

export const BODY: Record<Gender, Body> = {
  male: {
    skin: '#D49364', skinShade: '#A66E47', skinLight: '#EDBB92',
    top: '#2F7BF6', topShade: '#1E55B3', topLight: '#6EA6FF',
    shorts: '#1B1F2B', shortsLight: '#353B4F', shoe: '#22252E', sole: '#EDEFF3', hair: '#2A1C15',
    shoulder: 17, chest: 14.5, waist: 10.6, hips: 11.8,
    upperArm: [6.6, 5.0], forearm: [5.0, 3.8], thigh: [8.8, 6.1], calf: [6.3, 4.1], hand: 2.5,
  },
  female: {
    skin: '#E8B08A', skinShade: '#BC8460', skinLight: '#F9D3B5',
    top: '#EE4F8B', topShade: '#B33266', topLight: '#FF8DB7',
    shorts: '#1F2230', shortsLight: '#3A3E54', shoe: '#2A2D38', sole: '#F4F5F8', hair: '#4A2C1C',
    shoulder: 13.8, chest: 12.2, waist: 8.8, hips: 13.2,
    upperArm: [5.5, 4.2], forearm: [4.3, 3.3], thigh: [8.6, 5.7], calf: [5.8, 3.7], hand: 2.2,
  },
};

// Joint indices in a flattened frame (x at 2i, y at 2i+1).
export const J = { head: 0, neck: 1, hip: 2, nElbow: 3, nHand: 4, fElbow: 5, fHand: 6, nKnee: 7, nFoot: 8, fKnee: 9, fFoot: 10 } as const;

/* --------------------------------------------------------------- geometry */
function f2(v: number) {
  'worklet';
  return Math.round(v * 100) / 100;
}

/** Tapered limb: width wa at joint a, wb at joint b, rounded ends. */
function taper(ax: number, ay: number, bx: number, by: number, wa: number, wb: number) {
  'worklet';
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.max(0.001, Math.sqrt(dx * dx + dy * dy));
  const px = -dy / len;
  const py = dx / len;
  const ra = wa / 2;
  const rb = wb / 2;
  return (
    `M${f2(ax + px * ra)} ${f2(ay + py * ra)}L${f2(bx + px * rb)} ${f2(by + py * rb)}` +
    `A${f2(rb)} ${f2(rb)} 0 0 0 ${f2(bx - px * rb)} ${f2(by - py * rb)}` +
    `L${f2(ax - px * ra)} ${f2(ay - py * ra)}A${f2(ra)} ${f2(ra)} 0 0 0 ${f2(ax + px * ra)} ${f2(ay + py * ra)}Z`
  );
}

function circle(cx: number, cy: number, r: number) {
  'worklet';
  return `M${f2(cx - r)} ${f2(cy)}A${f2(r)} ${f2(r)} 0 1 0 ${f2(cx + r)} ${f2(cy)}A${f2(r)} ${f2(r)} 0 1 0 ${f2(cx - r)} ${f2(cy)}Z`;
}

/** Highlight strip offset toward the upper-left light. */
function sheen(ax: number, ay: number, bx: number, by: number, wa: number, wb: number) {
  'worklet';
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.max(0.001, Math.sqrt(dx * dx + dy * dy));
  let nx = -dy / len;
  let ny = dx / len;
  if (nx + ny > 0) {
    nx = -nx;
    ny = -ny;
  }
  const o = Math.max(wa, wb) * 0.2;
  const ux = (dx / len) * Math.min(1.4, len * 0.15);
  const uy = (dy / len) * Math.min(1.4, len * 0.15);
  return taper(ax + nx * o + ux, ay + ny * o + uy, bx + nx * o - ux, by + ny * o - uy, wa * 0.34, wb * 0.34);
}

/** Torso silhouette from neck to hip: shoulders → chest → waist → hips. */
function torso(nx: number, ny: number, hx: number, hy: number, sw: number, cw: number, ww: number, hw: number) {
  'worklet';
  const dx = hx - nx;
  const dy = hy - ny;
  const L = Math.max(0.001, Math.sqrt(dx * dx + dy * dy));
  const ux = dx / L;
  const uy = dy / L;
  const px = -uy;
  const py = ux;
  const P = (t: number, w: number, side: number) => [f2(nx + ux * L * t + px * w * 0.5 * side), f2(ny + uy * L * t + py * w * 0.5 * side)];
  const [s1x, s1y] = P(0.06, sw, 1);
  const [c1x, c1y] = P(0.32, cw * 1.08, 1);
  const [w1x, w1y] = P(0.72, ww, 1);
  const [h1x, h1y] = P(1.02, hw, 1);
  const [s2x, s2y] = P(0.06, sw, -1);
  const [c2x, c2y] = P(0.32, cw * 1.08, -1);
  const [w2x, w2y] = P(0.72, ww, -1);
  const [h2x, h2y] = P(1.02, hw, -1);
  const topX = f2(nx - ux * 3.2);
  const topY = f2(ny - uy * 3.2);
  const botX = f2(hx + ux * hw * 0.35);
  const botY = f2(hy + uy * hw * 0.35);
  return `M${s1x} ${s1y}Q${c1x} ${c1y} ${w1x} ${w1y}L${h1x} ${h1y}Q${botX} ${botY} ${h2x} ${h2y}L${w2x} ${w2y}Q${c2x} ${c2y} ${s2x} ${s2y}Q${topX} ${topY} ${s1x} ${s1y}Z`;
}

/** Shoe pointing forward (to the right) along the floor, or a round toe for front views. */
function shoe(fx: number, fy: number, kx: number, ky: number, front: boolean) {
  'worklet';
  if (front) return circle(fx, fy + 0.6, 2.9);
  // forward = perpendicular to the shin, choosing the rightward option
  const dx = fx - kx;
  const dy = fy - ky;
  const len = Math.max(0.001, Math.sqrt(dx * dx + dy * dy));
  let ox = -dy / len;
  let oy = dx / len;
  if (ox < 0) {
    ox = -ox;
    oy = -oy;
  }
  return taper(fx - ox * 1.2, fy - oy * 1.2 + 0.4, fx + ox * 4.4, fy + oy * 4.4 + 0.4, 4.2, 3.2);
}

/** All body shapes in draw order (far side → torso → near side → head). */
export function shapes(get: (j: number, axis: 0 | 1) => number, b: Body, front: boolean, female: boolean): string[] {
  'worklet';
  const x = (j: number) => get(j, 0);
  const y = (j: number) => get(j, 1);
  const thighShort = (hip: number, knee: number, w: number) => {
    const sx = x(hip) + (x(knee) - x(hip)) * 0.42;
    const sy = y(hip) + (y(knee) - y(hip)) * 0.42;
    return taper(x(hip), y(hip), sx, sy, w * 1.12, w * 0.98);
  };
  const scale = front ? 1 : 0.78; // side views: narrower (depth) torso
  const hx = x(J.head);
  const hy = y(J.head);
  const nkx = x(J.neck);
  const nky = y(J.neck);
  const hdx = hx - nkx;
  const hdy = hy - nky;
  const hl = Math.max(0.001, Math.sqrt(hdx * hdx + hdy * hdy));
  const ux = hdx / hl;
  const uy = hdy / hl;
  const px = -uy;
  const py = ux;
  return [
    // 0-4 far arm + far leg
    taper(x(J.neck), y(J.neck), x(J.fElbow), y(J.fElbow), b.upperArm[0], b.upperArm[1]),
    taper(x(J.fElbow), y(J.fElbow), x(J.fHand), y(J.fHand), b.forearm[0], b.forearm[1]),
    circle(x(J.fHand), y(J.fHand), b.hand),
    taper(x(J.hip), y(J.hip), x(J.fKnee), y(J.fKnee), b.thigh[0], b.thigh[1]),
    taper(x(J.fKnee), y(J.fKnee), x(J.fFoot), y(J.fFoot), b.calf[0], b.calf[1]),
    // 5-6 far shoe + far shorts
    shoe(x(J.fFoot), y(J.fFoot), x(J.fKnee), y(J.fKnee), front),
    thighShort(J.hip, J.fKnee, b.thigh[0]),
    // 7-10 neck, torso, torso sheen, waistband/shorts
    taper(x(J.neck), y(J.neck), hx - ux * 2, hy - uy * 2, 4.8, 4.2),
    torso(x(J.neck), y(J.neck), x(J.hip), y(J.hip), b.shoulder * scale, b.chest * scale, b.waist * scale, b.hips * scale),
    sheen(x(J.neck), y(J.neck), x(J.hip), y(J.hip), b.chest * scale * 0.9, b.waist * scale * 0.8),
    taper(x(J.hip) - (x(J.hip) - x(J.neck)) * 0.16, y(J.hip) - (y(J.hip) - y(J.neck)) * 0.16, x(J.hip), y(J.hip), b.waist * scale * 1.02, b.hips * scale),
    // 11-16 near leg
    taper(x(J.hip), y(J.hip), x(J.nKnee), y(J.nKnee), b.thigh[0], b.thigh[1]),
    sheen(x(J.hip), y(J.hip), x(J.nKnee), y(J.nKnee), b.thigh[0], b.thigh[1]),
    taper(x(J.nKnee), y(J.nKnee), x(J.nFoot), y(J.nFoot), b.calf[0], b.calf[1]),
    sheen(x(J.nKnee), y(J.nKnee), x(J.nFoot), y(J.nFoot), b.calf[0], b.calf[1]),
    shoe(x(J.nFoot), y(J.nFoot), x(J.nKnee), y(J.nKnee), front),
    thighShort(J.hip, J.nKnee, b.thigh[0]),
    // 17-21 near arm
    taper(x(J.neck), y(J.neck), x(J.nElbow), y(J.nElbow), b.upperArm[0], b.upperArm[1]),
    sheen(x(J.neck), y(J.neck), x(J.nElbow), y(J.nElbow), b.upperArm[0], b.upperArm[1]),
    taper(x(J.nElbow), y(J.nElbow), x(J.nHand), y(J.nHand), b.forearm[0], b.forearm[1]),
    sheen(x(J.nElbow), y(J.nElbow), x(J.nHand), y(J.nHand), b.forearm[0], b.forearm[1]),
    circle(x(J.nHand), y(J.nHand), b.hand),
    // 22-25 head: ponytail, hair, face, ear
    female ? circle(hx - px * 6 + ux * 0.6, hy - py * 6 + uy * 0.6, 2.7) : 'M0 0',
    circle(hx + ux * 1.2 - px * 1.1, hy + uy * 1.2 - py * 1.1, 6),
    circle(hx, hy, 5.5),
    front ? 'M0 0' : circle(hx - px * 0.8, hy - py * 0.8 + 0.3, 1.25),
  ];
}

export function fills(b: Body, id: string): string[] {
  return [
    b.skinShade, b.skinShade, b.skinShade, b.skinShade, b.skinShade,
    b.shoe, b.shorts,
    b.skinShade, `url(#top-${id})`, b.topLight, b.shorts,
    b.skin, b.skinLight, b.skin, b.skinLight, b.shoe, b.shorts,
    b.skin, b.skinLight, b.skin, b.skinLight, b.skin,
    b.hair, b.hair, `url(#head-${id})`, b.skinShade,
  ];
}

export const OPACITY: Record<number, number> = { 9: 0.55, 12: 0.7, 14: 0.7, 18: 0.7, 20: 0.7 };

