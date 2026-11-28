// Generated catalogue of interval sounds. Audio lives in assets/sounds (scripts/generate-sounds.mjs).
// Metro needs static require() calls, so every file is listed explicitly.

export type SoundId =
  | 'pro'
  | 'studio'
  | 'kettlebell'
  | 'digital'
  | 'arena'
  | 'gong'
  | 'taiko'
  | 'whistle'
  | 'buzzer'
  | 'airhorn'
  | 'chime'
  | 'pistol'
  | 'swim'
  | 'race'
  | 'cycling'
  | 'cowbell'
  | 'zen'
  | 'arcade';

export type TickId = 'studio' | 'arena' | 'digital' | 'zen' | 'pro';

export interface IntervalSound {
  id: SoundId;
  name: string;
  sport: string;
  category: string;
  icon: string;
  tick: TickId;
  go: number;
  rest: number;
  finish: number;
}

export const SOUND_CATEGORIES = ['Premium', 'Gym', 'Combat', 'Team sports', 'Racing & endurance', 'Mind & body', 'Fun'] as const;

export const INTERVAL_SOUNDS: IntervalSound[] = [
  {
    id: 'pro',
    name: 'Pro Coach',
    sport: 'Premium workout alerts',
    category: 'Premium',
    icon: 'sparkles',
    tick: 'pro',
    go: require('../../assets/sounds/pro_go.wav'),
    rest: require('../../assets/sounds/pro_rest.wav'),
    finish: require('../../assets/sounds/pro_finish.wav'),
  },
  {
    id: 'studio',
    name: 'Studio Marimba',
    sport: 'Gym & HIIT',
    category: 'Gym',
    icon: 'musical-notes',
    tick: 'studio',
    go: require('../../assets/sounds/studio_go.wav'),
    rest: require('../../assets/sounds/studio_rest.wav'),
    finish: require('../../assets/sounds/studio_finish.wav'),
  },
  {
    id: 'kettlebell',
    name: 'Kettlebell Clang',
    sport: 'Strength training',
    category: 'Gym',
    icon: 'barbell',
    tick: 'arena',
    go: require('../../assets/sounds/kettlebell_go.wav'),
    rest: require('../../assets/sounds/kettlebell_rest.wav'),
    finish: require('../../assets/sounds/kettlebell_finish.wav'),
  },
  {
    id: 'digital',
    name: 'Sport Watch',
    sport: 'Running & HIIT',
    category: 'Gym',
    icon: 'watch',
    tick: 'digital',
    go: require('../../assets/sounds/digital_go.wav'),
    rest: require('../../assets/sounds/digital_rest.wav'),
    finish: require('../../assets/sounds/digital_finish.wav'),
  },
  {
    id: 'arena',
    name: 'Boxing Bell',
    sport: 'Boxing & MMA',
    category: 'Combat',
    icon: 'fitness',
    tick: 'arena',
    go: require('../../assets/sounds/arena_go.wav'),
    rest: require('../../assets/sounds/arena_rest.wav'),
    finish: require('../../assets/sounds/arena_finish.wav'),
  },
  {
    id: 'gong',
    name: 'Dojo Gong',
    sport: 'Martial arts',
    category: 'Combat',
    icon: 'disc',
    tick: 'zen',
    go: require('../../assets/sounds/gong_go.wav'),
    rest: require('../../assets/sounds/gong_rest.wav'),
    finish: require('../../assets/sounds/gong_finish.wav'),
  },
  {
    id: 'taiko',
    name: 'Taiko Drum',
    sport: 'Kickboxing & cardio',
    category: 'Combat',
    icon: 'hand-left',
    tick: 'arena',
    go: require('../../assets/sounds/taiko_go.wav'),
    rest: require('../../assets/sounds/taiko_rest.wav'),
    finish: require('../../assets/sounds/taiko_finish.wav'),
  },
  {
    id: 'whistle',
    name: 'Referee Whistle',
    sport: 'Football & soccer',
    category: 'Team sports',
    icon: 'football',
    tick: 'digital',
    go: require('../../assets/sounds/whistle_go.wav'),
    rest: require('../../assets/sounds/whistle_rest.wav'),
    finish: require('../../assets/sounds/whistle_finish.wav'),
  },
  {
    id: 'buzzer',
    name: 'Shot-Clock Buzzer',
    sport: 'Basketball',
    category: 'Team sports',
    icon: 'basketball',
    tick: 'digital',
    go: require('../../assets/sounds/buzzer_go.wav'),
    rest: require('../../assets/sounds/buzzer_rest.wav'),
    finish: require('../../assets/sounds/buzzer_finish.wav'),
  },
  {
    id: 'airhorn',
    name: 'Stadium Air Horn',
    sport: 'Hockey & stadium',
    category: 'Team sports',
    icon: 'megaphone',
    tick: 'digital',
    go: require('../../assets/sounds/airhorn_go.wav'),
    rest: require('../../assets/sounds/airhorn_rest.wav'),
    finish: require('../../assets/sounds/airhorn_finish.wav'),
  },
  {
    id: 'chime',
    name: 'Stadium Chime',
    sport: 'Tennis & badminton',
    category: 'Team sports',
    icon: 'tennisball',
    tick: 'studio',
    go: require('../../assets/sounds/chime_go.wav'),
    rest: require('../../assets/sounds/chime_rest.wav'),
    finish: require('../../assets/sounds/chime_finish.wav'),
  },
  {
    id: 'pistol',
    name: 'Starter Pistol',
    sport: 'Track & field',
    category: 'Racing & endurance',
    icon: 'flag',
    tick: 'digital',
    go: require('../../assets/sounds/pistol_go.wav'),
    rest: require('../../assets/sounds/pistol_rest.wav'),
    finish: require('../../assets/sounds/pistol_finish.wav'),
  },
  {
    id: 'swim',
    name: 'Swim Start',
    sport: 'Swimming',
    category: 'Racing & endurance',
    icon: 'water',
    tick: 'digital',
    go: require('../../assets/sounds/swim_go.wav'),
    rest: require('../../assets/sounds/swim_rest.wav'),
    finish: require('../../assets/sounds/swim_finish.wav'),
  },
  {
    id: 'race',
    name: 'Race Lights',
    sport: 'Motorsport & sprints',
    category: 'Racing & endurance',
    icon: 'car-sport',
    tick: 'digital',
    go: require('../../assets/sounds/race_go.wav'),
    rest: require('../../assets/sounds/race_rest.wav'),
    finish: require('../../assets/sounds/race_finish.wav'),
  },
  {
    id: 'cycling',
    name: 'Bike Bell',
    sport: 'Cycling & spin',
    category: 'Racing & endurance',
    icon: 'bicycle',
    tick: 'studio',
    go: require('../../assets/sounds/cycling_go.wav'),
    rest: require('../../assets/sounds/cycling_rest.wav'),
    finish: require('../../assets/sounds/cycling_finish.wav'),
  },
  {
    id: 'cowbell',
    name: 'Marathon Cowbell',
    sport: 'Marathon & cross-country',
    category: 'Racing & endurance',
    icon: 'walk',
    tick: 'arena',
    go: require('../../assets/sounds/cowbell_go.wav'),
    rest: require('../../assets/sounds/cowbell_rest.wav'),
    finish: require('../../assets/sounds/cowbell_finish.wav'),
  },
  {
    id: 'zen',
    name: 'Zen Chimes',
    sport: 'Yoga & mobility',
    category: 'Mind & body',
    icon: 'leaf',
    tick: 'zen',
    go: require('../../assets/sounds/zen_go.wav'),
    rest: require('../../assets/sounds/zen_rest.wav'),
    finish: require('../../assets/sounds/zen_finish.wav'),
  },
  {
    id: 'arcade',
    name: 'Arcade 8-bit',
    sport: 'Esports & fun',
    category: 'Fun',
    icon: 'game-controller',
    tick: 'digital',
    go: require('../../assets/sounds/arcade_go.wav'),
    rest: require('../../assets/sounds/arcade_rest.wav'),
    finish: require('../../assets/sounds/arcade_finish.wav'),
  },
];

