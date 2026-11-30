import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { useSettings } from './settings';

export interface GpsPoint {
  lat: number;
  lng: number;
  t: number;
}

export interface WalkRoute {
  id: string;
  startedAt: number;
  endedAt: number;
  steps: number;
  distanceKm: number;
  durationSec: number;
  points: GpsPoint[];
}

export interface DailyWalk {
  date: string; // YYYY-MM-DD
  steps: number;
  distanceKm: number;
  calories: number;
  durationSec: number;
  goal: number;
  routes: WalkRoute[];
}

export const TIER_COLORS_WALK: Record<'bronze' | 'silver' | 'gold', [string, string]> = {
  bronze: ['#F0A36B', '#B8643A'],
  silver: ['#E8EDF5', '#9AA6B8'],
  gold: ['#FFE27A', '#F0A020'],
};

export interface WalkAchievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  tier: 'bronze' | 'silver' | 'gold';
  current: number;
  target: number;
  unlocked: boolean;
}

export function dateKeyFor(ts = Date.now()): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function calcDistanceKm(steps: number, strideCm = 72): number {
  return Math.round(((steps * strideCm) / 100000) * 100) / 100;
}

export function calcWalkCalories(steps: number, weightKg = 70): number {
  // ~0.04 kcal per step scaled by body weight (70 kg baseline)
  return Math.round(steps * 0.04 * (weightKg / 70));
}

export function haversineKm(a: GpsPoint, b: GpsPoint): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s1 = Math.sin(dLat / 2);
  const s2 = Math.sin(dLng / 2);
  const q = s1 * s1 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * s2 * s2;
  return 2 * R * Math.atan2(Math.sqrt(q), Math.sqrt(1 - q));
}

export function routeDistanceKm(points: GpsPoint[]): number {
  let km = 0;
  for (let i = 1; i < points.length; i++) {
    km += haversineKm(points[i - 1], points[i]);
  }
  return Math.round(km * 100) / 100;
}

export interface ActiveWalk {
  startedAt: number;
  steps: number;
  durationSec: number;
  points: GpsPoint[];
}

export type WalkPace = 'slow' | 'normal' | 'brisk' | 'jog';

export const WALK_PACE_SPM: Record<WalkPace, { label: string; spm: number }> = {
  slow: { label: 'Slow', spm: 84 },
  normal: { label: 'Normal', spm: 108 },
  brisk: { label: 'Brisk', spm: 126 },
  jog: { label: 'Jog', spm: 152 },
};

interface WalkingState {
  dailyGoal: number;
  strideCm: number;
  pace: WalkPace;
  history: Record<string, DailyWalk>;
  activeWalk: ActiveWalk | null;
  backgroundTracking: boolean;
  pocketTracking: boolean;
  gpsTracking: boolean;
  appleHealthConnected: boolean;
  healthConnectConnected: boolean;
  lastHealthSyncAt: number | null;
  ensureToday: () => void;
  addSteps: (delta: number, durationDeltaSec?: number) => void;
  setTodaySteps: (steps: number) => void;
  resetToday: () => void;
  resetAllHistory: () => void;
  setDailyGoal: (goal: number) => void;
  setStrideCm: (cm: number) => void;
  setPace: (pace: WalkPace) => void;
  startWalk: () => void;
  stopWalk: () => void;
  tickWalk: (dtSec: number) => void;
  addGpsPoint: (pt: GpsPoint) => void;
  setFlag: (
    key: 'backgroundTracking' | 'pocketTracking' | 'gpsTracking' | 'appleHealthConnected' | 'healthConnectConnected',
    value: boolean,
  ) => void;
  markHealthSynced: () => void;
}

function emptyDay(date: string, goal: number): DailyWalk {
  return { date, steps: 0, distanceKm: 0, calories: 0, durationSec: 0, goal, routes: [] };
}

