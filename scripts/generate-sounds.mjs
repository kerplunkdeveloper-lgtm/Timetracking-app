// Synthesizes every BXC Track sound effect as a 44.1 kHz / 16-bit mono WAV.
// All audio is generated from scratch (additive synthesis + a small Schroeder
// reverb), so the app ships with no third-party audio assets.
//
//   node scripts/generate-sounds.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SR = 44100;
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'sounds');
mkdirSync(OUT, { recursive: true });

const TAU = Math.PI * 2;

// ---------- primitives ----------
const buffer = (sec) => new Float32Array(Math.ceil(sec * SR));

function addVoice(buf, startSec, durSec, fn) {
  const s0 = Math.floor(startSec * SR);
  const n = Math.floor(durSec * SR);
  for (let i = 0; i < n && s0 + i < buf.length; i++) buf[s0 + i] += fn(i / SR);
}

const env = (t, attack, decay) => (t < attack ? t / attack : Math.exp(-(t - attack) / decay));

// Bell built from inharmonic partials (Risset-style).
function bell(f, amp = 1, length = 1) {
  const partials = [
    [0.56, 1.0, 1.0], [0.92, 0.67, 0.9], [1.19, 1.0, 0.65], [1.71, 1.8, 0.55],
    [2.0, 2.67, 0.32], [2.74, 1.67, 0.29], [3.0, 1.46, 0.25], [3.76, 1.33, 0.2], [4.07, 1.33, 0.15],
  ];
  return (t) => {
    let s = 0;
    for (const [ratio, a, d] of partials) s += a * Math.sin(TAU * f * ratio * t) * Math.exp(-t / (d * length));
    return (amp * s * Math.min(1, t / 0.002)) / 6;
  };
}

// Soft mallet / marimba.
function marimba(f, amp = 1, decay = 0.35) {
  return (t) =>
    amp *
    (Math.sin(TAU * f * t) * env(t, 0.003, decay) +
      0.35 * Math.sin(TAU * f * 4 * t) * env(t, 0.001, decay / 6) +
      0.12 * Math.sin(TAU * f * 10 * t) * env(t, 0.0005, decay / 20));
}

// Clean sine beep with a hint of 2nd harmonic.
function beep(f, amp = 1, len = 0.16) {
  return (t) => {
    const e = t < 0.004 ? t / 0.004 : t > len - 0.03 ? Math.max(0, (len - t) / 0.03) : 1;
    return amp * e * (Math.sin(TAU * f * t) + 0.18 * Math.sin(TAU * 2 * f * t)) * Math.exp(-t * 3);
  };
}

// Band-limited square (odd harmonics) for the Digital pack.
function digital(f, amp = 1, len = 0.12) {
  return (t) => {
    let s = 0;
    for (let k = 1; k <= 9; k += 2) s += Math.sin(TAU * f * k * t) / k;
    const e = t < 0.002 ? t / 0.002 : t > len - 0.01 ? Math.max(0, (len - t) / 0.01) : 1;
    return amp * 0.7 * e * s;
  };
}

// Woodblock click.
function woodblock(f = 1800, amp = 1) {
  let seed = 7;
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  return (t) =>
    amp * (Math.sin(TAU * f * t) * Math.exp(-t / 0.025) + 0.25 * noise() * Math.exp(-t / 0.004));
}

// Breathy pad swell (used for rest / zen).
function pad(f, amp = 1, len = 1.2) {
  return (t) => {
    const e = Math.sin(Math.PI * Math.min(1, t / len)) ** 2;
    return amp * e * (Math.sin(TAU * f * t) + 0.5 * Math.sin(TAU * f * 1.5 * t) + 0.25 * Math.sin(TAU * f * 2.003 * t)) / 1.75;
  };
}