export const TICK_SOUNDS: Record<TickId, number> = {
  studio: require('../../assets/sounds/studio_tick.wav'),
  arena: require('../../assets/sounds/arena_tick.wav'),
  digital: require('../../assets/sounds/digital_tick.wav'),
  zen: require('../../assets/sounds/zen_tick.wav'),
  pro: require('../../assets/sounds/pro_tick.wav'),
};

/** Premium 3-2-1 countdown: two beeps then a higher final beep. */
export const COUNTDOWN_SOUNDS = {
  beep: require('../../assets/sounds/countdown_beep.wav'),
  last: require('../../assets/sounds/countdown_last.wav'),
};

/** Original royalty-free workout music loops (assets/music, scripts/generate-music.mjs). */
export type MusicId = 'pulse' | 'drive' | 'power' | 'flow';
export const MUSIC_TRACKS: { id: MusicId; name: string; genre: string; bpm: number; icon: string; source: number }[] = [
  { id: 'pulse', name: 'Pulse', genre: 'EDM · HIIT energy', bpm: 128, icon: 'flash', source: require('../../assets/music/music_pulse.wav') },
  { id: 'drive', name: 'Drive', genre: 'Synthwave · steady cardio', bpm: 110, icon: 'car-sport', source: require('../../assets/music/music_drive.wav') },
  { id: 'power', name: 'Power', genre: 'Trap · strength sets', bpm: 140, icon: 'barbell', source: require('../../assets/music/music_power.wav') },
  { id: 'flow', name: 'Flow', genre: 'Lo-fi · yoga & stretch', bpm: 84, icon: 'leaf', source: require('../../assets/music/music_flow.wav') },
];
export const musicById = (id: string) => MUSIC_TRACKS.find((m) => m.id === id) ?? MUSIC_TRACKS[0];

