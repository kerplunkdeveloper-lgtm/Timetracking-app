import { type CustomWorkout, type Goal, useWorkout, type WorkoutProfile } from '@/store/workout';
import type { AccentKey } from '@/types';

import { type BodyPart, type Exercise, exerciseById } from './exercises';

export type Level = 'beginner' | 'intermediate' | 'advanced';
export type Gender = 'male' | 'female';
export type RoutineCategory = 'plan' | 'challenge' | 'warmup' | 'stretch' | 'quick' | 'goal' | 'my' | 'custom';

export interface RoutineItem {
  id: string;
  amount: number;
}

export interface Routine {
  id: string;
  title: string;
  subtitle: string;
  category: RoutineCategory;
  focus: BodyPart;
  level?: Level;
  color: AccentKey;
  icon: string;
  items: RoutineItem[];
  /** Challenge / plan day. */
  day?: number;
  /** True when the user has edited this routine. */
  edited?: boolean;
}

export const LEVELS: { id: Level; title: string; mult: number; bars: number }[] = [
  { id: 'beginner', title: 'Beginner', mult: 0.7, bars: 1 },
  { id: 'intermediate', title: 'Intermediate', mult: 1, bars: 2 },
  { id: 'advanced', title: 'Advanced', mult: 1.4, bars: 3 },
];

const LEVEL_RANK: Record<Level, number> = { beginner: 0, intermediate: 1, advanced: 2 };
const levelMult = (l: Level) => LEVELS.find((x) => x.id === l)!.mult;

export function scale(e: Exercise, mult: number) {
  const v = e.base * mult;
  return e.kind === 'time' ? Math.max(10, Math.round(v / 5) * 5) : Math.max(4, Math.round(v));
}

/** Women's programs swap full push-ups for knee push-ups below advanced; men get the reverse. */
function genderize(id: string, gender: Gender, level: Level): string {
  if (gender === 'female' && level !== 'advanced') {
    if (id === 'push_ups' || id === 'wide_push_ups') return 'knee_push_ups';
    if (id === 'diamond_push_ups') return 'knee_push_ups';
  }
  if (gender === 'male' && level !== 'beginner' && id === 'knee_push_ups') return 'push_ups';
  return id;
}

const currentGender = (): Gender => (useWorkout.getState().profile.gender === 'female' ? 'female' : 'male');

// ---------------- body-focus & goal programs ----------------
/** [exerciseId, minLevel?, maxLevel?] */
type Entry = [string, Level?, Level?];

interface Program {
  key: string;
  title: string;
  subtitle: string;
  color: AccentKey;
  icon: string;
  focus: BodyPart;
  category: 'plan' | 'goal';
  entries: Entry[];
}

