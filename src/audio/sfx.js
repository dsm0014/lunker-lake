// Sound effects and seamless loops, all drawn sample by sample. Pure math, no WebAudio.
import { renderNote, renderDrum, noise, tone, normalize, crush, fade, prng, mtof, DRUM_SR } from './fm.js';
import { noteToMidi } from './songs.js';

export const SFX_SR = 24000;
const sr = SFX_SR;

function mix(out, src, t, amp = 1, rate = 1) {
  const s0 = Math.round(t * sr), n = Math.min(out.length - s0, Math.floor(src.length / rate) - 1);
  for (let i = 0; i < n; i++) { const p = i * rate, k = p | 0, f = p - k; out[s0 + i] += (src[k] * (1 - f) + src[k + 1] * f) * amp; }
}
const N = (o, r, opt) => noise(o, sr, r, opt);
const T = (o, opt) => tone(o, sr, opt);
const drum = (o, id, t, amp = 1) => mix(o, renderDrum(id), t, amp, DRUM_SR / sr);
/** FM note(s): 'E4+G4' */
function fm(o, patch, notes, t, dur, amp = 0.5) {
  for (const n of notes.split('+')) { const b = renderNote(patch, noteToMidi(n), dur, sr); fade(b, sr, 0.001, Math.min(0.06, dur * 0.3)); mix(o, b, t, amp); }
}
/** 'E4.2 G4.2 -.1 ...' at `u` seconds per unit */
function line(o, patch, s, t, u, amp, hold = 0.95) {
  for (const tok of s.split(' ')) { const [n, d] = tok.split('.'), dur = Number(d) * u; if (n !== '-') fm(o, patch, n, t, dur * hold, amp); t += dur; }
}
function bubbles(o, r, n, t0, span, amp, lo = 350, hi = 1300) {
  for (let i = 0; i < n; i++) { const f = lo + (hi - lo) * r(), d = 0.03 + 0.06 * r(); T(o, { t: t0 + span * r(), dur: d, f, f1: f * (1.3 + 0.6 * r()), a: 0.004, tau: d / 3, amp: amp * (0.4 + 0.6 * r()) }); }
}
function splash(o, r, t, size, amp = 1) { // size 0..1
  N(o, r, { t, dur: 0.12 + 0.2 * size, f: 1500 - 700 * size, f1: 500, q: 0.6, amp: 1.3 * amp, a: 0.004, tau: 0.04 + 0.07 * size });
  N(o, r, { t: t + 0.02, dur: 0.25 + 0.7 * size, f: 4200, f1: 1700, q: 0.5, amp: 0.8 * amp, a: 0.02 + 0.03 * size, tau: 0.07 + 0.18 * size });
  for (let i = 0; i < 4 + 14 * size; i++) N(o, r, { t: t + 0.08 + r() * (0.15 + 0.6 * size), dur: 0.03, f: 2000 + 3500 * r(), q: 3, amp: 0.7 * amp * r(), tau: 0.008 });
  bubbles(o, r, 3 + 6 * size, t + 0.05, 0.15 + 0.4 * size, 0.3 * amp);
}