export type TickStyle = 'watch' | 'metronome' | 'pulse';

/** Premium tick-tock styles played every second while a workout runs. */
export const TICK_STYLES: { id: TickStyle; name: string; description: string; icon: string; level: number; tick: number; tock: number }[] = [
  {
    id: 'watch',
    name: 'Luxury Watch',
    description: 'Crisp mechanical escapement',
    icon: 'watch-outline',
    level: 1,
    tick: require('../../assets/sounds/clock_watch_tick.wav'),
    tock: require('../../assets/sounds/clock_watch_tock.wav'),
  },
  {
    id: 'metronome',
    name: 'Wooden Metronome',
    description: 'Warm rosewood knock',
    icon: 'musical-note-outline',
    level: 0.8,
    tick: require('../../assets/sounds/clock_metronome_tick.wav'),
    tock: require('../../assets/sounds/clock_metronome_tock.wav'),
  },
  {
    id: 'pulse',
    name: 'Soft Pulse',
    description: 'Gentle muted heartbeat',
    icon: 'pulse-outline',
    level: 0.85,
    tick: require('../../assets/sounds/clock_pulse_tick.wav'),
    tock: require('../../assets/sounds/clock_pulse_tock.wav'),
  },
];

export const tickStyleById = (id: string) => TICK_STYLES.find((t) => t.id === id) ?? TICK_STYLES[0];

/** Soft bubble "bloop" per tab — rising pitch from left to right. */
export const TAB_BUBBLES = [
  require('../../assets/sounds/ui_bubble_1.wav'),
  require('../../assets/sounds/ui_bubble_2.wav'),
  require('../../assets/sounds/ui_bubble_3.wav'),
  require('../../assets/sounds/ui_bubble_4.wav'),
];

const BY_ID = new Map(INTERVAL_SOUNDS.map((s) => [s.id, s]));
export const soundById = (id: string): IntervalSound => BY_ID.get(id as SoundId) ?? INTERVAL_SOUNDS[0];
