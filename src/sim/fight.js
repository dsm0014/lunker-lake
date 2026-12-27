// The fight: a tug of war between line, rod, hook and a fish with opinions.
import { clamp, smoothstep, lerp } from '../core/rng.js';
import { groundY, towardDeep } from './lake.js';
import { coverAt, pinLure, turnTo } from './lurePhysics.js';
import { pullOf } from './species.js';
import { HEAVY, MIN_DEPTH } from './fishAI.js';

const LAND_AT = 7, TIPY = 7;

export function startFight(f, quality, ctx) {
  const rod = ctx.rod, sp = f.sp, base = quality === 'PERFECT' ? 1 : quality === 'GOOD' ? 0.85 : 0.6;
  f.mood = 'hooked'; f.interest = 1;
  const heavyHook = ctx.spec.id === 'frog' || ctx.spec.kind === 'bottom' && sp.family !== 'panfish' ? 1 : 0;
  return {
    fish: f, tension: 0.35, slack: 0, stamina: 1, hook: clamp(base * (heavyHook ? 0.72 + 0.33 * rod.power : 1), 0.3, 1), distance: Math.hypot(f.x - ctx.L.tipX, f.z - ctx.L.tipZ), dir: ctx.rng() < 0.5 ? -1 : 1,
    running: true, jumping: false, zone: [0.32, sp.soft ? 0.66 : 0.84],
    // internals
    t: 0, dirT: 1.2 + ctx.rng(), runT: 0.7 + Math.min(1.3, f.weight * 0.25), jumpPhase: 0, vy: 0, over: 0, slackT: 0, wrap: 0, wrapped: false, turned: 0, stuck: 0, vx: 0, vz: 0, bulldog: ctx.rng() < sp.fight.bulldog * 0.7,
    size: 0.8 * Math.pow(Math.max(0.12, pullOf(f.weight)), 1.12) * sp.fight.stamina / (0.72 + 0.32 * rod.power), cap: Math.pow(rod.lb, 0.75), jumps: 0, landAt: clamp(0.8 - f.weight * 0.09, 0.3, 0.8),
  };
}

