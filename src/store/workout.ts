import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { useSettings } from './settings';

export interface WeightEntry {
  ts: number;
  kg: number;
}

export type Goal = 'fatloss' | 'muscle' | 'fitness' | 'yoga';
export type FocusArea = 'fullbody' | 'arms' | 'chest' | 'abs' | 'glutes' | 'legs';
export type HwLevel = 'beginner' | 'intermediate' | 'advanced';
export type MealSlot = 'early' | 'breakfast' | 'lunch' | 'snack' | 'dinner';

export interface WorkoutProfile {
  onboarded: boolean;
  gender: 'male' | 'female';
  goal: Goal;
  focus: FocusArea[];
  level: HwLevel;
  daysPerWeek: number;
  /** Start of the personal plan (ms, start of day). */
  planStart: number;
  /** Optional health condition used for diet suggestions. */
  condition: string;
  diet: 'veg' | 'nonveg' | 'egg';
}

export interface PlanItem {
  id: string;
  amount: number;
}

export interface CustomWorkout {
  id: string;
  title: string;
  color: string;
  items: PlanItem[];
  createdAt: number;
}

interface WorkoutState {
  profile: WorkoutProfile;
  /** challengeId → completed day numbers */
  challengeDays: Record<string, number[]>;
  /** routineId → times completed */
  completions: Record<string, number>;
  /** My Plan: completed day numbers */
  planDays: number[];
  /** routineId → user-edited exercise list */
  overrides: Record<string, PlanItem[]>;
  custom: CustomWorkout[];
  restSeconds: number;
  readySeconds: number;
  heightCm: number;
  /** Age in years (BMI calculator / calorie targets). */
  age: number;
  /** Use WHO Asia-Pacific BMI cut-offs. */
  bmiAsian: boolean;
  weights: WeightEntry[];
  /** Day numbers whose diet checklist items are done: key `${day}:${meal}` */
  dietChecks: Record<string, boolean>;
  /** Diet calendar: `${YYYY-MM-DD}` -> slot -> meal id */
  dietSlots: Record<string, Partial<Record<MealSlot, string>>>;
  assignMeal: (date: string, slot: MealSlot, mealId: string | null) => void;
  /** Glasses of water per date key. */
  water: Record<string, number>;
  setWater: (date: string, glasses: number) => void;
  setProfile: (p: Partial<WorkoutProfile>) => void;
  completeRoutine: (routineId: string) => void;
  resetChallenge: (challengeId: string) => void;
  resetPlan: () => void;
  set: (patch: Partial<Pick<WorkoutState, 'restSeconds' | 'readySeconds' | 'heightCm' | 'age' | 'bmiAsian'>>) => void;
  setOverride: (routineId: string, items: PlanItem[] | null) => void;
  saveCustom: (w: CustomWorkout) => void;
  deleteCustom: (id: string) => CustomWorkout | undefined;
  restoreCustom: (w: CustomWorkout) => void;
  toggleDiet: (key: string) => void;
  logWeight: (kg: number) => void;
  removeWeight: (ts: number) => void;
}

const today0 = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

export const DEFAULT_PROFILE: WorkoutProfile = {
  onboarded: false,
  gender: 'male',
  goal: 'fitness',
  focus: ['fullbody'],
  level: 'beginner',
  daysPerWeek: 4,
  planStart: today0(),
  condition: 'none',
  diet: 'veg',
};

