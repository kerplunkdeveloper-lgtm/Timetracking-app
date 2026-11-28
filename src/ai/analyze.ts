// Turns tracked poses into posture scores, rep counts and coaching feedback.
import { angle, dist, fromHorizontal, fromVertical, isFrontView, L, mid, nearSide, type Pose, sideIds, sq, visible } from './pose';

/* ------------------------------------------------------------------ modes */
export type AnalysisMode = 'posture' | 'squat' | 'pushup' | 'deadlift' | 'plank';

export interface ModeInfo {
  id: AnalysisMode;
  name: string;
  short: string;
  icon: string;
  kind: 'posture' | 'reps' | 'hold';
  /** Camera placement hint shown before starting. */
  view: string;
  /** Exercise id from the Home Workout library used for the illustration. */
  figure: string;
  blurb: string;
}

export const MODES: ModeInfo[] = [
  { id: 'posture', name: 'Posture Analysis', short: 'Posture', icon: 'body', kind: 'posture', view: 'Stand facing the camera or side-on · full body in frame', figure: 'mountain_pose', blurb: '33-point alignment scan of head, shoulders, spine, hips, knees and ankles.' },
  { id: 'squat', name: 'Squat Analysis', short: 'Squat', icon: 'chevron-down-circle', kind: 'reps', view: 'Side view · phone at hip height, 2–3 m away', figure: 'squats', blurb: 'Counts reps and checks depth, torso angle and knee tracking.' },
  { id: 'pushup', name: 'Push-up Analysis', short: 'Push-up', icon: 'fitness', kind: 'reps', view: 'Side view · phone on the floor, 2 m away', figure: 'push_ups', blurb: 'Counts reps and checks elbow depth and a straight body line.' },
  { id: 'deadlift', name: 'Deadlift Analysis', short: 'Deadlift', icon: 'barbell', kind: 'reps', view: 'Side view · full body in frame', figure: 'hamstring_stretch', blurb: 'Hip-hinge tracking: lockout, hinge depth and knee bend.' },
  { id: 'plank', name: 'Plank Analysis', short: 'Plank', icon: 'remove', kind: 'hold', view: 'Side view · phone on the floor, 2 m away', figure: 'plank', blurb: 'Times your plank and scores how straight your body line stays.' },
];

export const modeById = (id: string) => MODES.find((m) => m.id === id) ?? MODES[0];

/* --------------------------------------------------------------- scoring */
export type MetricKey = 'head' | 'shoulder' | 'spine' | 'hip' | 'knee' | 'ankle' | 'symmetry';

export const METRIC_LABEL: Record<MetricKey, string> = {
  head: 'Head Position',
  shoulder: 'Shoulder Alignment',
  spine: 'Spine Alignment',
  hip: 'Hip Alignment',
  knee: 'Knee Alignment',
  ankle: 'Ankle Alignment',
  symmetry: 'Body Symmetry',
};

export const METRIC_KEYS = Object.keys(METRIC_LABEL) as MetricKey[];

/** Joints each metric is judged on (used to colour the skeleton). */
export const METRIC_JOINTS: Record<MetricKey, number[]> = {
  head: [L.nose, L.lEar, L.rEar],
  shoulder: [L.lShoulder, L.rShoulder],
  spine: [L.lShoulder, L.rShoulder, L.lHip, L.rHip],
  hip: [L.lHip, L.rHip],
  knee: [L.lKnee, L.rKnee],
  ankle: [L.lAnkle, L.rAnkle, L.lHeel, L.rHeel, L.lToe, L.rToe],
  symmetry: [],
};

export type Grade = 'good' | 'warn' | 'bad';
export const grade = (score: number): Grade => (score >= 85 ? 'good' : score >= 70 ? 'warn' : 'bad');
export const GRADE_COLOR: Record<Grade, string> = { good: '#22C55E', warn: '#F59E0B', bad: '#EF4444' };

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
/** 100 while `value <= ok`, then drops `perUnit` points for each unit beyond. */
const falloff = (value: number, ok: number, perUnit: number) => clamp(100 - Math.max(0, value - ok) * perUnit);

export interface PostureResult {
  view: 'front' | 'side';
  metrics: Record<MetricKey, number>;
  score: number;
}

const WEIGHTS: Record<MetricKey, number> = { head: 1.2, shoulder: 1.1, spine: 1.4, hip: 1, knee: 0.9, ankle: 0.7, symmetry: 0.8 };

