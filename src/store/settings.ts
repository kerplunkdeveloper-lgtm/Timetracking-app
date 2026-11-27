import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { AccentKey, Reminder, SoundPack, ThemeMode } from '@/types';

export interface SettingsState {
  themeMode: ThemeMode;
  accent: AccentKey;
  soundPack: SoundPack;
  soundsEnabled: boolean;
  volume: number;
  voiceEnabled: boolean;
  voiceRate: number;
  countdownBeeps: boolean;
  halfwayAlert: boolean;
  haptics: boolean;
  keepAwake: boolean;
  backgroundAlerts: boolean;
  /** Mix with music apps instead of pausing them. */
  mixWithMusic: boolean;
  bodyWeightKg: number;
  weeklyGoalMinutes: number;
  reminders: Reminder[];
  onboarded: boolean;
  set: <K extends keyof Omit<SettingsState, 'set' | 'upsertReminder' | 'removeReminder'>>(
    key: K,
    value: SettingsState[K],
  ) => void;
  upsertReminder: (r: Reminder) => void;
  removeReminder: (id: string) => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      themeMode: 'system',
      accent: 'ember',
      soundPack: 'studio',
      soundsEnabled: true,
      volume: 0.9,
      voiceEnabled: true,
      voiceRate: 1.0,
      countdownBeeps: true,
      halfwayAlert: true,
      haptics: true,
      keepAwake: true,
      backgroundAlerts: true,
      mixWithMusic: true,
      bodyWeightKg: 70,
      weeklyGoalMinutes: 150,
      reminders: [],
      onboarded: false,
      set: (key, value) => set({ [key]: value } as Partial<SettingsState>),
      upsertReminder: (r) =>
        set((s) => ({
          reminders: s.reminders.some((x) => x.id === r.id)
            ? s.reminders.map((x) => (x.id === r.id ? r : x))
            : [...s.reminders, r],
        })),
      removeReminder: (id) => set((s) => ({ reminders: s.reminders.filter((r) => r.id !== id) })),
    }),
    {
      name: 'bxc.settings.v1',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