// ---------- reverb (Schroeder: 4 combs + 2 allpasses) ----------
function reverb(buf, mix = 0.18, roomScale = 1) {
  const combs = [1557, 1617, 1491, 1422].map((d) => ({ d: Math.floor(d * roomScale), fb: 0.78 }));
  const allp = [225, 556].map((d) => ({ d, g: 0.5 }));
  const wet = new Float32Array(buf.length);
  for (const c of combs) {
    const line = new Float32Array(c.d);
    let idx = 0;
    for (let i = 0; i < buf.length; i++) {
      const y = line[idx];
      line[idx] = buf[i] + y * c.fb;
      wet[i] += y / combs.length;
      idx = (idx + 1) % c.d;
    }
  }
  for (const a of allp) {
    const line = new Float32Array(a.d);
    let idx = 0;
    for (let i = 0; i < wet.length; i++) {
      const b = line[idx];
      const y = -a.g * wet[i] + b;
      line[idx] = wet[i] + a.g * y;
      wet[i] = y;
      idx = (idx + 1) % a.d;
    }
  }
  for (let i = 0; i < buf.length; i++) buf[i] = buf[i] * (1 - mix) + wet[i] * mix * 2.2;
  return buf;
}

// ---------- output ----------
function finalize(buf, peakDb = -1) {
  // fade the tail to avoid clicks
  const fade = Math.min(buf.length, Math.floor(0.03 * SR));
  for (let i = 0; i < fade; i++) buf[buf.length - 1 - i] *= i / fade;
  let peak = 0;
  for (const s of buf) peak = Math.max(peak, Math.abs(s));
  const gain = peak > 0 ? 10 ** (peakDb / 20) / peak : 1;
  for (let i = 0; i < buf.length; i++) buf[i] *= gain;
  return buf;
}

function writeWav(name, buf) {
  const data = Buffer.alloc(buf.length * 2);
  for (let i = 0; i < buf.length; i++) {
    const v = Math.max(-1, Math.min(1, buf[i]));
    data.writeInt16LE(Math.round(v * 32767), i * 2);
  }
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + data.length, 4);
  h.write('WAVE', 8);
  h.write('fmt ', 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); // PCM
  h.writeUInt16LE(1, 22); // mono
  h.writeUInt32LE(SR, 24);
  h.writeUInt32LE(SR * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(data.length, 40);
  writeFileSync(join(OUT, `${name}.wav`), Buffer.concat([h, data]));
  console.log(`  ✓ ${name}.wav  (${(buf.length / SR).toFixed(2)}s)`);
}

function make(name, sec, build, { verb = 0.18, room = 1, peak = -1 } = {}) {
  const b = buffer(sec);
  build(b);
  writeWav(name, finalize(reverb(b, verb, room), peak));
}

// Note helper
const N = (semi) => 440 * 2 ** (semi / 12); // semitones from A4
const C5 = N(3), E5 = N(7), G5 = N(10), C6 = N(15), E6 = N(19), G6 = N(22), A5 = N(12), D5 = N(5), F5 = N(8);

console.log('Generating BXC Track sounds →', OUT);

// ===== Studio (default) — glassy, modern =====
make('studio_tick', 0.35, (b) => addVoice(b, 0, 0.3, marimba(E6, 0.9, 0.08)), { verb: 0.12 });
make('studio_go', 0.9, (b) => {
  addVoice(b, 0, 0.5, marimba(G5, 0.8, 0.2));
  addVoice(b, 0.07, 0.8, marimba(C6, 1, 0.28));
  addVoice(b, 0.07, 0.8, beep(C6 * 2, 0.15, 0.25));
});
make('studio_rest', 1.1, (b) => {
  addVoice(b, 0, 0.9, marimba(E5, 0.9, 0.3));
  addVoice(b, 0.12, 0.9, marimba(C5, 0.9, 0.35));
}, { verb: 0.25 });
make('studio_finish', 2.4, (b) => {
  [C5, E5, G5, C6].forEach((f, i) => addVoice(b, i * 0.11, 1.6, marimba(f, 0.8, 0.45)));
  addVoice(b, 0.44, 1.9, bell(C6 * 1.4, 0.55, 1.4));
}, { verb: 0.28, room: 1.1 });

