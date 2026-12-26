// The lake as pure math: shared by the visuals, the fish and the map.
// Units: 1 world unit = 1 foot. Water surface is y = 0. +x east, +z south.
import { makeRng, clamp, smoothstep } from '../core/rng.js';

export const LAKE_BOUNDS = { minX: -760, maxX: 760, minZ: -560, maxZ: 560 };

// Water is a smooth union of tapered capsules: [ax, az, bx, bz, radiusA, radiusB]
const WATER = [
  [-260, 40, 260, 0, 215, 235],     // main basin
  [-300, -20, -560, -330, 120, 62], // northwest creek arm
  [250, -60, 520, -350, 125, 55],   // northeast creek arm
  [300, 80, 600, 260, 130, 85],     // southeast bay
  [-250, 120, -470, 340, 110, 88],  // southwest cove
];
// Lumps that pull the bottom up: [x, z, radius, feetRaised, name]
const HUMPS = [
  [30, 40, 85, 17, 'hump'],
  [-120, -150, 80, 9, 'point'],
  [330, 60, 70, 8, 'saddle'],
  [-475, 350, 95, 15, 'cove flat'],
  [-540, -300, 95, 11, 'stump flat'],
  [555, 270, 100, 7, 'grass flat'],
];
const ISLAND = [140, -110, 46];

function capsule(x, z, c) {
  const [ax, az, bx, bz, ra, rb] = c;
  const dx = bx - ax, dz = bz - az;
  const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
  return ra + (rb - ra) * t - Math.hypot(x - ax - dx * t, z - az - dz * t);
}
function smax(a, b, k) { const h = clamp(0.5 + (0.5 * (a - b)) / k, 0, 1); return b + (a - b) * h + k * h * (1 - h); }

/** Approximate signed distance (ft) to the bank. Positive in water, negative on land. */
export function shoreDist(x, z) {
  let d = -1e9;
  for (const c of WATER) d = smax(d, capsule(x, z, c), 60);
  d += 13 * Math.sin(x * 0.021 + 1.3) * Math.cos(z * 0.024) + 6 * Math.sin(x * 0.057 + z * 0.043) + 2.5 * Math.sin(z * 0.13 - x * 0.09);
  const isl = Math.hypot(x - ISLAND[0], (z - ISLAND[1]) * 1.25) - ISLAND[2] - 4 * Math.sin(x * 0.12 + z * 0.1);
  return Math.min(d, isl);
}
/** Bottom elevation: negative under water, positive on land. */
export function groundY(x, z) {
  const d = shoreDist(x, z);
  if (d < 0) {
    const h = -d;
    return 0.6 * (1 - Math.exp(-h / 5)) + h * 0.045 + Math.max(0, h - 60) * 0.13 * (0.75 + 0.35 * Math.sin(x * 0.011) * Math.cos(z * 0.013));
  }
  let depth = 30 * (1 - Math.exp(-d / 88)) + 0.8 * smoothstep(0, 6, d);
  for (const [hx, hz, r, up] of HUMPS) depth -= up * Math.exp(-((x - hx) ** 2 + (z - hz) ** 2) / (r * r)) * smoothstep(10, 90, d);
  // old river channel winding through the main basin
  const ch = Math.abs(z - (55 + 60 * Math.sin(x * 0.009))) / 34;
  depth += 8 * Math.exp(-ch * ch) * smoothstep(60, 150, d);
  depth += 0.35 * Math.sin(x * 0.16) * Math.sin(z * 0.14) * smoothstep(4, 30, d);
  return -Math.max(0.15 * smoothstep(0, 2, d), depth);
}
export const depthAt = (x, z) => Math.max(0, -groundY(x, z));
export const isWater = (x, z) => shoreDist(x, z) > 0;

/** Spiral out from (x,z) to the nearest water within `tol` of the target depth. */
export function findDepthNear(x, z, target, tol = 0.8, maxR = 260) {
  for (let r = 0; r < maxR; r += 4) {
    const n = Math.max(1, Math.ceil(r / 3));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (isWater(px, pz) && Math.abs(depthAt(px, pz) - target) < tol) return { x: px, z: pz };
    }
  }
  return { x, z };
}
/** Unit vector pointing toward deeper water. */
export function towardDeep(x, z) {
  const e = 6, gx = shoreDist(x + e, z) - shoreDist(x - e, z), gz = shoreDist(x, z + e) - shoreDist(x, z - e);
  const l = Math.hypot(gx, gz) || 1;
  return { x: gx / l, z: gz / l };
}

