import * as THREE from 'three';
import { LAKE, groundY, shoreDist, SPOTS, STRUCTURES, perLake } from '../sim/lake.js';
import { smoothstep, clamp } from '../core/rng.js';
import { Mesher, mixc, mulc } from './util.js';

export const AREA = { x0: -870, x1: 870, z0: -670, z1: 670 };
const docks = perLake(({ STRUCTURES }) => STRUCTURES.filter((s) => s.type === 'dock'));
const wob = (x, z) => 0.5 + 0.25 * Math.sin(x * 0.031 + 2 * Math.sin(z * 0.017)) + 0.25 * Math.sin(z * 0.037 + x * 0.013 + 1.7);

/** Visual land height: groundY plus an eroded clay cut-bank (land only; the lake bottom is exactly groundY). */
export function landY(x, z) {
  const g = groundY(x, z); if (g <= 0) return g;
  const h = -shoreDist(x, z); if (h < 1) return g;
  let clear = 1; for (const d of docks()) clear = Math.min(clear, smoothstep(26, 62, Math.hypot(d.x - Math.sin(d.rot) * 26 - x, d.z - Math.cos(d.rot) * 26 - z)));
  clear *= 1 - clamp(LAKE.marsh(x, z), 0, 1); // no cut-banks in a marsh
  return g + smoothstep(1, 7.5, h) * (1.1 + 4.2 * smoothstep(0.42, 0.85, wob(x, z))) * clear + smoothstep(40, 170, h) * 9 * wob(z * 0.6, x * 0.6) * (1 - clamp(LAKE.marsh(x, z), 0, 1));
}

/** RGBA16F over AREA: groundY, shoreDist, treetop height, cover shade. */
export function bakeLake(trees) {
  const W = 348, H = 268, sx = (AREA.x1 - AREA.x0) / W, sz = (AREA.z1 - AREA.z0) / H, f = new Float32Array(W * H * 4);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = AREA.x0 + (i + 0.5) * sx, z = AREA.z0 + (j + 0.5) * sz, k = (j * W + i) * 4; f[k] = groundY(x, z); f[k + 1] = shoreDist(x, z); f[k + 2] = Math.max(0, landY(x, z)); }
  const splat = (x, z, r, fn) => { const ci = (x - AREA.x0) / sx, cj = (z - AREA.z0) / sz, R = r / sx; for (let j = Math.max(0, Math.floor(cj - R)); j <= Math.min(H - 1, cj + R); j++) for (let i = Math.max(0, Math.floor(ci - R)); i <= Math.min(W - 1, ci + R); i++) { const q = Math.hypot(i + 0.5 - ci, j + 0.5 - cj) / R; if (q < 1) fn((j * W + i) * 4, q); } };
  for (const t of trees) splat(t.x, t.z, t.crown ?? 11, (k, q) => { f[k + 2] = Math.max(f[k + 2], t.y + t.h * (1 - q * q * 0.6)); });
  for (const s of STRUCTURES) {
    if (s.type === 'dock') for (let q = -14; q <= 14; q += 3) splat(s.x + Math.sin(s.rot) * q, s.z + Math.cos(s.rot) * q, 10, (k, d) => { f[k + 3] = Math.max(f[k + 3], 1 - d * d); });
    if (s.type === 'pads') splat(s.x, s.z, s.r, (k, d) => { f[k + 3] = Math.max(f[k + 3], 0.45 * (1 - d * d)); });
  }
  const half = new Uint16Array(f.length); for (let i = 0; i < f.length; i++) half[i] = THREE.DataUtils.toHalfFloat(f[i]);
  const t = new THREE.DataTexture(half, W, H, THREE.RGBAFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return { texture: t, box: new THREE.Vector4(AREA.x0, AREA.z0, 1 / (AREA.x1 - AREA.x0), 1 / (AREA.z1 - AREA.z0)) };
}

