// Every fishable thing in STRUCTURES, plus the ramp, stage, cabins and water tower.
import * as THREE from 'three';
import { LAKE, STRUCTURES, SPOTS, groundY, depthAt, shoreDist, towardDeep } from '../sim/lake.js';
import { makeRng, clamp } from '../core/rng.js';
import { Mesher, instanced, mixc, mulc } from './util.js';
import { patchMaterial } from './shared.js';
import { landY } from './terrain.js';

const WOOD = '#a8845e', WOODD = '#7c5e44', BARK = '#7a6450', DEAD = '#a39684', TIN = '#8fa4a8', RED = '#c8332c', CREAM = '#f2e6c4', ALGAE = '#6d7a3c';
const of = (t) => STRUCTURES.filter((s) => s.type === t);

function signs() {
  const [title, r1, r2] = LAKE.look.sign; // one atlas: three painted boards
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#c8281e'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#ffd23c'; g.fillRect(0, 4, 256, 4); g.fillRect(0, 56, 256, 4); g.fillStyle = '#fff6d8'; g.font = '900 34px Impact, "Arial Black", sans-serif'; g.fillText(title, 128, 34, 236);
  g.fillStyle = '#123a7a'; g.fillRect(0, 64, 128, 64); g.fillStyle = '#ffd23c'; g.font = '900 30px Impact, "Arial Black", sans-serif'; g.fillText('WEIGH-IN', 64, 97, 118);
  g.fillStyle = '#f4e8c4'; g.fillRect(128, 64, 128, 64); g.fillStyle = '#1f5a34'; g.fillRect(132, 68, 120, 56); g.fillStyle = '#f4e8c4'; g.font = '900 24px Impact, "Arial Black", sans-serif'; g.fillText(r1, 192, 86, 112); g.fillText(r2, 192, 111, 112);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t;
}