/** Scores one frame of a standing posture scan. Returns null when the body isn't fully visible. */
export function analyzePosture(pose: Pose): PostureResult | null {
  const need = [L.lShoulder, L.rShoulder, L.lHip, L.rHip];
  if (!need.some((i) => visible(pose.pts[i]))) return null;
  const front = isFrontView(pose);
  const m = front ? frontMetrics(pose) : sideMetrics(pose);
  if (!m) return null;
  let total = 0;
  let w = 0;
  for (const k of METRIC_KEYS) {
    total += m[k] * WEIGHTS[k];
    w += WEIGHTS[k];
  }
  return { view: front ? 'front' : 'side', metrics: m, score: clamp(total / w) };
}

function frontMetrics(pose: Pose): Record<MetricKey, number> | null {
  const P = (i: number) => sq(pose, i);
  const ids = [L.lShoulder, L.rShoulder, L.lHip, L.rHip, L.lKnee, L.rKnee, L.lAnkle, L.rAnkle];
  if (!ids.every((i) => visible(pose.pts[i]))) return null;
  const ls = P(L.lShoulder), rs = P(L.rShoulder), lh = P(L.lHip), rh = P(L.rHip);
  const lk = P(L.lKnee), rk = P(L.rKnee), la = P(L.lAnkle), ra = P(L.rAnkle);
  const sw = Math.max(0.001, dist(ls, rs));
  const hw = Math.max(0.001, dist(lh, rh));
  const sMid = mid(ls, rs);
  const hMid = mid(lh, rh);

  // Head: nose centred over the shoulders, ears level.
  const nose = P(L.nose);
  const headOffset = visible(pose.pts[L.nose]) ? (Math.abs(nose.x - sMid.x) / sw) * 100 : 0;
  const earTilt = visible(pose.pts[L.lEar]) && visible(pose.pts[L.rEar]) ? fromHorizontal(P(L.lEar), P(L.rEar)) : 0;
  const head = Math.min(falloff(headOffset, 6, 2.2), falloff(earTilt, 3, 5));

  const shoulder = falloff(fromHorizontal(ls, rs), 1.5, 7);
  const spine = falloff(fromVertical(hMid, sMid), 1.5, 7);
  const hip = falloff(fromHorizontal(lh, rh), 1.5, 8);

  // Knees: each knee should sit on the hip→ankle line (no knock-knee / bow-leg).
  const kneeDev = (h: typeof lh, k: typeof lk, a: typeof la) => {
    const t = (k.y - h.y) / Math.max(0.001, a.y - h.y);
    const lineX = h.x + (a.x - h.x) * t;
    return (Math.abs(k.x - lineX) / hw) * 100;
  };
  const knee = falloff(Math.max(kneeDev(lh, lk, la), kneeDev(rh, rk, ra)), 8, 2.2);

  // Ankles: feet level and roughly hip-width apart.
  const stance = dist(la, ra) / hw;
  const ankle = Math.min(falloff(fromHorizontal(la, ra), 2, 6), falloff(Math.abs(stance - 1.1) * 100, 45, 1.2));

  // Symmetry: left vs right segment lengths.
  const ratio = (a: number, b: number) => Math.abs(1 - Math.min(a, b) / Math.max(0.001, Math.max(a, b))) * 100;
  const asym = Math.max(ratio(dist(ls, lh), dist(rs, rh)), ratio(dist(lh, lk), dist(rh, rk)), ratio(dist(lk, la), dist(rk, ra)));
  const symmetry = falloff(asym, 5, 2.4);

  return { head, shoulder, spine, hip, knee, ankle, symmetry };
}

