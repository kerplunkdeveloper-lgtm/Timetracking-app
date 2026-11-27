// Renders the BXC Track logo (progress ring + play mark) into every icon the
// app config needs. Pure Node: signed-distance shapes -> anti-aliased RGBA -> PNG.
//
//   node scripts/generate-icons.mjs
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const ASSETS = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets');

// ---------- PNG encoding ----------
const CRC_TABLE = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, rgba) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------- shapes ----------
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const EMBER_A = hex('#FFB03A');
const EMBER_B = hex('#FF5A36');
const EMBER_C = hex('#FF2E74');
const BG = hex('#0B0B10');
const BG_GLOW = hex('#2A1420');

function gradient(t) {
  return t < 0.5
    ? EMBER_A.map((c, i) => mix(c, EMBER_B[i], t * 2))
    : EMBER_B.map((c, i) => mix(c, EMBER_C[i], (t - 0.5) * 2));
}

// Signed distance to a triangle (play mark), rounded by r.
function sdTriangle(px, py, a, b, c) {
  const e0 = [b[0] - a[0], b[1] - a[1]], e1 = [c[0] - b[0], c[1] - b[1]], e2 = [a[0] - c[0], a[1] - c[1]];
  const v0 = [px - a[0], py - a[1]], v1 = [px - b[0], py - b[1]], v2 = [px - c[0], py - c[1]];
  const dot = (u, v) => u[0] * v[0] + u[1] * v[1];
  const pq = (v, e) => {
    const h = clamp(dot(v, e) / dot(e, e));
    return [v[0] - e[0] * h, v[1] - e[1] * h];
  };
  const q0 = pq(v0, e0), q1 = pq(v1, e1), q2 = pq(v2, e2);
  const s = Math.sign(e0[0] * e2[1] - e0[1] * e2[0]);
  const d = Math.min(dot(q0, q0), dot(q1, q1), dot(q2, q2));
  const w = Math.min(
    s * (v0[0] * e0[1] - v0[1] * e0[0]),
    s * (v1[0] * e1[1] - v1[1] * e1[0]),
    s * (v2[0] * e2[1] - v2[1] * e2[0]),
  );
  return -Math.sqrt(d) * Math.sign(w);
}

// Logo in normalized space [-1,1]. Returns [r,g,b,a] premultiplied-free.
function logo(x, y, px, mono) {
  const R = 0.78, W = 0.17; // ring radius & width
  const r = Math.hypot(x, y);
  let ang = Math.atan2(x, -y); // 0 at top, clockwise
  if (ang < 0) ang += Math.PI * 2;
  const sweep = (Math.PI * 2) * 0.82;
  const out = [0, 0, 0, 0];

  // track (faint full ring)
  const ringD = Math.abs(r - R) - W / 2;
  const trackA = clamp(0.5 - ringD / px) * (mono ? 0 : 0.14);
  if (trackA > 0) blend(out, [1, 1, 1], trackA);

  // progress arc with round caps
  const capStart = [0, -R];
  const capEnd = [Math.sin(sweep) * R, -Math.cos(sweep) * R];
  let arcD = ang <= sweep ? ringD : Infinity;
  arcD = Math.min(arcD, Math.hypot(x - capStart[0], y - capStart[1]) - W / 2, Math.hypot(x - capEnd[0], y - capEnd[1]) - W / 2);
  const arcA = clamp(0.5 - arcD / px);
  // past the sweep we are inside one of the caps: start cap (near 2π) or end cap
  const t = ang <= sweep ? ang / sweep : ang > (sweep + Math.PI * 2) / 2 ? 0 : 1;
  if (arcA > 0) blend(out, mono ? [1, 1, 1] : gradient(clamp(t)), arcA);

  // end-cap highlight dot
  const dotD = Math.hypot(x - capEnd[0], y - capEnd[1]) - W * 0.22;
  const dotA = clamp(0.5 - dotD / px) * (mono ? 0 : 0.95);
  if (dotA > 0) blend(out, [1, 1, 1], dotA);

  // play mark
  const triD = sdTriangle(x, y, [-0.2, -0.32], [0.34, 0], [-0.2, 0.32]) - 0.06;
  const triA = clamp(0.5 - triD / px);
  if (triA > 0) blend(out, [1, 1, 1], triA);
  return out;
}

function blend(dst, rgb, a) {
  const outA = a + dst[3] * (1 - a);
  if (outA <= 0) return;
  for (let i = 0; i < 3; i++) dst[i] = (rgb[i] * a + dst[i] * dst[3] * (1 - a)) / outA;
  dst[3] = outA;
}

function render(size, { scale = 1, background = false, mono = false, logoOn = true } = {}) {
  const buf = Buffer.alloc(size * size * 4);
  const px = 2 / size / scale;
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const nx = ((i + 0.5) / size) * 2 - 1;
      const ny = ((j + 0.5) / size) * 2 - 1;
      const c = [0, 0, 0, 0];
      if (background) {
        const g = clamp(1 - Math.hypot(nx + 0.25, ny + 0.35) / 1.5);
        blend(c, BG.map((v, k) => mix(v, BG_GLOW[k], g * g)), 1);
      }
      if (logoOn) {
        const l = logo(nx / scale, ny / scale, px, mono);
        if (l[3] > 0) blend(c, l, l[3]);
      }
      const o = (j * size + i) * 4;
      buf[o] = Math.round(c[0] * 255);
      buf[o + 1] = Math.round(c[1] * 255);
      buf[o + 2] = Math.round(c[2] * 255);
      buf[o + 3] = Math.round(c[3] * 255);
    }
  }
  return png(size, buf);
}

const out = (name, data) => {
  writeFileSync(join(ASSETS, name), data);
  console.log('  ✓', name);
};

console.log('Rendering BXC Track icons →', ASSETS);
out('icon.png', render(1024, { scale: 0.6, background: true }));
out('android-icon-background.png', render(1024, { background: true, logoOn: false }));
out('android-icon-foreground.png', render(1024, { scale: 0.42 }));
out('android-icon-monochrome.png', render(1024, { scale: 0.42, mono: true }));
out('splash-icon.png', render(1024, { scale: 0.9 }));
out('notification-icon.png', render(96, { scale: 0.92, mono: true }));
out('favicon.png', render(64, { scale: 0.92, background: true }));
console.log('Done.');