export const useWalking = create<WalkingState>()(
  persist(
    (set, get) => ({
      dailyGoal: 8000,
      strideCm: 72,
      pace: 'normal',
      history: {},
      activeWalk: null,
      backgroundTracking: true,
      pocketTracking: true,
      gpsTracking: true,
      appleHealthConnected: false,
      healthConnectConnected: false,
      lastHealthSyncAt: null,

      ensureToday: () => {
        const key = dateKeyFor();
        const { history, dailyGoal } = get();
        if (!history[key]) {
          set({ history: { ...history, [key]: emptyDay(key, dailyGoal) } });
        }
      },

      addSteps: (delta, durationDeltaSec = 0) => {
        if (delta <= 0 && durationDeltaSec <= 0) return;
        const key = dateKeyFor();
        const { history, dailyGoal, strideCm, activeWalk } = get();
        const weightKg = useSettings.getState().bodyWeightKg || 70;
        const cur = history[key] ?? emptyDay(key, dailyGoal);
        const steps = Math.max(0, cur.steps + Math.round(delta));
        const durationSec = cur.durationSec + Math.max(0, Math.round(durationDeltaSec));
        const updated: DailyWalk = {
          ...cur,
          steps,
          distanceKm: calcDistanceKm(steps, strideCm),
          calories: calcWalkCalories(steps, weightKg),
          durationSec,
          goal: dailyGoal,
        };
        set({
          history: { ...history, [key]: updated },
          activeWalk: activeWalk
            ? {
                ...activeWalk,
                steps: activeWalk.steps + Math.round(delta),
                durationSec: activeWalk.durationSec + Math.max(0, Math.round(durationDeltaSec)),
              }
            : null,
        });
      },

      setTodaySteps: (steps) => {
        const key = dateKeyFor();
        const { history, dailyGoal, strideCm } = get();
        const weightKg = useSettings.getState().bodyWeightKg || 70;
        const cur = history[key] ?? emptyDay(key, dailyGoal);
        const clean = Math.max(0, Math.round(steps));
        set({
          history: {
            ...history,
            [key]: {
              ...cur,
              steps: clean,
              distanceKm: calcDistanceKm(clean, strideCm),
              calories: calcWalkCalories(clean, weightKg),
              goal: dailyGoal,
            },
          },
        });
      },

      setDailyGoal: (goal) => {
        const clean = Math.max(1000, Math.min(50000, Math.round(goal)));
        const key = dateKeyFor();
        const { history } = get();
        const cur = history[key] ?? emptyDay(key, clean);
        set({
          dailyGoal: clean,
          history: { ...history, [key]: { ...cur, goal: clean } },
        });
      },

      resetToday: () => {
        const key = dateKeyFor();
        const { history, dailyGoal } = get();
        set({
          activeWalk: null,
          history: { ...history, [key]: emptyDay(key, dailyGoal) },
        });
      },

      resetAllHistory: () => {
        const key = dateKeyFor();
        const { dailyGoal } = get();
        set({
          activeWalk: null,
          history: { [key]: emptyDay(key, dailyGoal) },
        });
      },

      setStrideCm: (cm) => set({ strideCm: Math.max(40, Math.min(120, Math.round(cm))) }),

      setPace: (pace) => set({ pace }),

      startWalk: () => {
        get().ensureToday();
        set({
          activeWalk: {
            startedAt: Date.now(),
            steps: 0,
            durationSec: 0,
            points: [],
          },
        });
      },

      stopWalk: () => {
        const { activeWalk, history, dailyGoal, strideCm } = get();
        if (!activeWalk) return;
        const key = dateKeyFor();
        const cur = history[key] ?? emptyDay(key, dailyGoal);
        const gpsDist = routeDistanceKm(activeWalk.points);
        const dist = gpsDist > 0.01 ? gpsDist : calcDistanceKm(activeWalk.steps, strideCm);
        const route: WalkRoute = {
          id: `walk-${activeWalk.startedAt}`,
          startedAt: activeWalk.startedAt,
          endedAt: Date.now(),
          steps: activeWalk.steps,
          distanceKm: dist,
          durationSec: activeWalk.durationSec,
          points: activeWalk.points,
        };
        const shouldSave = activeWalk.steps > 0 || activeWalk.durationSec >= 5 || activeWalk.points.length >= 2;
        set({
          activeWalk: null,
          history: shouldSave
            ? { ...history, [key]: { ...cur, routes: [route, ...cur.routes].slice(0, 20) } }
            : history,
        });
      },

      tickWalk: (dtSec) => {
        const { activeWalk, history, dailyGoal } = get();
        if (!activeWalk || dtSec <= 0) return;
        const key = dateKeyFor();
        const cur = history[key] ?? emptyDay(key, dailyGoal);
        set({
          activeWalk: { ...activeWalk, durationSec: activeWalk.durationSec + dtSec },
          history: { ...history, [key]: { ...cur, durationSec: cur.durationSec + dtSec } },
        });
      },

      addGpsPoint: (pt) => {
        const { activeWalk } = get();
        if (!activeWalk) return;
        const last = activeWalk.points[activeWalk.points.length - 1];
        if (last && haversineKm(last, pt) < 0.005) return; // Ignore < 5m jitter
        set({ activeWalk: { ...activeWalk, points: [...activeWalk.points, pt].slice(-500) } });
      },

      setFlag: (key, value) => set({ [key]: value } as Partial<WalkingState>),

      markHealthSynced: () => set({ lastHealthSyncAt: Date.now() }),
    }),
    {
      name: 'bxc.walking.v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({
        dailyGoal: s.dailyGoal,
        strideCm: s.strideCm,
        pace: s.pace,
        history: s.history,
        backgroundTracking: s.backgroundTracking,
        pocketTracking: s.pocketTracking,
        gpsTracking: s.gpsTracking,
        appleHealthConnected: s.appleHealthConnected,
        healthConnectConnected: s.healthConnectConnected,
        lastHealthSyncAt: s.lastHealthSyncAt,
      }),
    },
  ),
);

