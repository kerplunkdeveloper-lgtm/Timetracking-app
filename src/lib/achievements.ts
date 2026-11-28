import type { Session } from '@/types';

import { startOfDay } from './format';
import { bestStreak, startOfWeek } from './stats';

export type Tier = 'bronze' | 'silver' | 'gold';

export type AchievementGroup = 'training' | 'workout' | 'diet';

export interface AchievementDef {
  id: string;
  /** Which part of the app the badge belongs to (defaults to training). */
  group?: AchievementGroup;
  title: string;
  description: string;
  icon: string;
  tier: Tier;
  /** Returns [current, target]; unlocked when current >= target. */
  measure: (ctx: Ctx) => [number, number];
}

export interface Ctx {
  sessions: Session[];
  weeklyGoalMinutes: number;
  /** Home Workout progress (optional so older callers still work). */
  challengeDays?: Record<string, number[]>;
  planDays?: number[];
  dietChecks?: Record<string, boolean>;
}

const hw = (c: Ctx) => c.sessions.filter((s) => s.kind === 'workout');
const hwRoutine = (c: Ctx, prefix: string) => hw(c).filter((s) => (s.routineId ?? '').includes(prefix)).length;
const bestChallenge = (c: Ctx) => Math.max(0, ...Object.values(c.challengeDays ?? {}).map((d) => d.length));
const fullDietDays = (c: Ctx) => {
  const byDay = new Map<string, number>();
  for (const [k, v] of Object.entries(c.dietChecks ?? {})) {
    if (!v) continue;
    const day = k.split(':')[0];
    byDay.set(day, (byDay.get(day) ?? 0) + 1);
  }
  return [...byDay.values()].filter((n) => n >= 5).length;
};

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
  // ---- Home Workout ----
  { id: 'hw_first', group: 'workout', title: 'Home Hero', description: 'Finish your first home workout', icon: 'home', tier: 'bronze', measure: (c) => count(hw(c).length, 1) },
  { id: 'hw_10', group: 'workout', title: 'Living-Room Legend', description: 'Finish 10 home workouts', icon: 'barbell', tier: 'silver', measure: (c) => count(hw(c).length, 10) },
  { id: 'hw_50', group: 'workout', title: 'Home Gym Master', description: 'Finish 50 home workouts', icon: 'medal', tier: 'gold', measure: (c) => count(hw(c).length, 50) },
  { id: 'hw_ch7', group: 'workout', title: 'Challenge Accepted', description: 'Complete 7 days of a 30-day challenge', icon: 'flag', tier: 'silver', measure: (c) => count(bestChallenge(c), 7) },
  { id: 'hw_ch_done', group: 'workout', title: '30-Day Champion', description: 'Finish every day of a 30-day challenge', icon: 'trophy', tier: 'gold', measure: (c) => count(bestChallenge(c), 23) },
  { id: 'hw_plan_week', group: 'workout', title: 'Plan Starter', description: 'Complete 3 days of your personal plan', icon: 'calendar', tier: 'bronze', measure: (c) => count((c.planDays ?? []).length, 3) },
  { id: 'hw_yoga', group: 'workout', title: 'Zen Mode', description: 'Finish 5 yoga sessions', icon: 'flower', tier: 'silver', measure: (c) => count(hwRoutine(c, 'yoga'), 5) },
  { id: 'hw_custom', group: 'workout', title: 'Architect', description: 'Finish a workout you built yourself', icon: 'construct', tier: 'bronze', measure: (c) => count(hwRoutine(c, 'custom:'), 1) },
  // ---- Diet ----
  { id: 'diet_day', group: 'diet', title: 'Clean Plate', description: 'Tick all 5 meals of your diet plan in a day', icon: 'nutrition', tier: 'bronze', measure: (c) => count(fullDietDays(c), 1) },
  { id: 'diet_week', group: 'diet', title: 'Nutrition Pro', description: 'Follow your full diet plan on 7 days', icon: 'leaf', tier: 'gold', measure: (c) => count(fullDietDays(c), 7) },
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

export function evaluate(sessions: Session[], weeklyGoalMinutes: number, extra: Partial<Ctx> = {}): AchievementStatus[] {
  const ctx: Ctx = { sessions, weeklyGoalMinutes, ...extra };
  return ACHIEVEMENTS.map((a) => {
    const [current, target] = a.measure(ctx);
    return { ...a, current, target, done: current >= target };
  });
}