export const useWorkout = create<WorkoutState>()(
  persist(
    (set, get) => ({
      profile: DEFAULT_PROFILE,
      challengeDays: {},
      completions: {},
      planDays: [],
      overrides: {},
      custom: [],
      restSeconds: 30,
      readySeconds: 10,
      heightCm: 170,
      age: 28,
      bmiAsian: false,
      weights: [],
      dietChecks: {},
      dietSlots: {},
      water: {},
      setWater: (date, glasses) => set((s) => ({ water: { ...s.water, [date]: Math.max(0, Math.min(16, glasses)) } })),
      assignMeal: (date, slot, mealId) =>
        set((s) => {
          const day = { ...(s.dietSlots[date] ?? {}) };
          if (mealId) day[slot] = mealId;
          else delete day[slot];
          return { dietSlots: { ...s.dietSlots, [date]: day } };
        }),
      setProfile: (p) => set((s) => ({ profile: { ...s.profile, ...p } })),
      completeRoutine: (routineId) => {
        const completions = { ...get().completions, [routineId]: (get().completions[routineId] ?? 0) + 1 };
        let { challengeDays, planDays } = get();
        if (routineId.startsWith('challenge:')) {
          const [, cid, d] = routineId.split(':');
          const day = Number(d);
          const done = challengeDays[cid] ?? [];
          if (!done.includes(day)) challengeDays = { ...challengeDays, [cid]: [...done, day].sort((a, b) => a - b) };
        }
        if (routineId.startsWith('my:')) {
          const day = Number(routineId.split(':')[1]);
          if (!planDays.includes(day)) planDays = [...planDays, day].sort((a, b) => a - b);
        }
        set({ completions, challengeDays, planDays });
      },
      resetChallenge: (cid) => set((s) => ({ challengeDays: { ...s.challengeDays, [cid]: [] } })),
      resetPlan: () => set((s) => ({ planDays: [], profile: { ...s.profile, planStart: today0() } })),
      set: (patch) => set(patch),
      setOverride: (routineId, items) =>
        set((s) => {
          const next = { ...s.overrides };
          if (items) next[routineId] = items;
          else delete next[routineId];
          return { overrides: next };
        }),
      saveCustom: (w) => set((s) => ({ custom: s.custom.some((x) => x.id === w.id) ? s.custom.map((x) => (x.id === w.id ? w : x)) : [w, ...s.custom] })),
      deleteCustom: (id) => {
        const w = get().custom.find((x) => x.id === id);
        set((s) => ({ custom: s.custom.filter((x) => x.id !== id) }));
        return w;
      },
      restoreCustom: (w) => set((s) => ({ custom: [w, ...s.custom.filter((x) => x.id !== w.id)] })),
      toggleDiet: (key) => set((s) => ({ dietChecks: { ...s.dietChecks, [key]: !s.dietChecks[key] } })),
      logWeight: (kg) => {
        const t0 = today0();
        const weights = get().weights.filter((w) => w.ts < t0 || w.ts >= t0 + 86400000);
        set({ weights: [...weights, { ts: Date.now(), kg }].sort((a, b) => a.ts - b.ts) });
        useSettings.getState().set('bodyWeightKg', Math.round(kg));
      },
      removeWeight: (ts) => set((s) => ({ weights: s.weights.filter((w) => w.ts !== ts) })),
    }),
    {
      name: 'timera.workout.v1',
      version: 2,
      storage: createJSONStorage(() => AsyncStorage),
      migrate: (persisted) => {
        const s = (persisted ?? {}) as Partial<WorkoutState>;
        return { ...s, profile: { ...DEFAULT_PROFILE, ...(s.profile ?? {}) } } as WorkoutState;
      },
    },
  ),
);

/** Next day to do in a challenge (skips rest days). */
export function nextChallengeDay(done: number[], total = 30) {
  for (let d = 1; d <= total; d++) {
    if (d % 4 === 0) continue;
    if (!done.includes(d)) return d;
  }
  return total + 1;
}

export function bmi(heightCm: number, kg: number) {
  const m = heightCm / 100;
  return m > 0 ? kg / (m * m) : 0;
}

export function bmiCategory(v: number): { label: string; color: string } {
  if (v < 18.5) return { label: 'Underweight', color: '#4FA3FF' };
  if (v < 25) return { label: 'Healthy', color: '#2BD9A0' };
  if (v < 30) return { label: 'Overweight', color: '#F5B83D' };
  return { label: 'Obese', color: '#FF5A6E' };
}
