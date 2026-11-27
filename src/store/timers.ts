import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { uid } from '@/lib/id';
import { seedTimers } from '@/lib/presets';
import type { WorkoutTimer } from '@/types';

interface TimersState {
  timers: WorkoutTimer[];
  seeded: boolean;
  save: (t: WorkoutTimer) => void;
  remove: (id: string) => WorkoutTimer | undefined;
  restore: (t: WorkoutTimer) => void;
  duplicate: (id: string) => void;
  toggleFavorite: (id: string) => void;
  markUsed: (id: string) => void;
  ensureSeeded: () => void;
}

export const useTimers = create<TimersState>()(
  persist(
    (set, get) => ({
      timers: [],
      seeded: false,
      save: (t) =>
        set((s) => ({
          timers: s.timers.some((x) => x.id === t.id) ? s.timers.map((x) => (x.id === t.id ? t : x)) : [t, ...s.timers],
        })),
      remove: (id) => {
        const t = get().timers.find((x) => x.id === id);
        set((s) => ({ timers: s.timers.filter((x) => x.id !== id) }));
        return t;
      },
      restore: (t) => set((s) => ({ timers: [t, ...s.timers.filter((x) => x.id !== t.id)] })),
      duplicate: (id) => {
        const t = get().timers.find((x) => x.id === id);
        if (!t) return;
        const copy: WorkoutTimer = {
          ...t,
          id: uid(),
          name: `${t.name} copy`,
          createdAt: Date.now(),
          favorite: false,
          timesUsed: 0,
          lastUsedAt: undefined,
          blocks: t.blocks.map((b) => ({ ...b, id: uid() })),
        };
        set((s) => {
          const i = s.timers.findIndex((x) => x.id === id);
          const next = [...s.timers];
          next.splice(i + 1, 0, copy);
          return { timers: next };
        });
      },
      toggleFavorite: (id) =>
        set((s) => ({ timers: s.timers.map((x) => (x.id === id ? { ...x, favorite: !x.favorite } : x)) })),
      markUsed: (id) =>
        set((s) => ({
          timers: s.timers.map((x) => (x.id === id ? { ...x, lastUsedAt: Date.now(), timesUsed: x.timesUsed + 1 } : x)),
        })),
      ensureSeeded: () => {
        if (!get().seeded) set({ timers: seedTimers(), seeded: true });
      },
    }),
    {
      name: 'bxc.timers.v1',
      storage: createJSONStorage(() => AsyncStorage),
      onRehydrateStorage: () => (state) => state?.ensureSeeded(),
    },
  ),
);
