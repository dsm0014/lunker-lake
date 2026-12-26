// Scripted anglers shared by the tests.
import { makeConditions } from '../../src/sim/conditions.js';
import { SPOTS, STRUCTURES, depthAt, shoreDist } from '../../src/sim/lake.js';
import { createSim } from '../../src/sim/sim.js';
import { castDistance } from '../../src/sim/lurePhysics.js';
import { makeRng } from '../../src/core/rng.js';

export const SKY = { clear: { id: 'clear', name: 'BLUEBIRD', cloud: 0.1, rain: 0 }, partly: { id: 'partly', name: 'PARTLY CLOUDY', cloud: 0.45, rain: 0 }, overcast: { id: 'overcast', name: 'OVERCAST', cloud: 0.9, rain: 0 } };
export function conditions(o = {}) { const c = makeConditions(5); return Object.assign(c, { sky: SKY.partly, wind: 5, windDir: 1, clarity: 'stain', hour: 9 }, o); }
export const input = () => ({ reel: 0, burn: false, rodX: 0, rodY: 0, twitch: false, set: false });

/** Hands: each fills `i` for time t since splash-down. `every(p)` fires once per period. */
export const HANDS = {
  slow: (i) => { i.reel = 1; },
  fast: (i) => { i.reel = 1; i.burn = true; },
  stopgo: (i, t) => { i.reel = t % 2.4 < 1.5 ? 1 : 0; },
  walk: (i, t, e) => { i.twitch = e(0.55); i.reel = 0.2; },
  twitch: (i, t, e) => { i.twitch = e(0.6) && t % 3 < 1.9; i.reel = t % 3 > 2 ? 0 : 0.4; },
  pop: (i, t, e) => { i.twitch = e(2); },
  hop: (i, t, e, s) => { if (s.lure.onBottom || t > 6) i.twitch = e(1.9); i.reel = t % 1.9 > 1.5 ? 0.6 : 0; },
  drag: (i, t, e, s) => { if (s.lure.onBottom) e.down = true; i.reel = e.down && t % 1.5 < 0.55 ? 0.6 : 0; }, // let it hit bottom first
  jig: (i, t, e) => { i.twitch = e(0.6); },
  dead: (i, t, e) => { i.twitch = t < 2 && e(1.4); },
  rip: (i, t, e) => { const k = Math.floor(t / 2.6 + 1e-6), p = t - k * 2.6; i.burn = p < 1.7; i.reel = i.burn ? 1 : 0; i.twitch = p >= 1.7 && e.at('r', k); },
  nothing: () => {},
  mash: (i, t, e) => { i.reel = 1; i.burn = true; i.twitch = e(0.17); },
};
export function beats() { const m = {}; let t = 0; const e = (p) => { const k = Math.floor(t / p); if (m[p] === k) return false; const f = m[p] !== undefined; m[p] = k; return f; }; e.at = (n, k) => { if (m[n] === k) return false; m[n] = k; return true; }; e.time = (x) => { t = x; }; return e; }

/** A boat position and heading for a realistic cast that lands a little past a piece of cover. */
export function aim(rng, spotId, type, rig) {
  const spot = SPOTS.find((s) => s.id === spotId), S = STRUCTURES.filter((s) => s.type === type && Math.hypot(s.x - spot.x, s.z - spot.z) < spot.r + 90), max = castDistance(rig, 1);
  for (let n = 0; n < 400; n++) {
    const s = rng.pick(S), a = rng() * 6.283, d = Math.min(max * rng.range(0.7, 0.95), rng.range(38, 62)), x = s.x - Math.sin(a) * d, z = s.z - Math.cos(a) * d, past = Math.min(6, max - d); let ok = depthAt(x, z) > 2.5;
    for (let q = 0; ok && q <= d + past + 2; q += 3) if (shoreDist(x + Math.sin(a) * q, z + Math.cos(a) * q) < 2) ok = false;
    if (ok) return { x, z, heading: a, power: (d + past) / max };
  }
  throw new Error('no cast found at ' + spotId);
}

export function fightHands(F, i) {
  i.twitch = i.set = false; i.burn = false; i.rodX = -F.dir; i.rodY = F.jumping ? -1 : 0.2;
  i.reel = F.jumping ? 0 : F.tension < F.zone[1] * (F.running ? 0.88 : 0.95) ? 1 : 0;
}

/** Fish `casts` casts; returns { casts, bites, noticed, time, weights, species, firstNotice } */
export function fishBot({ seed = 1, spot, type, rig, hands, cond, casts = 20, leader, count = () => true, cap = 26, dt = 1 / 30 }) {
  const c = conditions(cond), sim = createSim({ conditions: c, seed }), rng = makeRng(seed + 77), i = input(), out = { casts, bites: 0, noticed: 0, time: 0, weights: [], species: {}, notice: [], reasons: {}, steps: 0, moves: 0 };
  let a = null; const r = { leader: 4, ...rig, ...(leader ? { leader } : {}) };
  for (let n = 0; n < casts; n++) {
    if (n % 3 === 0) { a = aim(rng, spot, type, r); sim.setBoat(a.x, a.z); }
    sim.cast({ x: a.x, z: a.z, heading: a.heading + rng.range(-0.1, 0.1), power: a.power * rng.range(0.92, 1), rig: r });
    const e = beats(); let t = -1, first = 0;
    for (let k = 0; k < (cap + 3) / dt; k++) {
      if (sim.state === 'working') { t = t < 0 ? 0 : t + dt; e.time(t); i.reel = i.rodX = i.rodY = 0; i.burn = i.twitch = i.set = false; hands(i, t, e, sim); }
      sim.update(dt, i); out.time += dt; out.steps++;
      let bite = null;
      for (const ev of sim.takeEvents()) { if (ev.type === 'notice' && !first) { first = 1; out.noticed++; out.notice.push(t); } if (ev.type === 'refuse') out.reasons[ev.reason] = (out.reasons[ev.reason] || 0) + 1; if (ev.type === 'strike') bite = ev.fish; }
      if (bite) { if (count(bite)) out.bites++; out.weights.push(bite.weight); out.species[bite.species] = (out.species[bite.species] || 0) + 1; out.last = bite; sim.retrieve(); bite.cool = 90; }
      if (sim.state === 'idle' || t > cap) break;
    }
    sim.retrieve(); sim.takeEvents(); out.time += 3;
  }
  out.rate = out.bites / casts; return out;
}