export function buildStructures(U, group) {
  const mat = patchMaterial(new THREE.MeshLambertMaterial({ vertexColors: true }), U), weed = patchMaterial(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), U, { sway: 0.22, swayTop: 1, plant: true });
  const zones = [], put = (m, x, z, r, range = 170) => { const o = new THREE.Mesh(m.build(), mat); o.matrixAutoUpdate = false; group.add(o); zones.push({ o, x, z, r: r + range }); return o; };
  const banks = new Mesher(21), signList = [], perches = [];

  // ---------------- docks
  const D = new Mesher(22); D.jitter = 0.1;
  of('dock').forEach((s, i) => {
    const ramp = i === 0, H = s.h - s.depth, sn = Math.sin(s.rot), cs = Math.cos(s.rot), W = ramp ? 7 : 5.5, z0 = -22, z1 = 9, w2w = (lx, lz) => [s.x + sn * lz + cs * lx, s.z + cs * lz - sn * lx];
    const deck = (x0, x1, a, b, y) => { const n = Math.round((b - a) / 1.9); for (let k = 0; k < n; k++) { const q = a + ((b - a) * (k + 0.5)) / n; D.at(s.x + sn * q + cs * ((x0 + x1) / 2), y - 0.28, s.z + cs * q - sn * ((x0 + x1) / 2), s.rot).box(x1 - x0, 0.28, (b - a) / n - 0.1, k % 3 ? WOOD : '#b8946a', { bottom: true }); } };
    const post = (lx, lz, top, r = 0.42) => { const [x, z] = w2w(lx, lz), g = groundY(x, z), c = g < 0 ? WOODD : WOOD; D.at(); if (g < 0) { D.tube([x, g - 0.5, z], [x, Math.min(-0.3, g * 0.25), z], r * 1.12, r * 1.05, 6, ALGAE, { cap: false }); D.tube([x, Math.min(-0.3, g * 0.25), z], [x, 0.35, z], r * 1.05, r, 6, '#4e4030', { cap: false }); D.tube([x, 0.35, z], [x, top, z], r, r * 0.95, 6, c); } else D.tube([x, g - 0.5, z], [x, top, z], r, r, 6, c); };
    deck(-W / 2, W / 2, z0, z1, H); deck(-W / 2 - 7, W / 2 + 7, z1, z1 + 7, H);
    for (let q = z0 + 3; q <= z1; q += 6) for (const e of [-1, 1]) post((e * W) / 2, q, H + 0.6);
    for (const e of [-1, 1]) for (const q of [z1 + 0.6, z1 + 6.4]) { post(e * (W / 2 + 6.6), q, H + (i % 2 ? 1.6 : 0.7), 0.5); post((e * W) / 2, q, H - 0.2); }
    D.at(s.x, H - 0.75, s.z, s.rot); D.box(0.35, 0.5, 34, WOODD); // stringer
    for (const e of [-1, 1]) { const [a, b] = [w2w((e * W) / 2, 6), w2w(e * (W / 2 + 6.6), 15.4)]; D.at().tube([a[0], -2.2, a[1]], [b[0], H - 0.5, b[1]], 0.16, 0.16, 4, WOODD); }
    if (ramp) for (const e of [-1, 1]) for (const q of [z1 + 1, z1 + 5.5]) { const p = w2w(e * (W / 2 + 6.9), q); D.at(p[0], H - 1.5, p[1]).box(0.7, 1.5, 0.7, '#f4f0e0'); }
    if (i === 2 || i === 4) { // boathouse roof, one red, one tin
      const R = i === 2 ? RED : '#4f8f96', hw = 11, zA = z1 - 11, zB = z1 + 8; D.at(s.x, 0, s.z, s.rot).push(); D.jitter = 0.05;
      for (const x of [-hw + 1, hw - 1]) for (const q of [zA + 1, zB - 1]) { const p = w2w(x, q), g = groundY(p[0], p[1]); D.pop(); D.at().tube([p[0], g - 0.5, p[1]], [p[0], 10, p[1]], 0.45, 0.4, 5, WOODD); D.at(s.x, 0, s.z, s.rot).push(); }
      D.at(); D.quad([-hw - 1, 9.4, zA - 1], [-hw - 1, 9.4, zB + 1], [0, 14.6, zB + 1], [0, 14.6, zA - 1], R, 1); D.quad([0, 14.6, zA - 1], [0, 14.6, zB + 1], [hw + 1, 9.4, zB + 1], [hw + 1, 9.4, zA - 1], R, 1.08);
      D.quad([0, 14.2, zA - 1], [0, 14.2, zB + 1], [-hw - 1, 9.1, zB + 1], [-hw - 1, 9.1, zA - 1], WOODD, 0.55); D.quad([hw + 1, 9.1, zA - 1], [hw + 1, 9.1, zB + 1], [0, 14.2, zB + 1], [0, 14.2, zA - 1], WOODD, 0.55);
      for (const [q, f] of [[zB + 0.6, 1], [zA - 0.6, 0]]) f ? D.tri([-hw, 9.4, q], [hw, 9.4, q], [0, 14.3, q], mulc(R, 0.85)) : D.tri([hw, 9.4, q], [-hw, 9.4, q], [0, 14.3, q], mulc(R, 0.85));
      for (let k = -4; k <= 4; k++) if (k) { const e = Math.sign(k), x = (Math.abs(k) / 4) * hw; D.at().tube([e * x, 14.7 - (x / (hw + 1)) * 5.2, zA - 1], [e * x, 14.7 - (x / (hw + 1)) * 5.2, zB + 1], 0.14, 0.14, 3, mulc(R, 0.75), { cap: false }); }
      D.pop(); D.jitter = 0.1;
      // moored jon boat in the slip
      const b = w2w(W / 2 + 4, -1); D.at(b[0], -0.3, b[1], s.rot).box(3.6, 1.5, 12, i === 2 ? '#5c8a5a' : '#c8a83c', { taper: 1.2, taperZ: 1.05, top: '#4a4438' }); D.at(b[0], 1.15, b[1], s.rot).box(3.9, 0.25, 1, WOOD);
    } else if (!ramp) { const p = w2w(W / 2 + 5, z1 + 3.5); D.at(p[0], H, p[1], s.rot + 0.4).box(1.6, 1.2, 1.4, i === 1 ? '#e8b83c' : '#3c8ac8', { top: CREAM }); const q = w2w(-W / 2 - 5, z1 + 3); D.at(q[0], H, q[1], s.rot).box(2, 1.3, 1.8, '#d85a3c'); D.at(q[0], H + 1.3, q[1], s.rot).box(2, 1.7, 0.4, '#d85a3c'); }
    perches.push({ x: s.x, z: s.z, rot: s.rot, H, w2w });
  });
  const dockMesh = new THREE.Mesh(D.build(), mat); dockMesh.matrixAutoUpdate = false; group.add(dockMesh);

  // ---------------- wood, rock, beds: merged per spot so far-away cover costs nothing
  const zoneOf = (s) => { let b = 'x' + s.id, bd = 1e9; for (const q of SPOTS) { const d = Math.hypot(q.x - s.x, q.z - s.z); if (d < bd && d < q.r * 1.25) { bd = d; b = q.id; } } return b; };
  const mz = new Map(), get = (s) => { const k = zoneOf(s); let e = mz.get(k); if (!e) mz.set(k, (e = { m: new Mesher(30 + mz.size), list: [] })); e.list.push(s); return e.m; };
  const limb = (m, a, b, r0, r1, c, seg = 4) => m.at().tube(a, b, r0, r1, seg, c, { cap: false });
  for (const s of of('stump')) {
    const m = get(s), r = makeRng(s.seed), y = -s.depth, R = 1.0 + r() * 0.7; m.jitter = 0.12; const col = r.pick(['#8a6a4c', '#7c6248', '#93755a']);
    m.at().tube([s.x, y - 0.4, s.z], [s.x + 0.2, y + s.h * 0.35, s.z], R * 1.5, R, 7, mixc(col, ALGAE, 0.3), { cap: false }); m.tube([s.x + 0.2, y + s.h * 0.35, s.z], [s.x + r.range(-0.3, 0.3), y + s.h, s.z], R, R * 0.86, 7, col, { capCol: '#dcb886' });
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + r(), l = R * r.range(2.4, 4); const X = s.x + Math.sin(a) * l, Z = s.z + Math.cos(a) * l; limb(m, [s.x + Math.sin(a) * R * 0.8, y + s.h * 0.28, s.z + Math.cos(a) * R * 0.8], [X, groundY(X, Z) - 0.1, Z], 0.42, 0.12, mulc(col, 0.85)); }
    if (s.depth - s.h < 1.5) for (let i = 0; i < 3; i++) { const a = r() * 6.28; limb(m, [s.x + Math.sin(a) * R * 0.6, y + s.h - 0.3, s.z + Math.cos(a) * R * 0.6], [s.x + Math.sin(a) * R * 0.5, 0.5 + r() * 1.5, s.z + Math.cos(a) * R * 0.5], 0.36, 0.05, DEAD, 3); } // jagged splinters break the surface
  }
  for (const s of of('timber')) {
    const m = get(s), r = makeRng(s.seed), y = -s.depth, top0 = y + s.h, top = top0 > 0 ? top0 + r.range(7, 22) : top0, L = top - y, lx = r.range(-0.07, 0.07), lz = r.range(-0.07, 0.07); m.jitter = 0.1;
    const P = (h) => [s.x + lx * h, y + h, s.z + lz * h], R = 0.95 + r() * 0.35, wl = Math.min(L * 0.98, s.depth);
    m.at().tube([s.x, y - 0.5, s.z], P(1.4), R * 1.6, R, 7, mixc(BARK, ALGAE, 0.35), { cap: false }); m.tube(P(1.4), P(wl), R, R * 0.7, 7, mixc(BARK, ALGAE, 0.2), { cap: false }); if (L > wl + 0.5) m.tube(P(wl), P(L), R * 0.7, 0.16, 6, DEAD);
    for (let i = 0, n = 8 + Math.floor(L / 4); i < n; i++) { const h = 1.8 + (L - 2.5) * (i / n) + r(), a = i * 2.4 + r() * 0.8, l = r.range(3, 6.4) * (1 - (h / L) * 0.45), a0 = P(h), b = [a0[0] + Math.sin(a) * l, a0[1] + l * r.range(0.15, 0.65), a0[2] + Math.cos(a) * l], c = a0[1] > 0 ? DEAD : BARK; limb(m, a0, b, 0.3, 0.1, c); const f = 0.6, e = [a0[0] + (b[0] - a0[0]) * f, a0[1] + (b[1] - a0[1]) * f, a0[2] + (b[2] - a0[2]) * f]; limb(m, e, [e[0] + Math.sin(a + 0.9) * l * 0.45, e[1] + l * 0.35, e[2] + Math.cos(a + 0.9) * l * 0.45], 0.14, 0.04, c, 3); }
  }
  for (const s of of('brush')) {
    const m = get(s), r = makeRng(s.seed); m.jitter = 0.16;
    for (let i = 0; i < 34; i++) { const a = r() * 6.28, q = Math.sqrt(r()) * s.r * 0.62, x = s.x + Math.sin(a) * q, z = s.z + Math.cos(a) * q, g = groundY(x, z), b = r() * 6.28, l = r.range(2.5, 5.5), rise = Math.min(s.h - 0.2, r.range(0.4, 1) * s.h * (1.1 - q / s.r)); const c = r.pick(['#8a6a48', '#6f5a44', '#9c7c54', '#7a6a4a']); const E = [x + Math.sin(b) * l * 0.6, g + rise, z + Math.cos(b) * l * 0.6]; limb(m, [x, g - 0.1, z], E, 0.24, 0.07, c); const M = [(x + E[0]) / 2, g + rise * 0.5, (z + E[2]) / 2]; limb(m, M, [M[0] + Math.sin(b + 1.3) * l * 0.35, M[1] + rise * 0.35, M[2] + Math.cos(b + 1.3) * l * 0.35], 0.12, 0.03, c, 3); }
    for (let i = 0; i < 3; i++) { const a = r() * 6.28; m.at(s.x + Math.sin(a) * 2.5, groundY(s.x, s.z) - 0.1, s.z + Math.cos(a) * 2.5, a).box(1.6, 0.8, 0.8, '#a8a294'); }
  }
  for (const s of of('rock')) {
    const m = get(s), r = makeRng(s.seed); m.jitter = 0.07; const C = ['#a8a69a', '#8f9294', '#b89a7a', '#98907c'];
    m.at(s.x, groundY(s.x, s.z) + s.h * 0.3, s.z, s.rot, r() * 0.3).blob(s.h * 1.25, s.h * 0.72, s.h * 1.05, r.pick(C), { lump: 0.2, lo: 0.5, hi: 1.12 });
    for (let i = 0; i < 6; i++) { const a = s.rot + i * 1.1 + r(), q = s.r * r.range(0.3, 0.72), x = s.x + Math.sin(a) * q, z = s.z + Math.cos(a) * q, k = s.h * r.range(0.2, 0.55); m.at(x, groundY(x, z) + k * 0.35, z, r() * 6).blob(k * 1.25, k * 0.8, k, r.pick(C), { lump: 0.22, lo: 0.5, hi: 1.12 }); }
  }
  for (const s of of('laydown')) {
    const m = get(s), r = makeRng(s.seed); m.jitter = 0.1; const sd = shoreDist(s.x, s.z), t = towardDeep(s.x, s.z), dx = t.x, dz = t.z, back = Math.min(sd + 7, 26), fore = 13, bx = s.x - dx * back, bz = s.z - dz * back;
    const base = [bx, Math.max(landY(bx, bz), 0.2) + 1.1, bz], tx = s.x + dx * fore, tz = s.z + dz * fore, tip = [tx, Math.max(groundY(tx, tz) + 0.8, -s.depth + s.h * 0.35), tz];
    const mid = [s.x, Math.min(-0.5, -s.depth + s.h * 0.75), s.z], wet = '#7d6248'; m.at().tube(base, mid, 1.15, 0.85, 7, '#94785c'); m.tube(mid, tip, 0.85, 0.25, 6, wet);
    for (let i = 0; i < 7; i++) { const a = i * 0.9; m.at().tube([base[0] + dx * 0.4, base[1], base[2] + dz * 0.4], [base[0] - dx * 1.2 + Math.cos(a) * dz * 3, base[1] + Math.sin(a) * 3, base[2] - dz * 1.2 - Math.cos(a) * dx * 3], 0.5, 0.08, 3, '#a4603c', { cap: false }); }
    for (let i = 0; i < 15; i++) { const f = 0.25 + (i / 15) * 0.72, on = f < 0.55 ? 0 : 1, q = on ? (f - 0.55) / 0.45 : f / 0.55, A = on ? mid : base, B = on ? tip : mid, p = [A[0] + (B[0] - A[0]) * q, A[1] + (B[1] - A[1]) * q, A[2] + (B[2] - A[2]) * q], e = i % 2 ? 1 : -1, l = r.range(3.5, 7.5) * (1.15 - f * 0.4), up = r.range(-0.15, 0.75) * l, fw = l * 0.45; let E = [p[0] + (dz * e * l + dx * fw), p[1] + up, p[2] + (-dx * e * l + dz * fw)]; E[1] = Math.max(E[1], groundY(E[0], E[2]) + 0.1); if (E[1] > 3) E[1] = 3 + r(); const c = p[1] > 0 ? '#94785c' : wet; limb(m, p, E, 0.32, 0.08, c); const M = [(p[0] + E[0]) / 2, (p[1] + E[1]) / 2, (p[2] + E[2]) / 2]; limb(m, M, [M[0] + dx * l * 0.4, M[1] + l * 0.3, M[2] + dz * l * 0.4], 0.14, 0.03, c, 3); }
    perches.push({ log: true, base, mid, dx, dz });
  }
  for (const s of of('bed')) { // a colony of swept bream beds
    const m = get(s), r = makeRng(s.seed); m.jitter = 0.05;
    for (let i = 0; i < 6; i++) { const a = i * 1.047 + r() * 0.5, q = i ? s.r * 0.72 : 0, x = s.x + Math.sin(a) * q, z = s.z + Math.cos(a) * q, R = r.range(1.05, 1.45), n = 9, pt = (k, rr, h) => { const t = (k / n) * 6.283, X = x + Math.sin(t) * rr, Z = z + Math.cos(t) * rr; return [X, groundY(X, Z) + h, Z]; };
      m.at(); for (let k = 0; k < n; k++) { m.quad(pt(k, R * 1.5, -0.12), pt(k + 1, R * 1.5, -0.12), pt(k + 1, R, 0.26), pt(k, R, 0.26), '#a98a58'); m.quad(pt(k, R, 0.26), pt(k + 1, R, 0.26), pt(k + 1, R * 0.62, 0.08), pt(k, R * 0.62, 0.08), '#8a6c40'); m.tri(pt(k, R * 0.62, 0.08), pt(k + 1, R * 0.62, 0.08), [x, groundY(x, z) + 0.06, z], '#fff2c8'); } }
  }
  for (const [k, e] of mz) { let x = 0, z = 0; for (const s of e.list) { x += s.x / e.list.length; z += s.z / e.list.length; } let R = 0; for (const s of e.list) R = Math.max(R, Math.hypot(s.x - x, s.z - z) + 14); put(e.m, x, z, R, k[0] === 'x' || ['timber', 'laydown'].includes(SPOTS.find((q) => q.id === k).cover) ? 900 : 190); }

  // ---------------- hydrilla
  const gm = new Mesher(41); gm.jitter = 0.14; // unit-height strand
  for (let i = 0; i < 6; i++) { const y0 = i / 6, y1 = (i + 1) / 6, wob = (q) => [Math.sin(q * 5) * 0.05, q, Math.cos(q * 4) * 0.05], a = wob(y0), b = wob(y1), t = i * 1.3, c = mixc('#3f7a2c', '#a4cc4a', y1), W = 0.62 - y0 * 0.22;
    gm.at().tri([a[0] - 0.05, a[1], a[2]], [a[0] + 0.05, a[1], a[2]], b, '#5f8a34');
    for (const o of [0, 2.09, 4.19]) { const s = Math.sin(t + o), q = Math.cos(t + o); gm.tri([b[0] + q * 0.13, y0 + 0.05, b[2] - s * 0.13], [b[0] - q * 0.13, y0 + 0.05, b[2] + s * 0.13], [b[0] + s * W, y1 + 0.05, b[2] + q * W], c); } }
  // cover is drawn one clump of water at a time, so weeds at the far end of the lake cost nothing
  const clumps = (type) => { const m = new Map(); for (const s of of(type)) { let k = SPOTS[0], bd = 1e9; for (const q of SPOTS) { const d = Math.hypot(q.x - s.x, q.z - s.z) / q.r; if (d < bd) { bd = d; k = q; } } if (!m.has(k)) m.set(k, []); m.get(k).push(s); }
    return [...m.values()].map((list) => { let x = 0, z = 0, r = 0; for (const s of list) { x += s.x / list.length; z += s.z / list.length; } for (const s of list) r = Math.max(r, Math.hypot(s.x - x, s.z - z) + s.r); return { list, x, z, r }; }); };
  for (const G of clumps('grass')) { const gl = []; for (const s of G.list) { const r = makeRng(s.seed); for (let i = 0; i < 46; i++) { const a = r() * 6.28, q = Math.sqrt(r()) * s.r * 0.95, x = s.x + Math.sin(a) * q, z = s.z + Math.cos(a) * q, d = depthAt(x, z); if (d < 1) continue; const h = Math.min(d - 0.15, s.h * r.range(0.5, 1.05) * (1.1 - (q / s.r) * 0.45)); if (h < 0.5) continue; const k = r.range(0.85, 1.6); gl.push({ x, y: -d - 0.1, z, ry: r() * 6.28, sx: k, sy: h, tint: [r.range(0.7, 1.3), r.range(0.85, 1.12), r.range(0.6, 1)] }); } }
  for (const o of instanced(gm.build(), weed, gl, { tint: true })) { group.add(o); zones.push({ o, x: G.x, z: G.z, r: G.r + 130, grass: true }); } }

  // ---------------- lily pads: leaves, stems, blooms
  const pm = new Mesher(42); pm.jitter = 0.1; pm.at().disc(1, 8, '#4f9a3c', { notch: 0.28 }); pm.jitter = 0; pm.disc(0.42, 6, '#8fc850', { y: 0.015, notch: 0.4 });
  const sm = new Mesher(43); sm.at().tube([0, 0, 0], [0, 1, 0], 0.075, 0.05, 3, '#8a7a3c', { cap: false });
  const fm = new Mesher(44); for (let k = 0; k < 7; k++) { const a = (k / 7) * 6.28; fm.at(0, 0, 0, a).tri([-0.14, 0.05, 0.05], [0.14, 0.05, 0.05], [0, 0.42, 0.55], '#fff4f4'); fm.tri([0.14, 0.05, 0.05], [-0.14, 0.05, 0.05], [0, 0.42, 0.55], '#f4b8d0'); } fm.at(0, 0.05, 0).cone(0.2, 0.35, 5, '#ffd23c');
  const pads = [], padG = pm.build(), padM = patchMaterial(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), U);
  for (const V of clumps('pads')) { const pl = [], sl = [], fl = []; for (const s of V.list) { const r = makeRng(s.seed), used = []; for (let i = 0; i < 60; i++) { const a = r() * 6.28, q = Math.sqrt(r()) * s.r * 0.98, x = s.x + Math.sin(a) * q, z = s.z + Math.cos(a) * q, R = r.range(0.75, 1.55), d = depthAt(x, z); if (d < 0.6 || used.some((u) => Math.hypot(u[0] - x, u[1] - z) < (u[2] + R) * 0.78)) continue; used.push([x, z, R]); pl.push({ x, y: 0.05 + r() * 0.02, z, ry: r() * 6.28, rx: r() < 0.12 ? -0.35 : 0, s: R, tint: r.pick([[1, 1, 1], [1.15, 1.05, 0.8], [0.8, 1, 0.9], [1.7, 0.75, 0.5]]) }); sl.push({ x, y: -d, z, rx: r.range(-0.12, 0.12) / Math.max(1, d * 0.4), sx: 1, sy: d }); if (r() < 0.13) fl.push({ x: x + R * 0.8, y: 0.1, z, ry: r() * 6, s: r.range(1.2, 1.8) }); } }
  for (const o of instanced(padG, padM, pl, { tint: true })) { group.add(o); pads.push(o); zones.push({ o, x: V.x, z: V.z, r: V.r + 700 }); } for (const o of instanced(sm.build(), mat, sl)) { group.add(o); zones.push({ o, x: V.x, z: V.z, r: V.r + 60, underOnly: true }); }
  for (const o of instanced(fm.build(), padM, fl)) { group.add(o); pads.push(o); zones.push({ o, x: V.x, z: V.z, r: V.r + 400 }); } }

  // ---------------- the ramp, the stage, the yard
  const T = new Mesher(50), d0 = perches[0], at = d0.w2w; T.jitter = 0.05;
  for (let q = -46; q < 6; q += 4) { const a = at(-12, q), b = at(-26, q), c = at(-26, q + 4), e = at(-12, q + 4), Y = (p) => Math.max(landY(p[0], p[1]), groundY(p[0], p[1])) + 0.16; T.at().quad([a[0], Y(a), a[1]], [b[0], Y(b), b[1]], [c[0], Y(c), c[1]], [e[0], Y(e), e[1]], q % 8 ? '#b4b0a4' : '#a29e94'); T.tri([a[0], Y(a), a[1]], [c[0], Y(c), c[1]], [b[0], Y(b), b[1]], '#8a867c'); }
  const flag = (x, y, z, ry, c, h = 14) => { T.at().tube([x, y, z], [x, y + h, z], 0.16, 0.1, 4, '#e8e4d8'); T.at(x, y + h - 0.3, z, ry); T.tri([0, 0, 0], [0, -2.6, 0], [4.4, -1.1, 0.3], c); T.tri([0, 0, 0], [4.4, -1.1, 0.3], [0, -2.6, 0], c, 0.85); };
  const st = at(23, -36), sy = landY(st[0], st[1]) + 0.2, face = d0.rot, stage = { x: st[0], y: sy + 2.6, z: st[1], heading: face };
  T.at(st[0], sy - 1, st[1], face).push();
  T.at(0, 0, 0).box(26, 3.6, 13, '#8a3428', { top: '#c89a68' }); T.at(0, 3.62, 6.55).box(26, 0.3, 0.3, '#ffd23c'); for (let k = 0; k < 3; k++) T.at(9, 0, 7.3 + k * 1.2).box(5, 2.7 - k * 0.9, 1.2, '#a87c50');
  for (const x of [-12, 12]) { T.at(x, 3.6, -5).box(0.8, 14, 0.8, '#d8d8d0'); T.at(x, 3.6, 5).box(0.8, 12, 0.8, '#d8d8d0'); }
  T.at(0, 3.6, -5.6).box(24, 10, 0.4, '#1c4a94'); for (let k = -5; k <= 5; k++) T.at(k * 2.2, 3.6, -5.3).box(1.05, 10, 0.1, k % 2 ? '#2a62b4' : '#f2e6c4');
  T.at(0, 0, 0); T.quad([-14, 15.6, 7], [14, 15.6, 7], [14, 18.4, -6], [-14, 18.4, -6], RED, 1.05); T.quad([-14, 18.2, -6], [14, 18.2, -6], [14, 15.4, 7], [-14, 15.4, 7], '#7a2420', 0.8); for (let k = 0; k < 14; k++) T.tri([-14 + k * 2, 15.6, 7], [-13 + k * 2, 14, 7.1], [-12 + k * 2, 15.6, 7], k % 2 ? CREAM : '#ffd23c');
  T.at(-6, 3.6, 0).box(4.5, 2.6, 2.2, '#e8e4d4', { top: '#6cb8d8' }); T.at(-6, 6.2, 0).box(0.4, 3, 0.4, '#c0c0c0'); T.at(-6, 8.6, 0.1).box(3.4, 1.6, 0.6, '#1a1a22'); T.at(-6, 8.95, 0.45).box(2.8, 0.9, 0.1, '#ff8a28'); // scale and readout
  T.at(5, 3.6, 1).box(1.8, 3.4, 1.4, '#7a4a2c', { taper: 0.9 }); T.at(-10.5, 3.6, 3).box(2.4, 3.4, 2.2, '#22222a'); T.at(10.5, 3.6, 3).box(2.4, 3.4, 2.2, '#22222a');
  T.pop();
  const sgnAt = (lx, y, lz, w, h, uv) => { const c = Math.cos(face), s = Math.sin(face); signList.push({ x: st[0] + c * lx + s * lz, y: sy - 1 + y, z: st[1] - s * lx + c * lz, ry: face, w, h, uv }); };
  sgnAt(0, 12.3, -4.9, 18, 4, [0, 0.5, 1, 1]); sgnAt(0, 2, 6.6, 9, 3, [0, 0, 0.5, 0.5]);
  { const p = at(-32, -14), y = landY(p[0], p[1]); T.at(p[0], y, p[1], face); for (const x of [-4, 4]) T.at(p[0] + Math.cos(face) * x, y, p[1] - Math.sin(face) * x).box(0.6, 7, 0.6, WOODD); signList.push({ x: p[0] + Math.sin(face) * 0.4, y: y + 5.4, z: p[1] + Math.cos(face) * 0.4, ry: face, w: 9, h: 4.4, uv: [0.5, 0, 1, 0.5] }); T.at(p[0], y + 3, p[1], face).box(9.4, 4.8, 0.4, WOODD); }
  [['#ffd23c', 40, -20], ['#e84a2c', 6, -20], ['#3c8ae0', 41, -44], ['#40b060', -8, -40]].forEach(([c, x, z], i) => { const p = at(x, z); flag(p[0], landY(p[0], p[1]) - 0.3, p[1], face + 0.4 + i * 0.1, c); });
  { const a = at(6, -20), b = at(40, -20), n = 14; for (let k = 0; k < n; k++) { const f = k / n, g = (k + 1) / n, y = (t) => landY(a[0], a[1]) + 12.5 - Math.sin(t * 3.14) * 3, P = (t) => [a[0] + (b[0] - a[0]) * t, y(t), a[1] + (b[1] - a[1]) * t]; const p = P(f), q = P(g), c = ['#e84a2c', '#ffd23c', '#3c8ae0', '#f2e6c4'][k % 4], M = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 1.9, (p[2] + q[2]) / 2]; T.at().tri(p, M, q, c); T.tri(p, q, M, c); } }
  { // old pickup and trailer waiting on the ramp
    const p = at(-19, -34), y = landY(p[0], p[1]) + 0.2, c = '#3f8f8a'; T.at(p[0], y, p[1], face).push(); T.at(0, 1.3, 0).box(6.4, 2.4, 17, c); T.at(0, 3.7, -1.5).box(5.8, 2.4, 5.4, c, { taper: 0.86 }); T.at(0, 3.95, -1.5).box(5.9, 1.5, 4.7, '#bfe4ec', { taper: 0.9, top: c }); T.at(0, 3.72, 4.6).box(5.4, 0.1, 6.6, '#2f4a48'); T.at(0, 1.2, -8.6).box(6.6, 0.8, 0.5, '#e0e0d8'); for (const x of [-2.8, 2.8]) for (const z of [-5.6, 5.4]) T.at(x - 0.5, 1.4, z).tube([0, 0, 0], [1, 0, 0], 1.4, 1.4, 8, '#26262a'); T.at(0, 1.2, 15).box(0.6, 0.5, 14, '#b8b8b0'); for (const x of [-2.6, 2.6]) { T.at(x, 1.3, 17).box(0.5, 0.6, 14, '#b8b8b0'); T.at(x - 0.4, 0.9, 17).tube([0, 0, 0], [0.8, 0, 0], 0.95, 0.95, 7, '#26262a'); } T.pop(); }
  { const p = at(46, -30), y = landY(p[0], p[1]); for (let k = 0; k < 4; k++) T.at(p[0] - Math.sin(face) * k * 2, y + k * 1.2 - 0.5, p[1] - Math.cos(face) * k * 2, face).box(13, 1.6, 2, k % 2 ? '#c8ccc8' : '#a8b0b0'); }

  // ---------------- cabins behind Dock Row and across the water, plus the town water tower
  const cabin = (x, z, ry, wall, roof, s = 1) => { const y = landY(x, z) - 0.6; T.at(x, y, z, ry, 0, 0, s).push(); T.at(0, 0, 0).box(22, 3, 17, '#8a8478'); T.at(0, 3, 0).box(21, 9.5, 16, wall); for (let k = 1; k < 5; k++) T.at(0, 3 + k * 1.9, 0).box(21.3, 0.25, 16.3, mulc(wall, 0.72));
    T.at(0, 0, 0); T.quad([-12.5, 11.6, 11], [12.5, 11.6, 11], [12.5, 19.5, 0], [-12.5, 19.5, 0], roof, 1.1); T.quad([12.5, 11.6, -10], [-12.5, 11.6, -10], [-12.5, 19.5, 0], [12.5, 19.5, 0], roof); T.tri([10.5, 12.5, 8], [10.5, 12.5, -8], [10.5, 19, 0], wall); T.tri([-10.5, 12.5, -8], [-10.5, 12.5, 8], [-10.5, 19, 0], wall); T.quad([12.5, 11.4, 11], [-12.5, 11.4, 11], [-12.5, 19.3, 0], [12.5, 19.3, 0], '#4a3a30', 0.6);
    T.at(0, 2.6, 11.5).box(22, 0.5, 7, WOOD); for (const q of [-10.5, -3.5, 3.5, 10.5]) T.at(q, 0, 14.5).box(0.6, 6, 0.6, CREAM); T.at(0, 5.8, 14.5).box(22, 0.4, 0.4, CREAM); T.at(0, 3, 8.05).box(3.2, 7, 0.3, '#7a2e24'); for (const q of [-6.5, 6.5]) { T.at(q, 5, 8.02).box(4.2, 4.4, 0.2, CREAM); T.at(q, 5.4, 8.15).box(3.4, 3.6, 0.2, '#ffcf6a'); } T.at(-7, 12, -3).box(2.8, 11, 2.8, '#a05a44', { top: '#3a302c' }); T.pop(); };
  const PC = [['#a8683c', '#4c6a5a'], ['#5a8a94', '#8a3a30'], ['#c8a060', '#5a5a64'], ['#8a5038', '#3f6a78']];
  perches.filter((p) => p.w2w).slice(1).forEach((p, i) => { const q = p.w2w(i % 2 ? 6 : -4, -54); cabin(q[0], q[1], p.rot, PC[i][0], PC[i][1], 1); });
  for (const [x, z] of LAKE.look.cabins) { let X = x, Z = z; const t = towardDeep(X, Z); for (let k = 0; k < 60 && shoreDist(X, Z) > -42; k++) { X -= t.x * 5; Z -= t.z * 5; } for (let k = 0; k < 60 && shoreDist(X, Z) < -46; k++) { X += t.x * 5; Z += t.z * 5; } cabin(X, Z, Math.atan2(t.x, t.z), '#b88a54', '#a03c30', 0.9); }
  if (LAKE.look.tower[0] === 'light') { // a white harbor light with a red lantern room and a keeper's shed
    const [, x, z] = LAKE.look.tower, y = landY(x, z), H = 56; T.at(); T.tube([x, y - 1, z], [x, y + 3, z], 9, 8.4, 10, '#a8a294'); T.tube([x, y + 3, z], [x, y + H * 0.42, z], 5.6, 4.7, 10, '#f4f0e4', { cap: false }); T.tube([x, y + H * 0.42, z], [x, y + H * 0.66, z], 4.7, 4.1, 10, RED, { cap: false }); T.tube([x, y + H * 0.66, z], [x, y + H, z], 4.1, 3.4, 10, '#f4f0e4', { cap: false });
    T.tube([x, y + H, z], [x, y + H + 0.8, z], 5.2, 5.2, 10, '#3a302c'); T.tube([x, y + H + 0.8, z], [x, y + H + 5.6, z], 2.7, 2.7, 8, '#ffe9a0', { cap: false }); T.tube([x, y + H + 5.6, z], [x, y + H + 9.4, z], 3.8, 0.3, 8, RED);
    for (let k = 0; k < 8; k++) { const a = k * 0.785; T.tube([x + Math.sin(a) * 4.9, y + H + 0.8, z + Math.cos(a) * 4.9], [x + Math.sin(a) * 4.9, y + H + 3.2, z + Math.cos(a) * 4.9], 0.14, 0.14, 3, '#3a302c'); }
    T.at(x + 13, y - 0.5, z + 3, 0.5).push(); T.at(0, 0, 0).box(9, 7, 7, '#f0eadc'); T.at(0, 0, 0); T.quad([-5.4, 6.6, 4.4], [5.4, 6.6, 4.4], [5.4, 10.6, 0], [-5.4, 10.6, 0], RED, 1.1); T.quad([5.4, 6.6, -4.4], [-5.4, 6.6, -4.4], [-5.4, 10.6, 0], [5.4, 10.6, 0], RED); T.tri([4.5, 7, 3.5], [4.5, 7, -3.5], [4.5, 10.4, 0], '#f0eadc'); T.tri([-4.5, 7, -3.5], [-4.5, 7, 3.5], [-4.5, 10.4, 0], '#f0eadc'); T.pop();
  } else { const [, x, z] = LAKE.look.tower, y = landY(x, z), H = 92; T.at(); for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283; T.tube([x + Math.sin(a) * 15, y - 1, z + Math.cos(a) * 15], [x + Math.sin(a) * 10, y + H, z + Math.cos(a) * 10], 0.9, 0.8, 4, '#cfd8d8', { cap: false }); T.tube([x + Math.sin(a) * 13, y + 40, z + Math.cos(a) * 13], [x + Math.sin(a + 1.05) * 13, y + 40, z + Math.cos(a + 1.05) * 13], 0.4, 0.4, 3, '#b0bcbc', { cap: false }); }
    T.tube([x, y, z], [x, y + H, z], 2, 2, 6, '#cfd8d8', { cap: false }); T.tube([x, y + H - 2, z], [x, y + H + 8, z], 8, 17, 12, '#dfe6e0', { cap: false }); T.tube([x, y + H + 8, z], [x, y + H + 14, z], 17, 17, 12, RED, { cap: false }); T.tube([x, y + H + 14, z], [x, y + H + 22, z], 17, 17, 12, '#f2efe0', { cap: false }); T.tube([x, y + H + 22, z], [x, y + H + 32, z], 17.6, 1.2, 12, '#dfe6e0'); T.tube([x, y + H + 7, z], [x, y + H + 7.8, z], 19, 19, 12, '#a8b4b4'); }
  const yardMesh = new THREE.Mesh(T.build(), mat); yardMesh.matrixAutoUpdate = false; group.add(yardMesh);

  const tex = signs();
  let signMesh = null;
  if (tex) { const p = [], n = [], uv = [], c = []; for (const s of signList) { const cx = Math.cos(s.ry), sx = Math.sin(s.ry), v = (a, b) => { p.push(s.x + cx * a * s.w * 0.5, s.y + b * s.h * 0.5, s.z - sx * a * s.w * 0.5); n.push(sx, 0, cx); uv.push(a < 0 ? s.uv[0] : s.uv[2], b < 0 ? s.uv[1] : s.uv[3]); c.push(1, 1, 1); }; v(-1, -1); v(1, -1); v(1, 1); v(-1, -1); v(1, 1); v(-1, 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); signMesh = new THREE.Mesh(g, patchMaterial(new THREE.MeshLambertMaterial({ map: tex, vertexColors: true }), U)); signMesh.matrixAutoUpdate = false; group.add(signMesh); }

  // ---------------- bottom clutter that follows the lure (pebbles, mussel shells, sprigs), wrapped on a grid
  const CL = 15, CS = 2.6, peb = new Mesher(61); peb.jitter = 0.1; peb.at(0, 0.1, 0).blob(0.42, 0.24, 0.34, '#b8a88c', { lump: 0.25 }); peb.at(0.7, 0.05, 0.3).blob(0.2, 0.14, 0.24, '#8c8474', { lump: 0.2 }); peb.at(-0.4, 0.02, 0.7).blob(0.14, 0.1, 0.18, '#e4d8c0');
  const spr = new Mesher(62); spr.jitter = 0.14; for (let i = 0; i < 9; i++) { const a = i * 2.4, q = 0.12 + (i % 3) * 0.12, h = 0.8 + (i % 4) * 0.32, x = Math.sin(a) * q, z = Math.cos(a) * q; spr.at().tri([x - 0.07, 0, z], [x + 0.07, 0, z + 0.03], [x * 3.2, h, z * 3.2], i % 2 ? '#86b04a' : '#5c8a3a'); }
  const cm = [new THREE.InstancedMesh(peb.build(), mat, CL * CL), new THREE.InstancedMesh(spr.build(), weed, CL * CL)], cell = new Int32Array(CL * CL * 2).fill(99999), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P3 = new THREE.Vector3(), S3 = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  for (const o of cm) { o.frustumCulled = false; o.matrixAutoUpdate = false; group.add(o); }
  const h2 = (a, b) => { const q = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return q - Math.floor(q); };
  const clutter = (fx, fz) => {
    let ch = false; const cx = Math.floor(fx / CS), cz = Math.floor(fz / CS), hf = CL >> 1;
    for (let j = 0; j < CL; j++) for (let i = 0; i < CL; i++) { const k = j * CL + i, gx = cx - hf + ((((i - cx + hf) % CL) + CL) % CL), gz = cz - hf + ((((j - cz + hf) % CL) + CL) % CL); if (cell[k * 2] === gx && cell[k * 2 + 1] === gz) continue; cell[k * 2] = gx; cell[k * 2 + 1] = gz; ch = true;
      const a = h2(gx, gz), b = h2(gx + 31, gz), x = (gx + 0.15 + a * 0.7) * CS, z = (gz + 0.15 + b * 0.7) * CS, g = groundY(x, z), kind = h2(gx, gz + 57); P3.set(x, g - 0.03, z); Q.setFromAxisAngle(Y, a * 40);
      const d = -g, on = d > 0.8 ? 1 : 0, green = clamp(1 - (d - 5) / 16, 0.12, 0.62), s = 0.35 + b * b * 1.05;
      cm[0].setMatrixAt(k, M.compose(P3, Q, S3.setScalar(kind > green ? s * on : 0))); cm[1].setMatrixAt(k, M.compose(P3, Q, S3.setScalar(kind <= green ? s * on : 0))); }
    if (ch) { cm[0].instanceMatrix.needsUpdate = true; cm[1].instanceMatrix.needsUpdate = true; }
  };

  return { mat, zones, pads, perches, stage, yardMesh, signMesh, clutterMeshes: cm, clutter,
    update(cam, under, focus) {
      for (const z of zones) { const d = Math.hypot(cam.x - z.x, cam.z - z.z); z.o.visible = z.underOnly && !under ? false : d < (under ? Math.min(z.r, z.r - 60) : z.grass ? z.r - 60 : z.r); }
      yardMesh.visible = true; if (signMesh) signMesh.visible = !under; cm[0].visible = cm[1].visible = under; if (under) clutter(focus.x, focus.z);
      const py = under ? -0.14 : 0; for (const o of pads) if (o.position.y !== py) { o.position.y = py; o.updateMatrix(); }
    } };
}
