# Lunker Lake architecture

Buildless ES modules. `import * as THREE from 'three'` resolves through an importmap to `vendor/three.module.min.js` (r180).
Zero runtime dependencies, zero downloaded assets: every mesh, texture, sound and glyph is generated in code.
1 unit = 1 foot. Water surface y = 0. +x east, +z south. heading h means forward = (sin h, 0, cos h). Angles in radians, dt in seconds.

## Look and feel
A 1995 Genesis cartridge dreamed in 3D. The scene renders at ~240 lines through a dither + reduced-palette pass, then upscales nearest-neighbour
(a "HI-RES" option bypasses it). So: chunky silhouettes, saturated colors, strong value contrast, flat shading, no fine detail that dies at 240p.
Host character: "Hank", a drawling dockside tournament director (our own original character).
No real brands, no real tournament names, no real people.

## Files and owners
| Path | Owner | Depends on |
|---|---|---|
| src/core/rng.js, src/sim/{lake,tackle,species,conditions}.js | shared, READ ONLY | - |
| src/core/{input,retro,cameras,save}.js, src/main.js, index.html | integrator | all |
| src/sim/{sim,lurePhysics,technique,fishAI,fight}.js + tests/ | SIM agent | pure JS, no THREE, no DOM |
| src/world/*.js | WORLD agent | THREE, sim/lake, sim/conditions |
| src/actors/*.js | ACTORS agent | THREE, sim/tackle, sim/species |
| src/ui/*.js, src/ui/style.css | UI agent | DOM/canvas only |
| src/audio/*.js | AUDIO agent | WebAudio only |

## Contracts

### sim/sim.js  -> `createSim({ conditions, seed })`
```
sim.fish           array of all fish on the lake (simulated cheaply when > 150 ft from the lure/boat; ~182 total, from LAKE.fish)
sim.setBoat(x, z)
sim.cast({ x, z, heading, power /*0..1*/, rig /*{lure,color,rod,leader}*/ })    starts at rod tip height 7 ft
sim.update(dt, input)
   input = { reel: 0..1, burn: bool, rodX: -1..1, rodY: -1..1 (up = +1 raises rod, down = -1 drops it / gives slack), twitch: bool (true for ONE frame), set: bool (ONE frame; hookset) }
sim.retrieve()     instantly end the cast (state -> 'idle')
sim.state          'idle' | 'flight' | 'working' | 'strike' | 'fight' | 'landed' | 'lost'
sim.lure           { x,y,z, vx,vy,vz, heading, pitch, roll, speed, lineOut, onBottom, onSurface, inCover /*structure or null*/, snagged, action /*0..1 wobble*/, bobber: {x,y,z,down /*0..1*/} | null, depth, bottomDepth }
sim.technique      { id: key of TECHNIQUES | null, quality: 0..1 /*how well done*/, match: 0..1 /*this lure's works[id] * quality*/, beat: 0..1 }
sim.interest       0..1 hottest nearby fish's interest (for the HUD)
sim.near           fish within ~40 ft of the lure, nearest first
fish               { id, species /*id*/, len, weight, x,y,z, heading, pitch, speed, swim /*phase, radians*/, mood: 'roam'|'notice'|'follow'|'inspect'|'strike'|'refuse'|'spooked'|'hooked'|'caught', interest: 0..1, mouth: 0..1, airborne: bool, roll }
sim.fight          null | { fish, tension: 0..1 /*>1 breaks*/, slack: 0..1, stamina: 0..1, hook: 0..1 /*hook security*/, distance, dir: -1|0|1 /*side the fish pulls, camera-right positive*/, running, jumping, zone:[lo,hi] /*sweet tension band*/ }
sim.takeEvents()   returns and clears [{type, ...data}] :
   'splash'{x,z,size} 'surface'{x,z,kind:'pop'|'walk'|'plop'} 'bottom' 'tick' /*cover contact*/ 'snag' 'unsnag' 'twitch' 'notice'{fish} 'follow'{fish} 'refuse'{fish, reason}
   'nibble'{fish} 'strike'{fish} 'hooked'{fish, quality:'PERFECT'|'GOOD'|'LATE'} 'missed'{fish, reason} 'run'{fish} 'jump'{fish} 'land'{fish} /*splash down*/
   'landed'{fish} 'lost'{fish, reason:'broke'|'threw'|'tore'} 'retrieved'
