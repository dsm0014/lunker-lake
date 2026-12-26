// Tiny 4-operator FM voice + 8-bit-ish PCM drum renderer. Pure math: Float32Array in, no WebAudio.
// Every instrument note / drum hit is rendered once and then replayed as an AudioBuffer.

export const SR = 28000;       // melodic samples
export const DRUM_SR = 22050;  // "cartridge PCM" samples

const TAB = 4096, SIN = new Float32Array(TAB + 1);
for (let i = 0; i <= TAB; i++) SIN[i] = Math.sin((i / TAB) * Math.PI * 2);
const CYC = TAB, MASK = TAB - 1;
const TAU = Math.PI * 2;

export const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

export function prng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Operator: [ratio, level, attack s, decay tau s, sustain 0..1, detune Hz]
//   level = output amplitude for carriers, modulation index (radians) for modulators.
// alg (YM2612-like): 'pairs' (1>2)+(3>4) | 'tri' (1>2)+3+4 | 'add' all carriers
// fb: feedback on op1. drive: tanh amp after the voice. vib: [cents, Hz, delay s]. trem: [depth, Hz]. chirp: [semitones, tau s]
export const PATCHES = {
  slap:   { alg: 'pairs', len: 1.1, rel: 0.035, fb: 0.5, drive: 1.5, chirp: [1.2, 0.012], gain: 0.95,
            ops: [[3, 2.6, 0.001, 0.05, 0.05], [1, 0.62, 0.002, 0.55, 0], [1, 1.7, 0.001, 0.22, 0.18], [1, 0.6, 0.002, 0.7, 0]] },
  finger: { alg: 'pairs', len: 2.0, rel: 0.07, fb: 0.1, gain: 0.95,
            ops: [[2, 0.55, 0.004, 0.09, 0.1], [1, 0.45, 0.005, 1.1, 0], [1, 0.95, 0.004, 0.35, 0.3], [1, 0.62, 0.005, 1.0, 0.05]] },
  drive:  { alg: 'pairs', len: 0.9, rel: 0.02, fb: 0.7, drive: 2.4, gain: 0.8,
            ops: [[1, 2.2, 0.001, 0.12, 0.35], [1, 0.6, 0.002, 0.6, 0.1], [2, 1.5, 0.001, 0.08, 0.2], [1, 0.5, 0.002, 0.5, 0.1]] },
  brass:  { alg: 'pairs', len: 1.9, rel: 0.09, fb: 0.35, vib: [9, 5.4, 0.35], gain: 0.62, chirp: [-0.5, 0.03],
            ops: [[1, 2.1, 0.045, 0.5, 0.62], [1, 0.6, 0.018, 0.6, 0.8, 0.7], [1, 2.6, 0.03, 0.22, 0.5], [2, 0.26, 0.02, 0.6, 0.7, -1]] },
  epiano: { alg: 'pairs', len: 2.7, rel: 0.16, fb: 0, trem: [0.14, 4.6], gain: 0.72,
            ops: [[14, 0.42, 0.001, 0.05, 0], [1, 0.3, 0.002, 0.9, 0], [1, 1.05, 0.001, 0.5, 0.22], [1, 0.62, 0.003, 1.1, 0]] },
  lead:   { alg: 'pairs', len: 1.6, rel: 0.05, fb: 1.0, drive: 2.6, vib: [24, 5.6, 0.22], gain: 0.62,
            ops: [[1, 1.7, 0.002, 0.35, 0.7], [1, 0.6, 0.004, 1.4, 0.6], [3, 1.4, 0.001, 0.08, 0.16], [1, 0.42, 0.003, 0.9, 0.5, 0.9]] },
  twang:  { alg: 'pairs', len: 1.8, rel: 0.06, fb: 0.55, drive: 1.3, vib: [12, 5.2, 0.28], gain: 0.78, chirp: [0.35, 0.02],
            ops: [[4, 1.5, 0.001, 0.06, 0.04], [1, 0.5, 0.002, 0.55, 0.04], [2, 1.7, 0.001, 0.25, 0.14], [1, 0.55, 0.002, 0.7, 0.05]] },
  crunch: { alg: 'pairs', len: 1.4, rel: 0.045, fb: 1.1, drive: 3.4, gain: 0.5,
            ops: [[1, 1.9, 0.001, 0.4, 0.6], [1, 0.62, 0.003, 1.0, 0.4], [2, 1.6, 0.001, 0.15, 0.3], [1, 0.5, 0.003, 0.9, 0.35, 0.6]] },
  clean:  { alg: 'pairs', len: 2.1, rel: 0.12, fb: 0.1, vib: [7, 4.6, 0.4], gain: 0.8,
            ops: [[3, 0.8, 0.001, 0.07, 0.02], [1, 0.5, 0.003, 0.8, 0], [1, 1.0, 0.002, 0.3, 0.1], [1, 0.55, 0.003, 1.0, 0]] },
  steel:  { alg: 'pairs', len: 2.5, rel: 0.25, fb: 0.15, vib: [17, 5.1, 0.45], gain: 0.72,
            ops: [[2, 0.8, 0.05, 0.6, 0.3], [1, 0.5, 0.07, 1.6, 0.45], [3, 0.35, 0.03, 0.4, 0.3], [1, 0.4, 0.09, 1.8, 0.5, 0.8]] },
  harp:   { alg: 'pairs', len: 1.8, rel: 0.05, fb: 0.3, vib: [14, 5.8, 0.2], trem: [0.2, 5.8], gain: 0.62, chirp: [-0.7, 0.035],
            ops: [[2, 1.5, 0.02, 0.5, 0.75], [1, 0.55, 0.022, 1, 0.9], [4, 0.9, 0.03, 0.4, 0.6], [2, 0.24, 0.025, 1, 0.8, 1.4]] },
  banjo:  { alg: 'pairs', len: 0.8, rel: 0.05, fb: 0.4, gain: 0.9,
            ops: [[5, 1.5, 0.0008, 0.035, 0], [1, 0.45, 0.001, 0.2, 0], [3, 1.8, 0.0008, 0.09, 0.05], [1, 0.62, 0.001, 0.26, 0]] },
  organ:  { alg: 'add', len: 2.4, rel: 0.05, vib: [8, 6.4, 0], trem: [0.12, 6.4], gain: 0.62,
            ops: [[0.5, 0.3, 0.006, 1, 1], [1, 0.42, 0.006, 1, 1], [2, 0.2, 0.004, 0.09, 0.35], [3, 0.24, 0.004, 0.4, 0.7]] },
  mallet: { alg: 'tri', len: 1.1, rel: 0.1, gain: 0.85,
            ops: [[4, 0.8, 0.0008, 0.02, 0], [1, 0.75, 0.0015, 0.28, 0], [4, 0.14, 0.001, 0.07, 0], [10, 0.04, 0.001, 0.02, 0]] },
  bell:   { alg: 'pairs', len: 1.8, rel: 0.2, gain: 0.7,
            ops: [[3.5, 1.3, 0.001, 0.5, 0], [1, 0.5, 0.001, 0.6, 0], [2, 0.7, 0.001, 0.4, 0], [2, 0.32, 0.001, 0.4, 0, 1.2]] },
};