export function getWeeklySeries(history: Record<string, DailyWalk>, dailyGoal: number, now = Date.now()) {
  const labels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const out: { date: string; label: string; steps: number; goal: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const ts = now - i * 86400000;
    const key = dateKeyFor(ts);
    const d = history[key];
    out.push({
      date: key,
      label: labels[new Date(ts).getDay()],
      steps: d?.steps ?? 0,
      goal: d?.goal ?? dailyGoal,
    });
  }
  return out;
}

export function getMonthlySeries(history: Record<string, DailyWalk>, dailyGoal: number, now = Date.now()) {
  const out: { date: string; label: string; steps: number; goal: number }[] = [];
  for (let i = 29; i >= 0; i--) {
    const ts = now - i * 86400000;
    const key = dateKeyFor(ts);
    const d = history[key];
    out.push({
      date: key,
      label: String(new Date(ts).getDate()),
      steps: d?.steps ?? 0,
      goal: d?.goal ?? dailyGoal,
    });
  }
  return out;
}

export function getWalkAchievements(history: Record<string, DailyWalk>): WalkAchievement[] {
  const days = Object.values(history);
  const totalSteps = days.reduce((s, d) => s + d.steps, 0);
  const totalKm = days.reduce((s, d) => s + d.distanceKm, 0);
  const goalsHit = days.filter((d) => d.steps >= d.goal).length;
  const routesCount = days.reduce((s, d) => s + d.routes.length, 0);
  const maxDay = days.reduce((m, d) => Math.max(m, d.steps), 0);

  const defs: Omit<WalkAchievement, 'unlocked'>[] = [
    { id: 'walk-first', title: 'First Stride', description: 'Record 1,000 steps in a day', icon: 'footsteps', tier: 'bronze', current: Math.min(maxDay, 1000), target: 1000 },
    { id: 'walk-5k', title: '5K Walker', description: 'Walk 5,000 steps in a single day', icon: 'walk', tier: 'bronze', current: Math.min(maxDay, 5000), target: 5000 },
    { id: 'walk-10k', title: '10K Club', description: 'Hit 10,000 steps in a day', icon: 'flame', tier: 'silver', current: Math.min(maxDay, 10000), target: 10000 },
    { id: 'walk-goal3', title: 'Goal Crusher', description: 'Reach your daily goal 3 times', icon: 'checkmark-circle', tier: 'silver', current: Math.min(goalsHit, 3), target: 3 },
    { id: 'walk-route', title: 'Route Explorer', description: 'Complete 3 tracked walking sessions', icon: 'map', tier: 'bronze', current: Math.min(routesCount, 3), target: 3 },
    { id: 'walk-50km', title: 'Marathoner', description: 'Walk 50 km total distance', icon: 'trophy', tier: 'gold', current: Math.min(Math.round(totalKm), 50), target: 50 },
    { id: 'walk-100k', title: '100K Legend', description: 'Accumulate 100,000 lifetime steps', icon: 'ribbon', tier: 'gold', current: Math.min(totalSteps, 100000), target: 100000 },
  ];

  return defs.map((d) => ({ ...d, unlocked: d.current >= d.target }));
}

export function getWalkingSummary(history: Record<string, DailyWalk>, now = Date.now()) {
  const days = Object.values(history);
  const totalSteps = days.reduce((s, d) => s + d.steps, 0);
  const totalKm = Math.round(days.reduce((s, d) => s + d.distanceKm, 0) * 10) / 10;
  let streak = 0;
  for (let i = 0; i < 365; i++) {
    const key = dateKeyFor(now - i * 86400000);
    const d = history[key];
    if (d && d.steps >= d.goal) streak++;
    else if (i > 0) break;
  }
  return { totalSteps, totalKm, streak };
}