sim.release(fish) / sim.keep(fish)    after 'landed'; released fish return to the lake sulking, kept fish are removed (respawn a new one elsewhere)
```
### world/world.js -> `createWorld({ scene, conditions })`
```
{ update(dt, { camera, underwater: bool, focus:{x,z}, time }), splash(x, z, size), ripple(x, z, size), setHour(), boat: BoatRig, group, quality(level) }
BoatRig: { object: THREE.Group (origin at waterline, bow = +z local), setState(x, z, heading, speed, throttle, turn), deck: THREE.Object3D (angler's feet on the bow deck), wake/spray handled inside update }
```
Owns lights, sky, fog, water surface, terrain, trees, structures (exact positions from STRUCTURES), birds, underwater ambience (caustics, motes, light shafts, baitfish).
### actors
```
actors/fishModel.js   -> createFish(speciesId, lenInches) => { object: Group (nose = +z local, origin mid-body, unit scale = real feet), update(dt, { swim, speed, mouth, roll, turn }), dispose() }
actors/lureModel.js   -> createLure(lureId, colorId) => { object: Group (nose/line-tie = +z local, real feet scale), update(dt, { action, speed, falling, onSurface }), dispose() }
                         createBobber() => { object }
actors/angler.js      -> createAngler() => { object (feet at origin, facing +z), setPose(pose /*'drive'|'idle'|'aim'|'cast'|'work'|'fight'|'hoist'*/, t), setRod(rodId), rodTip(out: Vector3) world position, update(dt, { rodX, rodY, load /*0..1 bend*/, reeling }) }
actors/line.js        -> createLine() => { object, update(from: Vector3, to: Vector3, { slack 0..1, tension 0..1, color }) }
```
### ui/ui.js -> `createUI(root: HTMLElement, { portraits })`
Pure view. main calls `ui.update(vm)` every frame with a view model; ui emits intents through `ui.on(name, fn)`. Full shape in the UI agent brief and `src/ui/README.md`.
### audio/audio.js -> `createAudio()`
```
{ unlock() /*call in a user gesture*/, music(track: 'title'|'cruise'|'fishing'|'fight'|'weighin'|null), sfx(name, {gain, pan, pitch}), set(param, value) /*'engine' 0..1, 'reel' 0..1, 'drag' 0..1, 'underwater' 0|1, 'tension' 0..1, 'wind' 0..1, 'rain' 0..1*/, volume({music, sfx}), muted }
```

## Lakes

`src/sim/lakes.js` is data: one object per lake (shape of the water, spots, cover, fish counts, keeper lengths, weather, tournament field, colors, trees). `src/sim/lake.js` is the engine that turns the current one into `groundY`, `depthAt`, `SPOTS`, `STRUCTURES`, `SPAWN` and so on.

- `setLake(id)` repoints those exports. `main.js` calls it at the top of `buildDay`, before the weather, world and sim are made.
- They are live bindings, so never copy one into a module-level constant. Wrap per-lake tables in `perLake((lake) => ...)`, which caches one per lake.
- `getLake(id)` returns another lake without switching to it (the picker draws its charts this way).
- World code asks for a spot's `cover` or reads `LAKE.look`; it should not name spot ids.
- To add a lake: add an entry to `LAKE_DEFS`. A new fish also needs an entry in `species.js`, `actors/fishSpecs.js`, and the pixel art in `ui/art.js`.
- `?dev&lake=stclair` boots straight onto a lake; the pages in `tools/` take `?lake=` too.
