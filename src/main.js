import * as THREE from 'three';
import { createRetro } from './core/retro.js';
import { createInput } from './core/input.js';
import { createCameraRig } from './core/cameras.js';
import { loadSave, storeSave } from './core/save.js';
import { LIMIT, isKeeper, whyNot, fryBonus, makeField, standings } from './core/tournament.js';
import { clamp, lerp } from './core/rng.js';
import { LAKE, setLake, depthAt, groundY, shoreDist, spotAt, SPOTS, SPAWN, STRUCTURES, findDepthNear, towardDeep } from './sim/lake.js';
import { LURE, ROD, rodMatch, TECHNIQUES } from './sim/tackle.js';
import { SPECIES_BY_ID, isLunker } from './sim/species.js';
import { makeConditions, fmtHour, DAY_START, DAY_END } from './sim/conditions.js';
import { createSim, bestFor } from './sim/sim.js';
import { createWorld } from './world/world.js';
import { createFish, fishPortrait } from './actors/fishModel.js';
import { createLure, createBobber, lurePortrait } from './actors/lureModel.js';
import { createAngler } from './actors/angler.js';
import { createLine } from './actors/line.js';
import { createUI } from './ui/ui.js';
import { createAudio } from './audio/audio.js';

const stage = (s) => window.__stage?.(s);
stage('starting up');
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const save = loadSave();
const input = createInput($('view'), $('touch'));
stage('sound');
const audio = safeAudio();
stage('graphics');
const retro = createRetro($('view'));
const camera = new THREE.PerspectiveCamera(55, 1, 0.3, 2600);
const rig = createCameraRig(camera);
const DAY_REAL = { short: 420, normal: 660, long: 1080 }; // seconds for 6 AM to 3 PM

const cache = new Map();
const memo = (k, f) => { if (!cache.has(k)) { try { cache.set(k, f()); } catch (e) { console.warn(e); cache.set(k, null); } } return cache.get(k); };
const portraits = {
  fish: (id, len) => memo(`f${id}${Math.round(len / 2)}`, () => fishPortrait(retro.renderer, id, len, 288, 160)),
  lure: (id, color) => memo(`l${id}${color}`, () => lurePortrait(retro.renderer, id, color, 128, 96)),
};
stage('menus');
const ui = createUI($('ui'), { portraits });

let scene, world, sim, cond, angler, line, leader, marker, bobber, lureModel, lureKey = '';
let mode = 'title', sub = 'drive', phase = 'idle', field = [], livewell = [], bestPan = 0;
let time = 0, wipe = 0, wipeCb = null, flash = 0, slowmo = 0, viewAbove = false, castPower = 0, castT = 0, aim = 0, active = 0, idleT = 0;
let hero = null, heroT = 0, pendingCatch = null, note = '', noteT = 0, afterT = 0, twitchHint = 0, lastSpot = '', warned = false, sideSet = false, fightT = 0, over = false;
const boat = { x: 0, z: 0, heading: 0, speed: 0, throttle: 0, turn: 0 };
const visited = new Set(), fishModels = new Map();
const tip = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), deckP = new THREE.Vector3();
const sonar = { bottomY: new Array(48).fill(0), t: 0 }, simIn = { reel: 0, burn: false, rodX: 0, rodY: 0, twitch: false, set: false };

function buildDay(seed, lakeId = LAKE.id) {
  setLake(lakeId); // first: the weather, the world, the fish and the field all read the current lake
  if (world) { scene.traverse((o) => { o.geometry?.dispose?.(); }); fishModels.clear(); }
  scene = new THREE.Scene();
  cond = makeConditions(seed);
  world = createWorld({ scene, conditions: cond });
  sim = createSim({ conditions: cond, seed });
  angler = createAngler(); world.boat.deck.add(angler.object);
  line = createLine(); leader = createLine(); marker = makeMarker(); scene.add(line.object, leader.object, marker);
  bobber = createBobber(); bobber.object.visible = false; scene.add(bobber.object);
  lureModel = null; lureKey = ''; hero = null; phase = 'idle'; sub = 'drive';
  field = makeField(cond); livewell = []; bestPan = 0; visited.clear(); warned = false; over = false;
  Object.assign(boat, { x: SPAWN.x, z: SPAWN.z, heading: SPAWN.heading, speed: 0, throttle: 0, turn: 0 }); sonar.bottomY.fill(depthAt(SPAWN.x, SPAWN.z));
  world.boat.setState(boat.x, boat.z, boat.heading, 0, 0, 0);
  equip(active);
}

function equip(i) {
  active = clamp(i | 0, 0, 5); const r = save.loadout[active], key = r.lure + r.color;
  if (key !== lureKey) {
    if (lureModel) { scene.remove(lureModel.object); lureModel.dispose(); }
    lureModel = createLure(r.lure, r.color); lureKey = key; scene.add(lureModel.object);
  }
  angler.setRod(r.rod);
}
const canSwap = () => phase === 'idle' || phase === 'aim';

function doWipe(cb) { if (wipeCb) return; wipe = 0.001; wipeCb = cb; }
function setNote(s, t = 1.6) { note = s; noteT = t; }
function setSettings() {
  retro.retro = save.settings.retro; rig.shakeOn = save.settings.camShake; retro.resize(); camera.aspect = retro.aspect;
  audio.volume({ music: save.settings.music, sfx: save.settings.sfx });
}

