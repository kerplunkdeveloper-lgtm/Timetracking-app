import type { Phase, PhaseKind, TimerKind, WorkoutTimer } from '@/types';

function workLabel(kind: TimerKind, round: number): string {
  switch (kind) {
    case 'emom':
      return `Minute ${round}`;
    case 'amrap':
      return 'AMRAP';
    case 'boxing':
      return `Round ${round}`;
    case 'stretch':
      return 'Hold';
    default:
      return 'Work';
  }
}

/** Expand a timer definition into the flat list of phases the engine plays. */
export function buildPhases(t: WorkoutTimer): Phase[] {
  const phases: Phase[] = [];
  let start = 0;
  const totalRounds = Math.max(1, t.rounds);
  const totalSets = Math.max(1, t.sets);

  const push = (kind: PhaseKind, label: string, seconds: number, round: number, set: number) => {
    if (seconds <= 0) return;
    phases.push({ index: phases.length, kind, label, seconds, start, round, totalRounds, set, totalSets });
    start += seconds;
  };

  push('prepare', 'Get Ready', t.prepare, 1, 1);
  push('warmup', 'Warm-up', t.warmup, 1, 1);

  for (let set = 1; set <= totalSets; set++) {
    for (let round = 1; round <= totalRounds; round++) {
      const lastRound = round === totalRounds;
      if (t.kind === 'custom') {
        // Drop trailing rest blocks on the last round when skipLastRest is on.
        let blocks = t.blocks.filter((b) => b.seconds > 0);
        if (lastRound && t.skipLastRest) {
          let end = blocks.length;
          while (end > 0 && blocks[end - 1].kind === 'rest') end--;
          blocks = blocks.slice(0, end);
        }
        for (const b of blocks) push(b.kind, b.name || (b.kind === 'rest' ? 'Rest' : 'Work'), b.seconds, round, set);
      } else {
        push('work', workLabel(t.kind, round), t.work, round, set);
        if (!(lastRound && t.skipLastRest)) push('rest', 'Rest', t.rest, round, set);
      }
    }
    if (set < totalSets) push('setRest', 'Set Break', t.setRest, totalRounds, set);
  }

  push('cooldown', 'Cool-down', t.cooldown, totalRounds, totalSets);
  return phases;
}

export function totalDuration(phases: Phase[]): number {
  const last = phases[phases.length - 1];
  return last ? last.start + last.seconds : 0;
}

export function timerDuration(t: WorkoutTimer): number {
  return totalDuration(buildPhases(t));
}

export function sumByKind(phases: Phase[], kinds: PhaseKind[]): number {
  return phases.filter((p) => kinds.includes(p.kind)).reduce((a, p) => a + p.seconds, 0);
}

/** Index of the phase active at `elapsed` seconds (clamped to the last phase). */
export function phaseAt(phases: Phase[], elapsed: number): number {
  let lo = 0;
  let hi = phases.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (phases[mid].start <= elapsed) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

const MET: Record<TimerKind, number> = {
  hiit: 8,
  tabata: 8.8,
  emom: 7,
  amrap: 8,
  boxing: 7.8,
  stretch: 2.5,
  custom: 6.5,
  workout: 6,
};

/** Rough calorie estimate using MET values (work) and light activity (rest). */
export function estimateCalories(kind: TimerKind, workSec: number, restSec: number, weightKg: number): number {
  const perMin = (met: number) => (met * 3.5 * weightKg) / 200;
  return Math.round(perMin(MET[kind]) * (workSec / 60) + perMin(2.8) * (restSec / 60));
}
