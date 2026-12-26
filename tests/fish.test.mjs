import test from 'node:test';
import assert from 'node:assert/strict';
import { depthAt, groundY, STRUCTURES } from '../src/sim/lake.js';
import { LURES } from '../src/sim/tackle.js';
import { createSim } from '../src/sim/sim.js';
import { makeRng } from '../src/core/rng.js';
import { HANDS, aim, beats, conditions, fightHands, fishBot, input } from './support/bots.mjs';

const bc = 'baitcast', ul = 'ultralight', bass = (f) => f.sp.family === 'bass', pan = (f) => !bass(f);
//  name, spot, cover, rig, good hands, [bad hands or a wrong rig], conditions, which fish count
const PLAYS = [
  ['popper, pads at dawn', 'lilypad', 'pads', { lure: 'popper', color: 'bone', rod: bc }, 'pop', 'fast', { hour: 6.3 }, bass],
  ['popper, dock at dawn', 'dockrow', 'dock', { lure: 'popper', color: 'bone', rod: bc }, 'pop', 'fast', { hour: 6.3 }, bass],
  ['squarebill, stumps', 'stumps', 'stump', { lure: 'squarebill', color: 'craw', rod: bc }, 'stopgo', 'nothing', {}, bass],
  ['worm, laydowns', 'island', 'laydown', { lure: 'worm', color: 'green', rod: bc }, 'drag', 'fast', { hour: 11 }, bass],
  ['jig, hump', 'hump', 'rock', { lure: 'jig', color: 'green', rod: bc }, 'drag', 'fast', {}, bass],
  ['deepcrank, hump', 'hump', 'rock', { lure: 'deepcrank', color: 'craw', rod: bc }, 'stopgo', 'nothing', {}, bass],
  ['tube, timber', 'timber', 'timber', { lure: 'tube', color: 'chart', rod: ul }, 'jig', 'fast', {}, pan],
  ['minnow, timber', 'timber', 'timber', { lure: 'minnow', color: 'natural', rod: ul, leader: 8 }, 'dead', 'mash', {}, pan],
  ['cricket, beds', 'island', 'bed', { lure: 'cricket', color: 'natural', rod: ul, leader: 3 }, 'dead', 'fast', {}, pan],
  ['beetle, docks', 'dockrow', 'dock', { lure: 'beetle', color: 'chart', rod: ul }, 'slow', 'mash', {}, pan],
];
const SEEDS = [11, 12, 13], CASTS = 14;
const total = (p, hands) => { const o = { bites: 0, casts: 0, noticed: 0, w: [], notice: [] }; for (const seed of SEEDS) { const r = fishBot({ seed, spot: p[1], type: p[2], rig: p[3], hands: HANDS[hands], cond: p[6], casts: CASTS, count: p[7] }); o.bites += r.bites; o.casts += r.casts; o.noticed += r.noticed; o.w.push(...r.weights); o.notice.push(...r.notice); } o.rate = o.bites / o.casts; return o; };

let gs = 0, bs = 0; const keepers = [];
for (const p of PLAYS) test(`bites: ${p[0]}`, (t) => {
  const g = total(p, p[4]), b = total(p, p[5]); gs += g.rate; bs += b.rate; keepers.push(...g.w.filter((w) => w > 1.1));
  t.diagnostic(`good ${g.rate.toFixed(2)} bad ${b.rate.toFixed(2)} per cast`);
  assert.ok(g.rate >= 0.33, `a bite every 1-3 casts, got ${g.rate}`); assert.ok(g.rate >= 5 * b.rate, `good ${g.rate} vs bad ${b.rate}`);
  const mean = g.notice.reduce((a, q) => a + q, 0) / g.notice.length; assert.ok(mean < 8, `first look after ${mean}s`);
});
test('bites overall: skill pays at least 5 to 1, and keepers run 1.5 to 3 lb', (t) => {
  t.diagnostic(`overall ${(gs / PLAYS.length).toFixed(2)} vs ${(bs / PLAYS.length).toFixed(3)}`); assert.ok(gs > 5 * bs); const m = keepers.reduce((a, w) => a + w, 0) / keepers.length; t.diagnostic(`mean keeper ${m.toFixed(2)} lb of ${keepers.length}`); assert.ok(m > 1.5 && m < 3, `${m}`);
});

test('wrong lure for the fish: bluegill will not touch a swimbait, giants will', () => {
  const sim = createSim({ conditions: conditions(), seed: 2 }), a = aim(makeRng(3), 'island', 'laydown', { lure: 'swimbait', rod: 'heavy' });
  sim.cast({ ...a, rig: { lure: 'swimbait', color: 'natural', rod: 'heavy', leader: 4 } }); const i = input(); i.reel = 0; while (sim.state === 'flight') sim.update(1 / 30, i); i.reel = 1; for (let k = 0; k < 90; k++) sim.update(1 / 30, i);
  const max = (id) => Math.max(...sim.fish.filter((f) => f.species === id).map((f) => { f.y = sim.lure.y; return sim.appeal(f); })), big = sim.fish.filter((f) => f.species === 'largemouth').sort((p, q) => q.len - p.len)[0], dink = sim.fish.filter((f) => f.species === 'largemouth').sort((p, q) => p.len - q.len)[0];
  assert.equal(max('bluegill'), 0); assert.ok(sim.appeal(big) > 0.3, `${sim.appeal(big)}`); assert.ok(sim.appeal(dink) < 0.05);
});

