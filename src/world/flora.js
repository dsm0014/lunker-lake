// Forest, cypress, cattails, bank brush. Placement is seeded so the reflection bake matches the trees.
import * as THREE from 'three';
import { LAKE, shoreDist, depthAt, SPOTS, perLake } from '../sim/lake.js';
import { makeRng } from '../core/rng.js';
import { Mesher, instanced } from './util.js';
import { patchMaterial } from './shared.js';
import { landY, AREA } from './terrain.js';

const docks = perLake(({ STRUCTURES }) => STRUCTURES.filter((s) => s.type === 'dock'));
/** open yards behind the docks and around the ramp */
const yard = (x, z) => docks().some((d, i) => Math.hypot(d.x - Math.sin(d.rot) * 34 - x, d.z - Math.cos(d.rot) * 34 - z) < (i ? 40 : 78));

export function placeTrees() {
  const north = LAKE.look.forest === 'north', [kind, tx, tz] = LAKE.look.tower, lit = (x, z) => kind === 'light' && Math.hypot(x - tx, z - tz) < 30; // nobody lets trees grow in front of a light
  const r = makeRng(8086), out = { pine: [], pineFar: [], oak: [], cypress: [] };
  const grid = new Map(), ok = (x, z, gap) => { const a = Math.floor(x / 12), b = Math.floor(z / 12); for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) for (const q of grid.get(i * 999 + j) ?? []) if (Math.hypot(q[0] - x, q[1] - z) < gap) return false; const k = a * 999 + b; (grid.get(k) ?? grid.set(k, []).get(k)).push([x, z]); return true; };
  const FALL = north ? [[2.3, 0.95, 0.3], [2.5, 0.6, 0.25], [2.1, 1.15, 0.3], [2.0, 0.45, 0.3], [1.7, 1.1, 0.5], [1.5, 0.85, 0.5]]
    : [[1.9, 0.62, 0.25], [2.1, 1.05, 0.3], [1.55, 0.42, 0.28], [1, 1, 1], [1, 1, 1], [1.25, 1.1, 0.7], [0.85, 1.05, 0.9]];
  for (let i = 0; i < 26000; i++) {
    const x = r.range(AREA.x0 + 12, AREA.x1 - 12), z = r.range(AREA.z0 + 12, AREA.z1 - 12), h = -shoreDist(x, z); if (h < 9 || h > 210) continue;
    if (yard(x, z) || LAKE.marsh(x, z) > 0.3 || lit(x, z)) continue;
    const front = h < 46; if (!front && r() > 0.42) continue;
    if (!ok(x, z, front ? 10 : 11)) continue;
    const y = landY(x, z) - 0.4, k = r(), oakish = Math.sin(x * 0.012 + 2) * Math.cos(z * 0.014) > 0.1 ? (north ? 0.9 : 0.46) : north ? 0.6 : 0.16;
    if (k < oakish && out.oak.length < (north ? 620 : 420)) { const s = r.range(0.62, 1.15) * (h < 18 ? 0.8 : 1); out.oak.push({ x, y, z, ry: r() * 6.28, s, sy: r.range(0.9, 1.15), sx: 1, tint: r.pick(FALL), h: 36 * s, crown: 16 }); }
    else if (front) { if (out.pine.length < 520) { const s = r.range(0.62, 1.12); out.pine.push({ x, y, z, ry: r() * 6.28, s, sx: r.range(0.85, 1.15), tint: [r.range(0.8, 1.15), r.range(0.88, 1.1), r.range(0.8, 1.1)], h: 58 * s, crown: 15 }); } }
    else if (out.pineFar.length < 800) { const s = r.range(0.8, 1.25); out.pineFar.push({ x, y, z, ry: r() * 6.28, s, tint: [r.range(0.75, 1.1), r.range(0.82, 1.05), r.range(0.8, 1.1)], h: 53 * s, crown: 17 }); }
  }
  for (const [id, n] of LAKE.look.cypress) for (let i = 0, g = 0, s = SPOTS.find((q) => q.id === id); i < n && g < 4000; g++) { const a = r() * 6.28, q = r.range(0.4, 1.35) * s.r, x = s.x + Math.sin(a) * q, z = s.z + Math.cos(a) * q, d = shoreDist(x, z); if (d < 1 || d > 13 || !ok(x, z, 11)) continue; const k = r.range(0.6, 1.1); out.cypress.push({ x, y: -depthAt(x, z) - 0.2, z, ry: r() * 6.28, s: k, tint: r.pick([[1, 1, 1], [1.5, 0.85, 0.5], [1.15, 1, 0.8]]), h: 40 * k, crown: 9 }); i++; }
  return out;
}