function hankTips() {
  const good = SPOTS.map((s) => ({ s, b: bestFor(s.id, cond)?.[0] })).filter((o) => o.b);
  const pick = (id) => good.find((o) => o.s.id === id);
  const early = LAKE.picks.map(pick).filter(Boolean);
  return early.map(({ s, b }) => `${s.name}: ${LURE[b.lure].name}, ${TECHNIQUES[b.technique].toLowerCase()}. ${b.why || ''}`.trim());
}

/* ---------------------------------------------------------------- flow */
function goTitle() {
  mode = 'title'; cond.hour = 6.7; world.setHour?.(); ui.show('title', { best: save.best, titles: save.titles }); audio.music('title');
  phase = 'idle'; sub = 'drive'; rig.title(time); rig.cut();
}
function startDay(m, lakeId) {
  doWipe(() => {
    mode = m; buildDay((Date.now() ^ (Math.random() * 1e9)) >>> 0, lakeId); cond.hour = DAY_START; world.setHour?.();
    ui.show('briefing', { conditions: cond, tips: hankTips(), host: LAKE.hank[Math.floor(Math.random() * LAKE.hank.length)], mode: m, lake: LAKE });
    rig.drive(boat); rig.cut();
  });
}
function launch() { ui.hide(); audio.music('cruise'); audio.sfx('start'); setNote('HEAD FOR A SPOT', 4); }
function toFish() {
  if (depthAt(boat.x, boat.z) < 1) return;
  sub = 'fish'; phase = 'idle'; boat.throttle = 0; aim = boat.heading; viewAbove = false; idleT = 0; audio.music('fishing');
  // face the nearest cover: that is where anyone would look first
  let bd = 80, best = null;
  for (const s of STRUCTURES) { const d = Math.hypot(s.x - boat.x, s.z - boat.z); if (d < bd && d > 14) { bd = d; best = s; } }
  if (best) aim = Math.atan2(best.x - boat.x, best.z - boat.z);
  audio.sfx('ui_ok');
}
function toDrive() { sub = 'drive'; phase = 'idle'; audio.music('cruise'); audio.sfx('ui_back'); }
function openMenu(screen) {
  if (screen === 'tackle') ui.show('tackle', { loadout: save.loadout, active });
  else if (screen === 'log') ui.show('log', { best: save.best });
  else if (screen === 'options') ui.show('options', { settings: save.settings });
  else if (screen === 'map') ui.show('map', { boat: { ...boat }, visited: [...visited], canTravel: canSwap() });
  else ui.show(screen, {});
}
let returnTo = null;
ui.on('open', ({ screen }) => {
  audio.unlock(); audio.sfx('ui_ok');
  if (screen === 'tackle' && mode !== 'title' && !canSwap()) { setNote('REEL IN FIRST'); return; }
  if (screen !== 'pause') returnTo = ui.screen; else returnTo = null;
  openMenu(screen);
});
ui.on('close', () => {
  audio.sfx('ui_back'); const back = returnTo; returnTo = null;
  if (mode === 'title') ui.show('title', { best: save.best, titles: save.titles });
  else if (back === 'briefing') ui.show('briefing', { conditions: cond, tips: hankTips(), host: LAKE.hank[1], mode, lake: LAKE });
  else if (back === 'pause') ui.show('pause', {}); else ui.hide();
});
ui.on('start', ({ mode: m, lake }) => { audio.unlock(); audio.sfx('start'); startDay(m, lake); save.lake = lake; save.seenHowto = true; storeSave(save); });
ui.on('water', ({ mode: m }) => { audio.unlock(); audio.sfx('ui_ok'); returnTo = null; ui.show('water', { mode: m, lake: save.lake }); });
ui.on('launch', launch);
ui.on('loadout', ({ loadout, active: a }) => { save.loadout = loadout.map((r) => ({ ...r })); storeSave(save); if (Number.isInteger(a)) active = a; if (canSwap()) equip(active); audio.sfx('ui_equip'); });
ui.on('rig', ({ index }) => { if (canSwap()) { equip(index); audio.sfx('ui_equip'); } else setNote('REEL IN TO SWAP'); });
ui.on('settings', ({ settings }) => { Object.assign(save.settings, settings); storeSave(save); setSettings(); });
ui.on('resume', () => ui.hide());
ui.on('quit', () => doWipe(goTitle));
ui.on('headin', () => { ui.hide(); if (mode === 'tournament') endDay(); else doWipe(goTitle); });
ui.on('done', () => doWipe(goTitle));
const travel = ({ spotId }) => {
  if (mode === 'title' || !canSwap()) return;
  const s = SPOTS.find((q) => q.id === spotId); if (!s) return; ui.hide(); returnTo = null;
  doWipe(() => {
    // park a good cast away from the cover, in enough water to float
    const want = clamp(depthAt(s.x, s.z) + 3, 7, 16), p = findDepthNear(s.x, s.z, want, 1.5, 200), d = towardDeep(p.x, p.z);
    boat.x = p.x + d.x * 14; boat.z = p.z + d.z * 14; boat.speed = 0; boat.heading = Math.atan2(s.x - boat.x, s.z - boat.z); cond.hour += 0.12;
    sub = 'drive'; phase = 'idle'; sonar.bottomY.fill(depthAt(boat.x, boat.z)); rig.drive(boat); rig.cut(); audio.music('cruise');
  });
};
ui.on('fasttravel', travel);
ui.on('sfx', ({ name }) => audio.sfx(name === 'thump' ? 'keep' : name));
ui.on('keep', () => finishCatch(true));
ui.on('release', () => finishCatch(false));