function hooked(sp, lb, lure, rod, seed) {
  const sim = createSim({ conditions: conditions(), seed }), rig = { lure, color: 'green', rod, leader: 4 }, small = lb < 1.1, i = input();
  const a = aim(makeRng(seed), small ? 'dockrow' : 'hump', small ? 'dock' : 'rock', rig); sim.cast({ ...a, rig }); while (sim.state === 'flight') sim.update(1 / 30, i);
  const f = sim.fish.filter((q) => q.species === sp).sort((p, q) => Math.abs(p.weight - lb) - Math.abs(q.weight - lb))[0]; f.weight = lb; f.x = sim.lure.x; f.z = sim.lure.z; f.y = -1.5; sim._hook(f); return sim;
}
function battle(args, hands) {
  let wins = 0, time = 0; const N = 10, why = {};
  for (let s = 1; s <= N; s++) { const sim = hooked(...args, s), i = input(); let k = 0; while (sim.state === 'fight' && k++ < 5400) { hands(sim.fight, i); sim.update(1 / 30, i); const f = sim.caught || (sim.fight && sim.fight.fish); if (f) { assert.ok(Number.isFinite(f.x + f.y + f.z)); assert.ok(f.airborne || f.y < 0); assert.ok(f.y > groundY(f.x, f.z) - 0.1 || f.airborne); assert.ok(depthAt(f.x, f.z) > 0.2, 'beached'); } } for (const e of sim.takeEvents()) if (e.type === 'lost') why[e.reason] = (why[e.reason] || 0) + 1; if (sim.state === 'landed') { wins++; time += k / 30; } }
  return { win: wins / N, time: time / Math.max(1, wins), why };
}
const crank = (F, i) => { i.reel = 1; i.burn = true; i.rodY = 1; i.rodX = 0; }, asleep = (F, i) => { i.reel = 0; };
test('fight: competent hands land them in the right time', (t) => {
  for (const [args, lo, hi] of [[['bluegill', 0.35, 'cricket', ul], 4, 9], [['largemouth', 1, 'spinner', bc], 5, 10.5], [['largemouth', 3, 'worm', bc], 8, 18], [['largemouth', 9, 'jig', bc], 25, 48], [['blackcrappie', 1, 'tube', ul], 5, 12]]) { const r = battle(args, fightHands); t.diagnostic(`${args[1]} lb ${args[0]}: ${r.win * 100}% in ${r.time.toFixed(1)}s`); assert.ok(r.win >= 0.9, `${args} ${r.win}`); assert.ok(r.time > lo && r.time < hi, `${args} ${r.time}`); }
});
test('fight: careless hands lose them', () => {
  const big = battle(['largemouth', 9, 'jig', bc], crank); assert.ok(big.win <= 0.2); assert.ok(big.why.broke > 0);
  const slab = battle(['blackcrappie', 1, 'tube', ul], crank); assert.ok(slab.win <= 0.3); assert.ok(slab.why.tore > 0, JSON.stringify(slab.why));
  const lazy = battle(['largemouth', 3, 'worm', bc], asleep); assert.equal(lazy.win, 0); assert.ok(lazy.why.threw > 0);
  assert.ok(battle(['bluegill', 0.35, 'cricket', ul], crank).win >= 0.8, 'forgiving on little ones');
});

/** Fish until something eats; returns the sim in state 'strike' (or mid-nibble when stopAtNibble). */
function untilBite(p, seed, stopAtNibble) {
  const sim = createSim({ conditions: conditions(p[6]), seed }), rng = makeRng(seed), i = input();
  for (let n = 0; n < 40; n++) { const a = aim(rng, p[1], p[2], p[3]); sim.setBoat(a.x, a.z); sim.cast({ ...a, rig: { leader: 4, ...p[3] } }); const e = beats(); let t = 0;
    while (sim.state !== 'idle' && t < 26) { if (sim.state === 'working') { t += 1 / 60; e.time(t); i.reel = 0; i.burn = i.twitch = false; HANDS[p[4]](i, t, e, sim); } sim.update(1 / 60, i); for (const ev of sim.takeEvents()) { if (ev.type === 'nibble' && stopAtNibble) return sim; if (ev.type === 'strike') return sim; } } sim.retrieve(); }
  throw new Error('nothing bit');
}
test('hookset: early on a nibble misses, on time is PERFECT, asleep is a miss', () => {
  const worm = PLAYS[3], i = input(), set = { ...i, set: true };
  let s = untilBite(worm, 3, true); s.update(1 / 60, set); let ev = s.takeEvents(); assert.ok(ev.some((e) => e.type === 'missed' && e.reason === 'too early')); assert.equal(s.state, 'working');
  s = untilBite(worm, 3); assert.equal(s.state, 'strike'); for (let k = 0; k < 18; k++) s.update(1 / 60, i); s.update(1 / 60, set); ev = s.takeEvents(); assert.equal(ev.find((e) => e.type === 'hooked').quality, 'PERFECT'); assert.equal(s.state, 'fight');
  s = untilBite(worm, 3); for (let k = 0; k < 18; k++) s.update(1 / 60, i); s.update(1 / 60, { ...i, rodY: 1 }); assert.equal(s.state, 'fight', 'a hard lift sets the hook too');
  s = untilBite(worm, 3); for (let k = 0; k < 120; k++) s.update(1 / 60, i); assert.ok(s.takeEvents().some((e) => e.type === 'missed')); assert.notEqual(s.state, 'fight');
  s = untilBite(PLAYS[8], 5); for (let k = 0; k < 24; k++) s.update(1 / 60, i); assert.ok(s.lure.bobber.down > 0.8, 'float goes under');
});