const shape = (x) => (x > 3 ? 1 : x < -3 ? -1 : (x * (27 + x * x)) / (27 + 9 * x * x)); // cheap tanh
const env = (o, t, k) => (t < o[2] ? t / o[2] : o[4] + (1 - o[4]) * Math.exp(-(t - o[2]) / (o[3] * k)));

/** Render one FM note. Returns a mono Float32Array at `sr`. */
export function renderNote(patchName, midi, seconds, sr = SR) {
  const p = PATCHES[patchName], dur = Math.min(seconds || p.len, p.len), n = Math.max(64, (dur * sr) | 0);
  const out = new Float32Array(n), o = p.ops, f = mtof(midi);
  const key = Math.pow(2, -(midi - 60) / 26);                     // high notes decay faster
  const bright = Math.min(1.15, Math.pow(2, -(midi - 62) / 34));  // ... and are modulated less (keeps aliasing down)
  const pairs = p.alg === 'pairs', add = p.alg === 'add', fb = (p.fb || 0) * bright, drive = p.drive || 0, dn = drive ? 1 / shape(drive) : 1;
  const isMod = add ? [0, 0, 0, 0] : pairs ? [1, 0, 1, 0] : [1, 0, 0, 0];
  const inc = o.map((q) => ((f * q[0] + (q[5] || 0)) / sr) * CYC), ph = [0, 0, 0, 0];
  const R = CYC / TAU, BLK = 32;
  const lv = [0, 0, 0, 0], dl = [0, 0, 0, 0];
  const at = (i, t) => env(o[i], t, key) * o[i][1] * (isMod[i] ? bright : 1);
  for (let i = 0; i < 4; i++) lv[i] = at(i, 0);
  let y1 = 0, y0 = 0, l = 0, g = 1, dg = 0;
  const tremAt = (t) => (p.trem ? 1 - p.trem[0] * (0.5 + 0.5 * Math.sin(TAU * p.trem[1] * t)) : 1);
  g = tremAt(0);
  for (let s = 0; s < n; s += BLK) {
    const t1 = (s + BLK) / sr;
    for (let i = 0; i < 4; i++) dl[i] = (at(i, t1) - lv[i]) / BLK;
    dg = (tremAt(t1) - g) / BLK;
    let cents = 0;
    if (p.vib && t1 > p.vib[2]) cents += p.vib[0] * Math.min(1, (t1 - p.vib[2]) / 0.25) * Math.sin(TAU * p.vib[1] * (t1 - p.vib[2]));
    if (p.chirp) cents += p.chirp[0] * 100 * Math.exp(-t1 / p.chirp[1]);
    const w = cents ? Math.pow(2, cents / 1200) : 1;
    const i0 = inc[0] * w, i1 = inc[1] * w, i2 = inc[2] * w, i3 = inc[3] * w;
    const e = Math.min(n, s + BLK), G = p.gain;
    let p0 = ph[0], p1 = ph[1], p2 = ph[2], p3 = ph[3], l0 = lv[0], l1 = lv[1], l2 = lv[2], l3 = lv[3];
    const d0 = dl[0], d1 = dl[1], d2 = dl[2], d3 = dl[3], FB = 0.5 * fb * R;
    for (let j = s; j < e; j++) {
      const a = SIN[(p0 + (y1 + y0) * FB) & MASK];
      y0 = y1; y1 = a;
      const A = a * l0;
      let v;
      if (pairs) v = SIN[(p1 + A * R) & MASK] * l1 + SIN[(p3 + SIN[p2 & MASK] * l2 * R) & MASK] * l3;
      else if (add) v = A + SIN[p1 & MASK] * l1 + SIN[p2 & MASK] * l2 + SIN[p3 & MASK] * l3;
      else v = SIN[(p1 + A * R) & MASK] * l1 + SIN[p2 & MASK] * l2 + SIN[p3 & MASK] * l3;
      if (drive) v = shape(v * drive) * dn * 0.8;
      out[j] = v * g * G;
      p0 += i0; p1 += i1; p2 += i2; p3 += i3;
      l0 += d0; l1 += d1; l2 += d2; l3 += d3; g += dg;
    }
    ph[0] = p0; ph[1] = p1; ph[2] = p2; ph[3] = p3; lv[0] = l0; lv[1] = l1; lv[2] = l2; lv[3] = l3;
    for (let i = 0; i < 4; i++) if (ph[i] > 1e7) ph[i] %= CYC;
  }
  // DC block (drive + feedback are asymmetric) and tail fade
  let x1 = 0; l = 0;
  const k = 1 - 60 / sr;
  for (let i = 0; i < n; i++) { const x = out[i]; l = x - x1 + k * l; x1 = x; out[i] = l; }
  fade(out, sr, 0.0008, Math.min(0.06, dur * 0.3));
  return out;
}