/** Returns null while it lasts, else 'landed' | 'broke' | 'threw' | 'tore'. */
export function stepFight(F, dt, input, ctx) {
  const f = F.fish, sp = f.sp, fs = sp.fight, L = ctx.L, rng = ctx.rng, rod = ctx.rod;
  F.t += dt;
  let ax = f.x - L.tipX, az = f.z - L.tipZ; const D = Math.hypot(ax, az) || 1e-3; ax /= D; az /= D; const rx = -az, rz = ax; // away, and camera-right
  F.distance = D;
  const reel = input.burn ? 1 : clamp(input.reel || 0, 0, 1), burn = input.burn ? 1 : 0, rodX = clamp(input.rodX || 0, -1, 1), rodY = clamp(input.rodY || 0, -1, 1);
  const st = F.stamina, pow = 0.35 + 0.65 * st;

  // ---- mood of the fish ----
  F.dirT -= dt; F.runT -= dt;
  if (F.dirT <= 0 && !F.jumpPhase) {
    F.dirT = 1.2 + rng() * 2.3; const o = F.dir; F.dir = rng() < 0.14 ? 0 : o === 0 ? (rng() < 0.5 ? -1 : 1) : rng() < 0.72 ? -o : o; F.turned = 0; F.bulldog = rng() < fs.bulldog * 0.75;
    if (rng() < 0.25 + 0.55 * st) { F.runT = 0.7 + rng() * (0.7 + Math.min(1.8, f.weight * 0.28)) * pow; if (!F.running) ctx.emit('run', f); }
    if (F.jumps < 4 && rng() < fs.jump * (0.25 + 0.5 * st) && -groundY(f.x, f.z) > 2 && D > 10) { F.jumpPhase = 1; F.bulldog = false; F.jumpT = 0; }
  }
  if (D < 14 && st > F.landAt && F.runT < -1 && !F.jumpPhase) { F.runT = 0.8 + 0.8 * st; F.running = true; ctx.emit('run', f); } // sees the boat
  F.running = F.runT > 0 && !F.jumpPhase;
  const opp = F.dir ? clamp(-rodX * F.dir, 0, 1) : 0, same = F.dir ? clamp(rodX * F.dir, 0, 1) : 0;
  F.turned += (opp - F.turned) * Math.min(1, 2.2 * dt); if (F.turned > 0.75 && F.running) F.runT -= dt * 1.2 * rod.power;

  // ---- tension ----
  const pullLb = (0.12 + pullOf(f.weight) * 1.25) * fs.run * pow, load0 = pullLb / F.cap, load = load0 / (load0 + 0.75); // 0..1, how outgunned the rod is
  let T = load * (F.running ? 1 : 0.5) + reel * (0.27 + 0.3 * load + burn * (0.1 + 0.3 * load)) + Math.max(0, rodY) * 0.1 + opp * 0.09 - same * 0.14 - Math.max(0, -rodY) * 0.22 + F.wrap * 0.26;
  if (F.running && reel) T += 0.12 * load * reel;
  if (F.jumpPhase === 2) T = T * 0.6 + (rodY < -0.3 ? -0.1 : 0.12 + reel * 0.25);
  T = Math.max(0, T + 0.025 * Math.sin(F.t * 13) * (F.running ? 1.4 : 0.6));
  F.tension += (T - F.tension) * (1 - Math.exp(-dt / 0.2));
  const tn = F.tension;
  F.over = tn > 1 ? F.over + dt : Math.max(0, F.over - dt * 1.5);
  if (F.over > 0.5) return 'broke';
  // slack: nothing holding the hook in
  const bow = F.jumpPhase && rodY < -0.3;
  F.slack = clamp(F.slack + (tn < 0.17 && !bow ? (0.17 - tn) * 3 + 0.12 : -1.6) * dt, 0, 1);
  F.hook -= dt * 0.006; // every hook works loose eventually
  if (F.slack > 0.75) F.hook -= dt * 0.3;
  if (tn > F.zone[1] + 0.06) F.hook -= dt * (sp.soft ? 0.42 : 0.05) * (1 + (tn - F.zone[1]) * 2);
  if (F.jumpPhase === 2 && !bow) F.hook -= dt * (0.06 + 0.22 * reel + 0.3 * burn + 0.12 * Math.max(0, rodY)) * (0.75 + 0.05 * pullOf(f.weight));
  if (F.wrap > 0.9) F.hook -= dt * 0.13;
  F.hook = clamp(F.hook, 0, 1);
  if (F.hook <= 0) return sp.soft && tn > 0.6 ? 'tore' : 'threw';

  // ---- wearing it out ----
  const inZone = tn > F.zone[0] && tn < F.zone[1] ? 1 : tn >= F.zone[1] ? 0.8 : tn / F.zone[0] * 0.5;
  const drain = 0.018 + 0.105 * inZone + 0.075 * opp * (tn > 0.2 ? 1 : 0.3) + (F.running ? 0.03 : 0) + (F.jumpPhase === 2 ? 0.1 : 0);
  F.stamina = clamp(st - (drain / F.size) * dt + (tn < 0.15 ? 0.02 * dt : 0), 0, 1);

  // ---- cover wrap ----
  const g0 = groundY(f.x, f.z), c = coverAt(f.x, f.y, f.z, g0), heavy = c ? HEAVY[c.type] || 0 : 0, muscle = clamp(rod.power * 0.75 + rod.lb / 160, 0.2, 1.15);
  if (heavy && f.weight > 0.6) F.wrap += dt * heavy * Math.max(0.02, 1.02 - muscle) * (F.running ? 1.1 : 0.45) * pow * (1 - 0.8 * opp) * (1 - 0.35 * reel) * Math.min(1, f.weight / 2.5);
  else F.wrap -= dt * 0.9;
  F.wrap = clamp(F.wrap - dt * (0.28 * opp + 0.12 * Math.max(0, rodY)), 0, 1);
  if (!F.wrapped && F.wrap > 0.6) { F.wrapped = true; ctx.emit('snag'); } else if (F.wrapped && F.wrap < 0.3) { F.wrapped = false; ctx.emit('unsnag'); }

  // ---- swimming ----
  const beef = Math.min(1, 0.42 + 0.2 * Math.sqrt(f.weight)), out = (F.running ? sp.speed * 0.62 * fs.run : 1.1) * beef * pow * (1 - 0.55 * F.turned) * (1 + 0.25 * same);
  const phi = F.dir ? lerp(0.75, 1.25, F.turned) : 0.15, swimA = Math.cos(phi) * out, swimR = Math.sin(phi) * out * F.dir;
  const haul = reel * (1 + 0.35 * burn) * 7.6 * (rod.reel / 6.8) * (1 - 0.78 * load * (0.25 + 0.75 * st)) * (F.running ? lerp(0.8, 0.3, load) : 1) * (1 - 0.8 * F.wrap) + Math.max(0, rodY) * 0.4 + 0.9 * opp * (1 - load);
  const wantA = swimA - haul, wantR = swimR + rodX * 1.2 * (1 - load) * (F.dir ? 1 : 0.5);
  const k = 1 - Math.exp(-4.5 * dt); F.vx += (ax * wantA + rx * wantR - F.vx) * k; F.vz += (az * wantA + rz * wantR - F.vz) * k;
  let nx = f.x + F.vx * dt, nz = f.z + F.vz * dt, g = groundY(nx, nz); const lim = -MIN_DEPTH * 0.75;
  if (g > lim && g > g0) { // hit the bank: slide along it
    if (groundY(nx, f.z) <= lim) nz = f.z; else if (groundY(f.x, nz) <= lim) nx = f.x; else { nx = f.x; nz = f.z; }
    F.stuck += dt; if (F.dir && F.stuck > 0.25 && F.dirT > 0.3) { F.dir = -F.dir; F.dirT = 1.5; F.stuck = 0; }
    const t = towardDeep(f.x, f.z); nx += t.x * 2.5 * dt; nz += t.z * 2.5 * dt; g = groundY(nx, nz); if (g > -0.6 && g > g0) { nx = f.x; nz = f.z; g = g0; }
  } else F.stuck = Math.max(0, F.stuck - dt * 0.2);
  f.x = nx; f.z = nz;
  const tired = 1 - st;

  // ---- up, down and out of the water ----
  if (F.jumpPhase === 2) {
    F.vy -= 32.2 * dt; f.y += F.vy * dt; f.pitch = clamp(F.vy * 0.11, -1.2, 1.2); f.roll = Math.sin(F.jumpT * 15) * 0.8; F.jumpT += dt; f.mouth = 1; f.swim += dt * 26;
    if (f.y <= -0.1 && F.vy < 0) { F.jumpPhase = 0; f.airborne = false; F.jumping = false; F.vy = 0; f.y = -0.5; ctx.emit('land', f); ctx.emit('splash', f.x, f.z, clamp(0.5 + f.weight * 0.12, 0.4, 1.6)); }
  } else if (F.jumpPhase === 1) {
    F.jumpT += dt; f.y = Math.min(-0.3, f.y + 11 * dt); f.pitch += (0.9 - f.pitch) * Math.min(1, 9 * dt);
    if (f.y >= -0.35) { F.jumpPhase = 2; F.jumps++; F.jumpT = 0; F.jumping = true; f.airborne = true; f.y = 0.05; F.vy = 9 + 3.5 * pow * fs.jump + rng() * 1.5; ctx.emit('jump', f); ctx.emit('splash', f.x, f.z, clamp(0.4 + f.weight * 0.08, 0.3, 1.2)); }
  } else {
    const lift = clamp((TIPY - f.y) / Math.max(10, D), 0, 0.8), deep = F.bulldog ? Math.max(g + 0.5, f.y - 6) : -2.2 - 2 * st;
    let ty = lerp(deep, -0.6, smoothstep(0.35, 1, tired * 0.8 + lift * 0.9)); if (D < 11) ty = Math.max(ty, -0.9);
    f.y += clamp((ty - f.y) * 1.5, -4.5, 4.5) * dt; const lo = Math.min(g + 0.3, -0.4); f.y = clamp(f.y, lo, -0.4);
    f.pitch += (clamp((ty - f.y) * 0.18, -0.6, 0.6) - f.pitch) * Math.min(1, 5 * dt);
    f.roll += (((F.dir || 0) * (-0.25 - 0.5 * opp) + (st < 0.2 ? 0.7 * Math.sin(F.t * 2) : 0)) - f.roll) * Math.min(1, 4 * dt);
  }
  const face = st < F.landAt * 0.6 && !F.running ? Math.atan2(-ax, -az) : Math.atan2(ax * swimA + rx * swimR, az * swimA + rz * swimR);
  f.heading = turnTo(f.heading, face, (F.running ? 6 : 3.2) * dt); f.speed = Math.hypot(F.vx, F.vz) * 0.5 + out; f.swim += dt * (5 + f.speed * 1.6);
  if (F.jumpPhase !== 2) f.mouth += (0.35 + 0.2 * Math.sin(F.t * 7) - f.mouth) * Math.min(1, 8 * dt);
  pinLure(L, f);
  if (D < LAND_AT && F.stamina <= F.landAt && F.jumpPhase !== 2 && F.t > 1.5) return 'landed';
  return null;
}