function showCatch() {
  const f = pendingCatch.fish, sp = SPECIES_BY_ID[f.species], prev = save.best[f.species];
  const isRecord = !prev || f.weight > prev.weight, keeper = mode === 'tournament' && isKeeper(f);
  const cull = keeper && livewell.length >= LIMIT ? livewell.reduce((a, b) => (b.weight < a.weight ? b : a)) : null;
  save.best[f.species] = { len: isRecord ? f.len : prev.len, weight: isRecord ? f.weight : prev.weight, lure: isRecord ? save.loadout[active].lure : prev.lure, count: (prev?.count || 0) + 1 };
  storeSave(save);
  const bonus = mode === 'tournament' ? fryBonus(f) : 0;
  if (bonus) { cond.hour = Math.max(DAY_START, cond.hour - bonus / 60); bestPan = Math.max(bestPan, f.weight); }
  ui.show('catch', { fish: { species: f.species, len: f.len, weight: f.weight }, isRecord, isKeeper: keeper, canKeep: keeper && (!cull || f.weight > cull.weight), livewell, cull, bonus, why: keeper ? '' : mode === 'free' ? 'Free fishing. No livewell, no limit.' : whyNot(f), lure: save.loadout[active].lure });
  if (bonus) ui.toast(`FISH FRY BONUS  +${bonus} MIN`, 'good');
  if (isRecord && prev && !isLunker(f)) audio.sfx('fanfare');
  if (sp.family === 'bass' ? f.weight >= 6 : isLunker(f)) audio.sfx('crowd');
}
function finishCatch(keep) {
  if (!pendingCatch) return ui.hide();
  const f = pendingCatch.fish;
  if (keep) {
    if (livewell.length >= LIMIT) livewell.splice(livewell.indexOf(livewell.reduce((a, b) => (b.weight < a.weight ? b : a))), 1);
    livewell.push({ species: f.species, len: f.len, weight: f.weight }); sim.keep(f); audio.sfx('keep');
    const place = standings(field, cond.hour, livewell).findIndex((r) => r.you) + 1;
    ui.toast(place === 1 ? 'YOU ARE LEADING' : `UNOFFICIAL: ${place}${['', 'ST', 'ND', 'RD'][place] || 'TH'} PLACE`, 'info');
  } else { sim.release(f); audio.sfx('release'); }
  clearHero(); pendingCatch = null; ui.hide(); phase = 'idle'; audio.music('fishing');
  if (sim.state !== 'idle') sim.retrieve();
}
function clearHero() { if (hero) { angler.holdFish(null); hero.object.parent?.remove(hero.object); hero.dispose(); hero = null; } }
function endDay() {
  if (over) return; over = true; sim.retrieve?.(); clearHero(); pendingCatch = null; phase = 'idle'; sub = 'drive';
  doWipe(() => {
    mode = 'weighin'; cond.hour = DAY_END; world.setHour?.();
    Object.assign(boat, { x: SPAWN.x, z: SPAWN.z, heading: SPAWN.heading + 2.6, speed: 0 }); rig.title(6); rig.cut();
    const table = standings(field, DAY_END + 1, livewell);
    if (table[0].you && livewell.length) { save.titles++; storeSave(save); }
    audio.music('weighin');
    ui.show('weighin', { bag: livewell, total: livewell.reduce((s, f) => s + f.weight, 0), big: Math.max(0, ...livewell.map((f) => f.weight)), standings: table });
  });
}