const PROGRAMS: Program[] = [
  // body focus
  { key: 'fullbody', title: 'Full Body', subtitle: 'Head-to-toe strength', color: 'ember', icon: 'body', focus: 'fullbody', category: 'plan',
    entries: [['jumping_jacks'], ['squats'], ['knee_push_ups', 'beginner', 'beginner'], ['push_ups', 'intermediate'], ['lunges'], ['mountain_climbers'], ['glute_bridge', 'beginner', 'intermediate'], ['burpees', 'advanced'], ['high_knees', 'intermediate'], ['plank'], ['superman'], ['cobra_stretch']] },
  { key: 'abs', title: 'Abs', subtitle: 'Core & six-pack', color: 'neon', icon: 'grid', focus: 'abs', category: 'plan',
    entries: [['jumping_jacks'], ['crunches'], ['bicycle_crunches', 'intermediate'], ['leg_raises'], ['scissors', 'intermediate'], ['russian_twist'], ['mountain_climbers', 'intermediate'], ['flutter_kicks'], ['sit_ups', 'advanced'], ['plank'], ['side_plank', 'intermediate'], ['cobra_stretch']] },
  { key: 'chest', title: 'Chest', subtitle: 'Push-up power', color: 'rose', icon: 'shield', focus: 'chest', category: 'plan',
    entries: [['jumping_jacks'], ['arm_circles'], ['knee_push_ups', 'beginner', 'intermediate'], ['push_ups', 'intermediate'], ['wide_push_ups'], ['diamond_push_ups', 'advanced'], ['knee_push_ups', 'advanced'], ['plank'], ['cobra_stretch']] },
  { key: 'arms', title: 'Arms', subtitle: 'Toned arms & triceps', color: 'orchid', icon: 'barbell', focus: 'arms', category: 'plan',
    entries: [['arm_circles'], ['arm_raises'], ['knee_push_ups', 'beginner', 'intermediate'], ['push_ups', 'advanced'], ['diamond_push_ups', 'intermediate'], ['pike_push_ups', 'intermediate'], ['plank'], ['superman']] },
  { key: 'legs', title: 'Legs', subtitle: 'Strong, lean legs', color: 'ocean', icon: 'walk', focus: 'legs', category: 'plan',
    entries: [['jumping_jacks'], ['squats'], ['lunges'], ['sumo_squats'], ['wall_sit'], ['glute_bridge'], ['donkey_kicks'], ['calf_raises'], ['high_knees', 'advanced'], ['quad_stretch'], ['hamstring_stretch']] },
  { key: 'shoulders', title: 'Shoulders & Back', subtitle: 'Posture & upper body', color: 'gold', icon: 'triangle', focus: 'shoulders', category: 'plan',
    entries: [['arm_circles'], ['arm_raises'], ['superman'], ['pike_push_ups', 'intermediate'], ['knee_push_ups', 'beginner', 'beginner'], ['push_ups', 'advanced'], ['plank'], ['cat_cow'], ['childs_pose']] },
  // goals
  { key: 'fatloss', title: 'Fat Loss', subtitle: 'HIIT cardio burner', color: 'ember', icon: 'flame', focus: 'fullbody', category: 'goal',
    entries: [['jumping_jacks'], ['high_knees'], ['squat_reach_ups'], ['mountain_climbers'], ['butt_kicks', 'beginner', 'intermediate'], ['burpees', 'intermediate'], ['jump_squats', 'advanced'], ['scissors'], ['high_knees', 'advanced'], ['plank'], ['cobra_stretch']] },
  { key: 'muscle', title: 'Build Muscle', subtitle: 'Bodyweight strength', color: 'orchid', icon: 'barbell', focus: 'fullbody', category: 'goal',
    entries: [['arm_circles'], ['push_ups'], ['squats'], ['wide_push_ups', 'intermediate'], ['lunges'], ['pike_push_ups', 'intermediate'], ['diamond_push_ups', 'advanced'], ['glute_bridge'], ['superman'], ['sit_ups', 'intermediate'], ['plank'], ['childs_pose']] },
  { key: 'fitness', title: 'Keep Fit', subtitle: 'Balanced everyday fitness', color: 'mint', icon: 'heart', focus: 'fullbody', category: 'goal',
    entries: [['jumping_jacks'], ['squats'], ['knee_push_ups'], ['glute_bridge'], ['crunches'], ['lunges', 'intermediate'], ['mountain_climbers', 'intermediate'], ['plank'], ['cat_cow'], ['cobra_stretch']] },
  { key: 'yoga', title: 'Yoga', subtitle: 'Flow, balance & calm', color: 'orchid', icon: 'flower', focus: 'yoga', category: 'goal',
    entries: [['mountain_pose'], ['cat_cow'], ['downward_dog'], ['warrior_two'], ['triangle_pose', 'intermediate'], ['tree_pose'], ['chair_pose', 'intermediate'], ['bridge_pose'], ['cobra_stretch'], ['seated_forward_bend'], ['childs_pose']] },
  { key: 'glutes', title: 'Butt & Legs', subtitle: 'Lift, shape & tone', color: 'rose', icon: 'ellipse', focus: 'glutes', category: 'goal',
    entries: [['jumping_jacks'], ['squats'], ['sumo_squats'], ['donkey_kicks'], ['glute_bridge'], ['bridge_leg_lift', 'intermediate'], ['lunges'], ['squat_reach_ups'], ['jump_squats', 'advanced'], ['wall_sit', 'intermediate'], ['quad_stretch']] },
];