function sideMetrics(pose: Pose): Record<MetricKey, number> | null {
  const s = sideIds(nearSide(pose));
  if (![s.shoulder, s.hip, s.knee, s.ankle].every((i) => visible(pose.pts[i]))) return null;
  const P = (i: number) => sq(pose, i);
  const sh = P(s.shoulder), hp = P(s.hip), kn = P(s.knee), an = P(s.ankle);
  const leg = Math.max(0.001, dist(hp, kn) + dist(kn, an));
  const torso = Math.max(0.001, dist(sh, hp));

  // Head: craniovertebral angle (shoulder→ear vs horizontal) — under ~50° = forward head.
  const ear = visible(pose.pts[s.ear]) ? P(s.ear) : visible(pose.pts[L.nose]) ? P(L.nose) : null;
  const cva = ear ? 90 - fromVertical(sh, ear) : 90;
  const head = falloff(Math.max(0, 54 - cva), 0, 3.2);

  // Shoulders: ahead of the hip line = rounded.
  const shoulder = falloff((Math.abs(sh.x - hp.x) / torso) * 100, 8, 2);
  const spine = falloff(fromVertical(hp, sh), 4, 4.5);
  // Hips: pelvis pushed forward/back of the ankle (sway-back / flat-back).
  const hip = falloff((Math.abs(hp.x - an.x) / leg) * 100, 7, 2.4);
  // Knees: straight but not hyper-extended (~175°).
  const knee = falloff(Math.abs(175 - angle(hp, kn, an)), 6, 3.2);
  const ankle = falloff((Math.abs(kn.x - an.x) / leg) * 100, 5, 3);
  // Symmetry in side view = plumb line: ear, shoulder, hip, knee and ankle stacked.
  const pts = [ear ?? sh, sh, hp, kn].map((p) => Math.abs(p.x - an.x) / leg);
  const symmetry = falloff((pts.reduce((a, b) => a + b, 0) / pts.length) * 100, 6, 2.2);

  return { head, shoulder, spine, hip, knee, ankle, symmetry };
}

/** Averages a run of posture frames into one stable result. */
export function averagePosture(results: PostureResult[]): PostureResult | null {
  if (!results.length) return null;
  const metrics = {} as Record<MetricKey, number>;
  for (const k of METRIC_KEYS) metrics[k] = clamp(results.reduce((t, r) => t + r.metrics[k], 0) / results.length);
  const fronts = results.filter((r) => r.view === 'front').length;
  let total = 0;
  let w = 0;
  for (const k of METRIC_KEYS) {
    total += metrics[k] * WEIGHTS[k];
    w += WEIGHTS[k];
  }
  return { view: fronts >= results.length / 2 ? 'front' : 'side', metrics, score: clamp(total / w) };
}

/* ------------------------------------------------------------ posture type */
export type PostureType = 'good' | 'forward_head' | 'rounded_shoulders' | 'uneven_shoulders' | 'lateral_lean' | 'sway_back' | 'knee_valgus';

export const POSTURE_TYPES: Record<PostureType, { name: string; color: string; about: string }> = {
  good: { name: 'Good Posture', color: '#22C55E', about: 'Head, shoulders, hips and ankles stack in a clean line.' },
  forward_head: { name: 'Forward Head', color: '#F472B6', about: 'Head sits ahead of the shoulders, loading the neck.' },
  rounded_shoulders: { name: 'Rounded Shoulders', color: '#FB7185', about: 'Shoulders roll forward of the hip line.' },
  uneven_shoulders: { name: 'Uneven Shoulders', color: '#F59E0B', about: 'One shoulder sits higher than the other.' },
  lateral_lean: { name: 'Side Lean', color: '#F59E0B', about: 'The trunk leans to one side.' },
  sway_back: { name: 'Sway Back', color: '#A78BFA', about: 'Hips drift forward of the ankles.' },
  knee_valgus: { name: 'Knee Drift', color: '#F97316', about: 'Knees drift in or out of the hip-ankle line.' },
};

export function classify(r: PostureResult): PostureType {
  const m = r.metrics;
  const issues: [PostureType, number][] = [
    ['forward_head', m.head],
    [r.view === 'front' ? 'uneven_shoulders' : 'rounded_shoulders', m.shoulder],
    [r.view === 'front' ? 'lateral_lean' : 'sway_back', Math.min(m.spine, r.view === 'side' ? m.hip : 100)],
    ['knee_valgus', m.knee],
  ];
  issues.sort((a, b) => a[1] - b[1]);
  return issues[0][1] < 78 ? issues[0][0] : 'good';
}

/** Three cards for the report: detected type first, then the two closest alternatives. */
export function postureCards(r: PostureResult): PostureType[] {
  const t = classify(r);
  const order: PostureType[] = ['good', 'forward_head', r.view === 'front' ? 'uneven_shoulders' : 'rounded_shoulders'];
  return order.includes(t) ? order : [t, 'good', 'forward_head'];
}

/* ------------------------------------------------------ insights & advice */
export interface Note {
  tone: Grade;
  text: string;
}

