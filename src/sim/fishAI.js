// Fish: where they live, what they think of your lure, and how they move.
import { makeRng, clamp, lerp, smoothstep } from '../core/rng.js';
import { SPECIES, weightOf } from './species.js';
import { LURES, COLOR } from './tackle.js';
import { LAKE, STRUCTURES, perLake, groundY, depthAt, isWater, shoreDist, towardDeep, spotAt } from './lake.js';
import { turnTo, wrapPi } from './lurePhysics.js';

const LURE_IDX = Object.fromEntries(LURES.map((l, i) => [l.id, i]));
const SCHOOL = { spotted: 5, whitebass: 8, bluegill: 6, blackcrappie: 5, whitecrappie: 5, walleye: 4, yellowperch: 7, rockbass: 4, channelcat: 3 };
const BULK = { swimbait: 1.5, bucktail: 0.95, cutbait: 0.9, worm: 0.6, frog: 1.05, spinner: 0.9, lipless: 1 };
const BUSY = { notice: 1, follow: 1, inspect: 1, strike: 1 };
export const MIN_DEPTH = 1.3;
const HEAVY = { pads: 1, timber: 1, laydown: 1, grass: 1, brush: 0.9, dock: 0.7, stump: 0.6 };
export { HEAVY };

// Structures grouped by the named water they sit in, so stump fish live on Stump Flat and not on whichever type has most pieces.
const GROUPS = perLake(() => {
  const m = new Map();
  for (const s of STRUCTURES) { const sp = spotAt(s.x, s.z), k = s.type + '|' + (sp ? sp.id : 'x' + s.id); if (!m.has(k)) m.set(k, []); m.get(k).push(s); }
  return [...m.values()];
});
const OPEN = perLake(({ SPOTS }) => SPOTS.filter((s) => s.cover === 'open'));

const depthFit = (sp, d) => { const [lo, hi] = sp.depth; return d < lo ? Math.exp(-(((lo - d) / 3) ** 2)) : d > hi ? Math.exp(-(((d - hi) / 5) ** 2)) : 1; };
export const affinity = (sp, s) => (sp.cover[s.type] || 0) * depthFit(sp, s.depth);