/** 0..1: how much this point belongs to a spot with one of these kinds of cover */
const near = (covers, x, z) => { let k = 0; for (const s of SPOTS) if (covers.includes(s.cover)) k = Math.max(k, 1 - smoothstep(0.75, 1.35, Math.hypot(x - s.x, z - s.z) / s.r)); return k; };
const ROCK = ['rock'], GRASS = ['grass'], MUCK = ['pads', 'stumps', 'timber'];
function shade(x, y, z, slope, r) {
  const { bed, bank, turf } = LAKE.look;
  const d = shoreDist(x, z), n = wob(x * 1.7 + 31, z * 1.7);
  if (d > 0 || y < 0) {
    let c = mixc(bed[0], bed[1], smoothstep(1, 12, d));
    c = mixc(c, bed[2], smoothstep(9, 20, -y)); c = mixc(c, bed[3], smoothstep(22, 34, -y));
    c = mixc(c, '#a3a08e', 0.8 * near(ROCK, x, z)); c = mixc(c, '#8f9a54', 0.7 * near(GRASS, x, z)); c = mixc(c, '#8c7a50', 0.6 * near(MUCK, x, z));
    return mulc(c, 0.86 + 0.28 * r());
  }
  const h = -d + (n - 0.5) * 9;
  let c = mixc(bank[0], bank[1], r() * 0.8);
  if (n > 0.72) c = mixc(c, bank[2], 0.8); // sandy pockets
  if (h > 7.5 && slope > 0.86) c = mixc(turf[0], turf[1], r());
  if (h > 24) c = mixc(turf[2], turf[3], clamp((h - 24) / 26 + (r() - 0.5) * 0.5, 0, 1));
  if (h > 55) c = mixc(turf[4], turf[5], r() * 0.8);
  if (h > 2) { const m = LAKE.marsh(x, z); if (m > 0) c = mixc(c, mixc('#a89448', '#c4a858', r()), Math.min(1, m) * 0.9); } // cured marsh grass
  return mulc(c, 0.9 + 0.2 * r());
}

export function buildTerrain(mat, group) {
  const S = 10, NX = 174, NZ = 134, CX = 4, CZ = 3, vx = new Float32Array((NX + 1) * (NZ + 1) * 3);
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
    let x = AREA.x0 + i * S, z = AREA.z0 + j * S; const d = shoreDist(x, z);
    if (Math.abs(d) < 5) { // snap to the shoreline so the bank is a clean chiselled edge
      const gx = shoreDist(x + 1, z) - shoreDist(x - 1, z), gz = shoreDist(x, z + 1) - shoreDist(x, z - 1), l = gx * gx + gz * gz + 1e-6;
      const k = clamp((-2 * d) / l, -5 / Math.sqrt(l), 5 / Math.sqrt(l)); x += gx * k; z += gz * k;
    }
    const k = (j * (NX + 1) + i) * 3; vx[k] = x; vx[k + 1] = landY(x, z); vx[k + 2] = z;
  }
  const at = (i, j) => { const k = (j * (NX + 1) + i) * 3; return [vx[k], vx[k + 1], vx[k + 2]]; };
  for (let cz = 0; cz < CZ; cz++) for (let cx = 0; cx < CX; cx++) {
    const m = new Mesher(cx * 13 + cz * 7 + 3); m.jitter = 0;
    const face = (a, b, c) => {
      const x = (a[0] + b[0] + c[0]) / 3, y = (a[1] + b[1] + c[1]) / 3, z = (a[2] + b[2] + c[2]) / 3;
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2], nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      m.tri(a, b, c, shade(x, y, z, ny / (Math.hypot(nx, ny, nz) || 1), m.rng));
    };
    for (let j = Math.floor((cz * NZ) / CZ); j < Math.floor(((cz + 1) * NZ) / CZ); j++) for (let i = Math.floor((cx * NX) / CX); i < Math.floor(((cx + 1) * NX) / CX); i++) {
      const a = at(i, j), b = at(i, j + 1), c = at(i + 1, j + 1), d = at(i + 1, j);
      if ((i + j) & 1) { face(a, b, c); face(a, c, d); } else { face(a, b, d); face(b, c, d); }
    }
    const mesh = new THREE.Mesh(m.build(), mat); mesh.matrixAutoUpdate = false; group.add(mesh);
  }
}
