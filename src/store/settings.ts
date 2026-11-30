import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { MusicId, SoundId, TickStyle } from '@/services/soundLibrary';
import type { VoiceLang } from '@/services/voice';
import type { AppAccentKey, Reminder, ThemeMode } from '@/types';

/** Everything on the Sound Settings screen. */
export interface SoundSettings {
  /** Master volume, 0..1. */
  volume: number;
  /** Default sound played when an interval starts / rests / finishes. */
  intervalSound: SoundId;
  voiceEnabled: boolean;
  /** Voice coach language. */
  voiceLang: VoiceLang;
  voiceCountdown: boolean;
  voiceTenSec: boolean;
  halfwayAlert: boolean;
  voiceIntervalName: boolean;
  voiceVolume: number;
  voiceRate: number;
  /** Continuous tick-tock every second while a workout runs. */
  countdownBeeps: boolean;
  tickStyle: TickStyle;
  tickVolume: number;
  intervalSoundEnabled: boolean;
  intervalVolume: number;
  /** Vibration / haptic feedback. */
  haptics: boolean;
  /** Duck other audio (music) instead of pausing it. */
  mixWithMusic: boolean;
  /** Bubble sound when switching tabs. */
  uiSounds: boolean;
  /** Premium 3-2-1 countdown beeps at the end of each interval. */
  countdownAlert: boolean;
  /** Background workout music. */
  musicEnabled: boolean;
  musicTrack: MusicId;
  musicVolume: number;
  uiVolume: number;
}

export const SOUND_DEFAULTS: SoundSettings = {
  volume: 0.9,
  intervalSound: 'pro',
  voiceEnabled: true,
  voiceLang: 'en',
  voiceCountdown: true,
  voiceTenSec: true,
  halfwayAlert: true,
  voiceIntervalName: true,
  voiceVolume: 1,
  voiceRate: 1,
  countdownBeeps: true,
  tickStyle: 'watch',
  tickVolume: 0.8,
  intervalSoundEnabled: true,
  intervalVolume: 1,
  haptics: true,
  mixWithMusic: true,
  uiSounds: true,
  countdownAlert: true,
  musicEnabled: true,
  musicTrack: 'pulse',
  musicVolume: 0.45,
  uiVolume: 0.4,
};

type Actions = 'set' | 'patch' | 'resetSounds' | 'upsertReminder' | 'removeReminder';

export type AppMode = 'timers' | 'workout' | 'walking';

export interface SettingsState extends SoundSettings {
  themeMode: ThemeMode;
  /** Timers app or Home Workout app (switched in Settings). */
  appMode: AppMode;
  accent: AppAccentKey;
  /** Global mute toggled from the workout screen. */
  soundsEnabled: boolean;
  keepAwake: boolean;
  backgroundAlerts: boolean;
  /** Ongoing lock-screen notification with Pause / Skip / End while a workout runs. */
  liveTimer: boolean;
  bodyWeightKg: number;
  weeklyGoalMinutes: number;
  reminders: Reminder[];
  onboarded: boolean;
  set: <K extends keyof Omit<SettingsState, Actions>>(key: K, value: SettingsState[K]) => void;
  patch: (values: Partial<Omit<SettingsState, Actions>>) => void;
  resetSounds: () => void;
  upsertReminder: (r: Reminder) => void;
  removeReminder: (id: string) => void;
}

const LEGACY_PACK_TO_SOUND: Record<string, SoundId> = { studio: 'studio', arena: 'arena', digital: 'digital', zen: 'zen' };

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      ...SOUND_DEFAULTS,
      themeMode: 'system',
      appMode: 'timers',
      accent: 'ember',
      soundsEnabled: true,
      keepAwake: true,
      backgroundAlerts: true,
      liveTimer: true,
      bodyWeightKg: 70,
      weeklyGoalMinutes: 150,
      reminders: [],
      onboarded: false,
      set: (key, value) => set({ [key]: value } as Partial<SettingsState>),
      patch: (values) => set(values),
      resetSounds: () => set({ ...SOUND_DEFAULTS, soundsEnabled: true }),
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
      version: 2,
      storage: createJSONStorage(() => AsyncStorage),
      // v1 stored a single `soundPack`; map it onto the new interval sound.
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as Record<string, unknown>;
        if (version < 2) {
          const pack = typeof state.soundPack === 'string' ? state.soundPack : 'studio';
          state.intervalSound = LEGACY_PACK_TO_SOUND[pack] ?? 'studio';
          delete state.soundPack;
          delete state.accent;
        }
        return state as unknown as SettingsState;
      },
    },
  ),
);