const GOOD_TEXT: Record<MetricKey, string> = {
  head: 'Neutral head position',
  shoulder: 'Good shoulder alignment',
  spine: 'Spine is well stacked',
  hip: 'Hip position looks good',
  knee: 'Knee alignment is correct',
  ankle: 'Stable, balanced stance',
  symmetry: 'Left and right sides are balanced',
};

const FIX_TEXT: Record<MetricKey, string> = {
  head: 'Bring your head back over your shoulders',
  shoulder: 'Level and open your shoulders',
  spine: 'Keep your spine straight and tall',
  hip: 'Level your hips and stack them over your ankles',
  knee: 'Keep knees in line with hips and ankles',
  ankle: 'Spread weight evenly across both feet',
  symmetry: 'Balance weight evenly on both sides',
};

const RECS: Record<MetricKey, string> = {
  head: 'Chin tucks and neck stretches, 2 × 10 daily, to fix forward head posture.',
  shoulder: 'Wall angels, band pull-aparts and doorway chest stretches for open, level shoulders.',
  spine: 'Cat-cow, bird-dog and planks to build a strong, neutral spine.',
  hip: 'Glute bridges, hip-flexor stretches and dead bugs to balance the pelvis.',
  knee: 'Clamshells, side-lying leg raises and slow squats to control knee tracking.',
  ankle: 'Calf raises and single-leg balance work for a stable base.',
  symmetry: 'Single-side work (lunges, side planks) to even out left/right strength.',
};

export function postureInsights(r: PostureResult): Note[] {
  return [...METRIC_KEYS]
    .sort((a, b) => r.metrics[a] - r.metrics[b])
    .slice(0, 5)
    .map((k) => {
      const g = grade(r.metrics[k]);
      return { tone: g, text: g === 'good' ? GOOD_TEXT[k] : FIX_TEXT[k] };
    })
    .sort((a, b) => (a.tone === 'good' ? 1 : 0) - (b.tone === 'good' ? 1 : 0));
}

export function postureRecommendations(r: PostureResult): Note[] {
  const weak = [...METRIC_KEYS].filter((k) => r.metrics[k] < 88).sort((a, b) => r.metrics[a] - r.metrics[b]);
  const out: Note[] = weak.slice(0, 4).map((k) => ({ tone: grade(r.metrics[k]), text: RECS[k] }));
  out.push({ tone: 'good', text: 'Re-scan weekly in the same spot and light to track your progress.' });
  if (out.length < 4) out.unshift({ tone: 'good', text: 'Great alignment — keep it with daily mobility and regular breaks from sitting.' });
  return out;
}

/* ------------------------------------------------------------ rep tracking */
export interface RepScore {
  n: number;
  score: number;
  ms: number;
  issue?: string;
}

export interface LiveFeedback {
  /** Main joint angle being tracked (for the on-screen gauge). */
  angle: number;
  phase: 'up' | 'down' | 'hold' | 'idle';
  cue: string | null;
  tone: Grade;
  /** Joints to tint on the skeleton. */
  marks: Record<number, Grade>;
}

interface RepSpec {
  /** Main angle for this frame (null = can't see it). */
  main: (p: Pose) => number | null;
  upAbove: number;
  downBelow: number;
  /** Form check while moving: returns a score 0-100 and an optional cue + joints. */
  form: (p: Pose, bottom: boolean) => { score: number; cue?: string; joints?: number[] };
  /** Score for depth from the deepest angle reached in the rep. */
  depth: (deepest: number) => { score: number; cue?: string };
}

function sideAngle(p: Pose, a: 'shoulder' | 'hip' | 'elbow', b: 'elbow' | 'hip' | 'knee', c: 'wrist' | 'knee' | 'ankle' | 'shoulder') {
  const s = sideIds(nearSide(p));
  if (![s[a], s[b], s[c]].every((i) => visible(p.pts[i]))) return null;
  return angle(sq(p, s[a]), sq(p, s[b]), sq(p, s[c]));
}

