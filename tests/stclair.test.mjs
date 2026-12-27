// Lake St. Clair: the same promises the home lake makes, kept on different water with different fish.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as lake from '../src/sim/lake.js';
import { LURES, LURE } from '../src/sim/tackle.js';
import { SPECIES, SPECIES_BY_ID } from '../src/sim/species.js';
import { createSim, bestFor } from '../src/sim/sim.js';
import { makeConditions } from '../src/sim/conditions.js';
import { isKeeper, makeField, standings, whyNot } from '../src/core/tournament.js';
import { makeRng } from '../src/core/rng.js';
import { HANDS, aim, beats, conditions, fightHands, fishBot, input } from './support/bots.mjs';

lake.setLake('stclair');
const { LAKE_BOUNDS: B, LAKE, SPOTS, STRUCTURES, SPAWN, depthAt, groundY, isWater } = lake;
const bc = 'baitcast', ul = 'ultralight', hv = 'heavy', is = (...ids) => (f) => ids.includes(f.species);

test('st clair: water stays in bounds, spots hold cover, structures sit on the bottom', () => {
  for (let x = B.minX; x <= B.maxX; x += 5) { assert.ok(!isWater(x, B.minZ), `north edge ${x}`); assert.ok(!isWater(x, B.maxZ), `south edge ${x}`); }
  for (let z = B.minZ; z <= B.maxZ; z += 5) { assert.ok(!isWater(B.minX, z), `west edge ${z}`); assert.ok(!isWater(B.maxX, z), `east edge ${z}`); }
  const c = LAKE.chart; for (let x = B.minX; x <= B.maxX; x += 6) for (let z = B.minZ; z <= B.maxZ; z += 6) if (isWater(x, z)) assert.ok(x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1, `off the chart at ${x},${z}`);
  for (const s of SPOTS) { if (s.id !== 'ramp' && s.id !== 'peche') assert.ok(isWater(s.x, s.z), s.id); assert.ok(STRUCTURES.some((o) => lake.spotAt(o.x, o.z) === s), `${s.id} has no cover`); }
  for (const s of STRUCTURES) { assert.ok(isWater(s.x, s.z) && s.depth > 0.5, s.type + s.id); assert.equal(s.depth, depthAt(s.x, s.z)); }
  assert.ok(depthAt(SPAWN.x, SPAWN.z) > 5);
});
test('st clair: a boat can run from the ramp to every spot', () => {
  const S = 8, key = (i, j) => i * 1000 + j, seen = new Set(), q = [[Math.round(SPAWN.x / S), Math.round(SPAWN.z / S)]]; seen.add(key(...q[0]));
  while (q.length) { const [i, j] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = key(i + a, j + b); if (!seen.has(k) && depthAt((i + a) * S, (j + b) * S) > 1.5) { seen.add(k); q.push([i + a, j + b]); } } }
  for (const s of SPOTS) { let ok = false; for (let i = -12; i <= 12 && !ok; i++) for (let j = -12; j <= 12; j++) if (seen.has(key(Math.round(s.x / S) + i, Math.round(s.z / S) + j))) { ok = true; break; } assert.ok(ok, s.id); }
});
test('switching lakes swaps everything and switching back restores it', () => {
  const north = lake.STRUCTURES, g = lake.groundY(0, 0);
  lake.setLake('pinhook'); assert.notEqual(lake.STRUCTURES, north); assert.equal(lake.SPOTS[0].name, 'Pinhook Ramp'); const south = createSim({ conditions: conditions(), seed: 3 }).fish; assert.ok(south.every((f) => lake.LAKE.fish[f.species])); assert.ok(south.some((f) => f.species === 'bluegill'));
  assert.ok(isKeeper({ species: 'largemouth', len: 12.5 })); assert.ok(!isKeeper({ species: 'muskellunge', len: 50 }));
  assert.equal(lake.setLake('no such lake').id, 'pinhook');
  lake.setLake('stclair'); assert.equal(lake.STRUCTURES, north); assert.equal(lake.groundY(0, 0), g);
});
test('st clair: cold water, its own fish, all of them wet', () => {
  for (let s = 0; s < 40; s++) { const c = makeConditions(s); assert.ok(c.tempF >= 42 && c.tempF <= 57); assert.notEqual(c.clarity, 'dark'); }
  const a = createSim({ conditions: conditions(), seed: 9 }).fish, n = {}; for (const f of a) n[f.species] = (n[f.species] || 0) + 1; assert.deepEqual(n, LAKE.fish);
  for (const f of a) { const sp = f.sp; assert.ok(f.len >= sp.len[0] && f.len <= sp.len[1]); assert.ok(depthAt(f.x, f.z) > 1, f.species); assert.ok(f.y < 0 && f.y > groundY(f.x, f.z), f.species); }
  assert.ok(a.some((f) => f.species === 'muskellunge' && f.weight > 25), 'a giant lives here');
});
test('every lake lists real species, and every species lives somewhere', () => {
  const all = new Set(lake.LAKE_IDS.flatMap((id) => { const l = lake.getLake(id); for (const k of [...Object.keys(l.fish), ...Object.keys(l.keep), ...l.faces]) assert.ok(SPECIES_BY_ID[k], k); for (const p of l.picks) assert.ok(l.SPOTS.some((s) => s.id === p), p); return Object.keys(l.fish); }));
  for (const s of SPECIES) { assert.ok(all.has(s.id), s.id); for (const l of Object.keys(s.lures)) assert.ok(LURE[l], `${s.id} ${l}`); }
});
test('st clair: Hank has advice for every spot, on lures that can do it', () => {
  for (const s of SPOTS) for (const hour of [6, 9, 14]) for (const clarity of ['clear', 'dark']) { const t = bestFor(s.id, conditions({ hour, clarity })); assert.ok(t.length >= 1 && t.length <= 3, s.id); for (const b of t) assert.ok(LURE[b.lure].works[b.technique] >= 0.75, `${b.lure} ${b.technique}`); }
});
test('cold water rules: what weighs in, what gets explained, and a beatable field', () => {
  assert.ok(isKeeper({ species: 'muskellunge', len: 43 })); assert.ok(!isKeeper({ species: 'muskellunge', len: 40 })); assert.match(whyNot({ species: 'muskellunge', len: 40 }), /42 inches/);
  assert.ok(!isKeeper({ species: 'sturgeon', len: 60 })); assert.match(whyNot({ species: 'sturgeon', len: 60 }), /protected/); assert.match(whyNot({ species: 'yellowperch', len: 9 }), /Panfish/);
  const wins = []; for (let s = 0; s < 60; s++) wins.push(standings(makeField(makeConditions(s)), 16, [])[0].total); wins.sort((a, b) => a - b); assert.ok(wins[30] > 16 && wins[30] < 45, `median winning bag ${wins[30]}`);
});