function programRoutine(p: Program, level: Level, gender: Gender): Routine {
  const seen = new Set<string>();
  const items = p.entries
    .filter(([, min, max]) => LEVEL_RANK[level] >= LEVEL_RANK[min ?? 'beginner'] && LEVEL_RANK[level] <= LEVEL_RANK[max ?? 'advanced'])
    .map(([id]) => genderize(id, gender, level))
    .filter((id) => (seen.has(id) ? false : (seen.add(id), true)))
    .map((id) => ({ id, amount: scale(exerciseById(id)!, levelMult(level)) }));
  const lv = LEVELS.find((l) => l.id === level)!;
  return {
    id: `${p.category === 'goal' ? 'goal' : 'plan'}:${p.key}:${level}`,
    title: `${p.title} ${lv.title}`,
    subtitle: p.subtitle,
    category: p.category,
    focus: p.focus,
    level,
    color: p.color,
    icon: p.icon,
    items,
  };
}

export const PLAN_FOCI = PROGRAMS.filter((p) => p.category === 'plan').map(({ key, title, color, icon }) => ({ focus: key, title, color, icon }));
export const GOALS = PROGRAMS.filter((p) => p.category === 'goal').map(({ key, title, subtitle, color, icon }) => ({ key, title, subtitle, color, icon }));

export function programRoutines(key: string, gender: Gender = currentGender()): Routine[] {
  const p = PROGRAMS.find((x) => x.key === key);
  return p ? LEVELS.map((l) => programRoutine(p, l.id, gender)) : [];
}

// ---------------- warm-up, stretch, quick ----------------
const fixed = (id: string, title: string, subtitle: string, category: RoutineCategory, focus: BodyPart, color: AccentKey, icon: string, items: [string, number][]): Routine => ({
  id, title, subtitle, category, focus, color, icon,
  items: items.map(([eid, amount]) => ({ id: eid, amount })),
});

export const EXTRAS: Routine[] = [
  fixed('warmup:morning', 'Morning Warm-up', 'Wake up every muscle', 'warmup', 'warmup', 'gold', 'sunny', [['jumping_jacks', 30], ['arm_circles', 30], ['high_knees', 20], ['butt_kicks', 20], ['inchworm', 5], ['squats', 10]]),
  fixed('warmup:pre', 'Pre-Workout Warm-up', 'Get your body ready', 'warmup', 'warmup', 'ember', 'flame', [['jumping_jacks', 30], ['arm_circles', 20], ['butt_kicks', 30], ['high_knees', 30], ['inchworm', 4]]),
  fixed('stretch:full', 'Full Body Stretch', 'Cool down & recover', 'stretch', 'stretch', 'mint', 'leaf', [['cat_cow', 30], ['cobra_stretch', 30], ['childs_pose', 30], ['quad_stretch', 40], ['hamstring_stretch', 30], ['knee_to_chest', 30]]),
  fixed('stretch:sleep', 'Bedtime Stretch', 'Relax before sleep', 'stretch', 'stretch', 'orchid', 'moon', [['childs_pose', 40], ['knee_to_chest', 40], ['cobra_stretch', 30], ['seated_forward_bend', 40]]),
  fixed('quick:7min', '7-Minute Workout', 'Classic full-body circuit', 'quick', 'fullbody', 'ember', 'flash', [['jumping_jacks', 30], ['wall_sit', 30], ['push_ups', 10], ['crunches', 15], ['squats', 15], ['plank', 30], ['high_knees', 30], ['lunges', 12], ['side_plank', 20], ['burpees', 6]]),
  fixed('quick:abs5', '5-Min Abs Blast', 'Fast core burner', 'quick', 'abs', 'neon', 'grid', [['crunches', 15], ['bicycle_crunches', 16], ['scissors', 20], ['mountain_climbers', 30], ['plank', 30]]),
  fixed('quick:legs6', '6-Min Leg Day', 'No-equipment leg burn', 'quick', 'legs', 'ocean', 'walk', [['squats', 15], ['lunges', 12], ['sumo_squats', 15], ['glute_bridge', 15], ['wall_sit', 30], ['calf_raises', 20]]),
  fixed('quick:yoga10', '10-Min Morning Yoga', 'Gentle wake-up flow', 'quick', 'yoga', 'orchid', 'flower', [['mountain_pose', 40], ['cat_cow', 40], ['downward_dog', 40], ['warrior_two', 40], ['tree_pose', 40], ['childs_pose', 40]]),
];