// name: { len, make(out, rnd, variant), gain, vars, gap: min seconds between repeats, ui: stays bright underwater, duck: [music gain, seconds], bits }
export const SFX = {
  ui_move:   { len: 0.07, gain: 0.26, gap: 0.03, ui: 1, make: (o) => { T(o, { dur: 0.06, f: 660, f1: 700, shape: 'sq', tau: 0.018, a: 0.001 }); } },
  ui_ok:     { len: 0.32, gain: 0.4, ui: 1, make: (o) => { fm(o, 'bell', 'E5', 0, 0.09, 0.8); fm(o, 'bell', 'B5+E6', 0.07, 0.24, 0.7); } },
  ui_back:   { len: 0.2, gain: 0.32, ui: 1, make: (o) => { T(o, { dur: 0.07, f: 520, shape: 'sq', tau: 0.03 }); T(o, { t: 0.06, dur: 0.12, f: 347, shape: 'sq', tau: 0.035 }); } },
  ui_equip:  { len: 0.42, gain: 0.45, ui: 1, make: (o, r) => {
    for (const t of [0, 0.045, 0.09]) { N(o, r, { t, dur: 0.02, f: 3800, q: 2, amp: 1.2, tau: 0.004 }); T(o, { t, dur: 0.02, f: 1400, tau: 0.005, amp: 0.4 }); }
    T(o, { t: 0.14, dur: 0.06, f: 240, f1: 120, tau: 0.02, amp: 1 }); N(o, r, { t: 0.14, dur: 0.03, f: 2200, amp: 1.3, tau: 0.007 });
    fm(o, 'bell', 'A5+E6', 0.16, 0.25, 0.4); } },
  start:     { len: 1.7, gain: 0.62, ui: 1, duck: [0.35, 1.2], make: (o) => {
    line(o, 'slap', 'E2.1 E2.1 G2.1 A2.1 B2.1 D3.1', 0, 0.062, 0.8); drum(o, 's', 0.248, 0.5); drum(o, 's', 0.31, 0.7); drum(o, 'k', 0.372, 1); drum(o, 'c', 0.372, 0.7);
    fm(o, 'brass', 'E4+G#4+D5+E5', 0.372, 1.1, 0.36); fm(o, 'crunch', 'E2+B2+E3', 0.372, 1.2, 0.35); fm(o, 'slap', 'E2', 0.372, 0.9, 0.7); } },
  cast_whip: { len: 0.75, gain: 0.5, vars: 2, make: (o, r) => {
    N(o, r, { dur: 0.24, f: 500, f1: 4200, q: 1.6, amp: 1.8, hump: true }); N(o, r, { t: 0.1, dur: 0.2, f: 5200, f1: 1200, q: 1, amp: 0.8, hump: true });
    let t = 0.2; for (let i = 0; i < 34; i++) { T(o, { t, dur: 0.012, f: 2100 - i * 22, tau: 0.003, amp: 0.36 * (1 - i / 36) }); t += 0.009 + i * 0.00042; } } },
  splash_small: { len: 0.5, gain: 0.42, vars: 3, gap: 0.05, make: (o, r) => splash(o, r, 0, 0.2) },
  splash_big:   { len: 1.25, gain: 0.72, vars: 2, gap: 0.08, make: (o, r) => { splash(o, r, 0, 1); T(o, { dur: 0.3, f: 130, f1: 48, tau: 0.09, amp: 0.9, a: 0.004 }); splash(o, r, 0.2, 0.5, 0.5); } },
  pop:       { len: 0.36, gain: 0.56, vars: 2, gap: 0.05, make: (o, r) => { T(o, { dur: 0.09, f: 210, f1: 640, tau: 0.045, a: 0.003, amp: 1.2 }); N(o, r, { t: 0.012, dur: 0.1, f: 1300, f1: 700, q: 1.2, amp: 1.3, tau: 0.025 }); N(o, r, { t: 0.05, dur: 0.28, f: 3600, amp: 0.45, a: 0.02, tau: 0.06 }); bubbles(o, r, 5, 0.08, 0.16, 0.3); } },
  walk:      { len: 0.3, gain: 0.38, vars: 3, gap: 0.05, make: (o, r) => { N(o, r, { dur: 0.16, f: 900, f1: 2800, q: 1.2, amp: 1.2, hump: true }); T(o, { t: 0.03, dur: 0.08, f: 260, f1: 420, tau: 0.03, amp: 0.5 }); N(o, r, { t: 0.1, dur: 0.18, f: 4200, amp: 0.4, a: 0.02, tau: 0.04 }); } },
  tick:      { len: 0.07, gain: 0.42, vars: 3, gap: 0.035, make: (o, r, v) => { T(o, { dur: 0.05, f: 940 + v * 130, f1: 760, tau: 0.009, a: 0.0006, fm: [1.6, 1.4] }); N(o, r, { dur: 0.02, f: 2600, q: 1.5, amp: 0.8, tau: 0.004 }); } },
  bottom:    { len: 0.24, gain: 0.55, vars: 2, gap: 0.08, make: (o, r) => { T(o, { dur: 0.15, f: 175, f1: 78, tau: 0.045, amp: 1.1 }); N(o, r, { dur: 0.05, f: 900, amp: 0.9, tau: 0.012 }); N(o, r, { t: 0.02, dur: 0.2, f: 420, amp: 0.7, a: 0.03, tau: 0.05 }); } },
  snag:      { len: 0.55, gain: 0.52, gap: 0.15, make: (o, r) => { T(o, { dur: 0.12, f: 230, f1: 110, tau: 0.04, amp: 1.2 }); N(o, r, { dur: 0.03, f: 1500, amp: 1.2, tau: 0.01 });
    for (let i = 0; i < 9; i++) T(o, { t: 0.09 + i * 0.043 - i * i * 0.0012, dur: 0.035, f: 300 + i * 26, tau: 0.01, amp: 0.55, shape: 'sq', fm: [2.4, 2] }); } },
  twitch:    { len: 0.18, gain: 0.34, vars: 3, gap: 0.05, make: (o, r) => { N(o, r, { dur: 0.13, f: 1100, f1: 4200, q: 1.8, amp: 1.8, hump: true }); T(o, { t: 0.07, dur: 0.06, f: 1900, f1: 1400, tau: 0.012, amp: 0.3 }); } },
  notice:    { len: 0.3, gain: 0.34, gap: 0.3, ui: 1, make: (o) => { fm(o, 'mallet', 'D5', 0, 0.12, 0.8); fm(o, 'mallet', 'A5', 0.09, 0.2, 0.8); } },
  follow:    { len: 0.62, gain: 0.44, gap: 0.6, ui: 1, make: (o) => { for (const [t, a] of [[0, 1], [0.15, 0.7], [0.34, 0.9], [0.47, 0.55]]) { fm(o, 'finger', 'E3', t, 0.13, a); fm(o, 'mallet', 'E4', t, 0.12, a * 0.5); } } },
  refuse:    { len: 0.5, gain: 0.42, gap: 0.3, ui: 1, make: (o, r) => { T(o, { dur: 0.17, f: 330, f1: 294, tau: 0.09, shape: 'tri', a: 0.008, amp: 0.9 }); T(o, { t: 0.17, dur: 0.3, f: 262, f1: 165, tau: 0.13, shape: 'tri', a: 0.008 }); N(o, r, { dur: 0.25, f: 900, f1: 2200, amp: 0.45, hump: true }); } },
  nibble:    { len: 0.26, gain: 0.55, vars: 2, gap: 0.08, ui: 1, make: (o, r, v) => { for (const t of v ? [0, 0.12] : [0, 0.075, 0.17]) { T(o, { t, dur: 0.07, f: 430, f1: 250, tau: 0.018, a: 0.001 }); N(o, r, { t, dur: 0.02, f: 1700, amp: 0.7, tau: 0.005 }); } } },
  strike:    { len: 0.9, gain: 0.82, gap: 0.2, ui: 1, duck: [0.45, 0.6], make: (o, r) => { T(o, { dur: 0.35, f: 190, f1: 42, glide: 0.5, tau: 0.12, amp: 1.5, a: 0.001 }); N(o, r, { dur: 0.2, f: 1700, f1: 600, amp: 1.5, tau: 0.05 }); splash(o, r, 0.03, 0.5, 0.45);
    fm(o, 'brass', 'E4+Bb4+E5', 0.05, 0.13, 0.5); fm(o, 'brass', 'F4+B4+F5', 0.19, 0.5, 0.55); } },
  hookset:   { len: 0.8, gain: 0.78, gap: 0.2, ui: 1, make: (o, r) => { N(o, r, { dur: 0.13, f: 700, f1: 5200, q: 1.5, amp: 2, hump: true }); N(o, r, { t: 0.1, dur: 0.06, f: 3000, q: 0.5, amp: 1.7, tau: 0.014 }); T(o, { t: 0.1, dur: 0.25, f: 240, f1: 60, tau: 0.08, amp: 1.4 });
    fm(o, 'crunch', 'E3+B3+E4', 0.11, 0.55, 0.42); drum(o, 's', 0.1, 0.6); } },
  perfect:   { len: 1.1, gain: 0.46, ui: 1, make: (o) => { line(o, 'bell', 'E5.1 G#5.1 B5.1 E6.1 G#6.1 B6.4', 0, 0.055, 0.6, 1.6); fm(o, 'brass', 'E4+G#4+B4', 0.275, 0.45, 0.3); fm(o, 'bell', 'E6+E5', 0.4, 0.6, 0.35); } },
  run:       { len: 0.85, gain: 0.46, gap: 0.25, make: (o, r) => { N(o, r, { dur: 0.8, f: 500, f1: 1900, q: 1.1, amp: 1.2, hump: true }); T(o, { dur: 0.7, f: 82, f1: 52, tau: 0.3, amp: 0.8, a: 0.03 }); let t = 0; for (let i = 0; i < 60; i++) { T(o, { t, dur: 0.008, f: 2500, tau: 0.002, amp: 0.4 * Math.sin((Math.PI * i) / 60) }); t += 0.0125; } } },
  jump:      { len: 1.05, gain: 0.6, gap: 0.2, make: (o, r) => { splash(o, r, 0, 0.8); N(o, r, { t: 0.05, dur: 0.6, f: 700, f1: 3800, q: 1.3, amp: 1.1, hump: true }); fm(o, 'lead', 'E4', 0.02, 0.1, 0.28); fm(o, 'lead', 'A4', 0.11, 0.1, 0.28); fm(o, 'lead', 'E5', 0.2, 0.4, 0.3); } },
  line_break:{ len: 0.95, gain: 0.72, ui: 1, duck: [0.2, 1.5], make: (o, r) => { N(o, r, { dur: 0.05, f: 4200, q: 0.5, amp: 2, tau: 0.012, a: 0.0005 }); T(o, { dur: 0.05, f: 2400, f1: 500, tau: 0.02, amp: 1 }); T(o, { t: 0.02, dur: 0.8, f: 620, f1: 70, glide: 0.8, tau: 0.2, amp: 0.9, fm: [2.02, 3.5] }); N(o, r, { t: 0.03, dur: 0.35, f: 5000, f1: 700, q: 2, amp: 0.7, tau: 0.1 }); } },
  lost:      { len: 1.75, gain: 0.52, ui: 1, duck: [0.2, 1.8], make: (o) => { line(o, 'brass', 'D4+F4.2 C4+E4.2 Bb3+D4.2 A3+C#4.7', 0, 0.125, 0.6, 0.92); line(o, 'finger', 'D3.2 C3.2 Bb2.2 A2.7', 0, 0.125, 0.7); drum(o, 'k', 0.75, 0.6); } },
  landed:    { len: 2.0, gain: 0.62, ui: 1, duck: [0.18, 2.0], make: (o) => { line(o, 'brass', 'G4+B4.1 G4+B4.1 A4+C5.1 B4+D5.3 A4+C5.1 B4+D5+G5.7', 0, 0.115, 0.5, 0.9); line(o, 'slap', 'G2.3 D3.1 G2.2 D2.1 G2.6', 0, 0.115, 0.7); line(o, 'banjo', 'G4.1 B4.1 D5.1 G5.1 D5.1 B4.1 D5.1 G5.4', 0, 0.115, 0.35);
    drum(o, 's', 0, 0.5); drum(o, 'k', 0.345, 0.8); drum(o, 's', 0.69, 0.5); drum(o, 'k', 0.805, 0.9); drum(o, 'c', 0.805, 0.5); } },
  lunker:    { len: 3.6, gain: 0.72, ui: 1, duck: [0.08, 3.6], make: (o) => { const u = 0.105;
    line(o, 'brass', 'G4+C5.2 G4+C5.1 G4+C5.1 A4+D5.2 Bb4+D5+F5.4 A4+C5+F5.2 B4+D5+G5.4 -.1 G4+D5.1 B4+G5.1 D5+B5.9', 0, u, 0.42, 0.93); line(o, 'lead', '-.10 F5.1 A5.1 G5.4 -.1 D5.1 G5.1 B5.9', 0, u, 0.35);
    line(o, 'slap', 'C3.4 D3.2 Bb2.4 F2.2 G2.4 G2.1 A2.1 B2.1 G2.9', 0, u, 0.6); line(o, 'bell', 'D6.1 G6.1 B6.1 D6.1 G6.1 B6.1 D6.1 G6.1 B6.4', 19 * u, u, 0.28);
    for (const t of [0, 4, 6, 12, 16]) drum(o, 'k', t * u, 0.8); for (const t of [2, 3, 8, 10, 14, 16.5, 17, 17.5, 18, 18.5]) drum(o, 's', t * u, 0.5); drum(o, 'c', 0, 0.5); drum(o, 'c', 19 * u, 0.8); drum(o, 'k', 19 * u, 1); } },
  keep:      { len: 0.95, gain: 0.58, make: (o, r) => { splash(o, r, 0, 0.35, 0.7); T(o, { t: 0.36, dur: 0.24, f: 150, f1: 85, tau: 0.07, amp: 1.5 }); N(o, r, { t: 0.36, dur: 0.08, f: 900, amp: 1.5, tau: 0.02 }); T(o, { t: 0.36, dur: 0.2, f: 410, tau: 0.03, amp: 0.4 }); N(o, r, { t: 0.5, dur: 0.02, f: 3600, q: 2, amp: 1.1, tau: 0.005 }); fm(o, 'bell', 'G5+D6', 0.54, 0.35, 0.3); } },
  release:   { len: 1.35, gain: 0.52, make: (o, r) => { splash(o, r, 0, 0.45, 0.8); bubbles(o, r, 12, 0.25, 0.6, 0.35); line(o, 'mallet', 'D5.1 F#5.1 A5.1 D6.4', 0.3, 0.1, 0.4, 1.8); } },
  bobber_down:{ len: 0.45, gain: 0.62, gap: 0.15, ui: 1, make: (o, r) => { T(o, { dur: 0.22, f: 620, f1: 170, tau: 0.09, amp: 1.2, a: 0.003 }); N(o, r, { dur: 0.09, f: 1300, amp: 0.8, tau: 0.02 }); T(o, { t: 0.16, dur: 0.12, f: 240, f1: 480, tau: 0.035, amp: 0.7 }); bubbles(o, r, 5, 0.18, 0.2, 0.35); } },
  thunder:   { len: 4.4, gain: 0.66, vars: 2, gap: 1, make: (o, r) => { N(o, r, { dur: 0.35, f: 1800, f1: 300, q: 0.5, amp: 0.7, a: 0.004, tau: 0.07 }); let t = 0.05; for (let i = 0; i < 7; i++) { const a = 1.6 * Math.exp(-i * 0.33); N(o, r, { t, dur: 1.7, f: 190 + 120 * r(), f1: 60, q: 0.6, type: 'lp', amp: a * (0.6 + 0.6 * r()), a: 0.04 + 0.1 * r(), tau: 0.4 }); t += 0.12 + 0.4 * r(); } } },
  crowd:     { len: 2.9, gain: 0.52, gap: 0.8, make: (o, r) => {
    for (const [f, q, a] of [[620, 2.2, 0.9], [1150, 2.5, 0.8], [2500, 1.5, 0.35]]) N(o, r, { dur: 2.85, f: f * 0.92, f1: f * 1.05, q, amp: a, hump: true });
    for (let i = 0; i < 130; i++) { const u = (r() + r()) / 2; N(o, r, { t: 0.05 + u * 2.6, dur: 0.02, f: 1100 + 900 * r(), q: 1.2, amp: 0.25 + 0.3 * r(), tau: 0.005, a: 0.0005 }); }
    for (let i = 0; i < 12; i++) { const f = 280 + 330 * r(), t = 0.15 + r() * 1.7, up = 1.25 + 0.4 * r(); T(o, { t, dur: 0.5, f, f1: f * up, glide: 0.4, amp: 0.13, hump: true, fm: [2, 1.6] }); }
    T(o, { t: 0.7, dur: 0.22, f: 1500, f1: 2500, amp: 0.12, hump: true }); T(o, { t: 0.93, dur: 0.35, f: 2500, f1: 1400, amp: 0.12, hump: true }); } },
  scale_tick:{ len: 0.06, gain: 0.34, gap: 0.03, ui: 1, make: (o, r) => { T(o, { dur: 0.05, f: 1320, tau: 0.009, a: 0.0006, fm: [2.7, 1] }); N(o, r, { dur: 0.012, f: 4500, amp: 0.7, tau: 0.003 }); } },
  fanfare:   { len: 3.9, gain: 0.66, ui: 1, duck: [0.08, 3.9], make: (o) => { const u = 0.12;
    line(o, 'brass', 'D4+G4.1 D4+G4.1 D4+G4.1 G4+B4.3 D4+G4.1 G4+B4.1 B4+D5.4 G4+C5+E5.3 G4+C5+E5.1 A4+D5+F#5.4 B4+D5+G5.10', 0, u, 0.44, 0.9); line(o, 'slap', 'G2.3 G2.5 G2.4 C3.4 D3.4 G2.2 D2.2 G2.6', 0, u, 0.6);
    for (const t of [0, 0.5, 1, 1.5, 2, 2.5, 6, 7, 11, 15, 17, 18, 18.5, 19, 19.5]) drum(o, 's', t * u, 0.45); for (const t of [3, 8, 12, 16, 20]) drum(o, 'k', t * u, 0.9); drum(o, 'c', 3 * u, 0.4); drum(o, 'c', 20 * u, 0.8); line(o, 'bell', 'B5.1 D6.1 G6.1 B6.6', 20 * u, u, 0.25); } },
  rattle:    { len: 0.24, gain: 0.3, vars: 3, gap: 0.06, make: (o, r) => { for (let i = 0; i < 9; i++) { const t = 0.18 * r(); T(o, { t, dur: 0.03, f: 3000 + 1700 * r(), tau: 0.006, amp: 0.4 + 0.5 * r(), a: 0.0005, fm: [1.41, 1.2] }); N(o, r, { t, dur: 0.01, f: 5500, amp: 0.6, tau: 0.002 }); } } },
  blade:     { len: 0.3, gain: 0.26, vars: 3, gap: 0.06, make: (o, r) => { for (let i = 0; i < 5; i++) { const t = i * 0.042 + 0.008 * r(), a = 1 - i * 0.14; T(o, { t, dur: 0.09, f: 2750 + 300 * r(), tau: 0.022, amp: 0.5 * a, fm: [2.76, 1.1], a: 0.0008 }); T(o, { t, dur: 0.05, f: 4350, tau: 0.012, amp: 0.3 * a }); } } },

  // ambience one-shots, fired by the engine itself
  _bird0: { len: 0.8, gain: 0.05, make: (o) => { for (const [t, f, g] of [[0, 3300, 2500], [0.17, 3500, 2600], [0.34, 2900, 3700], [0.46, 3700, 2900], [0.58, 2900, 3600]]) T(o, { t, dur: 0.13, f, f1: g, hump: true }); } },
  _bird1: { len: 1.0, gain: 0.05, make: (o, r) => { for (let i = 0; i < 13; i++) T(o, { t: i * 0.066, dur: 0.045, f: 4700 - 60 * i + 200 * r(), f1: 4000, hump: true, amp: 0.5 + i / 26 }); } },
  _bird2: { len: 1.3, gain: 0.05, make: (o) => { T(o, { dur: 0.36, f: 2350, f1: 2100, hump: true, fm: [0.02, 6] }); T(o, { t: 0.42, dur: 0.24, f: 2900, f1: 1900, hump: true }); T(o, { t: 0.7, dur: 0.5, f: 1900, f1: 1780, hump: true }); } },
  _frog0: { len: 0.55, gain: 0.08, make: (o) => { for (let i = 0; i < 15; i++) T(o, { t: i * 0.03, dur: 0.028, f: 400 + i * 9, tau: 0.007, amp: 0.4 + i / 25, fm: [2.5, 2.4] }); } },
  _frog1: { len: 0.9, gain: 0.1, make: (o) => { for (const t of [0, 0.42]) for (let i = 0; i < 11; i++) T(o, { t: t + i * 0.024, dur: 0.03, f: 128 - i * 2, tau: 0.012, amp: Math.sin((Math.PI * (i + 1)) / 12), shape: 'tri', fm: [3, 3] }); } },
  _bub0: { len: 0.5, gain: 0.24, make: (o, r) => bubbles(o, r, 7, 0, 0.36, 0.6, 260, 800) },
  _bub1: { len: 0.8, gain: 0.22, make: (o, r) => bubbles(o, r, 12, 0, 0.65, 0.6, 320, 1100) },
  _bub2: { len: 0.2, gain: 0.26, make: (o, r) => bubbles(o, r, 2, 0, 0.08, 0.8, 220, 480) },
};