export function fade(b, sr, a, r) {
  const na = Math.max(1, (a * sr) | 0), nr = Math.max(1, (r * sr) | 0), n = b.length;
  for (let i = 0; i < na && i < n; i++) b[i] *= i / na;
  for (let i = 0; i < nr && i < n; i++) b[n - 1 - i] *= i / nr;
  return b;
}

/** Sample-hold + bit reduction: the PCM-channel grit. */
export function crush(b, bits, hold = 1) {
  const q = Math.pow(2, bits - 1);
  let h = 0;
  for (let i = 0; i < b.length; i++) { if (i % hold === 0) h = Math.round(b[i] * q) / q; b[i] = h; }
  return b;
}

// ---- mixing helpers shared by drums and sfx -------------------------------------------------------------------

/** Filtered noise burst. f / f1: start and end cutoff (exponential glide). type: 'lp' | 'bp' | 'hp'. */
export function noise(out, sr, rnd, { t = 0, dur = 0.2, f = 2000, f1 = f, q = 0.7, type = 'bp', amp = 1, a = 0.002, tau = dur / 4, hump = false }) {
  const s0 = (t * sr) | 0, n = Math.min(out.length - s0, (dur * sr) | 0);
  let lo = 0, bp = 0, g = 0;
  const damp = 1 / q;
  for (let i = 0; i < n; i++) {
    const tt = i / sr, u = i / n;
    if ((i & 15) === 0) g = Math.tan(Math.PI * Math.min(0.45, (f * Math.pow(f1 / f, u)) / sr));
    const x = rnd() * 2 - 1;
    const hp = (x - (damp + g) * bp - lo) / (1 + g * (g + damp));   // zero-delay SVF, stable at any cutoff
    const b1 = bp + g * hp, l1 = lo + g * b1;
    bp = b1 + g * hp; lo = l1 + g * b1;
    const y = type === 'lp' ? l1 : type === 'hp' ? hp : b1 * damp;
    const e = hump ? Math.sin(Math.PI * u) ** 2 : (tt < a ? tt / a : Math.exp(-(tt - a) / tau)) * Math.min(1, (n - i) / (0.004 * sr));
    out[s0 + i] += y * e * amp;
  }
  return out;
}