/* -------------------------------------------------------------- driving */
function drive(dt) {
  const menu = !!ui.screen, th = menu ? 0 : clamp(input.y + (input.trigger > 0.1 ? input.trigger : 0), -1, 1), st = menu ? 0 : input.x;
  boat.throttle += (th - boat.throttle) * Math.min(1, dt * 3);
  const vmax = th < 0 ? 9 : 58, target = boat.throttle * vmax;
  boat.speed += (target - boat.speed) * dt * (Math.abs(target) > Math.abs(boat.speed) ? 0.75 : 1.15);
  const grip = clamp(Math.abs(boat.speed) / 14, 0.22, 1) * (1 - 0.35 * clamp(boat.speed / 58, 0, 1));
  boat.turn += (st - boat.turn) * Math.min(1, dt * 5); boat.heading -= boat.turn * grip * 1.25 * dt * (boat.speed < -1 ? -1 : 1);
  const s = Math.sin(boat.heading), c = Math.cos(boat.heading), nx = boat.x + s * boat.speed * dt, nz = boat.z + c * boat.speed * dt;
  const bow = 8 * Math.sign(boat.speed || 1);
  if (depthAt(nx + s * bow, nz + c * bow) > 0.7 && depthAt(nx, nz) > 1) { boat.x = nx; boat.z = nz; }
  else { if (Math.abs(boat.speed) > 12) { rig.kick(0.8); audio.sfx('tick'); world.splash(nx + s * bow, nz + c * bow, 1.4); setNote('EASY! THAT\'S THE BANK'); } boat.speed *= -0.25; const d = towardDeep(boat.x, boat.z); boat.x += d.x * dt * 14; boat.z += d.z * dt * 14; }
  for (const o of STRUCTURES) {
    if (o.type !== 'dock' && o.type !== 'timber') continue;
    const dx = boat.x - o.x, dz = boat.z - o.z, d = Math.hypot(dx, dz), R = o.type === 'dock' ? 15 : 6;
    if (d < R && d > 0.01) { boat.x += (dx / d) * (R - d); boat.z += (dz / d) * (R - d); if (Math.abs(boat.speed) > 14) { rig.kick(0.6); audio.sfx('tick'); } boat.speed *= 0.6; }
  }
}
function trackSonar(dt) {
  sonar.t += dt; if (sonar.t < 0.12) return; sonar.t = 0; sonar.bottomY.push(depthAt(boat.x, boat.z)); sonar.bottomY.shift();
}
function sonarFish() {
  const s = Math.sin(boat.heading), c = Math.cos(boat.heading), out = [];
  for (const f of sim.fish) {
    const dx = f.x - boat.x, dz = f.z - boat.z, along = dx * s + dz * c, off = Math.abs(dx * c - dz * s);
    if (off < 16 && along > -70 && along < 6) out.push({ x01: clamp((along + 70) / 76, 0, 1), depth: -f.y, size: clamp(f.len / 20, 0.25, 1) });
    if (out.length > 14) break;
  }
  return out;
}

/* -------------------------------------------------------------- fishing */
const EV = {
  splash: (e) => { world.splash(e.x, e.z, e.size); audio.sfx(e.size > 0.8 ? 'splash_big' : 'splash_small'); },
  surface: (e) => { world.ripple(e.x, e.z, e.kind === 'pop' ? 1.2 : 0.7); audio.sfx(e.kind === 'pop' ? 'pop' : e.kind === 'walk' || e.kind === 'buzz' ? 'walk' : 'splash_small', { gain: e.kind === 'plop' ? 0.6 : e.kind === 'buzz' ? 0.45 : 1 }); },
  bottom: () => audio.sfx('bottom', { gain: 0.7 }), tick: () => { audio.sfx('tick'); setNote('BUMPED COVER', 0.8); },
  snag: () => { audio.sfx('snag'); setNote('SNAGGED! TWITCH IT FREE', 2.5); }, unsnag: () => { audio.sfx('tick'); setNote('FREE!'); },
  twitch: () => { audio.sfx(save.loadout[active].lure === 'lipless' ? 'rattle' : 'twitch', { gain: 0.6 }); },
  notice: () => { audio.sfx('notice'); setNote('SOMETHING SEES IT', 1.4); }, follow: () => { audio.sfx('follow'); setNote('FOLLOWING...', 2); },
  refuse: (e) => { audio.sfx('refuse'); setNote(`TURNED OFF: ${(e.reason || '').toUpperCase()}`, 2.2); },
  nibble: () => { audio.sfx('nibble'); navigator.vibrate?.(15); setNote('NIBBLE... WAIT', 0.9); },
  strike: () => { audio.sfx('strike'); navigator.vibrate?.([40, 30, 60]); rig.kick(0.7); },
  hooked: (e) => { audio.sfx(e.quality === 'PERFECT' ? 'perfect' : 'hookset'); flash = 0.5; rig.kick(0.6); ui.banner(e.quality === 'PERFECT' ? 'PERFECT HOOKSET!' : 'FISH ON!', 'good'); audio.music('fight'); fightT = 0; },
  missed: (e) => { audio.sfx('lost'); setNote(`MISSED: ${(e.reason || 'TOO LATE').toUpperCase()}`, 2.2); },
  run: () => { audio.sfx('run'); setNote('HE\'S RUNNING', 1); }, jump: (e) => { audio.sfx('jump'); world.splash(e.fish.x, e.fish.z, 1 + Math.min(12, e.fish.weight) * 0.12); },
  land: (e) => { world.splash(e.fish.x, e.fish.z, 1.2 + Math.min(12, e.fish.weight) * 0.15); audio.sfx('splash_big'); rig.kick(0.4); },
  landed: (e) => { const f = e.fish, big = isLunker(f); audio.sfx(big ? 'lunker' : 'landed'); if (big) ui.banner('LUNKER!', 'lunker'); beginHoist(f); },
  lost: (e) => { audio.sfx(e.reason === 'broke' ? 'line_break' : 'lost'); ui.banner({ broke: 'LINE BROKE!', threw: 'HE THREW IT!', tore: 'TORE FREE!' }[e.reason] || 'GOT AWAY', 'bad'); phase = 'after'; afterT = 1.7; audio.music('fishing'); rig.kick(0.6); },
  retrieved: () => { phase = 'idle'; audio.sfx('splash_small', { gain: 0.4 }); },
};
function beginHoist(f) {
  phase = 'hoist'; heroT = 0; pendingCatch = { fish: f }; clearHero(); hero = createFish(f.species, f.len);
  angler.holdFish(hero); audio.music('fishing');
}
function fishing(dt) {
  const r = save.loadout[active], S = sim.state, menu = !!ui.screen;
  idleT += dt; world.boat.deck.getWorldPosition(deckP);
  if (!menu) {
    if (phase === 'idle' || phase === 'aim') {
      aim -= input.x * dt * 1.5;
      for (let i = 0; i < 6; i++) if (input.pressed('Digit' + (i + 1))) { equip(i); audio.sfx('ui_equip'); }
      if (input.pressed('KeyE')) { equip((active + 1) % 6); audio.sfx('ui_equip'); } if (input.pressed('KeyQ')) { equip((active + 5) % 6); audio.sfx('ui_equip'); }
      // trolling motor: nose around quietly while you look for a target
      if (Math.abs(input.y) > 0.3) { const v = input.y * 5 * dt, nx = boat.x + Math.sin(aim) * v, nz = boat.z + Math.cos(aim) * v; if (depthAt(nx, nz) > 1.5 && !STRUCTURES.some((o) => o.type === 'dock' && Math.hypot(o.x - nx, o.z - nz) < 15)) { boat.x = nx; boat.z = nz; } }
      if (input.dDown) return toDrive();
      if (input.aDown && idleT > 0.25) { phase = 'power'; castT = 0; }
      else phase = 'idle';
    } else if (phase === 'power') {
      castT += dt; castPower = 0.5 - 0.5 * Math.cos(castT * 2.6); castPower = Math.max(0.08, castPower); aim -= input.x * dt * 0.7;
      if (input.dDown) { phase = 'idle'; castPower = 0; }
      else if (!input.a) {
        angler.rodTip(tip); sim.setBoat(boat.x, boat.z);
        sim.cast({ x: tip.x, z: tip.z, heading: aim, power: castPower, rig: r }); audio.sfx('cast_whip'); phase = 'cast'; sideSet = false; setNote('', 0);
      }
    } else if (phase === 'cast') {
      if (input.dDown && S !== 'fight' && S !== 'strike') { sim.retrieve(); phase = 'idle'; idleT = 0; }
      if (input.pressed('KeyV')) viewAbove = !viewAbove;
    }
  }
  if (phase === 'after') { afterT -= dt; if (afterT <= 0) { if (sim.state !== 'idle') sim.retrieve(); phase = 'idle'; idleT = 0; } }
  if (phase === 'hoist') { heroT += dt; if (heroT > 2.1 && !ui.screen) showCatch(); }
  const live = phase === 'cast' && !menu;
  simIn.reel = live ? Math.max(input.a || input.c ? 1 : 0, input.trigger) : 0; simIn.burn = live && input.c;
  simIn.rodX = live ? input.x : 0; simIn.rodY = live ? input.y : 0;
  simIn.twitch = live && input.bDown && S === 'working'; simIn.set = live && S === 'strike' && (input.bDown || input.aDown);
}
function handleEvents() { for (const e of sim.takeEvents()) EV[e.type]?.(e); }