export function renderSfx(name, variant = 0) {
  const d = SFX[name], out = new Float32Array((d.len * sr) | 0);
  let h = 17; for (const c of name) h = (h * 31 + c.charCodeAt(0)) | 0;
  d.make(out, prng(h + variant * 1013), variant);
  let dc = 0, x1 = 0; const k = 1 - 120 / sr; // ~20 Hz DC block
  for (let i = 0; i < out.length; i++) { const x = out[i]; dc = x - x1 + k * dc; x1 = x; out[i] = dc; }
  normalize(out, 1.35);
  for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i]); // glue
  normalize(out, 0.95);
  return fade(out, sr, 0.0004, Math.min(0.03, d.len * 0.15));
}

// ---- seamless loops: rendered with extra tail, tail cross-faded into the head --------------------------------------
function seamless(sec, fn, seed, x = 0.25) {
  const n = (sec * sr) | 0, m = (x * sr) | 0, raw = new Float32Array(n + m);
  fn(raw, prng(seed));
  const out = raw.slice(0, n);
  for (let i = 0; i < m; i++) { const u = i / m; out[i] = raw[i] * Math.sqrt(u) + raw[n + i] * Math.sqrt(1 - u); }
  return normalize(out, 0.9);
}
/** Exactly periodic pulse train: `cycles` events, wrapping around the loop end. */
function pulses(sec, cycles, voice, seed, bed) {
  const n = (sec * sr) | 0, out = new Float32Array(n), rnd = prng(seed), one = new Float32Array((0.2 * sr) | 0);
  for (let c = 0; c < cycles; c++) {
    one.fill(0); voice(one, rnd, c);
    const s0 = Math.round((c / cycles) * n);
    for (let i = 0; i < one.length; i++) out[(s0 + i) % n] += one[i];
  }
  if (bed) { const b = seamless(sec, bed, seed + 1, 0.1); for (let i = 0; i < n; i++) out[i] += b[i] * bed.amp; }
  let dc = 0; for (const v of out) dc += v / n;
  for (let i = 0; i < n; i++) out[i] -= dc;
  return normalize(out, 0.9);
}
const bed = (amp, opt) => Object.assign((o, r) => N(o, r, { dur: o.length / sr, a: 0.0001, tau: 1e6, ...opt }), { amp });

