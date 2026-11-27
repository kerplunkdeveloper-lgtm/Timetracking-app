import type { Session } from '@/types';

import { startOfDay } from './format';
import { bestStreak, startOfWeek } from './stats';

export type Tier = 'bronze' | 'silver' | 'gold';

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  icon: string;
  tier: Tier;
  /** Returns [current, target]; unlocked when current >= target. */
  measure: (ctx: Ctx) => [number, number];
}

interface Ctx {
  sessions: Session[];
  weeklyGoalMinutes: number;
}

export const TIER_COLORS: Record<Tier, [string, string]> = {
  bronze: ['#F0A36B', '#B8643A'],
  silver: ['#E8EDF5', '#9AA6B8'],
  gold: ['#FFE27A', '#F0A020'],
};

const minutes = (s: Session[]) => s.reduce((a, x) => a + x.activeSeconds, 0) / 60;
const hour = (s: Session) => new Date(s.startedAt).getHours();
const count = (n: number, target: number): [number, number] => [Math.min(n, target), target];

/** Best number of weekly-goal weeks hit (any week). */
function goalWeeks(ctx: Ctx) {
  const weeks = new Map<number, number>();
  for (const s of ctx.sessions) {
    const w = startOfWeek(s.startedAt);
    weeks.set(w, (weeks.get(w) ?? 0) + s.activeSeconds / 60);
  }
  return [...weeks.values()].filter((m) => m >= ctx.weeklyGoalMinutes).length;
}

function weekendWarrior(ctx: Ctx) {
  const byWeek = new Map<number, Set<number>>();
  for (const s of ctx.sessions) {
    const d = new Date(s.startedAt).getDay();
    if (d !== 0 && d !== 6) continue;
    const w = startOfWeek(s.startedAt);
    if (!byWeek.has(w)) byWeek.set(w, new Set());
    byWeek.get(w)!.add(d);
  }
  return [...byWeek.values()].some((set) => set.size === 2) ? 1 : 0;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first', title: 'First Step', description: 'Finish your first workout', icon: 'footsteps', tier: 'bronze', measure: (c) => count(c.sessions.length, 1) },
  { id: 'five', title: 'Getting Warm', description: 'Log 5 workouts', icon: 'flame', tier: 'bronze', measure: (c) => count(c.sessions.length, 5) },
  { id: 'twentyfive', title: 'Committed', description: 'Log 25 workouts', icon: 'ribbon', tier: 'silver', measure: (c) => count(c.sessions.length, 25) },
  { id: 'hundred', title: 'Centurion', description: 'Log 100 workouts', icon: 'trophy', tier: 'gold', measure: (c) => count(c.sessions.length, 100) },

  { id: 'streak3', title: 'On a Roll', description: 'Train 3 days in a row', icon: 'trending-up', tier: 'bronze', measure: (c) => count(bestStreak(c.sessions), 3) },
  { id: 'streak7', title: 'Week Warrior', description: 'Train 7 days in a row', icon: 'calendar', tier: 'silver', measure: (c) => count(bestStreak(c.sessions), 7) },
  { id: 'streak30', title: 'Unstoppable', description: 'Train 30 days in a row', icon: 'infinite', tier: 'gold', measure: (c) => count(bestStreak(c.sessions), 30) },

  { id: 'hour', title: 'First Hour', description: '60 active minutes in total', icon: 'time', tier: 'bronze', measure: (c) => count(Math.floor(minutes(c.sessions)), 60) },
  { id: 'tenhours', title: 'Ten-Hour Club', description: '10 hours of training', icon: 'hourglass', tier: 'silver', measure: (c) => count(Math.floor(minutes(c.sessions)), 600) },
  { id: 'fiftyhours', title: 'Iron Will', description: '50 hours of training', icon: 'diamond', tier: 'gold', measure: (c) => count(Math.floor(minutes(c.sessions)), 3000) },

  { id: 'kcal1k', title: 'Furnace', description: 'Burn 1,000 kcal in total', icon: 'bonfire', tier: 'silver', measure: (c) => count(c.sessions.reduce((a, s) => a + s.calories, 0), 1000) },
  { id: 'kcal10k', title: 'Inferno', description: 'Burn 10,000 kcal in total', icon: 'nuclear', tier: 'gold', measure: (c) => count(c.sessions.reduce((a, s) => a + s.calories, 0), 10000) },

  { id: 'marathon', title: 'Long Haul', description: 'One session of 45+ minutes', icon: 'stopwatch', tier: 'silver', measure: (c) => count(c.sessions.some((s) => s.activeSeconds >= 2700) ? 1 : 0, 1) },
  { id: 'early', title: 'Early Bird', description: 'Work out before 7 AM', icon: 'sunny', tier: 'bronze', measure: (c) => count(c.sessions.some((s) => hour(s) < 7) ? 1 : 0, 1) },
  { id: 'night', title: 'Night Owl', description: 'Work out after 9 PM', icon: 'moon', tier: 'bronze', measure: (c) => count(c.sessions.some((s) => hour(s) >= 21) ? 1 : 0, 1) },
  { id: 'weekend', title: 'Weekend Warrior', description: 'Train on Saturday and Sunday of the same week', icon: 'bicycle', tier: 'silver', measure: (c) => count(weekendWarrior(c), 1) },
  { id: 'explorer', title: 'Explorer', description: 'Try 4 different timer types', icon: 'compass', tier: 'silver', measure: (c) => count(new Set(c.sessions.map((s) => s.kind)).size, 4) },
  { id: 'goal', title: 'Goal Crusher', description: 'Hit your weekly minutes goal', icon: 'flag', tier: 'silver', measure: (c) => count(goalWeeks(c), 1) },
  { id: 'goal4', title: 'Consistency King', description: 'Hit your weekly goal in 4 different weeks', icon: 'medal', tier: 'gold', measure: (c) => count(goalWeeks(c), 4) },
  { id: 'fivestar', title: 'Felt Amazing', description: 'Rate a workout 5 stars', icon: 'star', tier: 'bronze', measure: (c) => count(c.sessions.some((s) => s.rating === 5) ? 1 : 0, 1) },
  { id: 'daily3', title: 'Triple Threat', description: '3 workouts in a single day', icon: 'layers', tier: 'silver', measure: (c) => count(maxPerDay(c.sessions), 3) },
];

function maxPerDay(sessions: Session[]) {
  const m = new Map<number, number>();
  for (const s of sessions) m.set(startOfDay(s.startedAt), (m.get(startOfDay(s.startedAt)) ?? 0) + 1);
  return Math.max(0, ...m.values());
}

export interface AchievementStatus extends AchievementDef {
  current: number;
  target: number;
  done: boolean;
}

export function evaluate(sessions: Session[], weeklyGoalMinutes: number): AchievementStatus[] {
  const ctx = { sessions, weeklyGoalMinutes };
  return ACHIEVEMENTS.map((a) => {
    const [current, target] = a.measure(ctx);
    return { ...a, current, target, done: current >= target };
  });
}