/** Gliding oscillator. shape: 'sin' | 'sq' | 'tri'. fm: [ratio, index]. */
export function tone(out, sr, { t = 0, dur = 0.2, f = 440, f1 = f, glide = 1, amp = 1, a = 0.002, tau = dur / 3, shape = 'sin', fm = null, hump = false }) {
  const s0 = (t * sr) | 0, n = Math.min(out.length - s0, (dur * sr) | 0);
  let ph = 0, pm = 0;
  for (let i = 0; i < n; i++) {
    const tt = i / sr, u = i / n;
    const fr = f * Math.pow(f1 / f, Math.min(1, u / glide));
    ph += fr / sr; pm += fm ? (fr * fm[0]) / sr : 0;
    const p = ph + (fm ? (Math.sin(TAU * pm) * fm[1] * Math.exp(-tt / tau)) / TAU : 0), s = Math.sin(TAU * p);
    const y = shape === 'sq' ? Math.tanh(s * 5) * 0.7 : shape === 'tri' ? Math.asin(s) * 0.6366 : s;
    const e = hump ? Math.sin(Math.PI * u) : (tt < a ? tt / a : Math.exp(-(tt - a) / tau)) * Math.min(1, (n - i) / (0.004 * sr));
    if (s0 + i >= 0) out[s0 + i] += y * e * amp;
  }
  return out;
}

export function normalize(b, peak = 0.9) {
  let m = 0;
  for (let i = 0; i < b.length; i++) { const v = Math.abs(b[i]); if (v > m) m = v; }
  if (m > 1e-6) for (let i = 0, k = peak / m; i < b.length; i++) b[i] *= k;
  return b;
}

// ---- drum kit --------------------------------------------------------------------------------------------------

