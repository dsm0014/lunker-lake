import test from 'node:test';
import assert from 'node:assert/strict';
import { LAKE, LAKE_BOUNDS, SPAWN, SPOTS, STRUCTURES, depthAt, groundY, isWater, findDepthNear } from '../src/sim/lake.js';
import { LURES, TECHNIQUES } from '../src/sim/tackle.js';
import { SPECIES } from '../src/sim/species.js';
import { createSim, bestFor } from '../src/sim/sim.js';
import { HANDS, beats, conditions, input } from './support/bots.mjs';

const DT = 1 / 60;
/** An empty lake (no fish) with a lure cast into `depth` ft of open water. */
function rigUp(lure, { rod = 'baitcast', depth = 16, power = 0.7, leader = 4, x, z, wind = 0 } = {}) {
  const sim = createSim({ conditions: conditions({ wind }), seed: 4 }); for (const f of sim.fish) f.gone = true;
  const p = x === undefined ? findDepthNear(-200, 10, depth, 1) : { x, z }, d = 60;
  let heading = 0, best = 1e9; // stand 60 ft off over the most similar bottom
  for (let a = 0; a < 6.28; a += 0.2) { let e = 0; for (let q = 0; q <= d; q += 6) e += Math.abs(depthAt(p.x - Math.sin(a) * q, p.z - Math.cos(a) * q) - depth); if (e < best) { best = e; heading = a; } }
  const bx = p.x - Math.sin(heading) * d, bz = p.z - Math.cos(heading) * d; sim.setBoat(bx, bz);
  sim.cast({ x: bx, z: bz, heading, power, rig: { lure, color: 'green', rod, leader } });
  return sim;
}
function work(sim, seconds, hands = HANDS.nothing, each) {
  const i = input(), e = beats(); const n = Math.round(seconds / DT);
  for (let k = 0; k < n; k++) {
    if (sim.state === 'working') { e.time(k * DT); i.reel = i.rodX = i.rodY = 0; i.burn = i.twitch = i.set = false; hands(i, k * DT, e, sim); }
    sim.update(DT, i); if (each && each(sim, k * DT) === false) break;
  }
  return sim;
}
const land = (sim) => { const i = input(); let g = 0; while (sim.state === 'flight' && g++ < 600) sim.update(DT, i); return sim; };

test('lake: spots are wet, structures sit on the bottom, bounds contain the water', () => {
  for (const s of SPOTS.filter((q) => q.id !== 'ramp' && q.id !== 'island')) assert.ok(isWater(s.x, s.z), s.id);
  for (const s of STRUCTURES) { assert.ok(isWater(s.x, s.z), s.type + s.id); assert.ok(s.depth > 0.5, s.type + ' depth'); assert.ok(Math.abs(s.depth - depthAt(s.x, s.z)) < 1e-9); }
  for (let x = LAKE_BOUNDS.minX; x <= LAKE_BOUNDS.maxX; x += 20) { assert.ok(!isWater(x, LAKE_BOUNDS.minZ)); assert.ok(!isWater(x, LAKE_BOUNDS.maxZ)); }
  for (let x = -700; x < 700; x += 37) for (let z = -500; z < 500; z += 37) { const g = groundY(x, z); assert.ok(Number.isFinite(g)); assert.equal(g <= 0, isWater(x, z) || g === 0); }
  assert.ok(depthAt(SPAWN.x, SPAWN.z) > 5);
});

test('cast: flies an arc, distance follows power and rod match, stops at the bank', () => {
  const dist = (o) => { const s = rigUp(o.lure, o); let top = 0; const x = s.lure.x, z = s.lure.z; while (s.state === 'flight') { s.update(DT, input()); top = Math.max(top, s.lure.y); } assert.ok(top > 7.5); return Math.hypot(s.lure.x - x, s.lure.z - z); };
  const full = dist({ lure: 'spinner', power: 0.6 }), half = dist({ lure: 'spinner', power: 0.3 }), wrong = dist({ lure: 'tube', power: 0.6 });
  assert.ok(Math.abs(full - 69) < 3, `${full}`); assert.ok(Math.abs(half - full / 2) < 3); assert.ok(wrong < full * 0.6);
  const s = createSim({ conditions: conditions(), seed: 1 }); const p = findDepthNear(-40, 200, 6, 1);
  s.cast({ x: p.x, z: p.z, heading: 0, power: 1, rig: { lure: 'jig', color: 'green', rod: 'heavy', leader: 4 } }); land(s); assert.ok(isWater(s.lure.x, s.lure.z));
  assert.equal(s.state, 'working'); assert.ok(s.takeEvents().some((e) => e.type === 'splash'));
});

test('topwater stays on top and a twitch travels 0.5 to 2 ft', () => {
  for (const id of ['popper', 'walker', 'frog', 'toad']) {
    const s = land(rigUp(id)); work(s, 1); const x = s.lure.x, z = s.lure.z, h = s.lure.heading; let yaw = 0;
    work(s, 1, (i, t) => { i.twitch = t === 0; }, (q) => { assert.ok(q.lure.y > -0.4 && q.lure.y <= 0); yaw = Math.max(yaw, Math.abs(q.lure.heading - h)); });
    const d = Math.hypot(s.lure.x - x, s.lure.z - z); assert.ok(d > 0.5 && d < 2, `${id} ${d}`); if (id === 'walker') assert.ok(yaw > 0.4, 'walks side to side');
    assert.ok(s.takeEvents().some((e) => e.type === 'surface' && e.kind === (id === 'popper' ? 'pop' : 'walk')));
  }
});

