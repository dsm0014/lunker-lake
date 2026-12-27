// The whole game under the water. Pure JS: no THREE, no DOM. See docs/ARCHITECTURE.md for the contract.
import { makeRng, clamp } from '../core/rng.js';
import { LURE, LURES, ROD } from './tackle.js';
import { LAKE, SPOTS } from './lake.js';
import { createLureState, startCast, stepFlight, stepLure, pinLure } from './lurePhysics.js';
import { createTechnique } from './technique.js';
import { createPopulation, createFishAI } from './fishAI.js';
import { startFight, stepFight } from './fight.js';

const IDLE = { reel: 0, burn: false, rodX: 0, rodY: 0, twitch: false, set: false };
const MAX_STEP = 1 / 30;

export function createSim({ conditions, seed = 1 }) {
  const rng = makeRng((seed * 7919 + 13) >>> 0), fish = createPopulation(seed), L = createLureState(), tech = createTechnique();
  let events = [];
  const ctx = {
    rng, cond: conditions, L, spec: null, rig: null, rod: null, tech, boat: { x: 0, z: 0 }, time: 0, input: IDLE, live: false, inWater: false, press: 0, lookers: 0, pity: 1, striker: null, biting: null, nextId: fish.length, dry: 0,
    emit, onStrike,
  };
  const ai = createFishAI(fish, ctx);
  let boatSet = false, offX = 0, offZ = 0, strike = null, strikeT = 0, windowS = 1, rodHi = false, nearT = 0, setY = 0, quarry = null;

  function emit(type, a, b, c) {
    if (events.length > 200) events.splice(0, 100);
    switch (type) {
      case 'splash': events.push({ type, x: a, z: b, size: c }); break;
      case 'surface': events.push({ type, x: L.bobber ? L.bobber.x : L.x, z: L.bobber ? L.bobber.z : L.z, kind: a }); break;
      case 'refuse': case 'missed': case 'lost': events.push({ type, fish: a, reason: b }); break;
      case 'hooked': events.push({ type, fish: a, quality: b }); break;
      case 'bottom': case 'tick': case 'snag': case 'unsnag': case 'twitch': case 'retrieved': events.push({ type }); break;
      default: events.push({ type, fish: a });
    }
  }

  const sim = {
    fish, lure: L, technique: tech.view, near: [], interest: 0, state: 'idle', fight: null, time: 0,
    /** the fish in hand after 'landed' */ caught: null,
    setBoat(x, z) { ctx.boat.x = x; ctx.boat.z = z; boatSet = true; if (sim.state !== 'idle') { L.tipX = x + offX; L.tipZ = z + offZ; } },
    cast(o) {
      if (sim.state === 'landed' && quarry) sim.release(quarry);
      else if (sim.state !== 'idle') finish(false);
      if (!boatSet || Math.hypot(ctx.boat.x - o.x, ctx.boat.z - o.z) > 25) { ctx.boat.x = o.x; ctx.boat.z = o.z; }
      offX = o.x - ctx.boat.x; offZ = o.z - ctx.boat.z;
      ctx.rig = { leader: 4, ...o.rig }; ctx.spec = LURE[o.rig.lure]; ctx.rod = ROD[o.rig.rod];
      startCast(L, { ...o, rig: ctx.rig }, conditions); tech.reset(); ai.stage(L); sim.state = 'flight'; ctx.striker = null;
    },
    update(dt, input = IDLE) {
      if (!(dt > 0)) return;
      let n = Math.max(1, Math.ceil(Math.min(dt, 0.25) / MAX_STEP - 1e-6)); const h = Math.min(dt, 0.25) / n;
      step(h, input);
      if (n > 1) { const rest = { reel: input.reel, burn: input.burn, rodX: input.rodX, rodY: input.rodY, twitch: false, set: false }; while (--n) step(h, rest); }
    },
    retrieve() { if (sim.state !== 'idle') finish(true); },
    takeEvents() { if (!events.length) return NOEV; const e = events; events = []; return e; },
    /** put it back: it sulks for a while, a little wiser */
    release(f) {
      const g = f || quarry; if (!g || g.gone) return;
      g.gone = false; g.airborne = false; g.y = -0.8; ai.set(g, 'spooked'); g.cool = 90; g.interest = 0; g.roll = 0; g.tx = g.hx; g.tz = g.hz; g.ty = -4; if (ctx.spec) g.seen[LURES.indexOf(ctx.spec)] += 1.5;
      done();
    },
    keep(f) { const g = f || quarry; if (!g || g.gone) return; g.gone = true; ai.respawn(g); done(); },
    /** tests: skip the bite and start a fight with this fish */ _hook(f, quality = 'GOOD') { hookUp(f, quality); },
    /** debugging / tips: raw desire of a fish for what is in the water right now */
    appeal: (f) => (ctx.spec ? ai.appeal(f, true) : 0),
  };
  const NOEV = Object.freeze([]);
  function done() { quarry = null; sim.caught = null; if (sim.state === 'landed') { sim.state = 'idle'; resetLure(); } }
  function resetLure() { ctx.live = ctx.inWater = false; ctx.striker = ctx.biting = null; sim.fight = null; sim.interest = 0; sim.near.length = 0; L.speed = L.action = 0; L.bobber = null; L.snagged = false; L.onSurface = L.onBottom = false; L.inCover = null; tech.reset(); }
  function finish(say) {
    if (sim.fight) { const f = sim.fight.fish; f.airborne = false; ai.set(f, 'spooked'); f.cool = 40; f.y = Math.min(f.y, -0.5); }
    else if (strike) { ai.set(strike, 'refuse'); strike.cool = 12; }
    if (quarry) { const q = quarry; quarry = null; sim.release(q); }
    strike = null; sim.caught = null; sim.state = 'idle'; resetLure(); if (say) emit('retrieved');
  }

  // ---- the bite ----
  function onStrike(f) {
    const slow = ctx.spec.kind === 'bottom' || ctx.spec.kind === 'bobber';
    strike = f; strikeT = 0; setY = ctx.input.rodY || 0; windowS = (slow ? 1.2 : 0.95) * ctx.rod.feel; sim.state = 'strike'; f.interest = 1; ctx.dry = 0; ctx.striker = f;
    emit('strike', f); if (L.y > -1.2 && !L.bobber) emit('splash', L.x, L.z, clamp(0.35 + f.weight * 0.12, 0.3, 1.5));
  }
  function miss(f, reason) {
    emit('missed', f, reason); strike = null; ctx.striker = null; sim.state = 'working';
    if (rng() < 0.45) { ai.set(f, 'follow'); f.interest = 0.45; f.patience = 5; f.nib = 0; } // some come back for it
    else { f.nib = 0; ai.refuse(f, 'spooked', true); f.cool = 16; }
  }
  function hookUp(f, q) {
    strike = null; ctx.striker = null; sim.fight = startFight(f, q, ctx); sim.state = 'fight'; ctx.live = false; emit('hooked', f, q); if (f.weight > 1.2) emit('run', f);
    for (const o of fish) if (o !== f && (o.mood === 'notice' || o.mood === 'follow' || o.mood === 'inspect' || o.mood === 'strike')) { ai.set(o, 'refuse'); o.cool = 8; o.tx = o.hx; o.tz = o.hz; }
  }
  /** reaction, seconds after the strike -> hookset grade */
  const grade = (t, w) => (t < 0.1 ? 'GOOD' : t < 0.52 * w ? 'PERFECT' : t < 0.8 * w ? 'GOOD' : 'LATE');

  function step(dt, input) {
    ctx.time = sim.time += dt; ctx.input = input;
    const y = input.rodY || 0, sweep = y > 0.65 && !rodHi; rodHi = y > 0.5; const set = !!input.set || sweep;
    switch (sim.state) {
      case 'flight':
        if (stepFlight(L, dt)) { sim.state = 'working'; ctx.live = ctx.inWater = true; emit('splash', L.x, L.z, clamp(0.2 + ctx.spec.weight * 0.6, 0.2, 1.4)); emit('surface', 'plop'); ai.splash(L); }
        break;
      case 'working': {
        const nib = ctx.striker && ctx.striker.nib > 0 ? ctx.striker : null;
        if (nib && set) { stepLure(L, dt, input, ctx); tech.step(dt, input, L); miss(nib, 'too early'); break; }
        const home = stepLure(L, dt, input, ctx); tech.step(dt, input, L);
        if (L.bobber && nib) L.bobber.down += (0.2 + 0.35 * nib.mouth - L.bobber.down) * Math.min(1, 14 * dt);
        ctx.dry += dt; ctx.pity = 1 + 0.7 * clamp((ctx.dry - 45) / 45, 0, 1); // the lake takes mercy on honest effort
        if (home && !nib) { finish(true); }
        break;
      }
      case 'strike': {
        const f = strike; strikeT += dt; f.mouth = 0.9;
        // swims off with it
        f.speed = 2; const nx = Math.sin(f.heading) * 1.6 * dt, nz = Math.cos(f.heading) * 1.6 * dt; f.x += nx; f.z += nz; f.swim += dt * 9; f.y -= 0.5 * dt; ai.clampY(f, -L.bottomDepth); if (L.bottomDepth < 1.4) { f.x -= nx; f.z -= nz; }
        pinLure(L, f); if (L.bobber) L.bobber.down += (1 - L.bobber.down) * Math.min(1, 9 * dt); tech.step(dt, IDLE, L);
        if (input.set || sweep || (y > 0.65 && y > setY + 0.4)) hookUp(f, grade(strikeT, windowS));
        else if (strikeT > windowS + 0.12) {
          // treble hooks on a moving bait sometimes do the work for you
          const treble = ctx.spec.cat === 'REACTION' || ctx.spec.cat === 'PANFISH'; if (treble && (input.reel > 0.4 || input.burn) && rng() < 0.45) hookUp(f, 'LATE'); else miss(f, 'too late');
        }
        break;
      }
      case 'fight': {
        const F = sim.fight, f = F.fish, r = stepFight(F, dt, input, ctx);
        if (r === 'landed') {
          sim.state = 'landed'; sim.fight = null; quarry = sim.caught = f; f.mood = 'caught'; f.moodT = 0; f.airborne = false; f.speed = 0; ctx.inWater = false; emit('landed', f);
        } else if (r) {
          sim.state = 'lost'; sim.fight = null; f.airborne = false; f.y = Math.min(f.y, -0.6); f.roll = 0; ai.set(f, 'spooked'); f.cool = 60; f.tx = f.hx; f.tz = f.hz; f.ty = f.y - 3; ctx.inWater = false; L.speed = 0; emit('lost', f, r);
        }
        break;
      }
    }
    ctx.biting = strike;
    // while one fish has the bait the rest keep watching instead of forgetting it
    ai.update(dt);
    sim.interest = sim.state === 'strike' || sim.state === 'fight' ? 1 : ai.state.heat;
    nearT -= dt; if (nearT <= 0) { nearT = 0.1; collect(); }
  }
  function collect() {
    const a = sim.near; a.length = 0; if (!ctx.inWater) return;
    for (let i = 0; i < fish.length; i++) { const f = fish[i]; if (f.gone) continue; if (f.mood === 'hooked') f.d = 0; if (f.d < 40) { let j = a.length; a.push(f); while (j > 0 && a[j - 1].d > f.d) { a[j] = a[j - 1]; j--; } a[j] = f; } }
  }
  return sim;
}

