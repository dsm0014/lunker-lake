# UI

A pure view over the WebGL canvas. It never changes game state: it draws what it is told and emits intents.
No fonts, images or libraries are loaded; glyphs, icons, frames and Hank are drawn in code.

```js
import { createUI } from './ui/ui.js';            // the page must also link src/ui/style.css
const ui = createUI(rootElement, { portraits });  // root: fills the screen, pointer-events: none
```
`portraits` may be null, or `{ fish(speciesId, len) -> dataURL|null, lure(lureId, colorId) -> dataURL|null }`.
They are requested lazily, one per timer tick, and cached. A hand-drawn pixel icon shows until (or unless) one arrives.

## Methods
| Call | Does |
|---|---|
| `ui.on(name, fn)` | Subscribe to an intent. Returns an unsubscribe function. |
| `ui.update(vm)` | Call every frame. Diffed. The whole HUD is hidden when a screen is open, `vm` is null, `vm.hidden` is true, or `vm.mode` is not `tournament` / `free`. |
| `ui.show(id, data)` / `ui.hide()` | Open or close a screen. Showing the open screen again redraws it and keeps its focus, page and selection. |
| `ui.screen` | Open screen id or null. |
| `ui.nav(dir)` | `up down left right ok back`, for a gamepad. |
| `ui.banner(text, kind)` | Arcade words in the upper part of the screen. kind: `good lunker strike bad warn green`. Kind `strike`, and text starting with `JUMP` during a fight, are ignored while the HUD is up: it shows its own STRIKE! and JUMP! callouts from `phase` and `fight.jumping`. |
| `ui.toast(text, kind)` | One paper note at a time, 2.6 s. kind: `info good warn bad`. `info` is dropped while the phase is `working`, `strike` or `fight`. |
| `ui.dispose()` | Remove everything. |

While a screen is open the UI owns arrows / WASD, Enter, Space, Escape and Backspace: it handles them in the window capture
phase, prevents the default and stops propagation, so the game never sees them. `keyup` is untouched. The open screen covers
the canvas and swallows pointer events.

## Screens
No screen closes itself. The caller answers an intent with `show` or `hide`.

| id | data | intents |
|---|---|---|
| `title` | `{ best? }` | `water {mode}`, `open {screen: log, howto, options}` |
| `water` | `{ mode, lake }`: pick a lake; `lake` is the one played last | `start {mode, lake}`, `close` |
| `briefing` | `{ conditions, tips[], host, mode }`. A tip written `Place: advice` gets a heading. | `launch`, `open {screen: tackle}` |
| `tackle` | `{ loadout[6], active }` | `loadout {loadout, active}` on every change or slot pick, `close` |
| `catch` | `{ fish {species, len, weight}, isRecord, isKeeper, canKeep, livewell[], cull, bonus?, why? }`. `cull` = the fish that would go, or null. `why` = the reason it can not be kept. | `keep {cull: bool}`, `release` |
| `log` | `{ best: { [speciesId]: {len, weight, lure, count} } }` | `close` |
| `howto` | none | `close` |
| `options` | `{ settings {retro, music, sfx, camShake, dayLength} }` | `settings {settings}` on every change, `close` |
| `pause` | none | `resume`, `open {screen: tackle, howto, options}`, `headin`, `quit` |
| `map` | `{ boat {x, z, heading}, visited[], canTravel? }`. `canTravel: false` disables travel. | `fasttravel {spotId}`, `close` |
| `weighin` | `{ bag[], total, big, standings [{name, total, big, you?}] }`, standings already sorted | `done` |

On the map the first tap on a pin reads it; a second tap, OK, or RUN THERE travels.
Picking a lure also swaps to a rod that can throw it when the current one is a poor match.

Also emitted: `rig {index}` and `open {screen: tackle, map, pause}` from the HUD, and optional `sfx {name: ui_move, ui_ok, thump}`.

## HUD view model
```
{ mode, hidden?, screen: 'drive'|'fish', phase: 'idle'|'aim'|'power'|'flight'|'working'|'strike'|'fight',
  clock, timeLeft01, sky: {id, name}, clarity, wind, tempF, spotName, depth, speed,
  rigs[6], activeRig, livewell[], total, limit, castPower,
  lure: { depth, bottomDepth, onBottom, snagged }, technique: { id, label, quality, match }, interest, fishNote,
  fight: null | { tension, zone: [lo, hi], stamina, hook, dir, distance, running, jumping, species },
  sonar: { bottomY[], fish: [{ x01, depth, size }] }, touch, hint }
```
`fight.dir` is the side the fish pulls; the arrow points the other way. The gauge runs 0 to 1.04 and the line breaks at 1.
`sonar.fish.size` is inches, or 0..1. Two spaces in `hint` become a bullet.
With `touch` true the lower corners stay clear: 150 px square on the left, 180 px on the right.

## Layout
`1em` = 10 art pixels, and one art pixel is a whole number of device pixels, so nothing blurs. `ui.js` picks the size and sets
`desk`, `land` or `port` (plus `squat`, `low`, `slim` for tight cases) on the `.ll` wrapper.

`tools/dev-ui.html` shows everything with mock data: `?s=<screen>` or `?h=<drive|idle|power|working|hot|strike|fight|jump>`,
plus `&touch=1` and `&portraits=1`.
