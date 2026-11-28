import { type AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as Speech from 'expo-speech';

import { type SoundSettings, useSettings } from '@/store/settings';

import { langInfo, resolveVoice } from './voice';
import { COUNTDOWN_SOUNDS, type MusicId, musicById, type SoundId, soundById, TAB_BUBBLES, TICK_SOUNDS, type TickStyle, tickStyleById } from './soundLibrary';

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
  TAB_BUBBLES.forEach((src, i) => player(`ui:bubble:${i}`, src));
}

/** Interface sounds sit well below workout cues. */
const UI_LEVEL = 0.7;

/** Bubble "bloop" when switching tabs; each tab has its own pitch. */
export function playTabBubble(index: number) {
  const s = useSettings.getState();
  if (!s.soundsEnabled || !s.uiSounds) return;
  if (!modeConfigured) configureAudio();
  const i = Math.max(0, Math.min(TAB_BUBBLES.length - 1, index));
  playPlayer(player(`ui:bubble:${i}`, TAB_BUBBLES[i]), s.volume * s.uiVolume * UI_LEVEL);
}

export function previewTabBubble(draft: SoundSettings) {
  [0, 1, 2, 3].forEach((i) =>
    setTimeout(() => playPlayer(player(`ui:bubble:${i}`, TAB_BUBBLES[i]), draft.volume * draft.uiVolume * UI_LEVEL), i * 150),
  );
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

function speak(text: string, s: SoundSettings) {
  const lang = langInfo(s.voiceLang);
  // Use an installed voice for the language when one exists; otherwise the OS default.
  const opts = { rate: s.voiceRate, pitch: 1.0, volume: s.volume * s.voiceVolume, language: lang.locale };
  resolveVoice(s.voiceLang)
    .then((voice) => Speech.speak(text, voice ? { ...opts, voice } : opts))
    .catch(() => Speech.speak(text, opts));
}

export function say(text: string, kind: VoiceKind = 'general', opts: { interrupt?: boolean } = {}) {
  const s = useSettings.getState();
  if (!s.soundsEnabled || !voiceAllowed(kind, s)) return;
  if (opts.interrupt) Speech.stop();
  duckMusic();
  speak(text, s);
}

export function previewVoice(text: string, draft: SoundSettings) {
  Speech.stop();
  speak(text, draft);
}

export function stopVoice() {
  Speech.stop();
}

export function releaseAll() {
  players.forEach((p) => p.remove());
  players.clear();
}

// ---------------------------------------------------------------- countdown
/**
 * Premium 3-2-1 alert: a clean beep on 3 and 2, a brighter final beep on 1.
 * Returns true when it played (callers then skip the softer clock tick).
 */
export function playCountdown(secondsLeft: number) {
  const s = useSettings.getState();
  if (!s.soundsEnabled || !s.countdownAlert || secondsLeft < 1 || secondsLeft > 3) return false;
  if (!modeConfigured) configureAudio();
  const which = secondsLeft === 1 ? 'last' : 'beep';
  playPlayer(player(`countdown:${which}`, COUNTDOWN_SOUNDS[which]), s.volume * s.intervalVolume);
  return true;
}

// ---------------------------------------------------------------- music
let music: AudioPlayer | null = null;
let musicId: MusicId | null = null;
let musicActive = false;
let duckTimer: ReturnType<typeof setTimeout> | null = null;

const musicLevel = () => {
  const s = useSettings.getState();
  return s.volume * s.musicVolume * 0.8;
};

function ensureMusic(id: MusicId) {
  if (music && musicId === id) return music;
  try {
    music?.pause();
    music?.remove();
  } catch {
    // ignore
  }
  music = createAudioPlayer(musicById(id).source);
  music.loop = true;
  musicId = id;
  return music;
}

/** Starts (or resumes) background music for a workout, if enabled. */
export function startMusic() {
  const s = useSettings.getState();
  if (!s.musicEnabled || !s.soundsEnabled) return;
  if (!modeConfigured) configureAudio();
  try {
    const p = ensureMusic(s.musicTrack);
    p.volume = musicLevel();
    p.play();
    musicActive = true;
  } catch {
    // audio device unavailable — the workout continues without music
  }
}

export function pauseMusic() {
  try {
    music?.pause();
  } catch {
    // ignore
  }
}

export function resumeMusic() {
  if (musicActive) startMusic();
}

export function stopMusic() {
  musicActive = false;
  try {
    music?.pause();
    music?.seekTo(0).catch(() => {});
  } catch {
    // ignore
  }
}

/** Skip to the next track (keeps playing if music is on). */
export function nextMusic() {
  const s = useSettings.getState();
  const order: MusicId[] = ['pulse', 'drive', 'power', 'flow'];
  const next = order[(order.indexOf(s.musicTrack) + 1) % order.length];
  s.set('musicTrack', next);
  if (musicActive) startMusic();
  return next;
}

/** Re-applies volume / track / on-off after settings change mid-workout. */
export function refreshMusic() {
  const s = useSettings.getState();
  if (!musicActive) return;
  if (!s.musicEnabled || !s.soundsEnabled) {
    pauseMusic();
    return;
  }
  startMusic();
}

/** Lowers music for a moment so the voice coach is clearly audible. */
function duckMusic() {
  if (!music || !musicActive) return;
  try {
    music.volume = musicLevel() * 0.35;
  } catch {
    return;
  }
  if (duckTimer) clearTimeout(duckTimer);
  duckTimer = setTimeout(() => {
    try {
      if (music && musicActive) music.volume = musicLevel();
    } catch {
      // ignore
    }
  }, 1800);
}

/** 6-second preview of a track from Sound Settings. */
export function previewMusic(id: MusicId, volume: number) {
  const p = ensureMusic(id);
  try {
    p.volume = volume;
    p.seekTo(0).catch(() => {});
    p.play();
    setTimeout(() => {
      if (!musicActive) p.pause();
    }, 6000);
  } catch {
    // ignore
  }
}

export function previewCountdown(secondsLeft: number, draft: SoundSettings) {
  const which = secondsLeft === 1 ? 'last' : 'beep';
  playPlayer(player(`countdown:${which}`, COUNTDOWN_SOUNDS[which]), draft.volume * draft.intervalVolume);
}
