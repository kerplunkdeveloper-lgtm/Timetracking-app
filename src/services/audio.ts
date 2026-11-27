import { type AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as Speech from 'expo-speech';

import { useSettings } from '@/store/settings';
import type { SoundPack } from '@/types';

export type Cue = 'tick' | 'go' | 'rest' | 'finish';

const SOURCES: Record<SoundPack, Record<Cue, number>> = {
  studio: {
    tick: require('../../assets/sounds/studio_tick.wav'),
    go: require('../../assets/sounds/studio_go.wav'),
    rest: require('../../assets/sounds/studio_rest.wav'),
    finish: require('../../assets/sounds/studio_finish.wav'),
  },
  arena: {
    tick: require('../../assets/sounds/arena_tick.wav'),
    go: require('../../assets/sounds/arena_go.wav'),
    rest: require('../../assets/sounds/arena_rest.wav'),
    finish: require('../../assets/sounds/arena_finish.wav'),
  },
  digital: {
    tick: require('../../assets/sounds/digital_tick.wav'),
    go: require('../../assets/sounds/digital_go.wav'),
    rest: require('../../assets/sounds/digital_rest.wav'),
    finish: require('../../assets/sounds/digital_finish.wav'),
  },
  zen: {
    tick: require('../../assets/sounds/zen_tick.wav'),
    go: require('../../assets/sounds/zen_go.wav'),
    rest: require('../../assets/sounds/zen_rest.wav'),
    finish: require('../../assets/sounds/zen_finish.wav'),
  },
};

const UI_SOURCES = {
  tap: require('../../assets/sounds/ui_tap.wav'),
  toggle: require('../../assets/sounds/ui_toggle.wav'),
};

export const SOUND_PACKS: { key: SoundPack; name: string; description: string; icon: string }[] = [
  { key: 'studio', name: 'Studio', description: 'Glassy marimba cues', icon: 'musical-notes' },
  { key: 'arena', name: 'Arena', description: 'Boxing bell & woodblock', icon: 'notifications' },
  { key: 'digital', name: 'Digital', description: 'Crisp sport-watch beeps', icon: 'watch' },
  { key: 'zen', name: 'Zen', description: 'Soft chimes for mobility', icon: 'leaf' },
];

const players = new Map<string, AudioPlayer>();
let modeConfigured = false;

function player(key: string, source: number): AudioPlayer {
  let p = players.get(key);
  if (!p) {
    p = createAudioPlayer(source);
    players.set(key, p);
  }
  return p;
}

export async function configureAudio() {
  const { mixWithMusic } = useSettings.getState();
  try {
    await setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      // Duck the user's music briefly instead of stopping it.
      interruptionMode: mixWithMusic ? 'duckOthers' : 'doNotMix',
    });
    modeConfigured = true;
  } catch {
    // Audio mode is best effort (e.g. web); playback still works with defaults.
  }
}

/** Create players for the selected pack up front so the first cue has no latency. */
export function warmUp(pack: SoundPack = useSettings.getState().soundPack) {
  (Object.keys(SOURCES[pack]) as Cue[]).forEach((cue) => player(`${pack}:${cue}`, SOURCES[pack][cue]));
}

function playPlayer(p: AudioPlayer, volume: number) {
  try {
    p.volume = volume;
    p.seekTo(0).catch(() => {});
    p.play();
  } catch {
    // ignore: a missing audio device must never crash a workout
  }
}

export function playCue(cue: Cue, pack?: SoundPack) {
  const s = useSettings.getState();
  if (!s.soundsEnabled) return;
  if (!modeConfigured) configureAudio();
  const k = pack ?? s.soundPack;
  playPlayer(player(`${k}:${cue}`, SOURCES[k][cue]), s.volume);
}

export function playUi(kind: keyof typeof UI_SOURCES) {
  const s = useSettings.getState();
  if (!s.soundsEnabled) return;
  playPlayer(player(`ui:${kind}`, UI_SOURCES[kind]), s.volume * 0.6);
}

export function say(text: string, opts: { interrupt?: boolean } = {}) {
  const s = useSettings.getState();
  if (!s.voiceEnabled) return;
  if (opts.interrupt) Speech.stop();
  Speech.speak(text, { rate: s.voiceRate, pitch: 1.0, volume: s.volume, language: 'en-US' });
}

export function stopVoice() {
  Speech.stop();
}

export function releaseAll() {
  players.forEach((p) => p.remove());
  players.clear();
}