export const LOOPS = {
  // outboard at idle: uneven two-stroke putt
  idle: () => pulses(1, 16, (o, r, c) => { const a = [1, 0.72, 0.9, 0.6][c % 4]; T(o, { dur: 0.1, f: 118, f1: 58, tau: 0.025, amp: a }); N(o, r, { dur: 0.05, f: 700, q: 0.8, amp: 0.55 * a, tau: 0.012 }); N(o, r, { t: 0.012, dur: 0.08, f: 260, q: 1, amp: 0.5 * a, tau: 0.025 }); }, 5, bed(0.12, { f: 900 })),
  // outboard on plane: 92 Hz firing with a V6 lope and prop wash
  rev: () => pulses(1, 92, (o, r, c) => { const a = 0.75 + 0.25 * ((c % 3) === 0) - 0.12 * (c % 2); T(o, { dur: 0.03, f: 330, f1: 140, tau: 0.006, amp: a, a: 0.0008, shape: 'tri' }); T(o, { dur: 0.03, f: 92, tau: 0.02, amp: 0.7 * a }); N(o, r, { dur: 0.012, f: 1400, amp: 0.5, tau: 0.003 }); }, 6, bed(0.2, { f: 1500, q: 0.5 })),
  // reel handle: paired gear clicks over a whirr
  reel: () => pulses(1, 24, (o, r, c) => { const a = c % 2 ? 0.6 : 1; T(o, { dur: 0.02, f: 2350 + 150 * (c % 3), tau: 0.0035, amp: a, a: 0.0006, fm: [1.5, 1.2] }); N(o, r, { dur: 0.01, f: 4200, q: 1.5, amp: 0.7 * a, tau: 0.002 }); T(o, { t: 0.004, dur: 0.03, f: 420, tau: 0.007, amp: 0.3 }); }, 7, bed(0.1, { f: 1700, q: 2.5 })),
  // drag: dense clicker, reads as a scream once pitched up
  drag: () => pulses(1, 105, (o, r, c) => { T(o, { dur: 0.012, f: 2900, tau: 0.0028, amp: 0.8 + 0.2 * (c % 2), a: 0.0005, fm: [0.5, 1] }); T(o, { dur: 0.012, f: 4300, tau: 0.002, amp: 0.35, a: 0.0005 }); }, 8, bed(0.06, { f: 3000, q: 3 })),
  wind: () => seamless(6, (o, r) => { N(o, r, { dur: 6.25, f: 420, q: 0.9, amp: 1, a: 0.0001, tau: 1e6 }); N(o, r, { dur: 6.25, f: 950, q: 3, amp: 0.4, a: 0.0001, tau: 1e6 });
    for (let i = 0; i < o.length; i++) { const p = (i / sr / 6) * Math.PI * 2; o[i] *= 0.62 + 0.25 * Math.sin(p) + 0.13 * Math.sin(3 * p + 1); } }, 9),
  rain: () => seamless(4, (o, r) => { N(o, r, { dur: 4.25, f: 5200, q: 0.4, amp: 0.5, a: 0.0001, tau: 1e6 }); N(o, r, { dur: 4.25, f: 1300, q: 0.5, amp: 0.22, a: 0.0001, tau: 1e6 });
    for (let i = 0; i < 420; i++) { const f = 900 + 2600 * r() * r(); T(o, { t: r() * 4.2, dur: 0.02, f, f1: f * 1.4, tau: 0.005, amp: 0.1 + 0.3 * r() }); } }, 10),
  lap: () => seamless(7, (o, r) => { N(o, r, { dur: 7.25, f: 600, q: 0.6, amp: 0.07, a: 0.0001, tau: 1e6 }); for (const t of [0.4, 1.9, 2.6, 4.2, 5.3]) { N(o, r, { t, dur: 0.9, f: 500, f1: 1100, q: 1, amp: 0.8 * (0.5 + r()), hump: true }); bubbles(o, r, 3, t + 0.3, 0.4, 0.25, 300, 800); } }, 11),
  under: () => seamless(6, (o, r) => { N(o, r, { dur: 6.25, f: 150, q: 0.8, type: 'lp', amp: 1, a: 0.0001, tau: 1e6 }); N(o, r, { dur: 6.25, f: 420, q: 4, amp: 0.25, a: 0.0001, tau: 1e6 }); bubbles(o, r, 26, 0.1, 6, 0.4, 240, 900); }, 12),
};
