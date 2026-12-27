// Lure motion: ballistic cast, then a line-pulled body underwater. Units ft, s. No allocations per step.
import { clamp } from '../core/rng.js';
import { groundY, shoreDist, perLake } from './lake.js';
import { LURE, ROD, rodMatch } from './tackle.js';

export const TIP_H = 7;
const G = 32.2;
const wrapPi = (a) => { while (a > Math.PI) a -= 6.283185307; while (a < -Math.PI) a += 6.283185307; return a; };
export const turnTo = (a, b, max) => wrapPi(a + clamp(wrapPi(b - a), -max, max));
export { wrapPi };

// ---- cover lookup (24 ft hash grid over the static structures) ----
const CELL = 24, NONE = [];
const key = (i, j) => (i + 512) * 1024 + (j + 512);
const grid = perLake(({ STRUCTURES }) => {
  const m = new Map();
  for (const s of STRUCTURES) for (let i = Math.floor((s.x - s.r) / CELL); i <= Math.floor((s.x + s.r) / CELL); i++)
    for (let j = Math.floor((s.z - s.r) / CELL); j <= Math.floor((s.z + s.r) / CELL); j++) {
      const k = key(i, j); if (!m.has(k)) m.set(k, []); m.get(k).push(s);
    }
  return m;
});
const FULL_COLUMN = { pads: 1, dock: 1 };
// how readily each kind of cover gets bumped, and how much of its radius is solid
const TICK = { stump: 1.3, laydown: 1.1, rock: 0.9, timber: 0.9, brush: 1, dock: 0.55, grass: 0.35, pads: 0.25, bed: 0 };
/** Structure whose volume contains the point, or null. */
export function coverAt(x, y, z, ground) {
  const c = grid().get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || NONE;
  let best = null, bd = 0.85;
  for (let i = 0; i < c.length; i++) {
    const s = c[i], d = Math.hypot(s.x - x, s.z - z) / s.r;
    if (d < bd && (FULL_COLUMN[s.type] || y < ground + s.h + 0.5)) { bd = d; best = s; }
  }
  return best;
}

export function createLureState() {
  return {
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, heading: 0, pitch: 0, roll: 0, speed: 0, lineOut: 0, onBottom: false, onSurface: false,
    inCover: null, snagged: false, action: 0, bobber: null, depth: 0, bottomDepth: 0,
    // internals
    spec: null, rod: null, rig: null, tipX: 0, tipZ: 0, ux: 0, uz: 0, px: 0, pz: 0, py: 0, rodY: 0, rodX: 0, side: 1, yaw: 0, nod: 0,
    tickT: 99, tickCd: 0, freeT: 99, trigT: 99, twT: 99, stillT: 0, moveT: 0, snagPull: 0, bottomWas: false, life: 0, airT: 0, phase: 0, reelV: 3.5,
    bobberStore: { x: 0, y: 0, z: 0, down: 0 }, targetX: 0, targetZ: 0,
  };
}

/** Distance a cast will fly, ft. */
export const castDistance = (rig, power) => Math.max(8, clamp(power, 0, 1) * ROD[rig.rod].maxCast * rodMatch(rig.rod, rig.lure));

export function startCast(L, o, cond) {
  const spec = LURE[o.rig.lure], rod = ROD[o.rig.rod], dist = castDistance(o.rig, o.power);
  let fx = Math.sin(o.heading), fz = Math.cos(o.heading);
  const T = 0.7 + dist / 85;
  // light lures get pushed around more
  const w = (cond.wind || 0) * 0.055 * T * clamp(0.55 / Math.sqrt(spec.weight + 0.05), 0.4, 1.6);
  const ex = fx * dist + Math.sin(cond.windDir || 0) * w, ez = fz * dist + Math.cos(cond.windDir || 0) * w;
  const full = Math.hypot(ex, ez) || 1; fx = ex / full; fz = ez / full;
  // banks and islands stop a cast: come down just short of the first dry ground
  let d = full;
  for (let q = 4; q <= full + 1.5; q += 1.5) if (shoreDist(o.x + fx * q, o.z + fz * q) < 1) { d = Math.max(3, q - 2.5); break; }
  L.spec = spec; L.rod = rod; L.rig = o.rig; L.tipX = o.x; L.tipZ = o.z;
  L.x = o.x; L.y = TIP_H; L.z = o.z; L.vx = (fx * d) / T; L.vz = (fz * d) / T; L.vy = (G * T) / 2 - TIP_H / T;
  L.targetX = o.x + fx * d; L.targetZ = o.z + fz * d;
  L.heading = Math.atan2(fx, fz); L.pitch = 0; L.roll = 0; L.speed = d / T; L.onBottom = L.onSurface = L.snagged = L.bottomWas = false; L.inCover = null;
  L.ux = L.uz = L.px = L.pz = L.py = L.rodY = L.rodX = L.yaw = L.nod = L.action = L.life = L.airT = L.stillT = L.moveT = L.tickCd = L.snagPull = 0;
  L.tickT = L.trigT = L.freeT = L.twT = 99; L.reelV = 3.5 * (rod.reel / 6.8);
  L.bobber = null; L.depth = 0; L.bottomDepth = 0; L.lineOut = 0;
}

