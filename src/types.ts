/** 'workout' = a guided Home Workout session (never a timer template). */
export type TimerKind = 'hiit' | 'tabata' | 'emom' | 'amrap' | 'boxing' | 'stretch' | 'custom' | 'workout';

export type PhaseKind = 'prepare' | 'warmup' | 'work' | 'rest' | 'setRest' | 'cooldown';

/** A single block inside a custom timer (e.g. "Push-ups 40s"). */
export interface IntervalBlock {
  id: string;
  name: string;
  seconds: number;
  kind: 'work' | 'rest';
}

export interface WorkoutTimer {
  id: string;
  name: string;
  kind: TimerKind;
  /** Accent key from the palette, used for the card and run screen tint. */
  color: AccentKey;
  icon: string;
  prepare: number;
  warmup: number;
  work: number;
  rest: number;
  rounds: number;
  sets: number;
  setRest: number;
  cooldown: number;
  /** Only used by `custom`: blocks repeated `rounds` times per set. */
  blocks: IntervalBlock[];
  /** Skip the rest after the final round of a set. */
  skipLastRest: boolean;
  favorite: boolean;
  createdAt: number;
  lastUsedAt?: number;
  timesUsed: number;
}

export interface Phase {
  index: number;
  kind: PhaseKind;
  label: string;
  seconds: number;
  /** Offset in seconds from the start of the workout. */
  start: number;
  round: number;
  totalRounds: number;
  set: number;
  totalSets: number;
}

export interface Session {
  id: string;
  timerId?: string;
  timerName: string;
  kind: TimerKind;
  color: AccentKey;
  startedAt: number;
  endedAt: number;
  /** Seconds actually elapsed (excludes pauses). */
  activeSeconds: number;
  workSeconds: number;
  restSeconds: number;
  roundsCompleted: number;
  totalRounds: number;
  /** AMRAP rounds tapped in by the user. */
  amrapRounds?: number;
  completed: boolean;
  calories: number;
  /** Home Workout routine id (e.g. goal:yoga:beginner). */
  routineId?: string;
  rating?: number;
  note?: string;
}

export type AccentKey = 'ember' | 'neon' | 'volt' | 'ocean' | 'orchid' | 'rose' | 'gold' | 'mint';

/** Accents offered for the app theme (Settings → Appearance). */
export type AppAccentKey = 'ember' | 'neon';

export type ThemeMode = 'system' | 'light' | 'dark';

export interface Reminder {
  id: string;
  label: string;
  hour: number;
  minute: number;
  /** 1 = Sunday … 7 = Saturday (matches expo-notifications WEEKLY trigger). */
  weekdays: number[];
  enabled: boolean;
  notificationIds: string[];
}
