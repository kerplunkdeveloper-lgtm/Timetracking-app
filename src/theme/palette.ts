import type { AccentKey, AppAccentKey, PhaseKind } from '@/types';

export interface Accent {
  key: AccentKey;
  name: string;
  base: string;
  /** Two-stop gradient used for hero cards and the progress ring. */
  gradient: [string, string];
  /** Text/icon colour that reads well on top of `base`. */
  on: string;
}

export const ACCENTS: Record<AccentKey, Accent> = {
  ember: { key: 'ember', name: 'Ember', base: '#FF5A36', gradient: ['#FFA53A', '#FF2E74'], on: '#FFFFFF' },
  neon: { key: 'neon', name: 'Neon', base: '#B6FF3B', gradient: ['#E6FF5C', '#3DFF8A'], on: '#0B0B10' },
  volt: { key: 'volt', name: 'Volt', base: '#B8F02E', gradient: ['#E4FF5C', '#5BE36A'], on: '#0B0B10' },
  ocean: { key: 'ocean', name: 'Ocean', base: '#3DA9FC', gradient: ['#5EE7F2', '#3A6BFF'], on: '#FFFFFF' },
  orchid: { key: 'orchid', name: 'Orchid', base: '#A86BFF', gradient: ['#D88BFF', '#6B5BFF'], on: '#FFFFFF' },
  rose: { key: 'rose', name: 'Rose', base: '#FF4D8D', gradient: ['#FF8FB1', '#E0307A'], on: '#FFFFFF' },
  gold: { key: 'gold', name: 'Gold', base: '#F5B83D', gradient: ['#FFE08A', '#F08C2E'], on: '#0B0B10' },
  mint: { key: 'mint', name: 'Mint', base: '#2BD9A0', gradient: ['#7CF5C8', '#16A9A0'], on: '#0B0B10' },
};

export const ACCENT_KEYS = Object.keys(ACCENTS) as AccentKey[];

/** Accents selectable for the whole app. */
export const APP_ACCENTS: AppAccentKey[] = ['ember', 'neon'];

/**
 * Neon lime glows on dark backgrounds but is unreadable as text on white, so
 * light mode uses a deeper electric green with the same vivid gradient.
 */
const NEON_ON_LIGHT: Accent = { key: 'neon', name: 'Neon', base: '#16B84E', gradient: ['#B6FF3B', '#16C964'], on: '#0B0B10' };

export function appAccent(key: AppAccentKey, dark: boolean): Accent {
  if (key === 'neon' && !dark) return NEON_ON_LIGHT;
  return ACCENTS[key] ?? ACCENTS.ember;
}

export interface Colors {
  bg: string;
  bgElevated: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  overlay: string;
  danger: string;
  success: string;
  shadow: string;
}

export const LIGHT: Colors = {
  bg: '#F6F6F9',
  bgElevated: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceAlt: '#EEEEF3',
  border: 'rgba(14,14,20,0.07)',
  text: '#0E0E14',
  textMuted: '#62626F',
  textFaint: '#A3A3B0',
  overlay: 'rgba(10,10,16,0.45)',
  danger: '#F0384E',
  success: '#17B57E',
  shadow: '#1A1A2E',
};

export const DARK: Colors = {
  bg: '#0B0B10',
  bgElevated: '#121219',
  surface: '#16161F',
  surfaceAlt: '#1F1F2A',
  border: 'rgba(255,255,255,0.07)',
  text: '#F5F5F7',
  textMuted: '#9A9AAB',
  textFaint: '#5C5C6B',
  overlay: 'rgba(0,0,0,0.6)',
  danger: '#FF5A6E',
  success: '#2BD9A0',
  shadow: '#000000',
};

/** Phase colours. Work uses the timer's accent; the rest are fixed so cues stay learnable. */
export const PHASE_COLORS: Record<Exclude<PhaseKind, 'work'>, string> = {
  prepare: '#F5B83D',
  warmup: '#FF9F43',
  rest: '#2BD9A0',
  setRest: '#8B7BFF',
  cooldown: '#4FA3FF',
};

/** Bright flat panel colours for the full-bleed workout screen. */
export const BLOCK_COLORS: Record<Exclude<PhaseKind, 'work'>, string> = {
  prepare: '#FFE45C',
  warmup: '#FFB547',
  rest: '#8EF08A',
  setRest: '#B9A8FF',
  cooldown: '#7CC8FF',
};

export function blockColor(kind: PhaseKind, accent: Accent): string {
  return kind === 'work' ? accent.base : BLOCK_COLORS[kind];
}

export function phaseColor(kind: PhaseKind, accent: Accent): string {
  return kind === 'work' ? accent.base : PHASE_COLORS[kind];
}

/** Black or white, whichever reads better on `hex`. */
export function readableOn(hex: string): string {
  const v = parseInt(hex.replace('#', ''), 16);
  const [r, g, b] = [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((x) => {
    const s = x / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45 ? '#0B0B10' : '#FFFFFF';
}

/** Mix a hex colour with alpha, e.g. alpha('#FF0000', 0.2). */
export function alpha(hex: string, a: number): string {
  const h = hex.replace('#', '');
  const v = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${(v >> 16) & 255},${(v >> 8) & 255},${v & 255},${a})`;
}