export function createPopulation(seed) {
  const rng = makeRng(seed ^ 0x51f15e), fish = [];
  for (const sp of SPECIES) {
    if (!LAKE.fish[sp.id]) continue;
    // stratified sizes: every lake gets its share of dinks, keepers and a couple of true giants
    const n = LAKE.fish[sp.id], lens = [];
    for (let i = 0; i < n; i++) lens.push(quantLen(sp, (i + rng()) / n, rng));
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)), t = lens[i]; lens[i] = lens[j]; lens[j] = t; }
    const per = SCHOOL[sp.id] || 1; let home = null;
    for (let i = 0; i < n; i++) { if (i % per === 0) home = pickHome(sp, rng); fish.push(makeFish(fish.length, sp, lens[i], home, rng)); }
  }
  return fish;
}
function quantLen(sp, u, rng) {
  const [lo, hi] = sp.len, TAIL = 0.86;
  if (u > TAIL) { const t = (u - TAIL) / (1 - TAIL); return Math.min(hi, sp.typical + (hi - sp.typical) * (0.42 + 0.55 * t)); }
  return clamp(sp.typical + rng.gauss() * (hi - lo) * 0.105, lo, sp.typical + (hi - sp.typical) * 0.5);
}
function pickHome(sp, rng) {
  let total = 0; const groups = GROUPS(), w = groups.map((g) => { let a = 0; for (const s of g) a += affinity(sp, s); a = (a / g.length) * Math.min(1, 0.35 + g.length / 10); total += a; return a; });
  const open = (sp.cover.open || 0) * 2.2; let r = rng() * (total + open);
  for (let i = 0; i < groups.length; i++) { r -= w[i]; if (r < 0) {
    const g = groups[i]; for (let t = 0; t < 12; t++) { const s = rng.pick(g); if (affinity(sp, s) > 0.25 * rng()) return s; } return g[0];
  } }
  const opens = OPEN(), O = opens.length > 1 ? rng.pick(opens) : opens[0];
  for (let t = 0; t < 60; t++) { const a = rng() * 6.283, q = Math.sqrt(rng()) * O.r, x = O.x + Math.cos(a) * q, z = O.z + Math.sin(a) * q; if (depthAt(x, z) > 9) return { type: 'open', x, z, r: 30, h: 0, depth: depthAt(x, z) }; }
  return { type: 'open', x: O.x, z: O.z, r: 30, h: 0, depth: depthAt(O.x, O.z) };
}
function wetNear(x, z, r, rng, min = 1.8) {
  for (let i = 0; i < 14; i++) { const a = rng() * 6.283, q = Math.sqrt(rng()) * r, px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q; if (isWater(px, pz) && depthAt(px, pz) > min) return { x: px, z: pz }; }
  let px = x, pz = z; for (let i = 0; i < 30 && depthAt(px, pz) < min; i++) { const d = towardDeep(px, pz); px += d.x * 3; pz += d.z * 3; }
  return { x: px, z: pz };
}
function makeFish(id, sp, len, home, rng) {
  const f = {
    id, species: sp.id, len, weight: weightOf(sp, len) * rng.range(0.94, 1.08), x: 0, y: 0, z: 0, heading: rng() * 6.283 - 3.14, pitch: 0, speed: 0, swim: rng() * 6, mood: 'roam', interest: 0,
    mouth: 0, airborne: false, roll: 0,
    // internals
    sp, big: clamp((len - sp.typical) / (sp.len[1] - sp.typical), 0, 1), home, hx: 0, hz: 0, dawnX: 0, dawnZ: 0, noonX: 0, noonZ: 0, tx: 0, tz: 0, ty: 0, cruise: 0.3, wait: rng() * 4, u: rng(), vigor: rng.range(0.82, 1.15),
    A: 0, why: 'not interested', scale: 1, moodT: 0, patience: 8, whim: 1, cool: 0, tick: Math.floor(rng() * 8), acc: 0, d: 999, called: 0, mouthT: 0, lost: 0, seen: new Float32Array(LURES.length), vy: 0, gone: false, nib: 0, nibCd: 0,
  };
  settle(f, home, rng);
  const p = wetNear(f.hx, f.hz, 10, rng); f.x = p.x; f.z = p.z; f.tx = p.x; f.tz = p.z; f.y = f.ty = -clamp(lerp(sp.depth[0], sp.depth[1], 0.4), 0.7, depthAt(p.x, p.z) - 0.6);
  return f;
}
function settle(f, home, rng) {
  f.home = home;
  const p = wetNear(home.x, home.z, home.r * 0.7, rng); f.hx = p.x; f.hz = p.z;
  // dawn fish slide up shallow, midday fish drop to the deep side
  let hi = 1e9, lo = -1; f.dawnX = f.noonX = p.x; f.dawnZ = f.noonZ = p.z;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4, x = p.x + Math.cos(a) * 13, z = p.z + Math.sin(a) * 13, d = depthAt(x, z);
    if (shoreDist(x, z) < 3 || d < Math.max(1.8, f.sp.depth[0] * 0.8)) continue;
    if (d < hi) { hi = d; f.dawnX = x; f.dawnZ = z; } if (d > lo) { lo = d; f.noonX = (x + p.x) / 2; f.noonZ = (z + p.z) / 2; }
  }
}