//  name, spot, cover, rig, good hands, bad hands, conditions, which fish count, minimum bites per cast
const PLAYS = [
  ['spinner in the weeds: pike', 'anchor', 'grass', { lure: 'spinner', color: 'chart', rod: bc }, 'slow', 'mash', { wind: 9 }, is('northernpike', 'muskellunge'), 0.33],
  ['frog on the pads: pike', 'mitchells', 'pads', { lure: 'frog', color: 'green', rod: hv }, 'walk', 'mash', { hour: 6.4 }, is('northernpike'), 0.33],
  ['minnow on the bottom: catfish', 'thames', 'timber', { lure: 'minnow', color: 'natural', rod: ul, leader: 9 }, 'dead', 'mash', {}, is('channelcat'), 0.33],
  ['worm in the mud: catfish', 'thames', 'timber', { lure: 'worm', color: 'green', rod: bc }, 'drag', 'fast', {}, is('channelcat'), 0.33],
  ['jig on the reef: smallmouth, walleye', 'belle', 'rock', { lure: 'jig', color: 'green', rod: bc }, 'drag', 'fast', {}, is('smallmouth', 'walleye'), 0.33],
  ['jig in the river: walleye', 'southchannel', 'rock', { lure: 'jig', color: 'chart', rod: bc }, 'hop', 'fast', {}, is('walleye'), 0.33],
  ['tube in the weeds: perch', 'flats', 'grass', { lure: 'tube', color: 'chart', rod: ul }, 'jig', 'fast', {}, is('yellowperch'), 0.33],
  ['toad over the pads: pike', 'mitchells', 'pads', { lure: 'toad', color: 'blackblue', rod: hv }, 'slow', 'mash', { hour: 6.4 }, is('northernpike'), 0.33],
  ['bucktail over the weeds: pike, muskie', 'anchor', 'grass', { lure: 'bucktail', color: 'chart', rod: hv }, 'fast', 'nothing', {}, is('northernpike', 'muskellunge'), 0.33],
  ['cut bait in the mud: catfish', 'thames', 'timber', { lure: 'cutbait', color: 'natural', rod: bc }, 'dead', 'fast', {}, is('channelcat'), 0.33],
  ['cut bait in the river: sturgeon', 'southchannel', 'rock', { lure: 'cutbait', color: 'natural', rod: hv }, 'dead', 'fast', {}, is('sturgeon'), 0.1],
  ['urchin on the reef: smallmouth, rock bass', 'belle', 'rock', { lure: 'urchin', color: 'green', rod: bc }, 'drag', 'fast', { clarity: 'clear' }, is('smallmouth', 'rockbass', 'walleye'), 0.33],
  ['beetle by the wall: panfish', 'mileroads', 'dock', { lure: 'beetle', color: 'chart', rod: ul }, 'slow', 'mash', {}, is('yellowperch', 'rockbass'), 0.33],
];
for (const p of PLAYS) test(`bites: ${p[0]}`, (t) => {
  const run = (h) => { let bites = 0, casts = 0; for (const seed of [11, 12, 13]) { const r = fishBot({ seed, spot: p[1], type: p[2], rig: p[3], hands: HANDS[h], cond: p[6], casts: 14, count: p[7] }); bites += r.bites; casts += r.casts; for (const id in r.species) got[id] = (got[id] || 0) + r.species[id]; } return bites / casts; }, got = {};
  const good = run(p[4]), mix = JSON.stringify(got), bad = run(p[5]); t.diagnostic(`good ${good.toFixed(2)} bad ${bad.toFixed(2)} ${mix}`);
  assert.ok(good >= p[8], `got ${good}`); assert.ok(good >= 5 * bad, `good ${good} vs bad ${bad}`);
});
test('bucktail: the muskie lure, and still not an easy one', (t) => {
  let bites = 0, casts = 0; for (const seed of [21, 22, 23, 24]) { const r = fishBot({ seed, spot: 'shipping', type: 'rock', rig: { lure: 'bucktail', color: 'chart', rod: hv }, hands: HANDS.fast, casts: 14, count: is('muskellunge') }); bites += r.bites; casts += r.casts; }
  t.diagnostic(`${bites} in ${casts} casts`); assert.ok(bites >= 3 && bites / casts < 0.4, `${bites} in ${casts}`);
});
test('the toad gurgles while you reel and shuts up when you stop', () => {
  const sim = createSim({ conditions: conditions(), seed: 3 }), rig = { lure: 'toad', color: 'green', rod: bc, leader: 4 }, i = input(), a = aim(makeRng(3), 'mitchells', 'pads', rig); sim.setBoat(a.x, a.z); sim.cast({ ...a, rig }); while (sim.state === 'flight') sim.update(1 / 30, i);
  const buzz = (reel) => { sim.takeEvents(); i.reel = reel; for (let k = 0; k < 60; k++) sim.update(1 / 30, i); return sim.takeEvents().filter((e) => e.type === 'surface' && e.kind === 'buzz').length; };
  assert.ok(buzz(1) >= 4); buzz(0); assert.equal(buzz(0), 0);
});
test('muskie: a rare bite that you can still go looking for', (t) => {
  let bites = 0, casts = 0; for (const seed of [21, 22, 23, 24]) { const r = fishBot({ seed, spot: 'shipping', type: 'rock', rig: { lure: 'swimbait', color: 'natural', rod: hv }, hands: HANDS.slow, casts: 14, count: is('muskellunge') }); bites += r.bites; casts += r.casts; }
  t.diagnostic(`${bites} in ${casts} casts`); assert.ok(bites >= 3 && bites / casts < 0.4, `${bites} in ${casts}`);
});