// ---------------- 30-day challenges ----------------
export interface Challenge {
  id: string;
  title: string;
  subtitle: string;
  color: AccentKey;
  icon: string;
  pool: string[];
  finisher: string;
  /** Shown first for this audience. */
  audience?: Gender;
}

export const CHALLENGES: Challenge[] = [
  { id: 'fullbody30', title: 'Full Body 30-Day Challenge', subtitle: 'Build strength from head to toe', color: 'ember', icon: 'trophy',
    pool: ['jumping_jacks', 'squats', 'knee_push_ups', 'lunges', 'mountain_climbers', 'glute_bridge', 'push_ups', 'high_knees', 'superman', 'plank', 'burpees', 'sumo_squats'], finisher: 'cobra_stretch', audience: 'male' },
  { id: 'abs30', title: 'Abs 30-Day Challenge', subtitle: 'Sculpt a stronger core', color: 'neon', icon: 'flame',
    pool: ['crunches', 'bicycle_crunches', 'leg_raises', 'scissors', 'russian_twist', 'flutter_kicks', 'mountain_climbers', 'plank', 'sit_ups', 'side_plank'], finisher: 'cobra_stretch' },
  { id: 'glutes30', title: 'Butt & Legs 30-Day Challenge', subtitle: 'Lift and tone your lower body', color: 'rose', icon: 'ellipse',
    pool: ['squats', 'sumo_squats', 'donkey_kicks', 'glute_bridge', 'bridge_leg_lift', 'lunges', 'squat_reach_ups', 'wall_sit', 'jump_squats', 'calf_raises'], finisher: 'quad_stretch', audience: 'female' },
  { id: 'yoga30', title: 'Yoga 30-Day Journey', subtitle: 'Flexibility, balance & calm', color: 'orchid', icon: 'flower',
    pool: ['mountain_pose', 'cat_cow', 'downward_dog', 'warrior_two', 'tree_pose', 'triangle_pose', 'chair_pose', 'bridge_pose', 'cobra_stretch', 'seated_forward_bend'], finisher: 'childs_pose' },
];

/** Hero move used as background art for each challenge (cards + detail header). */
export const CHALLENGE_ART: Record<string, string> = { fullbody30: 'jumping_jacks', abs30: 'mountain_climbers', glutes30: 'lunges', yoga30: 'warrior_two' };

export const CHALLENGE_DAYS = 30;
export const isRestDay = (day: number) => day % 4 === 0;

export function challengeDay(c: Challenge, day: number): Routine {
  const mult = 0.6 + ((day - 1) / (CHALLENGE_DAYS - 1)) * 0.95;
  const count = Math.min(c.pool.length, 5 + Math.floor((day - 1) / 6));
  const items: RoutineItem[] = [];
  for (let i = 0; i < count; i++) {
    const id = genderize(c.pool[(i + day) % c.pool.length], currentGender(), day > 20 ? 'advanced' : 'intermediate');
    if (items.some((x) => x.id === id)) continue;
    items.push({ id, amount: scale(exerciseById(id)!, mult) });
  }
  items.push({ id: c.finisher, amount: 30 });
  return {
    id: `challenge:${c.id}:${day}`,
    title: `Day ${day}`,
    subtitle: c.title,
    category: 'challenge',
    focus: c.id === 'abs30' ? 'abs' : c.id === 'yoga30' ? 'yoga' : c.id === 'glutes30' ? 'glutes' : 'fullbody',
    color: c.color,
    icon: c.icon,
    items,
    day,
  };
}

// ---------------- personal plan (from the setup quiz) ----------------
export const PLAN_DAYS = 28;

const WEEK_PATTERN: Record<number, number[]> = {
  2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6],
};

