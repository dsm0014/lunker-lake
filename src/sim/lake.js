// The lake as pure math: shared by the visuals, the fish and the map. The waters themselves are data in lakes.js.
// Units: 1 world unit = 1 foot. Water surface is y = 0. +x east, +z south.
//
// One lake is current at a time. Everything exported with `let` is a live binding that setLake() repoints, so callers
// just import what they need. Never copy these into module-level constants: wrap derived tables in perLake() instead.
import { makeRng, clamp, smoothstep } from '../core/rng.js';
import { LAKE_DEFS } from './lakes.js';

export const LAKE_BOUNDS = { minX: -760, maxX: 760, minZ: -560, maxZ: 560 };

function capsule(x, z, c) {
  const [ax, az, bx, bz, ra, rb] = c;
  const dx = bx - ax, dz = bz - az;
  const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
  return ra + (rb - ra) * t - Math.hypot(x - ax - dx * t, z - az - dz * t);
}
function smax(a, b, k) { const h = clamp(0.5 + (0.5 * (a - b)) / k, 0, 1); return b + (a - b) * h + k * h * (1 - h); }

function makeLake(def) {
  const marsh = def.marsh || (() => 0), [bowlD, bowlR] = def.bowl;
  /** Approximate signed distance (ft) to the bank. Positive in water, negative on land. */
  function shoreDist(x, z) {
    let d = -1e9;
    for (const c of def.water) d = smax(d, capsule(x, z, c), 60);
    d += 13 * Math.sin(x * 0.021 + 1.3) * Math.cos(z * 0.024) + 6 * Math.sin(x * 0.057 + z * 0.043) + 2.5 * Math.sin(z * 0.13 - x * 0.09);
    for (const [ix, iz, r] of def.islands) d = Math.min(d, Math.hypot(x - ix, (z - iz) * 1.25) - r - 4 * Math.sin(x * 0.12 + z * 0.1));
    return d;
  }
  /** Bottom elevation: negative under water, positive on land. */
  function groundY(x, z) {
    const d = shoreDist(x, z);
    if (d < 0) {
      const h = -d, wet = 1 - 0.85 * clamp(marsh(x, z), 0, 1);
      return 0.6 * (1 - Math.exp(-h / 5)) + h * 0.045 * wet + Math.max(0, h - 60) * 0.13 * def.hills * wet * (0.75 + 0.35 * Math.sin(x * 0.011) * Math.cos(z * 0.013));
    }
    let depth = bowlD * (1 - Math.exp(-d / bowlR)) + 0.8 * smoothstep(0, 6, d);
    for (const [hx, hz, r, up] of def.humps) depth -= up * Math.exp(-((x - hx) ** 2 + (z - hz) ** 2) / (r * r)) * smoothstep(10, 90, d);
    depth += def.channel(x, z, d);
    depth += 0.35 * Math.sin(x * 0.16) * Math.sin(z * 0.14) * smoothstep(4, 30, d);
    return -Math.max(0.15 * smoothstep(0, 2, d), depth);
  }
  const depthAt = (x, z) => Math.max(0, -groundY(x, z));
  const isWater = (x, z) => shoreDist(x, z) > 0;

  /** Spiral out from (x,z) to the nearest water within `tol` of the target depth. */
  function findDepthNear(x, z, target, tol = 0.8, maxR = 260) {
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
  function towardDeep(x, z) {
    const e = 6, gx = shoreDist(x + e, z) - shoreDist(x - e, z), gz = shoreDist(x, z + e) - shoreDist(x, z - e);
    const l = Math.hypot(gx, gz) || 1;
    return { x: gx / l, z: gz / l };
  }

  // Physical cover. Every entry: {id,type,x,z,r,depth,rot,seed,h}
  //  r = radius of influence (ft), h = height above bottom (ft)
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
    // Docks and laydowns run from the bank toward deep water; rot points along them (atan2(dx,dz)).
    const dock = (x, z) => { const p = findDepthNear(x, z, 5, 0.8, 300), d = towardDeep(p.x, p.z); add('dock', p.x, p.z, 16, 7, Math.atan2(d.x, d.z)); };
    const laydown = (x, z) => { const p = findDepthNear(x, z, 4, 0.8, 200), d = towardDeep(p.x, p.z); add('laydown', p.x, p.z, 14, 4, Math.atan2(d.x, d.z)); };
    def.build({ spot: Object.fromEntries(def.spots.map((s) => [s.id, s])), dock, scatter, laydown });
    return out;
  }
  function spotAt(x, z) {
    let best = null, bd = 1e9;
    for (const s of def.spots) { const d = Math.hypot(s.x - x, s.z - z) / s.r; if (d < bd) { bd = d; best = s; } }
    return bd < 1.35 ? best : null;
  }
  const STRUCTURES = buildStructures();
  // Boat spawn just off the ramp dock, nose toward the main lake.
  const p = findDepthNear(...def.launch, 9, 1.5), d = towardDeep(p.x, p.z), SPAWN = { x: p.x + d.x * 20, z: p.z + d.z * 20, heading: Math.atan2(d.x, d.z) };
  return { ...def, marsh, SPOTS: def.spots, STRUCTURES, SPAWN, shoreDist, groundY, depthAt, isWater, findDepthNear, towardDeep, spotAt };
}

const built = new Map();
export const LAKE_IDS = LAKE_DEFS.map((d) => d.id);
/** A lake by id, built on first use. Unknown ids get the home lake, so an old save can never strand anyone. */
export function getLake(id) {
  const def = LAKE_DEFS.find((d) => d.id === id) || LAKE_DEFS[0];
  if (!built.has(def.id)) built.set(def.id, makeLake(def));
  return built.get(def.id);
}

// ---- the current lake
export let LAKE, SPOTS, STRUCTURES, SPAWN, shoreDist, groundY, depthAt, isWater, findDepthNear, towardDeep, spotAt;
export function setLake(id) {
  LAKE = getLake(id);
  ({ SPOTS, STRUCTURES, SPAWN, shoreDist, groundY, depthAt, isWater, findDepthNear, towardDeep, spotAt } = LAKE);
  return LAKE;
}
/** A lookup table derived from the current lake: () => value, built once per lake. */
export function perLake(build) {
  const all = new Map(); let key = null, val;
  return () => { if (key !== LAKE) { key = LAKE; if (!all.has(key)) all.set(key, build(key)); val = all.get(key); } return val; };
}
setLake(LAKE_IDS[0]);
