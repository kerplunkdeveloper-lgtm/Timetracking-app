import type { Session } from '@/types';

import { startOfDay } from './format';

const DAY = 86400000;

export function startOfWeek(ts: number): number {
  const d = new Date(startOfDay(ts));
  const offset = (d.getDay() + 6) % 7; // Monday-based weeks
  return d.getTime() - offset * DAY;
}

export function sessionsBetween(sessions: Session[], from: number, to: number) {
  return sessions.filter((s) => s.startedAt >= from && s.startedAt < to);
}

export function totals(sessions: Session[]) {
  return sessions.reduce(
    (a, s) => ({
      count: a.count + 1,
      seconds: a.seconds + s.activeSeconds,
      work: a.work + s.workSeconds,
      calories: a.calories + s.calories,
      rounds: a.rounds + s.roundsCompleted,
    }),
    { count: 0, seconds: 0, work: 0, calories: 0, rounds: 0 },
  );
}

/** Consecutive days (ending today or yesterday) with at least one session. */
export function currentStreak(sessions: Session[]): number {
  const days = new Set(sessions.map((s) => startOfDay(s.startedAt)));
  let cursor = startOfDay(Date.now());
  if (!days.has(cursor)) cursor -= DAY;
  let streak = 0;
  while (days.has(cursor)) {
    streak++;
    cursor -= DAY;
  }
  return streak;
}

export function bestStreak(sessions: Session[]): number {
  const days = [...new Set(sessions.map((s) => startOfDay(s.startedAt)))].sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  let prev = -Infinity;
  for (const d of days) {
    run = Math.round((d - prev) / DAY) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

/** Active minutes for each of the 7 days of the week containing `anchor` (Mon..Sun). */
export function weekBuckets(sessions: Session[], anchor = Date.now()) {
  const start = startOfWeek(anchor);
  return Array.from({ length: 7 }, (_, i) => {
    const from = start + i * DAY;
    const list = sessionsBetween(sessions, from, from + DAY);
    return { date: from, minutes: list.reduce((a, s) => a + s.activeSeconds, 0) / 60, count: list.length };
  });
}

/** Map of day-start → active seconds for heatmap rendering. */
export function dayMap(sessions: Session[]): Map<number, number> {
  const map = new Map<number, number>();
  for (const s of sessions) {
    const d = startOfDay(s.startedAt);
    map.set(d, (map.get(d) ?? 0) + s.activeSeconds);
  }
  return map;
}

export function groupByDay(sessions: Session[]) {
  const groups: { day: number; items: Session[] }[] = [];
  for (const s of sessions) {
    const d = startOfDay(s.startedAt);
    const g = groups[groups.length - 1];
    if (g && g.day === d) g.items.push(s);
    else groups.push({ day: d, items: [s] });
  }
  return groups;
}
