import type { AccentKey, IntervalBlock, TimerKind, WorkoutTimer } from '@/types';

import { uid } from './id';

export interface KindInfo {
  kind: TimerKind;
  title: string;
  tagline: string;
  icon: string;
  color: AccentKey;
}

export const KIND_INFO: Record<TimerKind, KindInfo> = {
  hiit: { kind: 'hiit', title: 'HIIT', tagline: 'Work / rest intervals', icon: 'flash', color: 'ember' },
  tabata: { kind: 'tabata', title: 'Tabata', tagline: '20s on · 10s off · 8 rounds', icon: 'flame', color: 'rose' },
  emom: { kind: 'emom', title: 'EMOM', tagline: 'Every minute on the minute', icon: 'repeat', color: 'ocean' },
  amrap: { kind: 'amrap', title: 'AMRAP', tagline: 'As many rounds as possible', icon: 'infinite', color: 'volt' },
  boxing: { kind: 'boxing', title: 'Rounds', tagline: 'Boxing & combat rounds', icon: 'fitness', color: 'gold' },
  stretch: { kind: 'stretch', title: 'Stretch', tagline: 'Mobility & yoga holds', icon: 'leaf', color: 'mint' },
  custom: { kind: 'custom', title: 'Custom', tagline: 'Build your own sequence', icon: 'construct', color: 'orchid' },
  workout: { kind: 'workout', title: 'Home Workout', tagline: 'Guided exercise routine', icon: 'body', color: 'neon' },
};

export const KIND_ORDER: TimerKind[] = ['hiit', 'tabata', 'emom', 'amrap', 'boxing', 'stretch', 'custom'];

const base = (kind: TimerKind): Omit<WorkoutTimer, 'id' | 'name' | 'createdAt'> => ({
  kind,
  color: KIND_INFO[kind].color,
  icon: KIND_INFO[kind].icon,
  prepare: 10,
  warmup: 0,
  work: 40,
  rest: 20,
  rounds: 8,
  sets: 1,
  setRest: 60,
  cooldown: 0,
  blocks: [],
  skipLastRest: true,
  favorite: false,
  timesUsed: 0,
});

export function templateFor(kind: TimerKind): Omit<WorkoutTimer, 'id' | 'createdAt'> {
  switch (kind) {
    case 'hiit':
      return { ...base(kind), name: 'HIIT', work: 40, rest: 20, rounds: 8 };
    case 'tabata':
      return { ...base(kind), name: 'Tabata', work: 20, rest: 10, rounds: 8 };
    case 'emom':
      return { ...base(kind), name: 'EMOM', work: 60, rest: 0, rounds: 10 };
    case 'amrap':
      return { ...base(kind), name: 'AMRAP', work: 15 * 60, rest: 0, rounds: 1 };
    case 'boxing':
      return { ...base(kind), name: 'Boxing Rounds', work: 180, rest: 60, rounds: 12 };
    case 'stretch':
      return { ...base(kind), name: 'Stretch', prepare: 5, work: 30, rest: 5, rounds: 10 };
    case 'workout':
      return { ...base('hiit'), name: 'HIIT' };
    case 'custom':
      return {
        ...base(kind),
        name: 'Custom Circuit',
        rounds: 3,
        rest: 0,
        blocks: [block('Exercise 1', 40), block('Rest', 15, 'rest'), block('Exercise 2', 40), block('Rest', 15, 'rest')],
      };
  }
}

export function block(name: string, seconds: number, kind: 'work' | 'rest' = 'work'): IntervalBlock {
  return { id: uid(), name, seconds, kind };
}

/** Timers seeded on first launch so the app feels alive immediately. */
export function seedTimers(): WorkoutTimer[] {
  const now = Date.now();
  const make = (t: Omit<WorkoutTimer, 'id' | 'createdAt'>, i: number): WorkoutTimer => ({
    ...t,
    id: uid() + i,
    createdAt: now - i * 1000,
  });
  return [
    make({ ...templateFor('hiit'), name: 'Morning HIIT', warmup: 120, cooldown: 120, favorite: true }, 0),
    make({ ...templateFor('tabata'), name: 'Classic Tabata', sets: 2, setRest: 60 }, 1),
    make(
      {
        ...templateFor('custom'),
        name: 'Full Body Circuit',
        rounds: 3,
        setRest: 90,
        blocks: [
          block('Jumping Jacks', 40),
          block('Rest', 15, 'rest'),
          block('Push-ups', 40),
          block('Rest', 15, 'rest'),
          block('Squats', 40),
          block('Rest', 15, 'rest'),
          block('Plank', 40),
          block('Rest', 15, 'rest'),
        ],
      },
      2,
    ),
    make({ ...templateFor('emom'), name: 'EMOM 12', rounds: 12 }, 3),
    make({ ...templateFor('amrap'), name: 'AMRAP 15' }, 4),
    make({ ...templateFor('boxing'), name: 'Boxing · 12 Rounds' }, 5),
    make({ ...templateFor('stretch'), name: 'Cool-down Stretch' }, 6),
  ];
}