/** ctx: { rng, cond, L, spec, tech, rig, boat, time, emit, setStrike } shared by sim.js */
export function createFishAI(fish, ctx) {
  const rng = ctx.rng, S = { trig: 1, called: 0, active: 0, heat: 0 };
  const pressure = []; // {x,z,lure,s,t} spots that have seen this bait lately

  function pressureAt(x, z, lure) { let p = 0; for (const q of pressure) if (Math.hypot(q.x - x, q.z - z) < 28) p += (q.lure === lure ? 1 : 0.15) * q.s * Math.exp(-(ctx.time - q.t) / 240); return p; }
  function addPressure(x, z, lure, s) {
    for (const q of pressure) if (q.lure === lure && Math.hypot(q.x - x, q.z - z) < 14) { q.s = Math.min(6, q.s * Math.exp(-(ctx.time - q.t) / 240) + s); q.t = ctx.time; return; }
    pressure.push({ x, z, lure, s, t: ctx.time }); if (pressure.length > 40) pressure.shift();
  }

  /** How good is this lure, worked like this, in this water, to this fish? ~1 = irresistible. Also records the biggest turn-off. */
  function appeal(f, useDepth) {
    const { cond, L, spec, rig } = ctx, sp = f.sp, light = cond.light, li = LURE_IDX[spec.id];
    const app = sp.lures[spec.id] || 0, gape = f.len * Math.sqrt(sp.mouth), ratio = (spec.size * (BULK[spec.id] || 1)) / gape;
    const sizeF = (1 - smoothstep(0.55, 0.9, ratio)) * lerp(0.45, 1, smoothstep(0.03, 0.11, ratio)) * (spec.id === 'swimbait' || spec.chase ? 1 + 0.5 * f.big : 1);
    const fall = spec.kind === 'bottom' && L.vy < -1 && !ctx.input.burn && !(ctx.input.reel > 0.3) ? 0.55 : 0; // a worm drifting down on slack looks alive all by itself
    const m = Math.max(ctx.tech.avg, fall), techF = 0.2 + 0.88 * Math.pow(m, 1.15);
    let colorF = COLOR[rig.color][cond.clarity]; colorF *= colorF;
    if (rig.color === 'blackblue') colorF *= 1.08 - 0.12 * light; else if (rig.color === 'natural' || rig.color === 'bone') colorF *= 0.95 + 0.1 * light;
    const stealth = Math.pow(ctx.rod.stealth, cond.clarity === 'clear' ? 0.8 + 1.4 * light : cond.clarity === 'stain' ? 0.5 : 0.1);
    let lightF = 1, covF = 1;
    if (spec.kind === 'topwater') { lightF = 1.18 - 0.87 * smoothstep(0.25, 0.95, light) - 0.12 * smoothstep(8, 16, cond.wind); if (spec.weedless) lightF = Math.max(lightF, 0.88); }
    else if (spec.id === 'spinner') lightF = 0.92 + 0.2 * smoothstep(2, 11, cond.wind) - (cond.clarity === 'clear' ? 0.1 : 0);
    else if (spec.id === 'jerkbait') lightF = cond.clarity === 'dark' ? 0.8 : 1.06;
    else if (sp.light < 0.4 && spec.kind !== 'bottom') lightF = 1.05 - 0.12 * light;
    const c = L.inCover, home = f.home.type;
    if (c) covF = 1.12; if (home === 'pads') covF = spec.weedless ? 1.35 : spec.snag > 0.2 && spec.kind !== 'topwater' ? 0.7 : 1.08;
    else if (home === 'grass' && (spec.id === 'lipless' || spec.chase)) covF = 1.2; else if (spec.weedless) covF = home === 'grass' ? 1.1 : 0.62;
    else if (home === 'rock' && (spec.id === 'jig' || spec.id === 'deepcrank' || spec.id === 'jerkbait')) covF = 1.12;
    else if (spec.id === 'swimbait') covF = 1.1; else if (spec.id === 'worm' && f.home.h) covF = 1.18;
    let depthF = 1;
    if (useDepth) { const up = L.y - f.y, r = up > 0 ? 3.5 + cond.visibility * 0.17 + (sp.family === 'panfish' ? 0 : 1.5) : 3.2; const q = Math.max(0, Math.abs(up) - 1) / r; depthF = Math.exp(-q * q); if (spec.kind === 'topwater') depthF = Math.max(depthF, 0.6 * (1 - smoothstep(6, 16, up))); }
    const fresh = Math.exp(-0.55 * f.seen[li]) * Math.exp(-0.07 * ctx.press);
    let A = app * sizeF * techF * colorF * stealth * lightF * covF * depthF * fresh * (0.7 + 0.45 * cond.activity) * (0.72 + 0.34 * sp.aggression) * f.vigor * (1 - 0.12 * f.big * sp.wary);
    if (A > 0.8) A = 0.8 + 0.25 * (A - 0.8); // a perfect day is still fishing
    // biggest turn-off, normalised so an ordinary value is ~1
    let w = app / 0.85, why = 'not interested';
    const chk = (v, s) => { if (v < w) { w = v; why = s; } };
    if (app > 0.12) chk(sizeF / 0.95, 'wrong size'); chk(colorF, 'wrong color'); chk(stealth * 1.04, 'line shy'); chk(depthF + 0.12, 'lost sight'); chk(fresh * 1.1, 'not interested');
    // teach the right lesson: a patient bait being reeled along is too fast, whatever the reel speed
    const id = ctx.tech.view.id, patient = spec.kind === 'topwater' || spec.kind === 'bottom' || spec.kind === 'bobber' || spec.id === 'tube', steady = id === 'slow' || id === 'fast';
    chk(techF, ((ctx.input.burn || L.speed > 4.6) && (spec.works.fast || 0) < 0.8) || (patient && steady && L.speed > 1.5 && (spec.works[id] || 0) < 0.6) ? 'too fast' : 'too slow');
    f.why = w < 0.97 ? why : 'not interested';
    return A;
  }

  function set(f, mood) { f.mood = mood; f.moodT = 0; }
  function refuse(f, why, quiet) {
    if (f.mood !== 'roam' && !quiet) ctx.emit('refuse', f, why);
    set(f, why === 'spooked' ? 'spooked' : 'refuse'); f.cool = why === 'spooked' ? 25 : 9 + rng() * 6; f.nib = 0; f.called = 0; if (why !== 'lost sight') f.seen[LURE_IDX[ctx.spec.id]] += 0.45;
    fleePoint(f, why === 'spooked' ? 34 : 13);
  }
  function fleePoint(f, r) {
    const a = Math.atan2(f.x - ctx.L.x, f.z - ctx.L.z) + (rng() - 0.5) * 1.6;
    f.tx = f.x + Math.sin(a) * r; f.tz = f.z + Math.cos(a) * r; if (depthAt(f.tx, f.tz) < 2) { f.tx = f.hx; f.tz = f.hz; }
    f.ty = -Math.max(0.8, depthAt(f.x, f.z) - 1);
  }

  /** Called at cast time while everyone watches the lure fly: resident fish near the target ease into the strike zone. Only cover and depth matter here. */
  const pathS = [], cands = [], wts = [];
  function stage(L) {
    const x0 = L.targetX, z0 = L.targetZ, dx = L.tipX - x0, dz = L.tipZ - z0; pathS.length = 0; let rich = 0;
    ctx.lookers = 0; ctx.press = pressureAt(x0, z0, ctx.spec.id); addPressure(x0, z0, ctx.spec.id, 1);
    const pd = (x, z) => { const t = clamp(((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz + 1), 0, 0.62); return Math.hypot(x - x0 - dx * t, z - z0 - dz * t); };
    for (const s of STRUCTURES) if (Math.abs(s.x - x0) < 130 && Math.abs(s.z - z0) < 130) { const d = pd(s.x, s.z); if (d < s.r * 0.6 + 11) { pathS.push(s); rich += HEAVY[s.type] || 0.8; } }
    const open = !pathS.length && depthAt(x0, z0) > 9 ? 1 : 0;
    let want = pathS.length ? 1 + (rich > 1.5 ? 1 : 0) + (rng() < ctx.cond.activity ? 1 : 0) + (rng() < 0.35 ? 1 : 0) : open ? (rng() < 0.55 ? 2 : 0) : rng() < 0.25 ? 1 : 0;
    for (const f of fish) if (!f.gone && f.cool <= 0 && f.mood === 'roam' && Math.hypot(f.x - x0, f.z - z0) < 130 && pd(f.x, f.z) < 17) want--;
    // who around here would live on this cover? (big population + affinity)
    while (want-- > 0) {
      cands.length = wts.length = 0; let tot = 0; const s = pathS.length ? pathS[Math.floor(rng() * pathS.length)] : null;
      for (const f of fish) {
        if (f.gone || f.cool > 0 || f.mood !== 'roam' || Math.hypot(f.x - L.tipX, f.z - L.tipZ) < 30 || pd(f.x, f.z) < 38) continue;
        const D = Math.hypot(f.x - x0, f.z - z0); let w = s ? affinity(f.sp, s) : f.sp.cover.open || 0.04;
        w *= (D < 260 ? 1 : 0.35) * (ctx.spec.id === 'swimbait' ? 0.15 + 4 * f.big : 1 + 0.6 * f.big); if (w > 0.03) { cands.push(f); wts.push(w); tot += w; }
      }
      if (!cands.length) break;
      let r = rng() * tot, i = 0; while (i < cands.length - 1 && (r -= wts[i]) > 0) i++;
      const f = cands[i], home = s || { type: 'open', x: x0, z: z0, r: 30, h: 0, depth: depthAt(x0, z0) }; settle(f, home, rng);
      const p = wetNear(f.hx, f.hz, Math.min(14, home.r), rng);
      if (Math.hypot(p.x - L.tipX, p.z - L.tipZ) < 18) continue;
      f.x = f.tx = p.x; f.z = f.tz = p.z; f.y = f.ty = -clamp(lerp(f.sp.depth[0], f.sp.depth[1], 0.45), 0.8, depthAt(p.x, p.z) - 0.6);
    }
  }

  /** Splash-down: big hardware on calm skinny water clears the room, a small plip rings the dinner bell. */
  function splash(L) {
    const d = L.bottomDepth, calm = 1 - smoothstep(3, 9, ctx.cond.wind), thud = clamp((ctx.spec.weight - 0.3) * 0.7, 0, 0.8) * calm * (1 - smoothstep(4, 8, d));
    for (const f of fish) {
      if (f.gone || BUSY[f.mood] || f.mood === 'hooked') continue; const q = Math.hypot(f.x - L.x, f.z - L.z, f.y - L.y);
      if (q < 6 && rng() < thud * (0.5 + f.sp.wary)) { set(f, 'spooked'); f.cool = 14; fleePoint(f, 28); ctx.emit('refuse', f, 'spooked'); }
      else if (q < 22 && f.cool <= 0) f.heading = turnTo(f.heading, Math.atan2(L.x - f.x, L.z - f.z), 1.2);
    }
  }

  function roam(f, dt) {
    f.wait -= dt;
    const dx = f.tx - f.x, dz = f.tz - f.z, d = Math.hypot(dx, dz);
    if (f.wait <= 0 || d < 1.5) {
      const h = ctx.cond.hour, k = smoothstep(7, 11, h), bright = ctx.cond.light;
      const cx = lerp(f.dawnX, f.noonX, k), cz = lerp(f.dawnZ, f.noonZ, k), r = (f.home.type === 'open' ? 34 : SCHOOL[f.species] ? 11 : 8) * lerp(1.35, 0.75, bright * k);
      const a = rng() * 6.283, q = Math.sqrt(rng()) * r; f.tx = cx + Math.cos(a) * q; f.tz = cz + Math.sin(a) * q;
      const col = depthAt(f.tx, f.tz); if (col < MIN_DEPTH + 0.3) { f.tx = f.hx; f.tz = f.hz; }
      const pref = lerp(f.sp.depth[0], f.sp.depth[1], clamp(0.12 + 0.5 * k * (1.15 - f.sp.light) + 0.35 * f.u + 0.15 * f.big, 0, 1));
      let y = -Math.min(pref, Math.max(0.8, col - 0.7)); // hug the bottom in skinny water
      if (f.sp.soft && f.home.h) y = Math.max(y, -Math.max(1, col - f.home.h * 0.75 - 1)); // crappie hang over the brush
      f.ty = y; f.wait = 3 + rng() * 7; f.cruise = f.sp.speed * (0.06 + 0.1 * rng());
    }
    return f.cruise;
  }

  /** Fish tracking a moving point. */
  function swim(f, tx, ty, tz, want, dt, agile) {
    const dx = tx - f.x, dz = tz - f.z, d = Math.sqrt(dx * dx + dz * dz);
    if (d > 0.15) f.heading = turnTo(f.heading, Math.atan2(dx, dz), agile * dt);
    const face = Math.max(0.15, Math.cos(wrapPi(Math.atan2(dx, dz) - f.heading)));
    f.speed += (want * face - f.speed) * (1 - Math.exp(-(want > f.speed ? 5 : 3) * dt));
    const s = Math.min(f.speed * dt, d + 0.02); let nx = f.x + Math.sin(f.heading) * s, nz = f.z + Math.cos(f.heading) * s, g = groundY(nx, nz);
    if (g > -MIN_DEPTH) { // turn off the bank
      const g0 = groundY(f.x, f.z); if (g > g0 - 0.001) { nx = f.x; nz = f.z; g = g0; f.speed *= 0.6; f.tx = f.hx; f.tz = f.hz; f.wait = 4; f.heading = wrapPi(f.heading + 2.5 * dt);
        if (g0 > -MIN_DEPTH) { const t = towardDeep(f.x, f.z); nx += t.x * 2 * dt; nz += t.z * 2 * dt; g = groundY(nx, nz); } }
    }
    f.x = nx; f.z = nz;
    const vs = Math.max(0.8, want * 0.75), oy = f.y; f.y += clamp((ty - f.y) * 3, -vs, vs) * dt;
    clampY(f, g);
    const v = (f.y - oy) / dt; f.pitch += (clamp(Math.atan2(v, Math.max(1, f.speed)), -0.8, 0.8) - f.pitch) * Math.min(1, 6 * dt);
    f.roll *= Math.max(0, 1 - 4 * dt);
  }
  function clampY(f, g) { const pad = Math.min(0.2 + f.len / 60, 0.55); const lo = Math.min(g + pad, -0.4); f.y = clamp(f.y, lo, Math.max(lo, -0.4)); }

  function update(dt) {
    const L = ctx.L, live = ctx.live, cond = ctx.cond; let hot = 0, active = 0;
    S.trig = 1 + (L.trigT < 1.3 ? 1.1 : 0) + (L.tickT < 1.1 ? 2.2 : 0); const vib = !ctx.spec ? 0 : ctx.spec.id === 'lipless' || ctx.spec.id === 'spinner' || ctx.spec.id === 'deepcrank' || ctx.spec.id === 'popper' ? 7 : ctx.spec.kind === 'bottom' || ctx.spec.kind === 'bobber' ? 0 : 3;
    const range = Math.min(34, 13 + cond.visibility * 0.5 + vib);
    for (let i = 0; i < fish.length; i++) if (BUSY[fish[i].mood]) active++;
    S.active = active;
    for (let i = 0; i < fish.length; i++) {
      const f = fish[i]; if (f.gone || f.mood === 'hooked' || f.mood === 'caught' || f === ctx.biting) continue;
      const dx = L.x - f.x, dz = L.z - f.z, near = ctx.inWater ? Math.sqrt(dx * dx + dz * dz) : 999; f.d = near < 80 ? Math.sqrt(near * near + (L.y - f.y) ** 2) : near;
      f.acc += dt; f.tick++;
      const far = near > 150 && Math.abs(f.x - ctx.boat.x) + Math.abs(f.z - ctx.boat.z) > 200, skip = BUSY[f.mood] ? 1 : far ? 16 : near > 60 ? 4 : 1;
      if (f.tick % skip) continue;
      const h = Math.min(f.acc, 0.6); f.acc = 0; f.moodT += h; if (f.cool > 0) f.cool -= h;
      if (f.tick % 64 === 0) for (let k = 0; k < f.seen.length; k++) f.seen[k] *= 0.996;
      step(f, h, live, range);
      f.swim += h * (3 + f.speed * (26 / (f.len + 6))); if (f.swim > 1e4) f.swim -= 6283.185307;
      if (f.mouthT > 0) { f.mouthT -= h; f.mouth += (0.8 - f.mouth) * Math.min(1, 16 * h); } else f.mouth += (0.06 + 0.05 * Math.sin(f.swim * 0.4) - f.mouth) * Math.min(1, 6 * h);
      if (live && f.d < 40 && BUSY[f.mood] && f.interest > hot) hot = f.interest;
    }
    S.heat += (hot - S.heat) * Math.min(1, 5 * dt);
    if (live) call(dt);
  }

  /** Vibration carries: a bait that is worked right pulls neighbours in from past eyesight. */
  let callT = 0;
  function call(dt) {
    callT -= dt; if (callT > 0 || S.active > 0) return; callT = 0.8;
    const L = ctx.L; let best = null, bw = 0;
    for (const f of fish) {
      if (f.gone || f.mood !== 'roam' || f.cool > 0 || f.called > 0 || !(f.d > 22 && f.d < 120)) continue;
      const A = appeal(f, false), w = A * A * (1.2 - f.d / 130) * rng(); if (w > bw) { bw = w; best = f; }
    }
    if (best && rng() < bw * 0.75 * ctx.pity) { best.called = 14; best.tx = L.x + (rng() - 0.5) * 14; best.tz = L.z + (rng() - 0.5) * 14; }
  }

  function step(f, dt, live, range) {
    const L = ctx.L, cond = ctx.cond, wary = f.sp.wary * (0.55 + 0.8 * f.big);
    const bd = Math.hypot(ctx.boat.x - f.x, ctx.boat.z - f.z);
    if (f.interest > 0 && !BUSY[f.mood]) f.interest = Math.max(0, f.interest - dt * 0.8);
    switch (f.mood) {
      case 'roam': {
        let v = roam(f, dt);
        if (f.called > 0) { f.called -= dt; f.wait = 2; v = f.sp.speed * 0.62; if (!live) f.called = 0; else if (f.d > 14) { f.tx += (L.x - f.tx) * Math.min(1, dt); f.tz += (L.z - f.tz) * Math.min(1, dt); f.ty = Math.max(-depthAt(f.x, f.z) + 0.8, L.y - 1.5); } }
        swim(f, f.tx, f.ty, f.tz, v, dt, f.called > 0 ? 4 : 1.8);
        if (bd < 9 && depthAt(f.x, f.z) < 7 && rng() < dt * 0.25 * f.sp.wary) { set(f, 'spooked'); f.cool = 12; f.tx = f.x + (f.x - ctx.boat.x) * 3; f.tz = f.z + (f.z - ctx.boat.z) * 3; f.ty = f.y - 2; }
        if (live && f.d < range && f.cool <= 0 && S.active < 3 && L.life > 0.35) {
          f.A = appeal(f, true); const see = 1 - (f.d / range) ** 2, a = f.A - 0.08 - 0.06 * wary;
          if (a > 0 && rng() < dt * 2.6 * Math.min(1, a + 0.05) * (0.3 + 0.7 * see) * ctx.pity) { set(f, 'notice'); f.whim = rng() > 0.32 / (1 + 0.6 * ctx.lookers++) ? 0.34 + 0.24 * rng() : 0.8 + 0.4 * rng(); f.interest = Math.min(0.3, f.A * 0.5); f.patience = 2.5 + rng() * 3.5; f.lost = 0; f.called = 0; ctx.emit('notice', f); }
        }
        break;
      }
      case 'notice': case 'follow': case 'inspect': {
        if (!live) { set(f, 'roam'); f.wait = 0; break; }
        if ((f.tick & 3) === 0 || f.A === 0) f.A = appeal(f, f.mood !== 'inspect' || f.d > 6);
        const goal = clamp(f.A * f.whim, 0, 1.05); f.interest += clamp(goal - f.interest, -0.5 * dt, 1.1 * dt);
        if (f.d > range + 9) f.lost += dt; else f.lost = Math.max(0, f.lost - dt);
        if (f.lost > 1.2) { refuse(f, 'lost sight'); break; }
        if (bd < 11 && rng() < dt * (cond.clarity === 'clear' ? 0.55 : 0.28) * (0.5 + wary)) { refuse(f, 'spooked'); break; }
        const panfish = f.sp.family === 'panfish', hl = Math.hypot(L.vx, L.vz), mx = hl > 0.4 ? L.vx / hl : Math.sin(L.heading), mz = hl > 0.4 ? L.vz / hl : Math.cos(L.heading);
        if (f.mood === 'notice') {
          swim(f, L.x, lerp(f.y, L.y, 0.5), L.z, f.sp.speed * 0.12, dt, 5);
          if (f.moodT > 0.45 && f.interest > 0.17) { set(f, 'follow'); ctx.emit('follow', f); } else if (f.moodT > 2.4) refuse(f, f.why);
          break;
        }
        // trail behind and a touch below; press closer as they get hot
        const gap = f.mood === 'follow' ? 2.6 + f.len / 14 - f.interest : (panfish ? 0.45 : 0.9) + f.len / 24 + 0.35 * Math.sin(f.moodT * 2.4 + f.id), ang = f.id * 2.4;
        const tx = L.x - mx * gap + Math.sin(ang) * 0.5, tz = L.z - mz * gap + Math.cos(ang) * 0.5, ty = L.y - (f.mood === 'follow' ? 0.9 : 0.25);
        const dd = Math.hypot(tx - f.x, tz - f.z), v = Math.min(f.sp.speed * 0.95, L.speed + dd * (f.mood === 'follow' ? 1.3 : 2.2));
        swim(f, tx, ty, tz, v, dt, 6); if (dd < 1) f.heading = turnTo(f.heading, Math.atan2(L.x - f.x, L.z - f.z), 5 * dt);
        if (f.mood === 'follow' && f.d < gap + 1.6 && f.moodT > 0.35) { set(f, 'inspect'); }
        else if (f.mood === 'inspect' && f.d > gap + 5) set(f, 'follow');
        if (f.mood === 'inspect' && f.mouthT <= 0 && rng() < dt * (panfish ? 1.1 : 0.35) * f.interest) { f.mouthT = 0.22; f.roll = (rng() - 0.5) * 0.9; } // flare / nip
        const need = 0.24 + 0.16 * wary, hot = Math.max(0, f.interest - need);
        const reach = f.d < (panfish ? 4 : 9);
        const run = !ctx.spec.chase || panfish ? 1 : ctx.input.burn ? 2.4 : L.speed < 2.2 ? 0.35 : 1; // it is getting away; parked, it is just hair
        const haz = (0.95 * Math.pow(hot, 1.9) * S.trig * run + 0.105 * run) * ctx.pity * (f.mood === 'inspect' ? 1 : 0.55) * (0.65 + 0.4 * f.sp.aggression);
        if (reach && L.life > 0.7 && !ctx.striker && rng() < dt * haz) { set(f, 'strike'); ctx.striker = f; f.nib = -1; break; }
        f.patience -= dt * (f.interest < need + 0.08 ? 1.6 : 0.6);
        if (f.patience <= 0 || (f.moodT > 1.6 && f.interest < 0.14)) refuse(f, f.why);
        break;
      }
      case 'strike': {
        if (!live) { ctx.striker = null; set(f, 'roam'); break; }
        const slowBite = ctx.spec.kind === 'bottom' || ctx.spec.kind === 'bobber';
        if (f.nib > 0) { // mouthing the bait
          f.nib -= dt; f.nibCd -= dt; const r = f.len / 24;
          swim(f, L.x - Math.sin(f.heading) * r, L.y, L.z - Math.cos(f.heading) * r, Math.min(f.sp.speed, L.speed + 1.5), dt, 4);
          if (f.nibCd <= 0) { f.nibCd = 0.3 + rng() * 0.25; f.mouthT = 0.14; L.py += (rng() - 0.6) * 1.6; ctx.emit('nibble', f); }
          if (f.d > 7) { ctx.striker = null; set(f, 'follow'); } else if (f.nib <= 0) ctx.onStrike(f);
          break;
        }
        f.mouthT = 0.2; const r = f.len / 24;
        swim(f, L.x, L.y, L.z, f.sp.speed * 1.15 + L.speed * 0.6, dt, 14);
        if (f.d < r + 0.75) { if (slowBite) { f.nib = 0.45 + rng() * 0.8; f.nibCd = 0; } else ctx.onStrike(f); } else if (f.moodT > 2.2) { ctx.striker = null; set(f, 'follow'); }
        break;
      }
      case 'refuse': swim(f, f.tx, f.ty, f.tz, f.sp.speed * 0.28, dt, 4); if (f.moodT > 2.6) { set(f, 'roam'); f.wait = 0; } break;
      case 'spooked': swim(f, f.tx, f.ty, f.tz, f.sp.speed * (f.moodT < 1.4 ? 1.1 : 0.4), dt, 9); if (f.moodT > 3.5) { set(f, 'roam'); f.wait = 0; } break;
    }
  }

  /** New resident to replace a kept fish. */
  function respawn(old) {
    const sp = old.sp; let far = null;
    for (let i = 0; i < 12; i++) { const h = pickHome(sp, rng); far = h; if (Math.hypot(h.x - ctx.boat.x, h.z - ctx.boat.z) > 200) break; }
    const f = makeFish(ctx.nextId++, sp, quantLen(sp, rng(), rng), far, rng); fish[fish.indexOf(old)] = f; return f;
  }
  return { update, stage, splash, appeal, refuse, set, respawn, clampY, addPressure, state: S };
}