// Named water. `cover` drives which species live there; `hint` feeds the map and Hank's tips.
export const SPOTS = [
  { id: 'ramp', name: 'Pinhook Ramp', x: -40, z: 205, r: 60, cover: 'dock', hint: 'Launch and weigh-in. Bream hang under the courtesy dock.' },
  { id: 'dockrow', name: 'Dock Row', x: 330, z: 190, r: 120, cover: 'dock', hint: 'Skip a jig in the shade. Crappie stack on the deep posts.' },
  { id: 'lilypad', name: 'Lily Pad Cove', x: -470, z: 345, r: 105, cover: 'pads', hint: 'Shallow and nasty. Topwater early, then a worm in the holes.' },
  { id: 'stumps', name: 'Stump Flat', x: -540, z: -300, r: 110, cover: 'stumps', hint: 'Bump a squarebill off the wood.' },
  { id: 'timber', name: 'Drowned Timber', x: 500, z: -320, r: 110, cover: 'timber', hint: 'Standing brush. Slab crappie at 8 to 12 feet.' },
  { id: 'rocky', name: 'Rocky Point', x: -120, z: -165, r: 95, cover: 'rock', hint: 'Smallmouth and spots cruise the rocks. Jerkbait or football jig.' },
  { id: 'hump', name: 'The Hump', x: 30, z: 40, r: 95, cover: 'rock', hint: 'Offshore school. Crank it deep or drag a jig.' },
  { id: 'grass', name: 'Hydrilla Line', x: 560, z: 280, r: 120, cover: 'grass', hint: 'Rip a lipless out of the grass and hold on.' },
  { id: 'island', name: 'Heron Island', x: 140, z: -110, r: 95, cover: 'laydown', hint: 'Laydowns all around. Bluegill beds on the south side.' },
  { id: 'channel', name: 'Old River Channel', x: -200, z: 10, r: 110, cover: 'open', hint: 'Deep and open. Suspended fish chase shad.' },
];

// Physical cover. Every entry: {id,type,x,z,r,depth,rot,seed,h}
//  r = radius of influence (ft), h = height above bottom (ft)
export const STRUCTURES = buildStructures();
function buildStructures() {
  const rng = makeRng(1995), out = [];
  const add = (type, x, z, r, h, rot) => out.push({ id: out.length, type, x, z, r, h, rot: rot ?? rng() * Math.PI * 2, depth: depthAt(x, z), seed: Math.floor(rng() * 1e6) });
  const scatter = (type, s, n, dMin, dMax, r, h) => {
    for (let i = 0, tries = 0; i < n && tries < 4000; tries++) {
      const a = rng() * 6.283, q = Math.sqrt(rng()) * s.r, x = s.x + Math.cos(a) * q, z = s.z + Math.sin(a) * q, d = depthAt(x, z);
      if (!isWater(x, z) || d < dMin || d > dMax) continue;
      if (out.some((o) => o.type !== 'grass' && o.type !== 'pads' && Math.hypot(o.x - x, o.z - z) < (o.r + r) * 0.55)) continue;
      add(type, x, z, r * rng.range(0.8, 1.2), Math.min(h * rng.range(0.7, 1.2), type === 'timber' ? d + 4 : Math.max(0.6, d - 0.3))); i++;
    }
  };
  const spot = Object.fromEntries(SPOTS.map((s) => [s.id, s]));
  // Docks run from the bank toward deep water; rot points along the dock (atan2(dx,dz)).
  const dock = (x, z) => { const p = findDepthNear(x, z, 5, 0.8, 300); const d = towardDeep(p.x, p.z); add('dock', p.x, p.z, 16, 7, Math.atan2(d.x, d.z)); };
  dock(-40, 235);
  for (const [x, z] of [[235, 250], [300, 262], [365, 275], [430, 330]]) dock(x, z);
  scatter('pads', spot.lilypad, 26, 1.2, 5, 15, 5);
  scatter('stump', spot.stumps, 26, 2, 8, 5, 2.5);
  scatter('timber', spot.timber, 16, 5, 16, 8, 14);
  scatter('brush', spot.timber, 8, 7, 14, 9, 5);
  scatter('rock', spot.rocky, 26, 4, 20, 7, 3);
  scatter('rock', spot.hump, 16, 9, 20, 8, 3);
  scatter('brush', spot.hump, 3, 12, 20, 9, 5);
  scatter('grass', spot.grass, 40, 3, 11, 13, 6);
  scatter('laydown', spot.island, 8, 2.5, 9, 14, 4);
  scatter('bed', spot.island, 9, 2, 5, 4, 0.3);
  scatter('brush', spot.dockrow, 4, 8, 15, 8, 5);
  for (const [x, z] of [[-420, 180], [-150, 230], [-380, -170], [420, -190], [420, 60], [60, -230]]) {
    const p = findDepthNear(x, z, 4, 0.8, 200); const d = towardDeep(p.x, p.z); add('laydown', p.x, p.z, 14, 4, Math.atan2(d.x, d.z));
  }
  return out;
}
export function structuresNear(x, z, radius) { return STRUCTURES.filter((s) => Math.hypot(s.x - x, s.z - z) < radius + s.r); }
export function spotAt(x, z) {
  let best = null, bd = 1e9;
  for (const s of SPOTS) { const d = Math.hypot(s.x - x, s.z - z) / s.r; if (d < bd) { bd = d; best = s; } }
  return bd < 1.35 ? best : null;
}
// Boat spawn just off the ramp dock, nose toward the main lake.
export const SPAWN = (() => { const p = findDepthNear(-40, 175, 9, 1.5); const d = towardDeep(p.x, p.z); return { x: p.x + d.x * 20, z: p.z + d.z * 20, heading: Math.atan2(d.x, d.z) }; })();