const SPECS: Record<'squat' | 'pushup' | 'deadlift', RepSpec> = {
  squat: {
    main: (p) => sideAngle(p, 'hip', 'knee', 'ankle'),
    upAbove: 155,
    downBelow: 115,
    form: (p, bottom) => {
      const s = sideIds(nearSide(p));
      const lean = fromVertical(sq(p, s.hip), sq(p, s.shoulder));
      if (bottom && lean > 50) return { score: falloff(lean, 50, 3), cue: 'Chest up — keep your torso taller', joints: [s.shoulder, s.hip] };
      const kneeAhead = (sq(p, s.knee).x - sq(p, s.toe).x) * (sq(p, s.toe).x > sq(p, s.ankle).x ? 1 : -1);
      if (bottom && visible(p.pts[s.toe]) && kneeAhead > 0.06) return { score: 75, cue: 'Sit back — knees are drifting past your toes', joints: [s.knee] };
      return { score: 100 };
    },
    depth: (d) => (d <= 100 ? { score: 100 } : { score: falloff(d, 100, 3), cue: 'Go deeper — thighs parallel to the floor' }),
  },
  pushup: {
    main: (p) => sideAngle(p, 'shoulder', 'elbow', 'wrist'),
    upAbove: 150,
    downBelow: 105,
    form: (p) => {
      const s = sideIds(nearSide(p));
      if (![s.shoulder, s.hip, s.ankle].every((i) => visible(p.pts[i]))) return { score: 100 };
      const line = angle(sq(p, s.shoulder), sq(p, s.hip), sq(p, s.ankle));
      if (line < 160) {
        const sag = sq(p, s.hip).y > (sq(p, s.shoulder).y + sq(p, s.ankle).y) / 2;
        return { score: falloff(180 - line, 20, 3), cue: sag ? 'Hips are sagging — squeeze your glutes' : 'Hips too high — flatten your body line', joints: [s.hip] };
      }
      return { score: 100 };
    },
    depth: (d) => (d <= 95 ? { score: 100 } : { score: falloff(d, 95, 3), cue: 'Lower your chest closer to the floor' }),
  },
  deadlift: {
    main: (p) => sideAngle(p, 'shoulder', 'hip', 'knee'),
    upAbove: 160,
    downBelow: 125,
    form: (p, bottom) => {
      const k = sideAngle(p, 'hip', 'knee', 'ankle');
      const s = sideIds(nearSide(p));
      if (bottom && k !== null && k < 110) return { score: falloff(110 - k, 0, 3), cue: 'Hinge at the hips — this is turning into a squat', joints: [s.knee] };
      if (bottom && k !== null && k > 175) return { score: 85, cue: 'Soften your knees slightly', joints: [s.knee] };
      return { score: 100 };
    },
    depth: (d) => (d <= 110 ? { score: 100 } : { score: falloff(d, 110, 2.5), cue: 'Hinge deeper — push your hips back' }),
  },
};

/** State machine that counts reps (up → down → up) and scores each one. */
export function repTracker(mode: 'squat' | 'pushup' | 'deadlift') {
  const spec = SPECS[mode];
  let phase: 'up' | 'down' | 'idle' = 'idle';
  let deepest = 180;
  let formMin = 100;
  let formCue: string | undefined;
  let started = 0;
  let lastRep = 0;
  const reps: RepScore[] = [];

  function update(p: Pose, now: number): { feedback: LiveFeedback; rep?: RepScore } {
    const a = spec.main(p);
    const marks: Record<number, Grade> = {};
    if (a === null) return { feedback: { angle: 0, phase, cue: 'Turn side-on so your whole body is visible', tone: 'warn', marks } };
    const bottom = a < spec.downBelow + 10;
    const f = spec.form(p, bottom);
    if (f.joints) for (const j of f.joints) marks[j] = grade(f.score);
    let rep: RepScore | undefined;

    if (phase === 'idle' && a >= spec.upAbove) phase = 'up';
    if (phase === 'up' && a < spec.downBelow) {
      phase = 'down';
      started = started || now;
      deepest = a;
      formMin = 100;
      formCue = undefined;
    }
    if (phase === 'down') {
      deepest = Math.min(deepest, a);
      if (f.score < formMin) {
        formMin = f.score;
        formCue = f.cue;
      }
      if (a >= spec.upAbove && now - lastRep > 700) {
        const d = spec.depth(deepest);
        const score = Math.round(d.score * 0.5 + formMin * 0.5);
        rep = { n: reps.length + 1, score, ms: now - (started || now), issue: d.score < 85 ? d.cue : formMin < 85 ? formCue : undefined };
        reps.push(rep);
        lastRep = now;
        started = now;
        phase = 'up';
      }
    }
    if (phase === 'up' && !rep) started = now;
    const cue = rep ? (rep.issue ?? 'Great rep!') : f.cue ?? null;
    return { feedback: { angle: Math.round(a), phase, cue, tone: rep ? grade(rep.score) : grade(f.score), marks }, rep };
  }

  return { update, reps: () => reps.slice() };
}

