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

// =====================================================================
// Sport sound library — each sound has _go (interval start), _rest, _finish
// =====================================================================
let seedN = 12345;
const rnd = () => ((seedN = (seedN * 16807) % 2147483647) / 2147483647) * 2 - 1;

/** Simple biquad band-pass, applied to a generator function sample-by-sample. */
function bandpass(fn, f0, q = 4) {
  const w = (TAU * f0) / SR;
  const alphaQ = Math.sin(w) / (2 * q);
  const b0 = alphaQ, b2 = -alphaQ, a0 = 1 + alphaQ, a1 = -2 * Math.cos(w), a2 = 1 - alphaQ;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (t) => {
    const x = fn(t);
    const y = (b0 * x + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    return y;
  };
}
const lowpass = (fn, cutoff) => {
  const a = 1 - Math.exp((-TAU * cutoff) / SR);
  let y = 0;
  return (t) => (y += a * (fn(t) - y));
};
const gate = (len, attack = 0.01, release = 0.04) => (t) =>
  t < attack ? t / attack : t > len - release ? Math.max(0, (len - t) / release) : 1;

// Referee pea whistle: FM trill + breath noise.
function whistle(len, f = 2900, amp = 1) {
  const g = gate(len, 0.015, 0.05);
  const breath = bandpass(() => rnd(), f, 6);
  let phase = 0;
  return (t) => {
    const trill = Math.sin(TAU * 31 * t);
    phase += (TAU * (f + 140 * trill)) / SR;
    return amp * g(t) * ((0.75 + 0.25 * trill) * Math.sin(phase) * 0.8 + 0.6 * breath(t));
  };
}
// Basketball shot-clock buzzer: two detuned squares, saturated.
function buzzer(len, amp = 1) {
  const g = gate(len, 0.008, 0.03);
  const sq = (f, t) => (Math.sin(TAU * f * t) >= 0 ? 1 : -1);
  return lowpass((t) => amp * g(t) * Math.tanh(1.6 * (sq(196, t) + 0.8 * sq(247, t) + 0.4 * sq(392, t))) * 0.7, 3200);
}
// Stadium air horn: detuned saws with slight vibrato.
function airhorn(len, amp = 1) {
  const g = gate(len, 0.04, 0.08);
  const saw = (f, t) => 2 * ((f * t) % 1) - 1;
  return lowpass((t) => {
    const v = 1 + 0.004 * Math.sin(TAU * 5.5 * t);
    return amp * g(t) * Math.tanh(1.4 * (saw(311 * v, t) + saw(415 * v, t) + 0.5 * saw(622 * v, t))) * 0.6;
  }, 4200);
}
// Starter pistol: noise crack + body thump.
function pistol(amp = 1) {
  const tail = lowpass(() => rnd(), 1800);
  return (t) => amp * (rnd() * Math.exp(-t / 0.012) + 0.6 * tail(t) * Math.exp(-t / 0.12) + 0.5 * Math.sin(TAU * 85 * t) * Math.exp(-t / 0.08));
}
// Electronic start beep (swimming / timing systems).
function startBeep(f, len, amp = 1) {
  const g = gate(len, 0.005, 0.02);
  return (t) => amp * g(t) * (Math.sin(TAU * f * t) + 0.3 * Math.sin(TAU * 3 * f * t) / 3);
}
// Bicycle bell strike.
function cycleBell(amp = 1) {
  const parts = [[1, 1, 0.55], [1.47, 0.6, 0.4], [2.09, 0.45, 0.3], [2.56, 0.3, 0.2]];
  return (t) => {
    let s = 0;
    for (const [r, a, d] of parts) s += a * Math.sin(TAU * 2150 * r * t) * Math.exp(-t / d);
    return (amp * s * Math.min(1, t / 0.001)) / 2.2;
  };
}
// Cowbell: two squares band-passed.
function cowbell(amp = 1) {
  const sq = (f, t) => (Math.sin(TAU * f * t) >= 0 ? 1 : -1);
  return bandpass((t) => amp * (sq(562, t) + sq(845, t)) * Math.exp(-t / 0.12) * Math.min(1, t / 0.001), 800, 1.8);
}
// Martial-arts gong: low inharmonic partials with slow bloom.
function gong(f = 110, amp = 1, length = 1) {
  const parts = [[1, 1, 3.2], [1.52, 0.7, 2.6], [2.16, 0.55, 2.2], [2.9, 0.4, 1.7], [3.6, 0.3, 1.3], [4.8, 0.22, 0.9], [6.3, 0.15, 0.6]];
  return (t) => {
    let s = 0;
    for (const [r, a, d] of parts) s += a * Math.sin(TAU * f * r * t + 0.6 * Math.sin(TAU * 0.7 * t)) * Math.exp(-t / (d * length));
    const bloom = Math.min(1, t / 0.03);
    return (amp * s * bloom) / 3;
  };
}
// Taiko drum: pitch-dropping membrane + slap.
function taiko(amp = 1, f0 = 150) {
  let phase = 0;
  return (t) => {
    const f = f0 * (0.5 + 0.5 * Math.exp(-t / 0.06));
    phase += (TAU * f) / SR;
    return amp * (Math.sin(phase) * Math.exp(-t / 0.45) + 0.35 * rnd() * Math.exp(-t / 0.015));
  };
}
// Kettlebell clang: metallic inharmonic hit.
function clang(amp = 1, f = 520, decay = 1) {
  const parts = [[1, 1, 0.5], [2.31, 0.7, 0.35], [3.89, 0.5, 0.25], [5.12, 0.4, 0.18], [6.7, 0.3, 0.12]];
  return (t) => {
    let s = 0;
    for (const [r, a, d] of parts) s += a * Math.sin(TAU * f * r * t) * Math.exp(-t / (d * decay));
    return amp * (s / 2.6 + 0.4 * rnd() * Math.exp(-t / 0.006));
  };
}
// 8-bit square note.
function chip(f, len, amp = 0.8) {
  const g = gate(len, 0.003, 0.02);
  return (t) => amp * g(t) * (Math.sin(TAU * f * t) >= 0 ? 1 : -1) * 0.5;
}

const sport = (id, go, rest, finish) => {
  make(`${id}_go`, go[0], go[1], go[2]);
  make(`${id}_rest`, rest[0], rest[1], rest[2]);
  make(`${id}_finish`, finish[0], finish[1], finish[2]);
};

console.log('Sport library…');
sport(
  'whistle',
  [0.75, (b) => addVoice(b, 0, 0.7, whistle(0.7)), { verb: 0.12 }],
  [0.6, (b) => { addVoice(b, 0, 0.16, whistle(0.16)); addVoice(b, 0.26, 0.16, whistle(0.16)); }, { verb: 0.12 }],
  [1.9, (b) => { addVoice(b, 0, 0.2, whistle(0.2)); addVoice(b, 0.3, 0.2, whistle(0.2)); addVoice(b, 0.6, 1.1, whistle(1.1)); }, { verb: 0.14 }],
);
sport(
  'buzzer',
  [0.8, (b) => addVoice(b, 0, 0.75, buzzer(0.75)), { verb: 0.1 }],
  [0.75, (b) => { addVoice(b, 0, 0.25, buzzer(0.25)); addVoice(b, 0.38, 0.25, buzzer(0.25)); }, { verb: 0.1 }],
  [1.6, (b) => addVoice(b, 0, 1.5, buzzer(1.5)), { verb: 0.14 }],
);
sport(
  'airhorn',
  [1.0, (b) => addVoice(b, 0, 0.9, airhorn(0.9)), { verb: 0.2 }],
  [0.6, (b) => addVoice(b, 0, 0.35, airhorn(0.35, 0.8)), { verb: 0.2 }],
  [2.2, (b) => [0, 0.55, 1.1].forEach((t, i) => addVoice(b, t, i === 2 ? 1.0 : 0.4, airhorn(i === 2 ? 1.0 : 0.4))), { verb: 0.22 }],
);
sport(
  'chime',
  [1.6, (b) => { addVoice(b, 0, 1.4, bell(G5 * 1.6, 0.8, 0.9)); addVoice(b, 0.32, 1.2, bell(E5 * 1.6, 0.8, 0.9)); }, { verb: 0.3 }],
  [1.3, (b) => addVoice(b, 0, 1.2, bell(C5 * 1.6, 0.8, 0.9)), { verb: 0.3 }],
  [2.6, (b) => [C5, E5, G5, C6].forEach((f, i) => addVoice(b, i * 0.3, 1.6, bell(f * 1.6, 0.75, 0.9))), { verb: 0.32 }],
);
sport(
  'pistol',
  [1.2, (b) => addVoice(b, 0, 1.1, pistol(1)), { verb: 0.32, room: 1.25 }],
  [0.5, (b) => addVoice(b, 0, 0.3, startBeep(880, 0.3, 0.9)), { verb: 0.1 }],
  [1.8, (b) => [0, 0.18, 0.36].forEach((t) => addVoice(b, t, 1.2, bell(1180, 0.9, 0.7))), { verb: 0.24 }],
);
sport(
  'swim',
  [0.8, (b) => addVoice(b, 0, 0.6, startBeep(1000, 0.6, 1)), { verb: 0.18 }],
  [0.7, (b) => { addVoice(b, 0, 0.14, startBeep(660, 0.14)); addVoice(b, 0.24, 0.14, startBeep(660, 0.14)); }, { verb: 0.18 }],
  [1.8, (b) => [0, 0.45, 0.9].forEach((t, i) => addVoice(b, t, 0.7, (tt) => Math.sin(TAU * (1200 + i * 200) * tt) * Math.exp(-tt / 0.25))), { verb: 0.35, room: 1.3 }],
);
sport(
  'race',
  [0.7, (b) => addVoice(b, 0, 0.55, digital(1760, 0.9, 0.52)), { verb: 0.06 }],
  [0.5, (b) => addVoice(b, 0, 0.2, digital(880, 0.8, 0.18)), { verb: 0.06 }],
  [1.4, (b) => [880, 1047, 1319, 1760, 2093].forEach((f, i) => addVoice(b, i * 0.12, i === 4 ? 0.5 : 0.1, digital(f, 0.85, i === 4 ? 0.48 : 0.09))), { verb: 0.08 }],
);
sport(
  'cycling',
  [0.9, (b) => { addVoice(b, 0, 0.8, cycleBell()); addVoice(b, 0.14, 0.75, cycleBell()); }, { verb: 0.14 }],
  [0.8, (b) => addVoice(b, 0, 0.75, cycleBell(0.85)), { verb: 0.14 }],
  [1.6, (b) => Array.from({ length: 7 }, (_, i) => addVoice(b, i * 0.085, 0.8, cycleBell(0.8))), { verb: 0.16 }],
);
sport(
  'cowbell',
  [0.6, (b) => { addVoice(b, 0, 0.4, cowbell()); addVoice(b, 0.16, 0.4, cowbell()); }, { verb: 0.12 }],
  [0.5, (b) => addVoice(b, 0, 0.4, cowbell(0.9)), { verb: 0.12 }],
  [1.4, (b) => [0, 0.11, 0.22, 0.33, 0.6].forEach((t) => addVoice(b, t, 0.45, cowbell())), { verb: 0.14 }],
);
sport(
  'gong',
  [2.8, (b) => addVoice(b, 0, 2.7, gong(110, 1, 0.9)), { verb: 0.3, room: 1.2 }],
  [1.8, (b) => addVoice(b, 0, 1.7, gong(196, 0.8, 0.55)), { verb: 0.3, room: 1.2 }],
  [3.6, (b) => { addVoice(b, 0, 3.5, gong(82, 1, 1.1)); addVoice(b, 0.02, 1, gong(164, 0.3, 0.4)); }, { verb: 0.34, room: 1.3 }],
);
sport(
  'taiko',
  [1.0, (b) => { addVoice(b, 0, 0.6, taiko(1)); addVoice(b, 0.2, 0.8, taiko(1, 130)); }, { verb: 0.22 }],
  [0.8, (b) => addVoice(b, 0, 0.7, taiko(0.8, 120)), { verb: 0.22 }],
  [2.0, (b) => { for (let i = 0; i < 8; i++) addVoice(b, i * 0.07, 0.3, taiko(0.35 + i * 0.06, 170)); addVoice(b, 0.62, 1.2, taiko(1, 110)); }, { verb: 0.26 }],
);
sport(
  'kettlebell',
  [1.1, (b) => addVoice(b, 0, 1.0, clang(1, 520)), { verb: 0.18 }],
  [0.6, (b) => addVoice(b, 0, 0.5, lowpass(clang(0.9, 390, 0.4), 2500)), { verb: 0.14 }],
  [1.8, (b) => [0, 0.22, 0.44].forEach((t, i) => addVoice(b, t, 1.2, clang(1, 520 + i * 60))), { verb: 0.2 }],
);
sport(
  'arcade',
  [0.5, (b) => [523, 659, 784, 1047].forEach((f, i) => addVoice(b, i * 0.06, 0.07, chip(f, 0.07))), { verb: 0.05 }],
  [0.5, (b) => [784, 659, 523].forEach((f, i) => addVoice(b, i * 0.08, 0.09, chip(f, 0.09))), { verb: 0.05 }],
  [1.3, (b) => [[523, 0.1], [523, 0.1], [523, 0.1], [659, 0.1], [784, 0.15], [659, 0.1], [784, 0.5]].reduce((t, [f, d]) => (addVoice(b, t, d, chip(f, d)), t + d + 0.02), 0), { verb: 0.06 }],
);

// ===== Continuous clock ticking (every second while a workout runs) =====
// Three premium tick-tock styles. Each is layered so it reads clearly on phone
// speakers yet stays pleasant across a whole workout.
const decay = (t, d) => Math.exp(-t / d);

// Luxury mechanical watch: escapement snap + metallic ring + wooden body + low thock.
function watchTick(scale = 1) {
  const snap = bandpass(() => rnd(), 6500 * scale, 1.5);
  const body = bandpass(() => rnd(), 1400 * scale, 8);
  return (t) =>
    0.6 * snap(t) * decay(t, 0.0012) +
    0.35 * Math.sin(TAU * 3150 * scale * t) * decay(t, 0.012) +
    0.2 * Math.sin(TAU * 4720 * scale * t) * decay(t, 0.008) +
    0.5 * body(t) * decay(t, 0.018) +
    0.25 * Math.sin(TAU * 1400 * scale * t) * decay(t, 0.015) +
    0.28 * Math.sin(TAU * 190 * scale * t) * decay(t, 0.02) * Math.min(1, t / 0.0008);
}

// Wooden metronome: rosewood block with a clear pitched knock.
function metronomeTick(f) {
  const click = bandpass(() => rnd(), 3800, 2);
  return (t) =>
    Math.sin(TAU * f * t) * decay(t, 0.025) +
    0.4 * Math.sin(TAU * f * 2.71 * t) * decay(t, 0.008) +
    0.3 * click(t) * decay(t, 0.0015);
}

// Soft pulse: rounded, muted heartbeat — the gentlest option.
function pulseTick(f) {
  return (t) => {
    const env = Math.min(1, t / 0.003) * decay(t, 0.04);
    return env * (Math.sin(TAU * f * t) + 0.5 * Math.sin(TAU * (f / 2) * t));
  };
}

const ROOM = { verb: 0.12, room: 0.35, peak: -3 };
make('clock_watch_tick', 0.14, (b) => addVoice(b, 0, 0.12, watchTick(1)), ROOM);
make('clock_watch_tock', 0.14, (b) => addVoice(b, 0, 0.12, watchTick(0.84)), ROOM);
make('clock_metronome_tick', 0.14, (b) => addVoice(b, 0, 0.12, metronomeTick(1050)), ROOM);
make('clock_metronome_tock', 0.14, (b) => addVoice(b, 0, 0.12, metronomeTick(880)), ROOM);
make('clock_pulse_tick', 0.18, (b) => addVoice(b, 0, 0.16, pulseTick(660)), { verb: 0.1, room: 0.4, peak: -4 });
make('clock_pulse_tock', 0.18, (b) => addVoice(b, 0, 0.16, pulseTick(550)), { verb: 0.1, room: 0.4, peak: -4 });

// ===== Tab bar bubble "bloop" =====
// A soft water droplet: pure sine with a gentle upward glide (Minnaert
// resonance), slow-ish attack so there is no click, low-passed for warmth and
// mastered quietly. One pentatonic pitch per tab gives the bar a calm scale.
function bubble(f0, amp = 1) {
  let phase = 0;
  return lowpass((t) => {
    const f = f0 * (1 + 0.7 * (1 - Math.exp(-t / 0.03)));
    phase += (TAU * f) / SR;
    const env = Math.min(1, t / 0.005) ** 2 * Math.exp(-t / 0.05);
    return amp * env * Math.sin(phase);
  }, 2600);
}
[392, 440, 494, 587].forEach((f, i) =>
  make(
    `ui_bubble_${i + 1}`,
    0.22,
    (b) => {
      addVoice(b, 0, 0.18, bubble(f));
      addVoice(b, 0.035, 0.1, bubble(f * 1.5, 0.12));
    },
    { verb: 0.18, room: 0.5, peak: -9 },
  ),
);

// ===== Pro Coach — premium layered workout alerts =====
// GO: rising filtered-noise whoosh into a bright major chime.
// REST: soft airy down-sweep into a warm pad. FINISH: fanfare arpeggio + shimmer.
function whoosh(len, up = true, amp = 1) {
  const n = () => rnd();
  let y = 0;
  return (t) => {
    const k = Math.min(1, t / len);
    const cutoff = up ? 300 + 5200 * k * k : 5200 - 4800 * k;
    const a = 1 - Math.exp((-TAU * cutoff) / SR);
    y += a * (n() - y);
    const env = up ? k * k * (t > len - 0.03 ? Math.max(0, (len - t) / 0.03) : 1) : Math.sin(Math.PI * k);
    return amp * y * env;
  };
}
function chimeChord(freqs, amp = 1, decay = 0.9) {
  return (t) => {
    let s = 0;
    freqs.forEach((f, i) => {
      s += Math.sin(TAU * f * t) * Math.exp(-t / decay) + 0.25 * Math.sin(TAU * f * 2.01 * t) * Math.exp(-t / (decay * 0.4)) + 0.08 * Math.sin(TAU * f * 3.98 * t) * Math.exp(-t / (decay * 0.2));
      void i;
    });
    return (amp * s * Math.min(1, t / 0.004)) / freqs.length;
  };
}
// countdown beeps — clean sine with soft attack (3, 2) and a higher final beep (1)
const proBeep = (f, len, amp = 1) => (t) => {
  const e = Math.min(1, t / 0.006) * (t > len - 0.04 ? Math.max(0, (len - t) / 0.04) : 1);
  return amp * e * (Math.sin(TAU * f * t) + 0.12 * Math.sin(TAU * 2 * f * t)) * Math.exp(-t / (len * 1.6));
};

make('pro_go', 1.3, (b) => {
  addVoice(b, 0, 0.32, whoosh(0.32, true, 0.55));
  addVoice(b, 0.3, 1.0, chimeChord([C6, E6, G6], 1, 0.7));
  addVoice(b, 0.3, 0.9, bell(C6 * 1.5, 0.25, 0.8));
}, { verb: 0.2, room: 0.9 });
make('pro_rest', 1.5, (b) => {
  addVoice(b, 0, 0.5, whoosh(0.5, false, 0.35));
  addVoice(b, 0.18, 1.2, chimeChord([E5, C5], 0.8, 0.9));
  addVoice(b, 0.18, 1.2, pad(C5 / 2, 0.3, 1.1));
}, { verb: 0.3, room: 1.1 });
make('pro_finish', 2.8, (b) => {
  addVoice(b, 0, 0.3, whoosh(0.3, true, 0.45));
  [C5, E5, G5, C6, E6].forEach((f, i) => addVoice(b, 0.28 + i * 0.09, 1.6, chimeChord([f], 0.85, 0.7)));
  addVoice(b, 0.75, 1.9, chimeChord([C6, E6, G6, C6 * 2], 1, 1.1));
  addVoice(b, 0.75, 1.8, bell(C6 * 2, 0.2, 1.2));
}, { verb: 0.3, room: 1.15 });
make('pro_tick', 0.25, (b) => addVoice(b, 0, 0.12, proBeep(1318.5, 0.12, 0.7)), { verb: 0.08, peak: -4 });
make('countdown_beep', 0.32, (b) => addVoice(b, 0, 0.18, proBeep(880, 0.18, 1)), { verb: 0.1, peak: -2 });
make('countdown_last', 0.6, (b) => {
  addVoice(b, 0, 0.42, proBeep(1760, 0.42, 1));
  addVoice(b, 0, 0.42, proBeep(1318.5, 0.42, 0.35));
}, { verb: 0.14, peak: -2 });

// Notification sounds use the premium set (Android/iOS read these from the build).
make('bxc_cue', 1.3, (b) => {
  addVoice(b, 0, 0.3, whoosh(0.3, true, 0.5));
  addVoice(b, 0.28, 1.0, chimeChord([C6, E6, G6], 1, 0.7));
}, { verb: 0.2 });
make('bxc_finish', 2.8, (b) => {
  [C5, E5, G5, C6, E6].forEach((f, i) => addVoice(b, i * 0.09, 1.6, chimeChord([f], 0.85, 0.7)));
  addVoice(b, 0.47, 1.9, chimeChord([C6, E6, G6, C6 * 2], 1, 1.1));
}, { verb: 0.3 });

console.log('Done.');