/* -------------------------------------------------------------- visuals */
function syncFish(dt, focus, under) {
  const want = new Set(); let n = 0;
  if (under && focus) for (const f of sim.near.length || sim.state === 'fight' ? sim.near : []) { if (n >= 14) break; want.add(f); n++; }
  if (sim.fight) want.add(sim.fight.fish);
  if (phase === 'hoist') want.delete(pendingCatch?.fish);
  for (const f of want) {
    let m = fishModels.get(f);
    if (!m) { m = createFish(f.species, f.len); m.object.rotation.order = 'YXZ'; scene.add(m.object); fishModels.set(f, m); m.h = f.heading; }
    m.object.position.set(f.x, f.y, f.z); m.object.rotation.set(-f.pitch, f.heading, 0);
    let dh = f.heading - m.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); m.h = f.heading;
    m.update(dt, { swim: f.swim, speed: f.speed, mouth: f.mouth, roll: f.roll || 0, turn: clamp(dh / Math.max(dt, 0.001) / 4, -1, 1) });
  }
  for (const [f, m] of fishModels) if (!want.has(f)) { scene.remove(m.object); m.dispose(); fishModels.delete(f); }
}
/** The landing marker: a pulsing target on the water that slides out as the cast loads up. */
function makeMarker() {
  const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: 0xffe14a, fog: false, depthTest: false, transparent: true, side: THREE.DoubleSide });
  for (const [a, b] of [[1.7, 2.15], [0.35, 0.8]]) { const m = new THREE.Mesh(new THREE.RingGeometry(a, b, 20), mat); m.rotation.x = -Math.PI / 2; m.renderOrder = 50; g.add(m); }
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2, 4), mat); arrow.rotation.x = Math.PI; arrow.renderOrder = 51; arrow.name = 'arrow'; g.add(arrow); g.position.y = 0.15; g.userData.mat = mat; return g;
}
function syncMarker() {
  const on = sub === 'fish' && (phase === 'idle' || phase === 'power') && !ui.screen && mode !== 'title'; marker.visible = on; if (!on) return;
  const r = save.loadout[active], d = ROD[r.rod].maxCast * rodMatch(r.rod, r.lure) * (phase === 'power' ? castPower : 0.6);
  marker.position.x = tip.x + Math.sin(aim) * d; marker.position.z = tip.z + Math.cos(aim) * d;
  const wet = shoreDist(marker.position.x, marker.position.z) > 0, s = 0.9 + d / 38; marker.scale.setScalar(s); marker.getObjectByName('arrow').position.y = 2.2 + 0.5 * Math.sin(time * 8);
  marker.userData.mat.color.setHex(wet ? 0xffe14a : 0xff4a3a); marker.userData.mat.opacity = phase === 'power' ? 1 : 0.75;
}
let poseNow = 'drive';
function syncActors(dt) {
  world.boat.setState(boat.x, boat.z, boat.heading, boat.speed, boat.throttle, boat.turn);
  world.boat.object.updateMatrixWorld(true);
  const S = sim.state, L = sim.lure, F = sim.fight;
  poseNow = mode === 'title' || sub === 'drive' ? 'drive' : phase === 'idle' ? 'idle' : phase === 'power' ? 'aim' : phase === 'hoist' ? 'hoist' : S === 'flight' ? 'cast' : F ? 'fight' : 'work';
  const face = phase === 'cast' && S !== 'flight' && S !== 'idle' ? Math.atan2(L.x - deckP.x, L.z - deckP.z) : aim;
  const rel = sub === 'drive' ? 0 : phase === 'hoist' ? aim - boat.heading : face - boat.heading;
  angler.object.rotation.y += Math.atan2(Math.sin(rel - angler.object.rotation.y), Math.cos(rel - angler.object.rotation.y)) * Math.min(1, dt * 6);
  const seat = poseNow === 'drive' ? world.boat.driver : world.boat.deck; if (angler.object.parent !== seat) { seat.add(angler.object); angler.object.position.set(0, 0, 0); }
  if (poseNow === 'aim') angler.setPose('aim', castPower); else angler.setPose(poseNow);
  angler.setLoadTarget(F ? tmp2.set(F.fish.x, F.fish.y, F.fish.z) : null);
  angler.update(dt, { rodX: poseNow === 'drive' ? boat.turn : simIn.rodX, rodY: simIn.rodY, load: F ? clamp(F.tension, 0.15, 1.1) : S === 'strike' ? 0.5 : simIn.twitch ? 0.6 : L.snagged ? 0.6 : 0.12, reeling: simIn.reel });
  if (hero) hero.update(dt, { swim: time * 5, speed: 1.4, mouth: 0.6, roll: 0, turn: Math.sin(time * 6) * 0.25 });
  const out = phase === 'cast' && S !== 'idle';
  lureModel.object.visible = out && !(F && F.fish.airborne === undefined); line.object.visible = sub === 'fish' && phase !== 'hoist' && phase !== 'after'; bobber.object.visible = out && !!L.bobber && !F;
  angler.rodTip(tip); leader.object.visible = false; syncMarker();
  if (out) {
    lureModel.object.rotation.order = 'YXZ'; lureModel.object.position.set(L.x, L.y, L.z); lureModel.object.rotation.set(-L.pitch, L.heading, L.roll);
    lureModel.update(dt, { action: L.action, speed: L.speed, falling: L.vy < -0.4, onSurface: L.onSurface });
    if (L.bobber) bobber.object.position.set(L.bobber.x, L.bobber.y, L.bobber.z);
    const fm = F && fishModels.get(F.fish);
    if (fm) { fm.object.updateMatrixWorld(true); fm.lip.getWorldPosition(tmp); lureModel.object.position.copy(tmp); }
    else if (L.bobber) { bobber.update?.(dt, L.bobber.down); bobber.object.updateMatrixWorld(true); bobber.lineTie.getWorldPosition(tmp); leader.object.visible = true; lureModel.object.updateMatrixWorld(true); lureModel.lineTie.getWorldPosition(tmp2); leader.update(bobber.object.position, tmp2, { slack: 0.05, tension: 0, color: 0xffffff }); }
    else { lureModel.object.updateMatrixWorld(true); lureModel.lineTie.getWorldPosition(tmp); }
    line.update(tip, tmp, { slack: F ? F.slack : S === 'flight' ? 0.5 : simIn.reel ? 0.04 : 0.3, tension: F ? F.tension : simIn.reel * 0.2, color: LINE[save.loadout[active].rod] });
  } else if (line.object.visible) { tmp.copy(tip); tmp.y -= 1.6; line.update(tip, tmp, { slack: 0, tension: 0, color: 0xffffff }); lureModel.object.visible = true; lureModel.object.position.copy(tmp); lureModel.object.rotation.set(-1.4, aim, 0); }
}
const LINE = { ultralight: 0xe8f6ff, spinning: 0xd8f0ff, baitcast: 0xd8ffd0, heavy: 0xd6e24a };