/** Plank: tracks time in a straight line and the average line quality. */
export function plankTracker() {
  let goodMs = 0;
  let last = 0;
  let sum = 0;
  let n = 0;
  return {
    update(p: Pose, now: number): { feedback: LiveFeedback; goodMs: number; quality: number } {
      const s = sideIds(nearSide(p));
      const marks: Record<number, Grade> = {};
      const dt = last ? Math.min(250, now - last) : 0;
      last = now;
      if (![s.shoulder, s.hip, s.ankle].every((i) => visible(p.pts[i]))) {
        return { feedback: { angle: 0, phase: 'idle', cue: 'Get side-on in a plank — whole body in view', tone: 'warn', marks }, goodMs, quality: n ? sum / n : 0 };
      }
      const line = angle(sq(p, s.shoulder), sq(p, s.hip), sq(p, s.ankle));
      const flat = fromHorizontal(sq(p, s.shoulder), sq(p, s.ankle)) < 40;
      const q = falloff(180 - line, 10, 4);
      if (flat) {
        sum += q;
        n++;
        if (q >= 70) goodMs += dt;
      }
      marks[s.hip] = grade(q);
      const sag = sq(p, s.hip).y > (sq(p, s.shoulder).y + sq(p, s.ankle).y) / 2;
      const cue = !flat ? 'Get into a plank position' : q >= 85 ? 'Strong line — hold it!' : sag ? 'Lift your hips a little' : 'Lower your hips a little';
      return { feedback: { angle: Math.round(line), phase: flat ? 'hold' : 'idle', cue, tone: flat ? grade(q) : 'warn', marks }, goodMs, quality: n ? sum / n : 0 };
    },
  };
}

export function repInsights(mode: AnalysisMode, reps: RepScore[]): Note[] {
  if (!reps.length) return [{ tone: 'warn', text: 'No full reps detected — make sure your whole body stays in view.' }];
  const avg = reps.reduce((t, r) => t + r.score, 0) / reps.length;
  const issues = new Map<string, number>();
  for (const r of reps) if (r.issue) issues.set(r.issue, (issues.get(r.issue) ?? 0) + 1);
  const out: Note[] = [...issues.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([text, c]) => ({ tone: c > reps.length / 2 ? 'bad' : 'warn', text: `${text} (${c} of ${reps.length} reps)` }));
  const best = reps.reduce((a, b) => (b.score > a.score ? b : a));
  out.unshift({ tone: grade(avg), text: `Average form ${Math.round(avg)}/100 across ${reps.length} reps` });
  out.push({ tone: 'good', text: `Best rep: #${best.n} at ${best.score}/100` });
  const tempo = reps.reduce((t, r) => t + r.ms, 0) / reps.length / 1000;
  out.push({ tone: tempo < 1.2 ? 'warn' : 'good', text: tempo < 1.2 ? `Fast tempo (${tempo.toFixed(1)} s/rep) — slow down for control` : `Controlled tempo · ${tempo.toFixed(1)} s per rep` });
  return out.slice(0, 5);
}

const REP_RECS: Record<'squat' | 'pushup' | 'deadlift' | 'plank', string[]> = {
  squat: ['Box squats to groove consistent depth.', 'Goblet squats to keep the torso upright.', 'Ankle mobility drills before squatting.', 'Pause 1 s at the bottom of each rep.'],
  pushup: ['Incline push-ups to build full-range strength.', 'Plank holds to keep the body line rigid.', 'Slow 3-second lowering (eccentric) reps.', 'Keep elbows ~45° from your body.'],
  deadlift: ['Wall hip-hinge drill to learn the hinge.', 'Romanian deadlifts with light weight for hamstring control.', 'Brace your core before every rep.', 'Keep the weight close to your legs.'],
  plank: ['Build up with 3 × 20–30 s holds.', 'Dead bugs and bird-dogs for core control.', 'Squeeze glutes and push the floor away.', 'Breathe steadily — don’t hold your breath.'],
};

export function repRecommendations(mode: AnalysisMode, avg: number): Note[] {
  const list = REP_RECS[mode === 'posture' ? 'plank' : mode];
  const tone: Grade = grade(avg);
  return list.map((text, i) => ({ tone: i === 0 ? tone : 'good', text }));
}