/** Northern conifer: a stack of drooping skirts. Same footprint as the pines so placement and reflections still match. */
function spruceGeo(far) {
  const m = new Mesher(far ? 18 : 17); m.jitter = 0.09; const n = far ? 4 : 6, H = 56, C = ['#2c5a44', '#245040', '#346848'];
  m.at().tube([0, 0, 0], [0, 12, 0], 0.9, 0.7, far ? 3 : 5, '#6a5548', { cap: false });
  for (let i = 0; i < n; i++) { const t = i / n, y = 5 + t * 44, w = 9.4 * (1 - t) + 1.8; m.at(0, y, 0, i * 1.1).cone(w, Math.min(H - y, 17 - t * 5), far ? 6 : 8, C[i % 3]); }
  return m.build();
}
/** Birch and maple: pale trunk, light round crown, tinted per tree. */
function birchGeo() {
  const m = new Mesher(19); m.jitter = 0.1; const B = '#e8e2d4';
  m.at().tube([0, 0, 0], [0.8, 18, 0.3], 0.75, 0.5, 5, B, { cap: false }); m.tube([0.8, 18, 0.3], [0.2, 32, 0], 0.5, 0.15, 4, B, { cap: false }); m.tube([0.5, 12, 0], [5, 22, 2], 0.35, 0.15, 3, '#c8c0b0', { cap: false }); m.tube([0.5, 10, 0], [-4.4, 20, -2.4], 0.35, 0.15, 3, '#c8c0b0', { cap: false });
  for (let i = 0; i < 4; i++) m.at(0.12 * i, 3 + i * 3.4, 0, i * 2).box(1.45, 0.4, 1.45, '#4a443c');
  const G = ['#8c9a44', '#7c8a3c', '#a0a450']; [[0.4, 25, 0, 7.6, 8], [5, 21, 2.4, 5.6, 5.4], [-4.6, 20.5, -2.6, 5.6, 5.4], [0.4, 32, 0.6, 5, 5.2]].forEach(([x, y, z, w, h], i) => m.at(x, y, z, i).blob(w, h, w * 0.95, G[i % 3], { lump: 0.24, lo: 0.42, hi: 1.22 }));
  return m.build();
}
const NEEDLE = ['#2f7a3c', '#256a3a', '#3b8a3e'], BARK = '#8a5a44';
function pineGeo() { // loblolly: long bare trunk, ragged tufted crown
  const m = new Mesher(11); m.jitter = 0.09; const r = m.rng;
  m.at().tube([0, 0, 0], [0.5, 30, 0.3], 1.05, 0.65, 5, BARK, { cap: false }); m.tube([0.5, 30, 0.3], [0.2, 52, 0], 0.65, 0.2, 4, '#9a6444', { cap: false });
  for (let i = 0; i < 6; i++) { const y = 29 + i * 5, a = i * 2.4, q = 5.4 - i * 0.75; m.at(Math.sin(a) * q * 0.6, y, Math.cos(a) * q * 0.6, a).blob(6.4 - i * 0.5, 3.9 - i * 0.12, 5.6 - i * 0.4, NEEDLE[i % 3], { lump: 0.34, lo: 0.34, hi: 1.3 }); }
  m.at(0.2, 57, 0).blob(2.7, 4, 2.7, NEEDLE[2], { lump: 0.25, lo: 0.5, hi: 1.25 });
  m.at().tube([0.3, 19, 0], [4.5, 21.5, 1.5], 0.25, 0.08, 3, BARK, { cap: false });
  return m.build();
}
function pineFarGeo() {
  const m = new Mesher(12); m.jitter = 0.1;
  m.at().tube([0, 0, 0], [0, 26, 0], 0.9, 0.6, 3, BARK, { cap: false });
  m.at(0.6, 30, 0).blob(7.4, 4.2, 6.4, NEEDLE[1], { lump: 0.36, lo: 0.32, hi: 1.2 }); m.at(-1.2, 38, 0.6, 1).blob(5.8, 4.4, 6.2, NEEDLE[0], { lump: 0.36, lo: 0.36, hi: 1.25 }); m.at(0.6, 46.5, -0.4, 2).blob(3.7, 5.6, 3.7, NEEDLE[2], { lump: 0.3, lo: 0.4, hi: 1.3 });
  return m.build();
}
function oakGeo() {
  const m = new Mesher(13); m.jitter = 0.1;
  m.at().tube([0, 0, 0], [0.4, 15, 0], 1.2, 0.7, 5, '#6a5548', { cap: false }); m.tube([0.4, 11, 0], [6, 19, 2], 0.5, 0.25, 3, '#6a5548', { cap: false }); m.tube([0.4, 10, 0], [-5, 18, -3], 0.5, 0.25, 3, '#6a5548', { cap: false });
  const G = ['#5f9a38', '#4e8a34', '#73a83c'];
  [[0, 25, 0, 10, 9], [7, 21, 3, 7.5, 6.5], [-6.5, 20, -3, 7.5, 6.5], [1, 19, -7, 6.5, 5.5], [-1, 32, 1, 6.5, 5]].forEach(([x, y, z, w, h], i) => m.at(x, y, z, i).blob(w, h, w * 0.95, G[i % 3], { lump: 0.2, lo: 0.42, hi: 1.22 }));
  return m.build();
}
function cypressGeo() {
  const m = new Mesher(14); m.jitter = 0.08; const B = '#8d7f74';
  m.at(); for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; m.tube([Math.sin(a) * 2.6, 0, Math.cos(a) * 2.6], [Math.sin(a) * 0.5, 11, Math.cos(a) * 0.5], 0.9, 0.35, 3, B, { cap: false }); }
  m.tube([0, 5, 0], [0.3, 34, 0], 1.15, 0.3, 6, B, { cap: false });
  [[0, 21, 7.5], [1.5, 26, 6.2], [-1, 31, 4.8], [0.2, 36, 3.2]].forEach(([x, y, w], i) => m.at(x, y, i % 2, i * 1.7).blob(w, 2.4, w * 0.85, ['#6d9a4a', '#5d8a44'][i % 2], { lump: 0.32, lo: 0.45, hi: 1.2, flat: true }));
  for (let i = 0; i < 9; i++) { const a = i * 0.7, q = 4.5 + (i % 3) * 1.2; m.at().tube([Math.sin(a) * q, 17.5 + (i % 4) * 2, Math.cos(a) * q], [Math.sin(a) * q * 1.04, 13 + (i % 3) * 2, Math.cos(a) * q * 1.04], 0.45, 0, 3, '#a9b0a0', { cap: false }); } // spanish moss
  for (let i = 0; i < 5; i++) { const a = i * 1.3 + 0.4, q = 4 + (i % 2) * 1.6; m.at(Math.sin(a) * q, 0, Math.cos(a) * q).cone(0.6, 4.6 + (i % 3) * 0.7, 4, B); }
  return m.build();
}
function cattailGeo() {
  const m = new Mesher(15); m.jitter = 0.12; const r = m.rng;
  for (let i = 0; i < 13; i++) { const a = r() * 6.28, q = r() * 1.7, x = Math.sin(a) * q, z = Math.cos(a) * q, h = 4.2 + r() * 3.4, l = (r() - 0.5) * 1.6, b = r() * 6.28, w = 0.17; const c = ['#7fae3a', '#94b848', '#b8a850'][i % 3];
    m.at().tri([x - Math.cos(b) * w, 0, z + Math.sin(b) * w], [x + Math.cos(b) * w, 0, z - Math.sin(b) * w], [x + l, h, z + l * 0.5], c); m.tri([x + Math.cos(b) * w, 0, z - Math.sin(b) * w], [x - Math.cos(b) * w, 0, z + Math.sin(b) * w], [x + l, h, z + l * 0.5], c, 0.8);
    if (i % 4 === 0) { m.tube([x, 0, z], [x, 6.6 + r(), z], 0.06, 0.04, 3, '#9aa850', { cap: false }); m.tube([x, 5.6, z], [x, 7, z], 0.2, 0.18, 4, '#6a3a20'); } }
  return m.build();
}
function bushGeo() { const m = new Mesher(16); m.jitter = 0.1; m.at(0, 1.4, 0).blob(3.4, 2.4, 3, '#4f8a34', { lump: 0.25, lo: 0.4, hi: 1.2, flat: true }); m.at(2.4, 1, 1).blob(2, 1.6, 2, '#6a9a3a', { lump: 0.25, lo: 0.4, hi: 1.2, flat: true }); return m.build(); }