function shoot(dt) {
  const S = sim.state, L = sim.lure, F = sim.fight; let shot = 'drive', stiff = 4.5, cutOn = false;
  if (mode === 'title' || mode === 'weighin') { shot = 'title'; rig.title(time); }
  else if (sub === 'drive') { rig.drive(boat); stiff = 5; }
  else if (phase === 'hoist') { shot = 'hoist'; rig.hoist(deckP, aim, time); stiff = 7; cutOn = true; }
  else if (phase === 'idle' || phase === 'power' || phase === 'aim') { shot = 'aim'; rig.aim(deckP, aim); stiff = 6; }
  else if (F) {
    fightT += dt; F.fish.dist = F.distance;
    if (viewAbove || F.distance < 13) { shot = 'fightBoat'; rig.fightBoat(deckP, F.fish); } else { shot = 'fight'; rig.fight(F.fish, tip); }
    stiff = F.fish.airborne ? 9 : 7;
  } else if (S === 'flight') { shot = 'flight'; rig.flight(L, tip); stiff = 7; }
  else if (phase === 'after') { shot = rig.shot; stiff = 1.5; }
  else {
    if (!sideSet) { rig.pickSide(L, boat); sideSet = true; cutOn = true; }
    const near = sim.near.find((f) => f.mood === 'follow' || f.mood === 'inspect' || f.mood === 'strike');
    if (viewAbove) { shot = 'above'; rig.workAbove(L, tip); } else { shot = 'work'; rig.work(L, tip, LURE[save.loadout[active].lure].size, near); }
  }
  const under = shot === 'work' || (shot === 'fight' && !F?.fish.airborne);
  if (shot !== rig.shot) { const was = rig.shot; rig.shot = shot; if (cutOn || shot === 'aim' || shot === 'title' || (under && was !== 'fight') || shot === 'above' || shot === 'fightBoat') rig.cut(); }
  rig.update(dt, stiff, under ? 16 : undefined);
}

