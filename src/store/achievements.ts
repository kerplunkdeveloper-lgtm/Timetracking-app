import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { evaluate } from '@/lib/achievements';

import { useHistory } from './history';
import { useSettings } from './settings';

interface AchievementsState {
  /** id → unlock timestamp */
  unlocked: Record<string, number>;
  /**
   * Re-evaluates all badges and records newly earned ones.
   * Returns the ids unlocked by this call (for the celebration).
   */
  sync: () => string[];
}

export const useAchievements = create<AchievementsState>()(
  persist(
    (set, get) => ({
      unlocked: {},
      sync: () => {
        const sessions = useHistory.getState().sessions;
        const goal = useSettings.getState().weeklyGoalMinutes;
        const status = evaluate(sessions, goal);
        const known = get().unlocked;
        const fresh = status.filter((a) => a.done && !known[a.id]).map((a) => a.id);
        if (fresh.length) {
          const now = Date.now();
          set({ unlocked: { ...known, ...Object.fromEntries(fresh.map((id) => [id, now])) } });
        }
        return fresh;
      },
    }),
    { name: 'bxc.achievements.v1', storage: createJSONStorage(() => AsyncStorage) },
  ),
);

/**
 * Records badges already earned from existing history without celebrating them.
 * Waits until history, settings and achievements have all loaded from storage.
 */
export function syncSilentlyWhenReady() {
  const stores = [useHistory, useSettings, useAchievements];
  let done = false;
  const run = () => {
    if (done || !stores.every((s) => s.persist.hasHydrated())) return;
    done = true;
    useAchievements.getState().sync();
  };
  const unsubs = stores.map((s) => s.persist.onFinishHydration(run));
  run();
  return () => unsubs.forEach((u) => u());
}
