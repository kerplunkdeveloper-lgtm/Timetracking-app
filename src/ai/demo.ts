// Demo simulation: animates the illustrated coach's key poses as 33 landmarks so
// the full AI pipeline (skeleton, scores, reps, report) runs without a camera.
import { EXERCISES, poseFrames } from '@/workout/exercises';
import { J } from '@/workout/figure';

import type { AnalysisMode } from './analyze';
import { L, type Pose, type Pt } from './pose';

const DEMO_EXERCISE: Record<AnalysisMode, string> = {
  posture: 'mountain_pose',
  squat: 'squats',
  pushup: 'push_ups',
  deadlift: 'hamstring_stretch',
  plank: 'plank',
};

function toPose(f: number[], front: boolean, sway: number): Pose {
  const g = (j: number) => ({ x: f[j * 2] / 100, y: f[j * 2 + 1] / 100 });
  const pts: Pt[] = Array.from({ length: 33 }, () => ({ x: 0, y: 0, v: 0 }));
  const set = (i: number, p: { x: number; y: number }, v = 0.95) => (pts[i] = { x: p.x, y: p.y, v });
  const head = g(J.head);
  const neck = g(J.neck);
  const hip = g(J.hip);
  const spread = front ? 0.07 : 0.008;
  const hipSpread = front ? 0.05 : 0.006;
  // Slight natural asymmetry + breathing sway so the demo isn't a perfect 100.
  const tilt = 0.006 + sway * 0.004;
  set(L.nose, { x: head.x + (front ? 0 : 0.03), y: head.y + 0.01 });
  set(L.lEye, { x: head.x - 0.015, y: head.y - 0.005 });
  set(L.rEye, { x: head.x + 0.015, y: head.y - 0.005 });
  set(L.lEar, { x: head.x - (front ? 0.035 : 0.005), y: head.y });
  set(L.rEar, { x: head.x + (front ? 0.035 : 0.005), y: head.y + 0.003 });
  set(L.lShoulder, { x: neck.x - spread, y: neck.y + 0.02 + tilt });
  set(L.rShoulder, { x: neck.x + spread, y: neck.y + 0.02 });
  set(L.lHip, { x: hip.x - hipSpread, y: hip.y });
  set(L.rHip, { x: hip.x + hipSpread, y: hip.y + tilt * 0.5 });
  set(L.lElbow, g(J.nElbow));
  set(L.lWrist, g(J.nHand));
  set(L.rElbow, g(J.fElbow), front ? 0.95 : 0.6);
  set(L.rWrist, g(J.fHand), front ? 0.95 : 0.6);
  set(L.lKnee, g(J.nKnee));
  set(L.rKnee, g(J.fKnee), front ? 0.95 : 0.6);
  const foot = (k: number, a: number, heel: number, toe: number, v: number) => {
    const p = g(a);
    set(k, p, v);
    set(heel, { x: p.x - (front ? 0 : 0.025), y: p.y + 0.01 }, v);
    set(toe, { x: p.x + (front ? 0 : 0.05), y: p.y + 0.012 }, v);
  };
  foot(L.lAnkle, J.nFoot, L.lHeel, L.lToe, 0.95);
  foot(L.rAnkle, J.fFoot, L.rHeel, L.rToe, front ? 0.95 : 0.6);
  return { pts, aspect: 1 };
}

/** Returns a sampler: call with elapsed ms to get the demo pose at that moment. */
export function demoStream(mode: AnalysisMode) {
  const e = EXERCISES.find((x) => x.id === DEMO_EXERCISE[mode]) ?? EXERCISES[0];
  let frames = poseFrames(e);
  const front = !!e.front;
  // Deadlift demo: hinge from a tall stance down into the fold and back.
  if (mode === 'deadlift') {
    const stand = poseFrames(EXERCISES.find((x) => x.id === 'squats') ?? e)[0];
    frames = [stand, frames[0]];
  }
  // Slow, clear reps for the demo.
  const period = Math.max(2200, e.tempo * 2.4);
  return (ms: number): Pose => {
    const sway = Math.sin(ms / 900);
    if (frames.length < 2 || mode === 'posture' || mode === 'plank') return toPose(frames[0], front, sway);
    // 0 → 1 → 0 through the first two key poses (smooth ease).
    const t = (ms % period) / period;
    const k = 0.5 - 0.5 * Math.cos(t * Math.PI * 2);
    const f = frames[0].map((a, i) => a + (frames[1][i] - a) * k);
    return toPose(f, front, sway);
  };
}