const tom = (f) => (o, sr, r) => {
  tone(o, sr, { dur: 0.36, f: f * 1.7, f1: f, glide: 0.25, amp: 1, tau: 0.12 });
  noise(o, sr, r, { dur: 0.05, f: 1800, amp: 0.4, tau: 0.012 });
};
const metal = (o, sr, dur, tau, amp, base = 3270) => {
  for (const m of [1, 1.342, 1.483, 1.932, 2.546]) tone(o, sr, { dur, f: base * m, amp: amp / 5, tau, shape: 'sq' });
};
const DRUMS = {
  k: [0.3, (o, sr, r) => { tone(o, sr, { dur: 0.3, f: 210, f1: 47, glide: 0.28, amp: 1, tau: 0.1, a: 0.001 }); noise(o, sr, r, { dur: 0.02, f: 3000, amp: 0.5, tau: 0.004 }); }, 0.95],
  s: [0.3, (o, sr, r) => { tone(o, sr, { dur: 0.14, f: 290, f1: 175, amp: 0.7, tau: 0.045 }); noise(o, sr, r, { dur: 0.28, f: 2600, q: 0.5, amp: 1.1, tau: 0.062 }); noise(o, sr, r, { dur: 0.05, f: 6000, type: 'hp', amp: 0.4, tau: 0.02 }); }, 0.85],
  r: [0.1, (o, sr, r) => { tone(o, sr, { dur: 0.06, f: 1700, f1: 1500, amp: 0.8, tau: 0.012, fm: [1.7, 2] }); noise(o, sr, r, { dur: 0.05, f: 3800, amp: 0.5, tau: 0.01 }); }, 0.6],   // rimshot
  b: [0.24, (o, sr, r) => { noise(o, sr, r, { dur: 0.22, f: 3400, q: 0.45, amp: 0.8, a: 0.018, tau: 0.06 }); }, 0.42],                                                                    // brush
  h: [0.07, (o, sr, r) => { metal(o, sr, 0.06, 0.014, 0.5); noise(o, sr, r, { dur: 0.06, f: 8000, type: 'hp', amp: 0.8, tau: 0.013 }); }, 0.42],
  o: [0.36, (o, sr, r) => { metal(o, sr, 0.34, 0.1, 0.5); noise(o, sr, r, { dur: 0.34, f: 7500, type: 'hp', amp: 0.8, tau: 0.1 }); }, 0.4],
  c: [1.5, (o, sr, r) => { metal(o, sr, 1.3, 0.35, 0.5, 2370); noise(o, sr, r, { dur: 1.5, f: 6500, q: 0.4, amp: 1, tau: 0.38 }); }, 0.6],
  p: [0.24, (o, sr, r) => { for (const d of [0, 0.011, 0.023]) noise(o, sr, r, { t: d, dur: d > 0.02 ? 0.2 : 0.012, f: 1500, q: 1.1, amp: 1, tau: d > 0.02 ? 0.05 : 0.006 }); }, 0.6],       // clap
  t: [0.14, (o, sr, r) => { metal(o, sr, 0.12, 0.03, 0.8, 4100); noise(o, sr, r, { dur: 0.12, f: 9000, type: 'hp', amp: 0.6, a: 0.006, tau: 0.03 }); }, 0.36],                               // tambourine
  z: [0.09, (o, sr, r) => { noise(o, sr, r, { dur: 0.085, f: 6500, q: 0.8, amp: 0.9, a: 0.022, tau: 0.018 }); }, 0.28],                                                                     // shaker
  w: [0.24, (o, sr) => { tone(o, sr, { dur: 0.22, f: 562, amp: 0.6, tau: 0.05, shape: 'sq' }); tone(o, sr, { dur: 0.22, f: 845, amp: 0.6, tau: 0.045, shape: 'sq' }); }, 0.4],               // cowbell
  1: [0.4, tom(176), 0.85], 2: [0.4, tom(128), 0.88], 3: [0.42, tom(92), 0.92],
};
export const DRUM_NAMES = Object.keys(DRUMS);

export function renderDrum(id) {
  const d = DRUMS[id], sr = DRUM_SR, out = new Float32Array((d[0] * sr) | 0);
  d[1](out, sr, prng(id.charCodeAt(0) * 7919));
  for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i] * 1.3);
  normalize(out, d[2]);
  crush(out, id === 'c' || id === 'o' ? 7 : 8, 1);
  return fade(out, sr, 0.0005, 0.02);
}