export function isPlanRestDay(day: number, daysPerWeek: number) {
  const dow = (day - 1) % 7;
  return !(WEEK_PATTERN[Math.min(7, Math.max(2, daysPerWeek))] ?? WEEK_PATTERN[4]).includes(dow);
}

const GOAL_POOL: Record<Goal, string[]> = {
  fatloss: ['high_knees', 'squat_reach_ups', 'mountain_climbers', 'burpees', 'butt_kicks', 'jump_squats', 'scissors', 'plank', 'lunges', 'bicycle_crunches'],
  muscle: ['push_ups', 'squats', 'wide_push_ups', 'lunges', 'pike_push_ups', 'diamond_push_ups', 'glute_bridge', 'superman', 'sit_ups', 'plank'],
  fitness: ['squats', 'knee_push_ups', 'glute_bridge', 'crunches', 'lunges', 'mountain_climbers', 'plank', 'superman', 'sumo_squats', 'leg_raises'],
  yoga: ['cat_cow', 'downward_dog', 'warrior_two', 'tree_pose', 'triangle_pose', 'chair_pose', 'bridge_pose', 'cobra_stretch', 'seated_forward_bend', 'mountain_pose'],
};

const FOCUS_POOL: Record<string, string[]> = {
  fullbody: ['burpees', 'squats', 'push_ups', 'mountain_climbers'],
  arms: ['diamond_push_ups', 'pike_push_ups', 'arm_raises', 'knee_push_ups'],
  chest: ['push_ups', 'wide_push_ups', 'knee_push_ups'],
  abs: ['crunches', 'bicycle_crunches', 'leg_raises', 'russian_twist', 'scissors'],
  glutes: ['glute_bridge', 'donkey_kicks', 'bridge_leg_lift', 'sumo_squats'],
  legs: ['lunges', 'wall_sit', 'calf_raises', 'squat_reach_ups'],
};

export function planDay(profile: WorkoutProfile, day: number): Routine | undefined {
  if (day < 1 || day > PLAN_DAYS || isPlanRestDay(day, profile.daysPerWeek)) return undefined;
  const week = Math.floor((day - 1) / 7);
  const mult = levelMult(profile.level) * (1 + week * 0.12);
  const yoga = profile.goal === 'yoga';
  const pool = [...new Set([...(GOAL_POOL[profile.goal] ?? GOAL_POOL.fitness), ...profile.focus.flatMap((f) => (yoga ? [] : FOCUS_POOL[f] ?? []))])];
  const count = Math.min(pool.length, 5 + week);
  const main: string[] = [];
  for (let i = 0; main.length < count && i < pool.length * 2; i++) {
    const id = genderize(pool[(i * 3 + day) % pool.length], profile.gender, profile.level);
    if (!main.includes(id)) main.push(id);
  }
  const warm = yoga ? ['mountain_pose'] : ['jumping_jacks', day % 2 ? 'arm_circles' : 'butt_kicks'];
  const cool = yoga ? ['childs_pose'] : ['cobra_stretch', 'childs_pose'];
  const items = [
    ...warm.map((id) => ({ id, amount: scale(exerciseById(id)!, 1) })),
    ...main.map((id) => ({ id, amount: scale(exerciseById(id)!, mult) })),
    ...cool.map((id) => ({ id, amount: 30 })),
  ];
  return {
    id: `my:${day}`,
    title: `Day ${day}`,
    subtitle: 'My Plan',
    category: 'my',
    focus: yoga ? 'yoga' : 'fullbody',
    level: profile.level,
    color: profile.gender === 'female' ? 'rose' : 'ember',
    icon: 'sparkles',
    items,
    day,
  };
}

export function nextPlanDay(done: number[], daysPerWeek: number) {
  for (let d = 1; d <= PLAN_DAYS; d++) {
    if (isPlanRestDay(d, daysPerWeek)) continue;
    if (!done.includes(d)) return d;
  }
  return PLAN_DAYS + 1;
}