export function buildFlora(U, trees, group) {
  const mat = patchMaterial(new THREE.MeshLambertMaterial({ vertexColors: true }), U, { sway: 0.35, swayTop: 40 });
  const reed = patchMaterial(new THREE.MeshLambertMaterial({ vertexColors: true }), U, { sway: 0.32, swayTop: 6 });
  const all = [], add = (g, m, l, cell) => { for (const o of instanced(g, m, l, { cell, tint: true })) { group.add(o); all.push(o); } };
  // shuffled lists let quality('low') simply trim counts
  const north = LAKE.look.forest === 'north', birch = north ? trees.oak.filter((_, i) => i % 2) : [], oak = north ? trees.oak.filter((_, i) => !(i % 2)) : trees.oak;
  add(north ? spruceGeo(false) : pineGeo(), mat, trees.pine, 450); add(north ? spruceGeo(true) : pineFarGeo(), mat, trees.pineFar, 580); add(oakGeo(), mat, oak, 580); if (birch.length) add(birchGeo(), mat, birch, 580); if (trees.cypress.length) add(cypressGeo(), mat, trees.cypress, 700);
  const r = makeRng(555), tails = [], bush = [], { reeds, reedMax } = LAKE.look;
  for (let i = 0; i < 30000 && (tails.length < reedMax || bush.length < 300); i++) {
    const x = r.range(-760, 760), z = r.range(-560, 560), d = shoreDist(x, z);
    const reedy = Math.sin(x * 0.03 + 1) * Math.sin(z * 0.034) > 0.05 || reeds.some(([a, b, R]) => Math.hypot(x - a, z - b) < R), wet = LAKE.marsh(x, z) > 0.5;
    if (d > (wet ? -16 : -1.5) && d < (wet ? 7 : 4.5) && reedy && tails.length < reedMax && !docks().some((q) => Math.hypot(q.x - x, q.z - z) < 26)) tails.push({ x, y: d > 0 ? -depthAt(x, z) - 0.1 : landY(x, z) - 0.1, z, ry: r() * 6.28, s: r.range(0.8, 1.3), tint: [r.range(0.85, 1.2), r.range(0.9, 1.1), 0.9] });
    else if (d < -8 && d > -26 && bush.length < 300 && !wet && !yard(x, z)) bush.push({ x, y: landY(x, z) - 0.3, z, ry: r() * 6.28, s: r.range(0.6, 1.35), tint: r.pick([[1, 1, 1], [1.4, 1, 0.6], [0.8, 1, 0.9], [1.7, 0.7, 0.5]]) });
  }
  // a marsh is mostly cattails: fill its reed beds properly, thickest at the water's edge
  if (tails.length < reedMax && reedMax > 420) for (let i = 0; i < 40000 && tails.length < reedMax; i++) {
    const [a, b, R] = reeds[i % reeds.length], x = a + r.range(-R, R), z = b + r.range(-R, R), d = shoreDist(x, z);
    if (LAKE.marsh(x, z) < 0.5 || d < -34 || d > 7 || (d < -12 && r() > 0.35)) continue;
    tails.push({ x, y: d > 0 ? -depthAt(x, z) - 0.1 : landY(x, z) - 0.1, z, ry: r() * 6.28, s: r.range(0.8, 1.35), tint: [r.range(1.1, 1.5), r.range(0.95, 1.1), 0.75] });
  }
  add(cattailGeo(), reed, tails, 800); add(bushGeo(), mat, bush, 800);
  return { list: all, tails };
}