test('release returns a sulking fish, keep restocks the lake', () => {
  for (const how of ['release', 'keep']) { const s = hooked('largemouth', 1, 'spinner', bc, 2), i = input(), n = s.fish.length; let k = 0; while (s.state === 'fight' && k++ < 3000) { fightHands(s.fight, i); s.update(1 / 30, i); } assert.equal(s.state, 'landed'); const f = s.takeEvents().find((e) => e.type === 'landed').fish; s[how](f); assert.equal(s.state, 'idle'); assert.equal(s.fish.length, n); assert.equal(s.fish.includes(f), how === 'release'); if (how === 'keep') assert.equal(new Set(s.fish.map((q) => q.id)).size, n); for (let q = 0; q < 300; q++) s.update(1 / 30, i); assert.ok(how === 'keep' || depthAt(f.x, f.z) > 1); }
});

test('ten simulated minutes of random play: no NaN, no fish on land or in the air, fast updates', (t) => {
  const c = conditions({ hour: 6 }), sim = createSim({ conditions: c, seed: 21 }), rng = makeRng(8), i = input(), names = Object.keys(HANDS); let e = beats(), hands = HANDS.slow, wt = 0, landed = 0, lost = 0, worst = 0; const t0 = performance.now();
  const N = 10 * 60 * 60, SP = [['lilypad', 'pads'], ['dockrow', 'dock'], ['stumps', 'stump'], ['timber', 'timber'], ['rocky', 'rock'], ['hump', 'rock'], ['grass', 'grass'], ['island', 'laydown']];
  for (let k = 0; k < N; k++) {
    c.hour = 6 + (9 * k) / N;
    if (sim.state === 'idle' || sim.state === 'lost' || wt > 25) { sim.retrieve(); const l = rng.pick(LURES), rig = { lure: l.id, color: rng.pick(['natural', 'chart', 'craw']), rod: l.weight < 0.25 ? ul : l.weight > 1 ? 'heavy' : bc, leader: rng.range(2, 10) }, a = aim(rng, ...rng.pick(SP), rig); sim.setBoat(a.x, a.z); sim.cast({ ...a, rig }); hands = HANDS[rng.pick(Object.keys(l.works))]; if (rng() < 0.2) hands = HANDS[rng.pick(names)]; e = beats(); wt = 0; }
    i.reel = i.rodX = i.rodY = 0; i.burn = i.twitch = i.set = false;
    if (sim.state === 'working') { wt += 1 / 60; e.time(wt); hands(i, wt, e, sim); } else if (sim.state === 'strike') i.set = rng() < 0.06; else if (sim.state === 'fight') fightHands(sim.fight, i); else if (sim.state === 'landed') { landed++; if (rng() < 0.5) sim.keep(sim.caught); else sim.release(sim.caught); }
    sim.update(1 / 60, i); for (const ev of sim.takeEvents()) if (ev.type === 'lost') lost++;
    const L = sim.lure; assert.ok(Number.isFinite(L.x + L.y + L.z + L.vx + L.vy + L.vz + L.heading + L.pitch + L.roll + L.lineOut), 'lure NaN');
    if (k % 6 === 0) for (const f of sim.fish) { assert.ok(Number.isFinite(f.x + f.y + f.z + f.heading + f.pitch + f.roll + f.speed + f.swim + f.mouth + f.interest), 'fish NaN'); if (f.mood === 'caught') continue; const g = groundY(f.x, f.z); assert.ok(g < -0.4, `${f.species} ${f.mood} on land ${g}`); if (!f.airborne) assert.ok(f.y <= -0.1 && f.y >= Math.min(g, -0.4) - 0.05, `${f.species} ${f.mood} y ${f.y} ground ${g}`); assert.ok(f.interest >= 0 && f.interest <= 1.05 && f.mouth >= -0.01 && f.mouth <= 1); }
  }
  const ms = (performance.now() - t0) / N; t.diagnostic(`${ms.toFixed(3)} ms per frame, landed ${landed}, lost ${lost}`); assert.ok(ms < 0.5, `${ms}`); assert.ok(landed >= 5, `landed ${landed}`); assert.ok(STRUCTURES.length > 100);
});