// ---------------- custom workouts ----------------
export function customRoutine(w: CustomWorkout): Routine {
  return {
    id: `custom:${w.id}`,
    title: w.title,
    subtitle: 'My workout',
    category: 'custom',
    focus: 'fullbody',
    color: (w.color as AccentKey) ?? 'ocean',
    icon: 'construct',
    items: w.items,
  };
}

// ---------------- lookup ----------------
const STATIC = new Map(EXTRAS.map((r) => [r.id, r]));

function baseRoutine(id: string): Routine | undefined {
  const [kind, a, b] = id.split(':');
  const st = useWorkout.getState();
  switch (kind) {
    case 'challenge': {
      const c = CHALLENGES.find((x) => x.id === a);
      const day = Number(b);
      return c && day >= 1 && day <= CHALLENGE_DAYS && !isRestDay(day) ? challengeDay(c, day) : undefined;
    }
    case 'plan':
    case 'goal':
      return programRoutines(a).find((r) => r.level === b);
    case 'my':
      return planDay(st.profile, Number(a));
    case 'custom': {
      const w = st.custom.find((x) => x.id === a);
      return w ? customRoutine(w) : undefined;
    }
    default:
      return STATIC.get(id);
  }
}

/** Routine by id, with the user's edits applied. */
export function getRoutine(id: string): Routine | undefined {
  const r = baseRoutine(id);
  if (!r) return undefined;
  const o = useWorkout.getState().overrides[id];
  return o && o.length ? { ...r, items: o, edited: true } : r;
}

export function defaultItems(id: string) {
  return baseRoutine(id)?.items ?? [];
}

// ---------------- helpers ----------------
export type Section = 'warmup' | 'training' | 'cooldown';

/** Splits a routine into Warm Up / Training / Cool Down by exercise type and position. */
export function sections(r: Routine): { key: Section; title: string; items: { item: RoutineItem; index: number }[] }[] {
  const n = r.items.length;
  const out = { warmup: [] as { item: RoutineItem; index: number }[], training: [] as { item: RoutineItem; index: number }[], cooldown: [] as { item: RoutineItem; index: number }[] };
  const allStretch = r.items.every((it) => exerciseById(it.id)?.focus.some((f) => f === 'stretch' || f === 'yoga'));
  r.items.forEach((item, index) => {
    const e = exerciseById(item.id);
    if (!allStretch && index < 3 && e?.focus.includes('warmup')) out.warmup.push({ item, index });
    else if (!allStretch && index >= n - 2 && e?.focus.includes('stretch')) out.cooldown.push({ item, index });
    else out.training.push({ item, index });
  });
  return (
    [
      { key: 'warmup' as const, title: 'Warm Up', items: out.warmup },
      { key: 'training' as const, title: 'Training', items: out.training },
      { key: 'cooldown' as const, title: 'Cool Down', items: out.cooldown },
    ] as const
  ).filter((s) => s.items.length > 0);
}

/** Rough duration: timed items + ~2.5 s per rep + rest between exercises + ready countdown. */
export function routineSeconds(r: Routine, restSeconds: number, readySeconds = 10) {
  const work = r.items.reduce((a, it) => {
    const e = exerciseById(it.id);
    return a + (e?.kind === 'time' ? it.amount : it.amount * 2.5);
  }, 0);
  return Math.round(work + restSeconds * Math.max(0, r.items.length - 1) + readySeconds);
}

export function routineCalories(r: Routine, weightKg: number) {
  return Math.round(
    r.items.reduce((a, it) => {
      const e = exerciseById(it.id);
      if (!e) return a;
      const min = (e.kind === 'time' ? it.amount : it.amount * 2.5) / 60;
      return a + ((e.met * 3.5 * weightKg) / 200) * min;
    }, 0),
  );
}

/** Alternatives for the ⇄ replace action: same primary focus, different move. */
export function alternatives(exerciseId: string) {
  const e = exerciseById(exerciseId);
  return e ? e.focus[0] : undefined;
}

// Backwards-compat for screens that list body-focus plans.
export const PLANS: Routine[] = PROGRAMS.filter((p) => p.category === 'plan').flatMap((p) => LEVELS.map((l) => programRoutine(p, l.id, 'male')));