test('walker alternates left and right', () => {
  const s = land(rigUp('walker')); let prev = 0, flips = 0; const base = s.lure.heading;
  work(s, 5, HANDS.walk, (q) => { const y = Math.sin(q.lure.heading - base); if (Math.abs(y) > 0.25 && Math.sign(y) !== prev) { flips++; prev = Math.sign(y); } }); assert.ok(flips >= 5, `${flips}`);
});

test('divers dig down while pulled, then float or suspend on the pause', () => {
  const dive = {};
  for (const [id, lo, hi] of [['squarebill', 3, 6.5], ['deepcrank', 10, 19.5], ['jerkbait', 3.5, 7]]) {
    const s = land(rigUp(id, { depth: 22, power: 0.9 })); let deep = 0; work(s, id === 'deepcrank' ? 10 : 5, HANDS.slow, (q) => { deep = Math.max(deep, q.lure.depth); }); dive[id] = deep; assert.ok(deep > lo && deep < hi, `${id} ${deep}`);
    const y = s.lure.y; work(s, 1.5); if (id === 'jerkbait') assert.ok(Math.abs(s.lure.y - y) < 0.7, 'suspends'); else assert.ok(s.lure.y > y + 0.6, id + ' floats up');
  }
  const s = land(rigUp('deepcrank', { depth: 11, power: 0.9 })); let dug = false; work(s, 9, HANDS.slow, (q) => { dug ||= q.lure.onBottom; }); assert.ok(dug, 'grinds bottom shallower than its lip');
});

test('sinking baits fall on slack, hold on a steady reel, plane up on a burn', () => {
  for (const id of ['spinner', 'lipless', 'swimbait', 'tube', 'beetle']) {
    const L = LURES.find((l) => l.id === id), s = land(rigUp(id, { rod: L.weight < 0.1 ? 'ultralight' : L.weight > 1 ? 'heavy' : 'baitcast', depth: 22 }));
    work(s, 3); const d0 = s.lure.depth; assert.ok(d0 > L.sink * 2 && d0 < L.sink * 3.6, `${id} fell ${d0}`);
    work(s, 2, HANDS.slow); assert.ok(Math.abs(s.lure.depth - d0) < 2, `${id} holds ${d0} -> ${s.lure.depth}`); const d1 = s.lure.depth; work(s, 1.5, HANDS.fast); assert.ok(s.lure.depth < d1 - 0.3, id + ' climbs');
  }
});

test('bottom baits hit bottom, hop on a twitch or lift, and fall back', () => {
  for (const id of ['worm', 'jig', 'dropshot']) {
    const s = land(rigUp(id, { depth: 12 })); work(s, 8); assert.ok(s.lure.onBottom, id); assert.ok(s.takeEvents().some((e) => e.type === 'bottom'));
    for (const hop of [(i, t) => { i.twitch = t === 0; }, (i, t) => { i.rodY = t < 0.5 ? 1 : 0; }]) {
      const y = s.lure.y; let top = y; work(s, 3, hop, (q) => { top = Math.max(top, q.lure.y); }); if (id !== 'dropshot') assert.ok(top > y + 0.5 && top < y + 5, `${id} hop ${top - y}`); assert.ok(s.lure.onBottom, id + ' back down');
    }
  }
});

test('bobber floats with the bait on its leader, clamped off the bottom', () => {
  const s = land(rigUp('cricket', { rod: 'ultralight', depth: 14, leader: 6 })); work(s, 5); assert.ok(Math.abs(s.lure.depth - 6) < 0.4, `${s.lure.depth}`); assert.equal(s.lure.bobber.y, 0);
  const q = land(rigUp('minnow', { rod: 'ultralight', depth: 6, leader: 12 })); work(q, 7); assert.ok(q.lure.y > groundY(q.lure.x, q.lure.z)); assert.ok(q.lure.depth > 3);
});

test('rod sweeps swing the lure sideways and the reel brings it home', () => {
  const s = land(rigUp('spinner')); const L = s.lure, h = Math.atan2(L.x - L.tipX, L.z - L.tipZ), x = L.x, z = L.z; work(s, 1.5, (i) => { i.rodX = 1; });
  const right = (L.x - x) * -Math.cos(h) + (L.z - z) * Math.sin(h); assert.ok(right > 0.8 && right < 5, `${right}`);
  work(s, 40, HANDS.slow, (q) => q.state === 'working'); assert.equal(s.state, 'idle'); assert.ok(s.takeEvents().some((e) => e.type === 'retrieved'));
});

