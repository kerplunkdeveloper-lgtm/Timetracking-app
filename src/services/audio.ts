import { type AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as Speech from 'expo-speech';

import { type SoundSettings, useSettings } from '@/store/settings';

import { type SoundId, soundById, TICK_SOUNDS, type TickStyle, tickStyleById } from './soundLibrary';

export type Cue = 'tick' | 'go' | 'rest' | 'finish';

/** Which voice line is being spoken — each can be switched off independently. */
export type VoiceKind = 'name' | 'countdown' | 'tenSec' | 'halfway' | 'general';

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
      // Ducking: lower the user's music briefly instead of stopping it.
      interruptionMode: mixWithMusic ? 'duckOthers' : 'doNotMix',
    });
    modeConfigured = true;
  } catch {
    // Audio mode is best effort (e.g. web); playback still works with defaults.
  }
}

function sourceFor(cue: Cue, id: SoundId): { key: string; source: number } {
  const s = soundById(id);
  if (cue === 'tick') return { key: `tick:${s.tick}`, source: TICK_SOUNDS[s.tick] };
  return { key: `${s.id}:${cue}`, source: s[cue] };
}

/** Create players for the chosen sound up front so the first cue has no latency. */
export function warmUp(id: SoundId = useSettings.getState().intervalSound) {
  (['tick', 'go', 'rest', 'finish'] as Cue[]).forEach((cue) => {
    const { key, source } = sourceFor(cue, id);
    player(key, source);
  });
  const style = useSettings.getState().tickStyle;
  clockPlayer(style, 'tick');
  clockPlayer(style, 'tock');
}

function playPlayer(p: AudioPlayer, volume: number) {
  try {
    p.volume = Math.max(0, Math.min(1, volume));
    p.seekTo(0).catch(() => {});
    p.play();
  } catch {
    // ignore: a missing audio device must never crash a workout
  }
}

function cueVolume(cue: Cue, s: SoundSettings) {
  return s.volume * (cue === 'tick' ? s.tickVolume : s.intervalVolume);
}

/** Plays a workout cue, honouring the mute switch and the per-category toggles. */
export function playCue(cue: Cue) {
  const s = useSettings.getState();
  if (!s.soundsEnabled) return;
  if (cue === 'tick' ? !s.countdownBeeps : !s.intervalSoundEnabled) return;
  if (!modeConfigured) configureAudio();
  const { key, source } = sourceFor(cue, s.intervalSound);
  playPlayer(player(key, source), cueVolume(cue, s));
}

/** Clock ticks sit underneath everything else, so they play softer than cues. */
const CLOCK_LEVEL = 0.6;

function clockPlayer(style: TickStyle, which: 'tick' | 'tock') {
  const t = tickStyleById(style);
  return { p: player(`clock:${t.id}:${which}`, t[which]), level: t.level };
}

/**
 * Continuous ticking: tick on even seconds, tock on odd ones.
 * Called once per second by the workout engine while it is running.
 */
export function playClockTick(second: number) {
  const s = useSettings.getState();
  if (!s.soundsEnabled || !s.countdownBeeps) return;
  const { p, level } = clockPlayer(s.tickStyle, second % 2 === 0 ? 'tick' : 'tock');
  playPlayer(p, s.volume * s.tickVolume * CLOCK_LEVEL * level);
}

/** Plays a short tick-tock-tick-tock phrase with unsaved settings. */
export function previewClockTick(draft: SoundSettings, style: TickStyle = draft.tickStyle) {
  if (!modeConfigured) configureAudio();
  [0, 1, 2, 3].forEach((i) =>
    setTimeout(() => {
      const { p, level } = clockPlayer(style, i % 2 === 0 ? 'tick' : 'tock');
      playPlayer(p, draft.volume * draft.tickVolume * CLOCK_LEVEL * level);
    }, i * 420),
  );
}

/** Plays a cue with unsaved settings (used for previews on the Sound Settings screen). */
export function previewCue(cue: Cue, draft: SoundSettings, id: SoundId = draft.intervalSound) {
  if (!modeConfigured) configureAudio();
  const { key, source } = sourceFor(cue, id);
  playPlayer(player(key, source), cueVolume(cue, draft));
}

function voiceAllowed(kind: VoiceKind, s: SoundSettings) {
  if (!s.voiceEnabled) return false;
  switch (kind) {
    case 'name':
      return s.voiceIntervalName;
    case 'countdown':
      return s.voiceCountdown;
    case 'tenSec':
      return s.voiceTenSec;
    case 'halfway':
      return s.halfwayAlert;
    default:
      return true;
  }
}

export function say(text: string, kind: VoiceKind = 'general', opts: { interrupt?: boolean } = {}) {
  const s = useSettings.getState();
  if (!s.soundsEnabled || !voiceAllowed(kind, s)) return;
  if (opts.interrupt) Speech.stop();
  Speech.speak(text, { rate: s.voiceRate, pitch: 1.0, volume: s.volume * s.voiceVolume, language: 'en-US' });
}

export function previewVoice(text: string, draft: SoundSettings) {
  Speech.stop();
  Speech.speak(text, { rate: draft.voiceRate, pitch: 1.0, volume: draft.volume * draft.voiceVolume, language: 'en-US' });
}

export function stopVoice() {
  Speech.stop();
}

export function releaseAll() {
  players.forEach((p) => p.remove());
  players.clear();
}