function hud() {
  const S = sim.state, L = sim.lure, T = sim.technique, F = sim.fight, spot = spotAt(boat.x, boat.z), touch = input.touch;
  if (spot && spot.id !== lastSpot && sub === 'drive' && mode !== 'title') { lastSpot = spot.id; if (!visited.has(spot.id)) { visited.add(spot.id); ui.toast(`${spot.name.toUpperCase()}: ${spot.hint}`, 'info'); } } else if (!spot) lastSpot = '';
  let hint = '';
  const K = touch ? { a: 'RED', b: 'BLUE', d: 'GRAY' } : { a: 'SPACE', b: 'J', d: 'F' };
  if (sub === 'drive') hint = Math.abs(boat.speed) < 14 ? `${K.a}: START FISHING` : '';
  else if (phase === 'idle') hint = touch ? 'HOLD CAST, LET GO' : 'A/D: AIM   HOLD SPACE: CAST';
  else if (phase === 'power') hint = 'RELEASE TO CAST';
  else if (S === 'strike') hint = `${K.b}: SET THE HOOK!`;
  else if (F) hint = F.jumping ? 'BOW! ROD DOWN' : F.dir ? `LEAN ${F.dir > 0 ? 'LEFT' : 'RIGHT'}` : F.tension > F.zone[1] ? 'STOP REELING' : 'REEL!';
  const ph = phase === 'cast' ? (S === 'idle' ? 'idle' : S) : phase === 'hoist' || phase === 'after' ? 'idle' : phase;
  return {
    mode, screen: sub === 'fish' ? 'fish' : 'drive', phase: ph, clock: fmtHour(cond.hour), timeLeft01: mode === 'tournament' ? clamp((DAY_END - cond.hour) / (DAY_END - DAY_START), 0, 1) : 1,
    sky: cond.sky, clarity: cond.clarity, wind: cond.wind, tempF: cond.tempF, spotName: spot?.name || 'Open Water', depth: depthAt(boat.x, boat.z), speed: Math.abs(boat.speed) * 1.05,
    rigs: save.loadout, activeRig: active, livewell, total: livewell.reduce((s, f) => s + f.weight, 0), limit: LIMIT, castPower,
    lure: { depth: L.depth, bottomDepth: L.bottomDepth, lineOut: L.lineOut, onBottom: L.onBottom, snagged: L.snagged },
    technique: { id: T.id, label: T.id ? TECHNIQUES[T.id] : '', quality: T.quality, match: T.match }, interest: sim.interest, fishNote: noteT > 0 ? note : '',
    fight: F ? { tension: F.tension, zone: F.zone, stamina: F.stamina, hook: F.hook, dir: F.dir, distance: F.distance, running: F.running, jumping: F.jumping, species: SPECIES_BY_ID[F.fish.species].short } : null,
    sonar: { bottomY: sonar.bottomY, fish: sub === 'drive' ? sonarFish() : [] }, touch, keys: input.keys, hint, hidden: phase === 'hoist',
  };
}
function touchLabels() {
  input.showTouch(!ui.screen && (mode === 'tournament' || mode === 'free') && phase !== 'hoist');
  if (!input.touch) return;
  if (sub === 'drive') input.labels('FISH', '', '', '');
  else if (phase === 'idle' || phase === 'power') input.labels('CAST', '', '', 'DRIVE');
  else if (sim.state === 'strike') input.labels('REEL', 'SET!', '', '');
  else if (sim.fight) input.labels('REEL', '', '', '');
  else input.labels('REEL', 'TWITCH', 'BURN', 'IN');
}