// ---- Hank's advice ----
// [lure, technique, why, when(conditions) -> weight]
const low = (c) => 1.6 - 1.4 * c.light, bright = (c) => 0.7 + 0.6 * c.light, windy = (c) => 0.75 + Math.min(12, c.wind) / 24, late = (c) => (c.hour > 9 ? 1.2 : 0.9);
const TIPS = { pinhook: {
  pads: [['frog', 'walk', 'Weedless. Walk it over the pads and stop it in the holes.', () => 1.15], ['popper', 'pop', 'Low sun and flat water. Snap it once and let the rings die.', low], ['worm', 'drag', 'Sun drives them under the pads. Crawl it through the holes.', late], ['toad', 'slow', 'Cover water. Reel it over the pads and let the feet talk.', windy]],
  dock: [['beetle', 'slow', 'Bream stack in the shade. Easy, steady reel past the posts.', () => 1.05], ['jig', 'hop', 'Big ones sit on the posts. Hop it through the shade.', bright], ['popper', 'pop', 'Early they come up beside the dock. Pop it and wait.', low], ['cricket', 'dead', 'Can not miss. Set the float and sit on your hands.', () => 0.95]],
  stumps: [['squarebill', 'stopgo', 'Bang it off a stump, then stop it cold.', () => 1.2], ['spinner', 'slow', 'Wind on the wood. Slow roll it past every stump.', windy], ['worm', 'drag', 'High sun. Crawl it over the roots.', late]],
  timber: [['minnow', 'dead', 'Set the float to 8 feet over the brush and wait it out.', () => 1.15], ['tube', 'jig', 'Count it down to the brush and shake it over their heads.', () => 1.1], ['worm', 'hop', 'Largemouth live in there too. Hop it down the trunks.', late]],
  rock: [['jig', 'drag', 'Feels like a crawfish. Drag it rock to rock.', () => 1.08], ['deepcrank', 'stopgo', 'Long cast, dig bottom, pause when you tick rock.', () => 1.02], ['jerkbait', 'twitch', 'They can see it coming. Twitch, twitch, pause.', (c) => (c.clarity === 'dark' ? 0.6 : 1)], ['dropshot', 'jig', 'Tough bite. Shake it and keep the weight still.', bright], ['urchin', 'drag', 'They have seen every jig in the box. Roll this and let it sit.', (c) => (c.clarity === 'clear' ? 1.12 : 0.85)]],
  grass: [['lipless', 'rip', 'Burn it over the grass. When it loads up, rip it free.', () => 1.2], ['spinner', 'slow', 'Wind on the grass edge. Slow roll it.', windy], ['frog', 'walk', 'Dim light over the mat. Walk it slow.', low]],
  laydown: [['worm', 'drag', 'Put it in the limbs and crawl it out.', () => 1.15], ['cricket', 'dead', 'Bluegill beds on the south side. Leave it sit.', () => 1], ['spinner', 'slow', 'Roll it past the trunk. Bump it if you can.', windy], ['popper', 'pop', 'Early, land it by the limbs and wait.', low]],
  open: [['lipless', 'fast', 'White bass chase shad out here. Burn it.', () => 1.1], ['deepcrank', 'stopgo', 'Get it down on the channel edge, then pause.', () => 1], ['walker', 'walk', 'If they are up on shad, walk the dog over them.', low]],
}, stclair: {
  dock: [['beetle', 'slow', 'Perch and rock bass in the shade. Easy reel past the posts.', () => 1.1], ['minnow', 'dead', 'Float it beside the wall. Perch come in schools.', () => 1.05], ['jig', 'hop', 'Smallmouth sit where the seawall meets the rock.', bright]],
  grass: [['spinner', 'slow', 'Blades over the weed tops. Pike can not stand it.', windy], ['lipless', 'rip', 'Let it load up in the cabbage, then rip it clean.', () => 1.1], ['swimbait', 'slow', 'Few bites. One of them is the fish of your life.', () => 0.98], ['jerkbait', 'twitch', 'Cold water, long pause. Then wait a little more.', (c) => (c.clarity === 'dark' ? 0.6 : 0.95)], ['bucktail', 'fast', 'Burn it over the weeds. When one follows, go faster.', () => 1.08]],
  pads: [['frog', 'walk', 'Walk it over the pads. Pike blow holes in them.', () => 1.15], ['spinner', 'slow', 'Roll it down the edge and do not stop when it follows.', windy], ['popper', 'pop', 'Low sun and flat water. Pop it and count to five.', low], ['toad', 'slow', 'Reel it steady across the holes and hang on.', () => 1]],
  timber: [['minnow', 'dead', 'Set the float deep and sit on your hands. Cats smell it.', () => 1.2], ['worm', 'drag', 'Crawl it through the mud so slow it hurts.', () => 1.1], ['dropshot', 'dead', 'Weight on bottom, bait off it. Now leave it be.', () => 0.9], ['cutbait', 'dead', 'Nothing smells better. Bottom, slack line, sit down.', () => 1.18]],
  rock: [['jig', 'drag', 'Gobies crawl these rocks. Drag it like one.', () => 1.12], ['jerkbait', 'twitch', 'They see a long way here. Twitch, twitch, wait.', (c) => (c.clarity === 'dark' ? 0.6 : 1.05)], ['tube', 'jig', 'Little tube, light rod, right down in the cracks.', () => 0.95], ['deepcrank', 'stopgo', 'Dig bottom, pause when you tick rock.', () => 0.9], ['urchin', 'drag', 'Roll it off a boulder and leave it. Smallmouth can not stand it.', (c) => (c.clarity === 'clear' ? 1.1 : 0.85)]],
  laydown: [['jig', 'hop', 'Hop it down the trunk to the deep end.', () => 1.1], ['tube', 'jig', 'Rock bass stack in the limbs. Shake it over them.', () => 1], ['spinner', 'slow', 'Roll it past the trunk. Bump it if you can.', windy]],
  open: [['jig', 'hop', 'Walleye hug the drop. Lift it, let it fall, feel it.', () => 1.15], ['deepcrank', 'stopgo', 'Get it down on the ledge, then pause.', () => 1], ['swimbait', 'slow', 'Muskie hang over the channel. Big, slow and steady.', () => 1.05], ['worm', 'drag', 'Dead slow on the bottom. Might be a sturgeon.', late], ['cutbait', 'dead', 'Put it on the bottom of the river and wait. Sturgeon come to it.', () => 1.02]],
} };
/** Up to three {lure, technique, why} suggestions for a named spot in these conditions, best first. */
export function bestFor(spotId, conditions) {
  const s = SPOTS.find((q) => q.id === spotId); if (!s) return [];
  const T = TIPS[LAKE.id]; return (T[s.cover] || T.open).map(([lure, technique, why, w]) => ({ lure, technique, why, w: w(conditions) })).filter((t) => t.w > 0.72).sort((a, b) => b.w - a.w).slice(0, 3).map(({ lure, technique, why }) => ({ lure, technique, why }));
}
