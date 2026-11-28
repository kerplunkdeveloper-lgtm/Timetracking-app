// Synthesizes Timera's original, royalty-free workout music loops.
// 22.05 kHz mono WAV, seamless loops (exact bar lengths).
//
//   node scripts/generate-music.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SR = 22050;
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'music');
mkdirSync(OUT, { recursive: true });
const TAU = Math.PI * 2;

let seed = 99;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const note = (n) => 440 * 2 ** ((n - 69) / 12); // MIDI → Hz

function writeWav(name, buf) {
  let peak = 0;
  for (const s of buf) peak = Math.max(peak, Math.abs(s));
  const g = peak ? 0.7 / peak : 1;
  const data = Buffer.alloc(buf.length * 2);
  for (let i = 0; i < buf.length; i++) data.writeInt16LE(Math.round(Math.tanh(buf[i] * g * 1.1) * 32767 * 0.92), i * 2);
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8); h.write('fmt ', 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(SR, 24);
  h.writeUInt32LE(SR * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
  writeFileSync(join(OUT, `${name}.wav`), Buffer.concat([h, data]));
  console.log(`  ✓ ${name}.wav (${(buf.length / SR).toFixed(1)}s)`);
}

// ---------- instruments (return sample generator for t seconds since onset) ----------
const kick = (amp = 1, f0 = 130, f1 = 45) => {
  let ph = 0;
  return (t) => {
    const f = f1 + (f0 - f1) * Math.exp(-t / 0.04);
    ph += (TAU * f) / SR;
    return amp * (Math.sin(ph) * Math.exp(-t / 0.28) + 0.3 * rnd() * Math.exp(-t / 0.004));
  };
};
function bp(fn, f0, q) {
  const w = (TAU * f0) / SR, a = Math.sin(w) / (2 * q), a0 = 1 + a, a1 = -2 * Math.cos(w), a2 = 1 - a;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (t) => {
    const x = fn(t);
    const y = (a * x - a * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    return y;
  };
}
const snare = (amp = 1) => {
  const n = bp(() => rnd(), 1900, 0.9);
  return (t) => amp * (1.4 * n(t) * Math.exp(-t / 0.13) + 0.45 * Math.sin(TAU * 190 * t) * Math.exp(-t / 0.06));
};
const clap = (amp = 1) => {
  const n = bp(() => rnd(), 1500, 1.4);
  return (t) => {
    const e = [0, 0.011, 0.022].reduce((a, d) => a + (t >= d ? Math.exp(-(t - d) / 0.012) : 0), 0) + (t >= 0.03 ? 0.8 * Math.exp(-(t - 0.03) / 0.12) : 0);
    return amp * 1.6 * n(t) * e;
  };
};
const hat = (amp = 1, d = 0.035) => {
  const n = bp(() => rnd(), 8500, 0.7);
  return (t) => amp * 1.3 * n(t) * Math.exp(-t / d);
};
const rim = (amp = 1) => (t) => amp * (Math.sin(TAU * 1700 * t) * Math.exp(-t / 0.012) + 0.3 * rnd() * Math.exp(-t / 0.004));
const shaker = (amp = 1) => {
  const n = bp(() => rnd(), 6000, 1.2);
  return (t) => amp * n(t) * Math.sin(Math.min(1, t / 0.05) * Math.PI) * (t < 0.05 ? 1 : 0);
};

function saw(f, t) {
  let s = 0;
  for (let k = 1; k <= 10; k++) s += Math.sin(TAU * f * k * t) / k;
  return s * 0.6;
}
const lowpass = (fn, cutoff) => {
  const a = 1 - Math.exp((-TAU * cutoff) / SR);
  let y = 0;
  return (t) => (y += a * (fn(t) - y));
};
const bass = (f, len, amp = 1, cutoff = 700) => lowpass((t) => amp * saw(f, t) * Math.min(1, t / 0.005) * (t < len - 0.02 ? 1 : Math.max(0, (len - t) / 0.02)) * Math.exp(-t / (len * 2)), cutoff);
const sub808 = (f, len, amp = 1) => {
  let ph = 0;
  return (t) => {
    ph += (TAU * f * (1 + 0.5 * Math.exp(-t / 0.03))) / SR;
    return amp * Math.tanh(1.8 * Math.sin(ph)) * Math.exp(-t / (len * 0.9)) * Math.min(1, t / 0.004);
  };
};
const pluck = (f, amp = 1, d = 0.18) => lowpass((t) => amp * (saw(f, t) * 0.6 + Math.sin(TAU * f * 2 * t) * 0.2) * Math.exp(-t / d) * Math.min(1, t / 0.003), 3200);
const padVoice = (freqs, len, amp = 1, cutoff = 1800) =>
  lowpass((t) => {
    const env = Math.min(1, t / 0.08) * (t > len - 0.1 ? Math.max(0, (len - t) / 0.1) : 1);
    let s = 0;
    for (const f of freqs) s += saw(f * 1.003, t) + saw(f * 0.997, t);
    return (amp * env * s) / (freqs.length * 2);
  }, cutoff);
const rhodes = (freqs, len, amp = 1) => (t) => {
  const env = Math.min(1, t / 0.01) * Math.exp(-t / 1.6) * (t > len - 0.08 ? Math.max(0, (len - t) / 0.08) : 1);
  const trem = 0.85 + 0.15 * Math.sin(TAU * 4.5 * t);
  let s = 0;
  for (const f of freqs) s += Math.sin(TAU * f * t) + 0.25 * Math.sin(TAU * 2 * f * t) * Math.exp(-t / 0.3) + 0.08 * Math.sin(TAU * 3 * f * t);
  return (amp * env * trem * s) / freqs.length;
};

// ---------- sequencer ----------
function track({ bpm, bars, build }) {
  const beat = 60 / bpm;
  const len = Math.round(bars * 4 * beat * SR);
  const buf = new Float32Array(len);
  const duck = new Float32Array(len).fill(1); // sidechain envelope from kicks
  const add = (startBeat, durSec, gen, { sidechain = false } = {}) => {
    const s0 = Math.round(startBeat * beat * SR);
    const n = Math.round(durSec * SR);
    for (let i = 0; i < n; i++) {
      const idx = (s0 + i) % len; // wrap → seamless loop
      buf[idx] += gen(i / SR) * (sidechain ? duck[idx] : 1);
    }
  };
  const kickAt = (b, amp, f0) => {
    add(b, 0.45, kick(amp, f0));
    const s0 = Math.round(b * beat * SR);
    for (let i = 0; i < 0.32 * SR; i++) {
      const idx = (s0 + i) % len;
      duck[idx] = Math.min(duck[idx], 1 - 0.75 * Math.exp(-(i / SR) / 0.09));
    }
  };
  build({ add, kickAt, beat });
  return buf;
}

// A minor progression: Am – F – C – G
const PROG = [
  [57, 60, 64], // Am
  [53, 57, 60], // F
  [48, 52, 55], // C
  [55, 59, 62], // G
];
const roots = [45, 41, 48, 43];

console.log('Generating Timera music →', OUT);

// 1) PULSE — 128 BPM EDM, pumping pads, four-on-the-floor
writeWav('music_pulse', track({
  bpm: 128, bars: 8,
  build: ({ add, kickAt, beat }) => {
    for (let bar = 0; bar < 8; bar++) {
      const b0 = bar * 4;
      const ch = PROG[bar % 4];
      for (let q = 0; q < 4; q++) kickAt(b0 + q, 1, 140);
      for (let q = 0; q < 4; q++) add(b0 + q + 0.5, 0.12, hat(0.35, 0.05));
      for (let s = 0; s < 16; s++) if (s % 2) add(b0 + s / 4, 0.05, hat(0.15, 0.02));
      add(b0 + 1, 0.35, clap(0.55));
      add(b0 + 3, 0.35, clap(0.55));
      for (let e = 0; e < 8; e++) add(b0 + e / 2 + 0.25, beat * 0.4, bass(note(roots[bar % 4]), beat * 0.4, 0.6, 500), { sidechain: false });
      add(b0, beat * 4, padVoice(ch.map((n) => note(n + 12)), beat * 4, 0.45, 2200), { sidechain: true });
      if (bar >= 4) {
        const arp = [ch[0], ch[1], ch[2], ch[1] + 12, ch[2], ch[1], ch[0] + 12, ch[2]];
        for (let s = 0; s < 16; s++) add(b0 + s / 4, 0.25, pluck(note(arp[s % 8] + 12), 0.25, 0.12), { sidechain: true });
      }
    }
  },
}));

// 2) DRIVE — 110 BPM synthwave
writeWav('music_drive', track({
  bpm: 110, bars: 8,
  build: ({ add, kickAt, beat }) => {
    for (let bar = 0; bar < 8; bar++) {
      const b0 = bar * 4;
      const ch = PROG[bar % 4];
      kickAt(b0, 1, 120); kickAt(b0 + 2, 1, 120); kickAt(b0 + 2.75, 0.6, 120);
      add(b0 + 1, 0.4, snare(0.7)); add(b0 + 3, 0.4, snare(0.7));
      for (let e = 0; e < 8; e++) add(b0 + e / 2, 0.06, hat(0.25, 0.03));
      for (let e = 0; e < 8; e++) add(b0 + e / 2, beat * 0.45, bass(note(roots[bar % 4] + (e % 2 ? 12 : 0)), beat * 0.45, 0.55, 900));
      add(b0, beat * 4, padVoice(ch.map((n) => note(n + 12)), beat * 4, 0.35, 1500), { sidechain: true });
      const lead = [ch[2] + 12, ch[1] + 12, ch[0] + 12, ch[1] + 12];
      for (let q = 0; q < 4; q++) add(b0 + q, beat * 0.9, pluck(note(lead[q] + 12), 0.22, 0.3), { sidechain: true });
    }
  },
}));

// 3) POWER — 140 BPM half-time trap with 808
writeWav('music_power', track({
  bpm: 140, bars: 8,
  build: ({ add, kickAt, beat }) => {
    for (let bar = 0; bar < 8; bar++) {
      const b0 = bar * 4;
      const root = roots[bar % 4] - 12;
      [0, 1.75, 2.5].forEach((k) => kickAt(b0 + k, 1, 110));
      add(b0 + 2, 0.4, clap(0.7));
      for (let s = 0; s < 16; s++) add(b0 + s / 4, 0.04, hat(s % 4 === 0 ? 0.35 : 0.2, 0.025));
      if (bar % 2) for (let r = 0; r < 6; r++) add(b0 + 3.5 + r / 12, 0.03, hat(0.22, 0.015));
      add(b0, beat * 1.7, sub808(note(root), beat * 1.7, 0.9));
      add(b0 + 1.75, beat * 0.7, sub808(note(root), beat * 0.7, 0.7));
      add(b0 + 2.5, beat * 1.5, sub808(note(root + (bar % 2 ? 3 : 0)), beat * 1.5, 0.8));
      add(b0, beat * 4, padVoice(PROG[bar % 4].map((n) => note(n)), beat * 4, 0.28, 900));
      for (let q = 0; q < 4; q++) add(b0 + q + 0.5, 0.2, pluck(note(PROG[bar % 4][q % 3] + 24), 0.12, 0.08));
    }
  },
}));

// 4) FLOW — 84 BPM lo-fi chill for yoga & stretching
const LOFI = [
  [57, 60, 64, 67], // Am7
  [53, 57, 60, 64], // Fmaj7
  [48, 52, 55, 59], // Cmaj7
  [52, 55, 59, 62], // Em7
];
writeWav('music_flow', track({
  bpm: 84, bars: 8,
  build: ({ add, kickAt, beat }) => {
    for (let bar = 0; bar < 8; bar++) {
      const b0 = bar * 4;
      kickAt(b0, 0.55, 95); kickAt(b0 + 2.5, 0.45, 95);
      add(b0 + 1, 0.1, rim(0.35)); add(b0 + 3, 0.1, rim(0.35));
      for (let e = 0; e < 8; e++) add(b0 + e / 2 + (e % 2 ? 0.06 : 0), 0.06, shaker(0.18));
      add(b0, beat * 4, rhodes(LOFI[bar % 4].map(note), beat * 4, 0.5));
      add(b0, beat * 2, bass(note(LOFI[bar % 4][0] - 12), beat * 2, 0.35, 300));
      add(b0 + 2, beat * 2, bass(note(LOFI[bar % 4][0] - 12), beat * 2, 0.3, 300));
    }
  },
}));

console.log('Done.');