/** Returns true on splash-down. */
export function stepFlight(L, dt) {
  L.airT += dt; L.vy -= G * dt;
  L.x += L.vx * dt; L.y += (L.vy + 0.5 * G * dt) * dt; L.z += L.vz * dt;
  L.pitch = Math.atan2(L.vy, Math.hypot(L.vx, L.vz)); L.roll = wrapPi(L.roll + dt * 5);
  L.lineOut = Math.hypot(L.x - L.tipX, L.z - L.tipZ, L.y - TIP_H);
  if (L.y > 0 || L.vy > 0) return false;
  L.x = L.targetX; L.z = L.targetZ; L.y = -0.05; L.vx = L.vy = L.vz = 0; L.speed = 0; L.roll = 0; L.pitch = 0;
  L.bottomDepth = -groundY(L.x, L.z); L.onSurface = true;
  if (L.spec.kind === 'bobber') { const b = L.bobberStore; b.x = L.x; b.y = 0; b.z = L.z; b.down = 0; L.bobber = b; }
  return true;
}

/** One twitch / rod snap. `power` 1 = normal, 2 = a full hookset sweep that hit nothing. */
function impulse(L, dx, dz, power) {
  const sp = L.spec, k = sp.kind; let fwd = 1, up = 0, side = 0;
  L.side = -L.side;
  if (sp.id === 'walker') { fwd = 1.1; side = 0.65; L.yaw = L.side * 1.05; }
  else if (sp.id === 'frog') { fwd = 0.8; side = 0.35; L.yaw = L.side * 0.7; }
  else if (k === 'topwater') { fwd = 0.7; L.nod = -0.75; L.yaw = L.side * 0.15; }
  else if (sp.id === 'jerkbait') { fwd = 1.7; side = 1; up = -0.25; L.yaw = L.side * 0.95; }
  else if (k === 'diver') { fwd = 1.3; up = -0.35; L.yaw = L.side * 0.5; }
  else if (sp.id === 'dropshot') { fwd = 0.12; up = 0.35; L.yaw = L.side * 0.4; L.nod = 0.5; }
  else if (k === 'bottom') { fwd = 0.85; up = 1.5; L.nod = 0.7; L.yaw = L.side * 0.25; }
  else if (k === 'bobber') { fwd = 0.5; up = 0.45; }
  else if (sp.size < 2) { fwd = 0.45; up = 0.6; L.nod = 0.5; L.yaw = L.side * 0.3; }
  else { fwd = 1.4; up = sp.id === 'lipless' ? 1.3 : 0.8; L.nod = 0.55; L.yaw = L.side * 0.3; }
  const v = 6 * power;
  L.px += (dx * fwd - dz * side * L.side) * v; L.pz += (dz * fwd + dx * side * L.side) * v; L.py += up * v;
  L.action = 1; L.twT = 0;
}