/* ----------------------------------------------------------------- loop */
function step(dt) {
  input.poll();
  if (ui.screen) for (const n of input.nav) ui.nav(n);
  if (wipeCb) { wipe += dt * 2.6; if (wipe >= 1) { const cb = wipeCb; wipeCb = null; cb(); wipe = 1; } } else if (wipe > 0) wipe = Math.max(0, wipe - dt * 2.2);
  const playing = mode === 'tournament' || mode === 'free', paused = !!ui.screen;
  if (slowmo > 0) slowmo -= dt;
  const g = paused && playing ? 0 : dt; time += dt; noteT -= dt; flash = Math.max(0, flash - dt * 3);
  if (playing && !paused && !wipeCb) {
    if (input.pressed('KeyP') || input.pressed('Escape')) { ui.show('pause', {}); audio.sfx('ui_ok'); }
    else if (input.pressed('KeyT') && canSwap()) { returnTo = null; openMenu('tackle'); }
    else if (input.pressed('KeyM') && canSwap()) { returnTo = null; openMenu('map'); }
    else {
      if (phase !== 'hoist') cond.hour += dt * (DAY_END - DAY_START) / DAY_REAL[save.settings.dayLength || 'normal'];
      if (mode === 'free' && cond.hour > 19.4) cond.hour = DAY_START;
      if (mode === 'tournament') {
        if (!warned && cond.hour > DAY_END - 1) { warned = true; ui.toast('ONE HOUR LEFT. MAKE IT COUNT', 'warn'); }
        if (cond.hour >= DAY_END && canSwap()) endDay();
      }
      if (sub === 'drive') { drive(dt); trackSonar(dt); if (input.aDown && Math.abs(boat.speed) < 14) toFish(); }
      else fishing(dt);
      sim.setBoat(boat.x, boat.z); sim.update(dt, simIn); handleEvents();
      if (phase === 'cast' && sim.state === 'idle') { phase = 'idle'; idleT = 0; }
    }
  }
  if (g || mode === 'title' || mode === 'weighin' || phase === 'hoist') { syncActors(Math.max(g, 1e-4)); if (mode === 'weighin' || mode === 'title') boat.speed = 0; shoot(dt); }
  const under = camera.position.y < 0, focus = sub === 'fish' && phase === 'cast' ? sim.lure : boat;
  syncFish(g, focus, under || phase === 'cast');
  world.update(dt, { camera, underwater: under, focus, time }); // the lake keeps moving behind menus
  audio.set('engine', playing && sub === 'drive' && !paused ? 0.05 + 0.95 * clamp(Math.abs(boat.speed) / 58, 0, 1) : 0);
  audio.set('reel', simIn.reel && playing && !paused && phase === 'cast' ? (simIn.burn ? 1 : 0.55) : 0); audio.set('underwater', under ? 1 : 0);
  audio.set('drag', sim.fight && !paused ? (sim.fight.running ? clamp(sim.fight.tension, 0, 1) : 0) : 0); audio.set('tension', sim.fight ? clamp(sim.fight.tension, 0, 1) : 0);
  audio.set('hour', cond.hour); audio.set('wind', cond.wind / 20); audio.set('rain', cond.sky.rain);
  ui.update(hud()); touchLabels(); input.endFrame();
}
function draw() { retro.uniforms.wipe.value = wipe; retro.uniforms.flash.value = flash; retro.render(scene, camera); }

addEventListener('resize', () => { retro.resize(); camera.aspect = retro.aspect; });
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => audio.unlock());
addEventListener('visibilitychange', () => { if (document.hidden && (mode === 'tournament' || mode === 'free') && !ui.screen) ui.show('pause', {}); });

/** Sound is a bonus: if a browser refuses it, fish in silence. */
function safeAudio() { try { return createAudio(); } catch (e) { console.warn('No audio', e); return { unlock() {}, music() {}, sfx() {}, set() {}, volume() {} }; } }
let last = 0;
function loop(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; step(dt); draw(); requestAnimationFrame(loop); }
// Boot in visible steps, giving the screen a chance to repaint between them.
const paint = () => new Promise((r) => setTimeout(r, 30));
async function boot() {
  stage('building the lake'); await paint(); buildDay(1995, params.get('lake') || save.lake); setSettings();
  stage('opening the title'); await paint(); goTitle();
  stage('drawing the first frame'); await paint(); step(1 / 60); draw();
  stage('ready'); $('boot').hidden = true; last = performance.now();
  // ?dev hands the clock to a test harness: __game.run(seconds) steps the game without drawing.
  if (params.has('dev')) {
    window.__game = { step, draw, run(s, dt = 1 / 60, each) { for (let t = 0; t < s; t += dt) { each?.(); step(dt); } }, get sim() { return sim; }, get cond() { return cond; }, get state() { return { mode, sub, phase, active, aim, boat: { ...boat }, livewell, cam: camera.position.toArray(), shot: rig.shot, screen: ui.screen }; }, set aim(v) { aim = v; }, boat, input, ui, save, equip, world, renderer: retro.renderer, get scene() { return scene; }, buildDay, startDay, travel, camera };
    draw();
  } else requestAnimationFrame(loop);
}
boot();