// ===== Arena — boxing-gym bell & woodblock =====
make('arena_tick', 0.25, (b) => addVoice(b, 0, 0.2, woodblock(1700, 1)), { verb: 0.08 });
make('arena_go', 1.8, (b) => {
  addVoice(b, 0, 1.7, bell(820, 1, 1.4));
}, { verb: 0.22 });
make('arena_rest', 1.6, (b) => {
  addVoice(b, 0, 1.5, bell(620, 0.9, 1.1));
}, { verb: 0.22 });
make('arena_finish', 2.8, (b) => {
  [0, 0.32, 0.64].forEach((t) => addVoice(b, t, 2.1, bell(820, 1, 1.2)));
}, { verb: 0.24 });

// ===== Digital — crisp sport-watch beeps =====
make('digital_tick', 0.2, (b) => addVoice(b, 0, 0.09, digital(2093, 0.8, 0.08)), { verb: 0.04 });
make('digital_go', 0.6, (b) => addVoice(b, 0, 0.45, digital(2637, 0.9, 0.42)), { verb: 0.05 });
make('digital_rest', 0.6, (b) => {
  addVoice(b, 0, 0.12, digital(1568, 0.8, 0.11));
  addVoice(b, 0.17, 0.12, digital(1568, 0.8, 0.11));
}, { verb: 0.05 });
make('digital_finish', 1.3, (b) => {
  [0, 0.15, 0.3, 0.45].forEach((t, i) => addVoice(b, t, 0.12, digital(i === 3 ? 3136 : 2637, 0.85, i === 3 ? 0.4 : 0.1)));
}, { verb: 0.06 });

// ===== Zen — soft chimes for yoga / mobility =====
make('zen_tick', 0.6, (b) => addVoice(b, 0, 0.55, bell(1760, 0.45, 0.35)), { verb: 0.3 });
make('zen_go', 2.0, (b) => {
  addVoice(b, 0, 1.9, bell(A5 * 1.6, 0.7, 1.4));
  addVoice(b, 0, 1.6, pad(A5 / 2, 0.25, 1.5));
}, { verb: 0.35, room: 1.2 });
make('zen_rest', 2.2, (b) => {
  addVoice(b, 0, 2.0, pad(D5 / 2, 0.6, 1.9));
  addVoice(b, 0.1, 1.9, bell(D5 * 1.6, 0.4, 1.3));
}, { verb: 0.4, room: 1.25 });
make('zen_finish', 3.2, (b) => {
  [A5, C6, E6, G6].forEach((f, i) => addVoice(b, i * 0.22, 2.4, bell(f * 0.9, 0.5, 1.5)));
}, { verb: 0.4, room: 1.3 });

// ===== UI + notification sounds =====
make('ui_tap', 0.12, (b) => addVoice(b, 0, 0.1, marimba(G6, 0.6, 0.03)), { verb: 0.02, peak: -8 });
make('ui_toggle', 0.18, (b) => {
  addVoice(b, 0, 0.08, marimba(E6, 0.6, 0.03));
  addVoice(b, 0.05, 0.1, marimba(A5 * 2, 0.6, 0.04));
}, { verb: 0.04, peak: -8 });
make('bxc_cue', 1.0, (b) => {
  addVoice(b, 0, 0.5, marimba(G5, 0.8, 0.2));
  addVoice(b, 0.08, 0.85, marimba(C6, 1, 0.3));
});
make('bxc_reminder', 1.6, (b) => {
  [E5, G5, C6].forEach((f, i) => addVoice(b, i * 0.12, 1.2, marimba(f, 0.8, 0.4)));
}, { verb: 0.25 });
make('bxc_finish', 2.4, (b) => {
  [C5, E5, G5, C6].forEach((f, i) => addVoice(b, i * 0.11, 1.6, marimba(f, 0.8, 0.45)));
  addVoice(b, 0.44, 1.9, bell(C6 * 1.4, 0.55, 1.4));
}, { verb: 0.28 });

console.log('Done.');