/** Underwater/surface step. ctx = { cond, rng, emit(type, a, b) }. Returns true when the lure is back at the rod. */
export function stepLure(L, dt, input, ctx) {
  const sp = L.spec, kind = sp.kind, rng = ctx.rng, emit = ctx.emit;
  L.life += dt; L.tickT += dt; L.trigT += dt; L.twT += dt; L.freeT += dt; L.tickCd -= dt;
  const B = L.bobber, ax = B ? B.x : L.x, az = B ? B.z : L.z; // what the line is tied to
  let dx = L.tipX - ax, dz = L.tipZ - az; const hd = Math.hypot(dx, dz) || 1e-3; dx /= hd; dz /= hd;
  // rod: smoothed so a key press reads as a real sweep
  const ry0 = L.rodY, rx0 = L.rodX;
  L.rodY += clamp(clamp(input.rodY || 0, -1, 1) - L.rodY, -5 * dt, 5 * dt);
  L.rodX += clamp(clamp(input.rodX || 0, -1, 1) - L.rodX, -4 * dt, 4 * dt);
  const dY = (L.rodY - ry0) / dt, dX = (L.rodX - rx0) / dt;
  const reel = clamp(input.reel || 0, 0, 1), pull = (input.burn ? Math.max(reel, 1) * 2 : reel) * L.reelV;

  // ---- snagged: nothing moves until you shake, lift or lean on it ----
  if (L.snagged) {
    L.ux = L.uz = L.px = L.pz = L.py = 0; L.vx = L.vy = L.vz = 0; L.speed = 0; L.action *= 1 - 4 * dt;
    L.snagPull += dt * (pull > 0.3 ? 0.45 : 0) + Math.max(0, dY) * dt * 0.35;
    if (input.twitch || input.set) { L.snagPull += 0.55; emit('twitch'); L.yaw = (L.side = -L.side) * 0.5; }
    L.yaw *= 1 - 6 * dt; L.roll = L.yaw * 0.6;
    if (L.snagPull >= 1) { L.snagged = false; L.tickT = 0; L.freeT = 0; L.trigT = 0; L.tickCd = 1.2; emit('unsnag'); impulse(L, dx, dz, 1.3); }
    L.lineOut = Math.hypot(hd, TIP_H - L.y);
    return false;
  }

  if (input.twitch || input.set) {
    if (L.stillT > 0.5) L.trigT = 0;
    impulse(L, dx, dz, input.set ? 1.8 : 1); emit('twitch');
    if (kind === 'topwater') emit('surface', sp.id === 'popper' ? 'pop' : 'walk');
  }
  // cruise velocity follows the reel; the water smooths it out
  const inGrass = L.inCover && (L.inCover.type === 'grass' || L.inCover.type === 'pads') && kind !== 'topwater' && sp.snag > 0.1;
  const want = pull * (inGrass ? 0.72 : 1) + Math.max(0, dY) * 1.5;
  const kU = 1 - Math.exp(-(want > 0.05 ? 7 : 3.6) * dt), sx = -dz * -dX * 2.4, sz = dx * -dX * 2.4;
  L.ux += (dx * want + sx - L.ux) * kU; L.uz += (dz * want + sz - L.uz) * kU;
  const decay = Math.exp(-6 * dt), pk = (1 - decay) / 6 / dt; // exact integral: impulse v0 travels v0/6 ft
  let vx = L.ux + L.px * pk, vz = L.uz + L.pz * pk; const py = L.py * pk;
  L.px *= decay; L.pz *= decay; L.py *= decay;
  const cruise = L.ux * dx + L.uz * dz, spd = Math.max(0, cruise);
  let vy = L.vy;

  if (B) {
    // ---- float on top, bait on a leader below ----
    B.x += vx * dt; B.z += vz * dt; B.y = 0;
    const g = groundY(B.x, B.z), hang = Math.max(-(L.rig.leader || 4), g + 0.3);
    B.down += (0 - B.down) * Math.min(1, 5 * dt);
    const sp2 = Math.hypot(vx, vz), lift = Math.min(0.45, sp2 * 0.09) * -hang, ox = L.x, oy = L.y, oz = L.z;
    const kx = 1 - Math.exp(-2.6 * dt);
    L.x += (B.x - L.x) * kx; L.z += (B.z - L.z) * kx;
    const ty = hang + lift, rate = L.y > ty ? 2.2 : 3;
    L.y += clamp((ty - L.y) * 4, -rate, rate) * dt + py * 0.5 * dt;
    const gb = groundY(L.x, L.z);
    L.y = clamp(L.y, Math.min(gb + 0.25, -0.05), -0.05);
    vx = (L.x - ox) / dt; vy = (L.y - oy) / dt; vz = (L.z - oz) / dt;
    L.onSurface = false; L.onBottom = L.y < gb + 0.4; L.bottomDepth = -gb;
    L.roll = Math.sin(L.life * 2.1) * 0.2; L.pitch += (clamp(vy * 0.2, -0.5, 0.5) - L.pitch) * Math.min(1, 5 * dt);
    L.action += ((sp.id === 'minnow' ? 0.4 : 0.22) + 0.15 * Math.sin(L.life * 3.7) - L.action) * Math.min(1, 2.5 * dt);
  } else {
    L.x += vx * dt; L.z += vz * dt;
    const g = groundY(L.x, L.z), off = sp.id === 'dropshot' ? 1 : 0.12, floor = g + off;
    const up = clamp((TIP_H - L.y) / Math.max(8, hd), 0, 1); // line angle lifts everything near the boat
    let tv = 0, rate = 7, dig = false;
    if (sp.buzz && spd > 1.8 && (L.buzzT = (L.buzzT || 0) + dt) > 0.32) { L.buzzT = 0; emit('surface', 'buzz'); }
    if (kind === 'topwater') { tv = clamp((-0.03 - L.y) * 8, -2, 3); rate = 14; }
    else if (kind === 'diver') {
      const run = sp.dive * clamp(spd / 3.3, 0, 1.12) * clamp(hd / 34, 0.12, 1) * (1 - 0.25 * L.rodY);
      if (spd > 0.6) {
        const deep = -run; tv = L.y > deep ? -Math.min(0.62 * spd, (L.y - deep) * 2.5) : Math.min(1.4, (deep - L.y) * 0.9);
        dig = L.y <= floor + 0.05 && deep < floor;
      } else tv = -sp.sink;
    } else if (kind === 'sinking') {
      tv = clamp(-sp.sink + sp.sink * 1.02 * (spd / (0.93 * L.reelV)) + spd * up * 0.35, -sp.sink, 3);
      if (L.rodY > 0.2 && spd > 0.5) tv += 0.5 * L.rodY;
      if (tv > 0) tv *= clamp((-L.y - 0.7) / 1.4, 0, 1); // bulges just under the top, never skips on it
    } else { tv = -sp.sink + spd * 0.5 + spd * up * 0.25; }
    if (kind !== 'topwater') tv += Math.max(0, dY) * (kind === 'bottom' ? 1.6 : 0.8);
    vy += (tv - vy) * (1 - Math.exp(-rate * dt));
    L.y += (vy + py) * dt;
    // pendulum: a falling bait on a tight line swings back toward the rod
    if ((kind === 'bottom' || kind === 'sinking') && vy < -0.4 && L.y > floor + 0.05 && L.rodY > -0.5) {
      const q = -vy * 0.2 * dt; L.x += dx * q; L.z += dz * q;
    }
    const wasBottom = L.onBottom;
    L.onBottom = false;
    if (L.y <= floor + 0.02) {
      if (kind === 'topwater') { L.y = Math.max(-0.03, floor); }
      else { L.y = floor; if (vy < 0) { if (!wasBottom && vy < -0.7 && L.life > 0.3) { emit('bottom'); L.trigT = Math.min(L.trigT, 0.2); } vy = 0; } L.onBottom = true; }
    } else if (wasBottom && L.y < floor + 0.12 && vy <= 0) L.onBottom = true;
    if (L.y > -0.03) { L.y = Math.max(-0.03, g + 0.05); if (vy > 0) vy = 0; }
    L.onSurface = L.y > -0.25; L.bottomDepth = -g;
    vy = clamp(vy, -9, 6);
    // ---- attitude ----
    const tot = Math.hypot(vx, vz); L.phase += dt * (6 + tot * 4.5);
    let a, tp;
    if (kind === 'topwater') { a = clamp(tot / (sp.buzz ? 2.6 : 4), 0, sp.buzz ? 1 : 0.8); tp = clamp(tot * 0.03, 0, 0.2); }
    else if (kind === 'diver') { a = clamp(spd / 3.2, 0, 1); tp = spd > 0.5 ? -0.42 : sp.sink === 0 ? -0.03 : 0.18; if (dig) { a = 1; L.nod += (rng() - 0.5) * dt * 9; } }
    else if (kind === 'bottom') { a = clamp(spd / 6 + (vy < -0.5 ? 0.45 : 0.06), 0, 0.8); tp = L.onBottom ? 0.22 : clamp(vy * 0.18, -0.7, 0.6); }
    else { a = clamp(spd / 3.2 + (vy < -0.6 ? 0.4 : 0), 0, 1); tp = clamp(vy * 0.16, -0.75, 0.4); }
    L.action += (a - L.action) * Math.min(1, (a > L.action ? 8 : 3.5) * dt);
    L.pitch += (tp + L.nod - L.pitch) * Math.min(1, 9 * dt); L.nod *= Math.exp(-4.5 * dt);
    const wob = kind === 'diver' ? 0.3 : sp.id === 'lipless' ? 0.22 : kind === 'sinking' ? 0.14 : 0.05;
    L.roll += (Math.sin(L.phase) * wob * L.action + L.yaw * 0.45 - L.roll) * Math.min(1, 18 * dt);
  }
  L.yaw *= Math.exp(-(kind === 'topwater' ? 1.6 : 3) * dt);
  const wag = kind === 'diver' ? Math.sin(L.phase) * 0.12 * L.action : 0;
  L.heading += wrapPi(Math.atan2(dx, dz) + L.yaw + wag - L.heading) * (1 - Math.exp(-14 * dt)); L.heading = wrapPi(L.heading);
  L.vx = vx; L.vy = vy; L.vz = vz; L.speed = Math.hypot(vx, vz, B ? vy : vy + py); L.depth = Math.max(0, -L.y);

  // ---- cadence change = the moment followers commit ----
  if (L.speed > 1.4) { L.moveT += dt; L.stillT = 0; } else if (L.speed < 0.75 || (kind !== 'topwater' && spd < 0.5)) {
    if (L.moveT > 0.3 && L.stillT === 0) L.trigT = 0; L.stillT += dt; if (L.stillT > 0.2) L.moveT = 0;
  }

  // ---- cover contact ----
  L.inCover = coverAt(L.x, L.y, L.z, -L.bottomDepth);
  if (L.inCover && L.speed > 0.8 && L.tickCd <= 0 && !B) {
    const c = L.inCover, solid = Math.hypot(c.x - L.x, c.z - L.z) < c.r * 0.72;
    if (solid && rng() < dt * TICK[c.type] * clamp(L.speed / 2.5, 0.4, 2)) {
      L.tickCd = 0.7; L.tickT = 0; L.trigT = 0; emit('tick');
      const s = rng() < 0.5 ? -1 : 1; L.px += -dz * s * 3.2; L.pz += dx * s * 3.2; L.yaw = s * 0.8; L.action = 1;
      if (kind !== 'topwater' && rng() < sp.snag * 0.2) { L.snagged = true; L.snagPull = 0; emit('snag'); }
    }
  }
  // blades and wobblers never run into dry land
  const nx = B ? B.x : L.x, nz = B ? B.z : L.z, h2 = Math.hypot(L.tipX - nx, L.tipZ - nz);
  L.lineOut = Math.hypot(h2, TIP_H - L.y);
  return h2 < 4.5;
}

/** Pin the lure to a fish's mouth (strike and fight). */
export function pinLure(L, f) {
  const r = f.len / 24, c = Math.cos(f.pitch);
  L.x = f.x + Math.sin(f.heading) * r * c; L.z = f.z + Math.cos(f.heading) * r * c; L.y = f.y + Math.sin(f.pitch) * r;
  L.heading = wrapPi(f.heading + Math.PI); L.depth = Math.max(0, -L.y); L.onBottom = false; L.onSurface = L.y > -0.25; L.speed = f.speed; L.action = 0.2;
  L.vx = L.vy = L.vz = 0; L.bottomDepth = -groundY(L.x, L.z); L.lineOut = Math.hypot(L.x - L.tipX, L.z - L.tipZ, L.y - TIP_H);
  if (L.bobber) { const b = L.bobber; b.x += (L.x - b.x) * 0.15; b.z += (L.z - b.z) * 0.15; }
}