function battle(sp, lb, lure, rod, hands) {
  let wins = 0, time = 0; const N = 10, why = {};
  for (let s = 1; s <= N; s++) {
    const sim = createSim({ conditions: conditions(), seed: s }), rig = { lure, color: 'green', rod, leader: 4 }, i = input(), a = aim(makeRng(s), 'belle', 'rock', rig); sim.setBoat(a.x, a.z); sim.cast({ ...a, rig }); while (sim.state === 'flight') sim.update(1 / 30, i);
    const f = sim.fish.filter((q) => q.species === sp).sort((p, q) => Math.abs(p.weight - lb) - Math.abs(q.weight - lb))[0]; f.weight = lb; f.x = sim.lure.x; f.z = sim.lure.z; f.y = -1.5; sim._hook(f);
    let k = 0; while (sim.state === 'fight' && k++ < 7200) { hands(sim.fight, i); sim.update(1 / 30, i); assert.ok(Number.isFinite(f.x + f.y + f.z)); assert.ok(depthAt(f.x, f.z) > 0.2, 'beached'); }
    for (const e of sim.takeEvents()) if (e.type === 'lost') why[e.reason] = (why[e.reason] || 0) + 1; if (sim.state === 'landed') { wins++; time += k / 30; }
  }
  return { win: wins / N, time: time / Math.max(1, wins), why };
}
test('fight: giants are wars you can win, and lose', (t) => {
  for (const [sp, lb, lure, rod, lo, hi, min] of [['yellowperch', 0.4, 'tube', ul, 3, 12, 0.9], ['walleye', 3, 'jig', bc, 7, 20, 0.9], ['northernpike', 6, 'spinner', bc, 12, 40, 0.8], ['channelcat', 7, 'worm', bc, 20, 55, 0.8], ['muskellunge', 34, 'swimbait', hv, 35, 100, 0.7], ['sturgeon', 40, 'worm', hv, 35, 120, 0.7]]) {
    const r = battle(sp, lb, lure, rod, fightHands); t.diagnostic(`${lb} lb ${sp}: ${r.win * 100}% in ${r.time.toFixed(0)}s ${JSON.stringify(r.why)}`); assert.ok(r.win >= min, `${sp} ${r.win}`); assert.ok(r.time > lo && r.time < hi, `${sp} ${r.time}`);
  }
  const r = battle('muskellunge', 34, 'swimbait', bc, (F, i) => { i.reel = 1; i.burn = true; i.rodY = 1; i.rodX = 0; }); assert.ok(r.win <= 0.2); assert.ok(r.why.broke > 0);
});
test('five minutes of random play on st clair: no NaN, no fish on land or in the air', () => {
  const c = conditions({ hour: 6 }), sim = createSim({ conditions: c, seed: 21 }), rng = makeRng(8), i = input(); let e = beats(), hands = HANDS.slow, wt = 0, landed = 0; const N = 5 * 60 * 60;
  const SP = [['anchor', 'grass'], ['flats', 'grass'], ['mitchells', 'pads'], ['thames', 'timber'], ['belle', 'rock'], ['peche', 'laydown'], ['southchannel', 'rock'], ['shipping', 'rock'], ['mileroads', 'dock']];
  for (let k = 0; k < N; k++) {
    c.hour = 6 + (9 * k) / N;
    if (sim.state === 'idle' || sim.state === 'lost' || wt > 25) { sim.retrieve(); const l = rng.pick(LURES), rig = { lure: l.id, color: rng.pick(['natural', 'chart', 'craw']), rod: l.weight < 0.25 ? ul : l.weight > 1 ? hv : bc, leader: rng.range(2, 10) }, a = aim(rng, ...rng.pick(SP), rig); sim.setBoat(a.x, a.z); sim.cast({ ...a, rig }); hands = HANDS[rng.pick(Object.keys(l.works))]; e = beats(); wt = 0; }
    i.reel = i.rodX = i.rodY = 0; i.burn = i.twitch = i.set = false;
    if (sim.state === 'working') { wt += 1 / 60; e.time(wt); hands(i, wt, e, sim); } else if (sim.state === 'strike') i.set = rng() < 0.06; else if (sim.state === 'fight') fightHands(sim.fight, i); else if (sim.state === 'landed') { landed++; if (rng() < 0.5) sim.keep(sim.caught); else sim.release(sim.caught); }
    sim.update(1 / 60, i); sim.takeEvents();
    if (k % 6 === 0) for (const f of sim.fish) { assert.ok(Number.isFinite(f.x + f.y + f.z + f.heading + f.pitch + f.roll + f.speed + f.swim + f.mouth + f.interest), 'fish NaN'); if (f.mood === 'caught') continue; const g = groundY(f.x, f.z); assert.ok(g < -0.4, `${f.species} ${f.mood} on land ${g}`); if (!f.airborne) assert.ok(f.y <= -0.1 && f.y >= Math.min(g, -0.4) - 0.05, `${f.species} ${f.mood} y ${f.y} ground ${g}`); }
  }
  assert.ok(landed >= 3, `landed ${landed}`);
});