test('motion is continuous: no teleporting or spinning at 60 fps', () => {
  for (const l of LURES) for (const h of ['walk', 'stopgo', 'rip']) {
    const s = land(rigUp(l.id, { depth: 9, rod: l.weight < 0.25 ? 'ultralight' : 'baitcast' })); let { x, y, z } = s.lure; const L = s.lure;
    work(s, 10, HANDS[h], (q) => { if (q.state !== 'working') return false; const d = Math.hypot(L.x - x, L.y - y, L.z - z); assert.ok(d < 0.42, `${l.id} jumped ${d}`); for (const k of ['pitch', 'roll', 'heading', 'action']) assert.ok(Number.isFinite(L[k])); assert.ok(Math.abs(L.pitch) < 1.6 && L.action >= 0 && L.action <= 1.01); assert.ok(L.y >= Math.min(groundY(L.x, L.z), 0) - 0.05); ({ x, y, z } = L); });
  }
});

// ---- technique reader ----
const READ = [['slow', 'spinner'], ['fast', 'lipless'], ['stopgo', 'squarebill'], ['twitch', 'jerkbait'], ['walk', 'walker'], ['pop', 'popper'], ['hop', 'jig'], ['drag', 'worm'], ['dead', 'cricket'], ['jig', 'tube'], ['jig', 'dropshot'], ['rip', 'lipless'], ['walk', 'frog'], ['pop', 'frog'], ['slow', 'beetle'], ['hop', 'worm'], ['dead', 'minnow'], ['stopgo', 'deepcrank'], ['slow', 'toad'], ['fast', 'bucktail'], ['drag', 'urchin'], ['dead', 'cutbait']];
test('every technique is recognised, scored well and does not flicker', () => {
  const seen = new Set();
  for (const [id, lure] of READ) {
    const s = land(rigUp(lure, { depth: 8, power: 1, rod: ['tube', 'beetle', 'cricket', 'minnow'].includes(lure) ? 'ultralight' : 'baitcast' })); const counts = {}; let q = 0, n = 0, flips = 0, last = null, from = LURES.find((l) => l.id === lure).kind === 'bottom' ? 99 : 4.5; // bottom baits count from touchdown
    work(s, 18, HANDS[id], (w, t) => { if (w.state !== 'working') return false; if (from > 90 && w.lure.onBottom) from = Math.max(4.5, t + 2.5); if (t < from) return; const T = w.technique; n++; counts[T.id] = (counts[T.id] || 0) + 1; if (T.id === id) q += T.quality; if (T.id !== last) { flips++; last = T.id; } assert.ok(T.quality >= 0 && T.quality <= 1 && T.beat >= 0 && T.beat <= 1); });
    const share = (counts[id] || 0) / n; assert.ok(n > 200, `${lure} came home early`); assert.ok(share > 0.75, `${id} on ${lure}: ${JSON.stringify(counts)}`); assert.ok(q / (counts[id] || 1) > 0.6, `${id} on ${lure} quality ${q / counts[id]}`); assert.ok(flips <= 6, `${id} on ${lure} flickered ${flips}`); seen.add(id);
  }
  assert.deepEqual([...seen].sort(), Object.keys(TECHNIQUES).sort());
});

test('rhythm is worth more than mashing', () => {
  const score = (h) => { const s = land(rigUp('walker', { power: 1 })); let q = 0, n = 0; work(s, 7, h, (w, t) => { if (t > 3) { q += w.technique.match; n++; } }); return q / n; };
  const steady = score(HANDS.walk), mash = score((i, t, e) => { i.twitch = e(0.13); }), sloppy = score((i, t) => { i.twitch = [0.2, 0.5, 1.9, 2.2, 3.9, 4.3, 4.5, 6].some((q) => Math.abs(t - q) < DT / 2); });
  assert.ok(steady > 0.8, `${steady}`); assert.ok(mash < steady * 0.4, `${mash}`); assert.ok(sloppy < steady * 0.8, `${sloppy}`);
});

test('bestFor suggests lures whose technique they are built for', () => {
  for (const s of SPOTS) for (const h of [6, 9, 14]) { const t = bestFor(s.id, conditions({ hour: h })); assert.ok(t.length >= 1 && t.length <= 3, s.id); for (const b of t) { const l = LURES.find((q) => q.id === b.lure); assert.ok(l && l.works[b.technique] >= 0.75, `${b.lure} ${b.technique}`); assert.ok(b.why.length > 8); } }
  assert.deepEqual(bestFor('nowhere', conditions()), []);
});

test('population is deterministic, sized right and lives in the water', () => {
  const a = createSim({ conditions: conditions(), seed: 9 }).fish, b = createSim({ conditions: conditions(), seed: 9 }).fish; assert.equal(a.length, Object.values(LAKE.fish).reduce((n, c) => n + c, 0));
  a.forEach((f, i) => { assert.equal(f.x, b[i].x); assert.equal(f.len, b[i].len); const sp = SPECIES.find((s) => s.id === f.species); assert.ok(f.len >= sp.len[0] && f.len <= sp.len[1]); assert.ok(depthAt(f.x, f.z) > 1, f.species); assert.ok(f.y < 0 && f.y > groundY(f.x, f.z)); });
  assert.ok(a.filter((f) => f.weight > 8).length >= 1, 'a giant lives here');
});
