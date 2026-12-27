# Lunker Lake

A bass fishing game in three.js, made in the spirit of the 16-bit cartridges of 1995. Two lakes, fifteen species, twenty lures, and a fish that will follow your bait to the boat and then turn around because you got lazy.

The scene renders at about 270 lines and is dithered down to the Genesis' actual 9-bit color cube (512 colors), then scaled up with hard pixels. Turn that off under Options if you want it smooth.

| | |
|---|---|
| ![Fighting a largemouth underwater](docs/img/fight.png) | ![A bass jumping](docs/img/jump.png) |
| ![A bluegill striking](docs/img/strike.png) | ![The catch](docs/img/catch.png) |

**Play it: https://fish.snakepit.studio**

## Play

```
npm start        # http://localhost:5173, no install step, no dependencies
npm test         # simulation tests
```

It is plain ES modules with three.js vendored, so any static host works, including GitHub Pages.

| | |
|---|---|
| ![Holding a muskellunge](docs/img/muskie.png) | ![Picking a lake](docs/img/lakes.png) |

**Lunker Lake**: a warm Alabama reservoir in early summer. Red clay, lily pads, drowned timber. Largemouth, spotted and white bass, crappie and bream.
**Lake St. Clair**: the real one, between Michigan and Ontario, squeezed down to a morning's boat ride. Late fall, water around 50 degrees. Muskellunge, northern pike, walleye, channel catfish, lake sturgeon, smallmouth, yellow perch and rock bass, spread over Anchor Bay, the St. Clair Flats, the South Channel, Mitchell's Bay, the Thames, the Belle River reef, Peche Island and the ship channel.

**Tournament**: 6 AM to 3 PM, best five fish, against a field of seven locals. On Lunker Lake that means bass over 12 inches; on St. Clair bass, walleye, pike, catfish and muskie all count, each with its own minimum, and sturgeon always go back. Panfish do not count toward your bag, but frying-size ones buy back time on the clock.
**Free fishing**: no clock, no limit.

## Controls

| | Keyboard | Touch | Gamepad |
|---|---|---|---|
| Drive | WASD / arrows | stick | left stick, RT |
| Start fishing | Space | FISH | A |
| Aim, trolling motor | A/D, W/S | stick | stick |
| Cast | hold Space, release | hold CAST, release | hold A |
| Reel / burn | Space / Shift | REEL / BURN | A or RT / RB |
| Twitch, set the hook | J or X | TWITCH / SET! | X |
| Rod up, drop, sweep | W, S, A/D | stick | stick |
| Reel in, back to driving | F | IN / DRIVE | B |
| Swap rig | 1 to 6, Q/E | tap a rig | Back |
| Tackle box, map, pause | T, M, P | on-screen buttons | Y, L1, Start |
| Above / below water view | V | | |

## Catching fish

1. **Pick for the water.** Cover, depth, light and clarity all matter. The map and Hank's briefing tell you what lives where.
2. **Work it right.** Every lure has its own cadence. The HUD names what you are doing and shows how much that lure likes it.
3. **Read the refusal.** When a fish turns off it tells you why: too fast, wrong color, wrong size, line shy.
4. **Set the hook** when it eats, not when it nibbles.
5. **Lean against the run**, keep tension in the sweet zone, and bow the rod when it jumps. Crappie have paper mouths.

## Code

`docs/ARCHITECTURE.md` has the module map. The simulation in `src/sim` is pure JavaScript with no rendering, so it runs and tests under Node.

## License

[MIT](LICENSE). The vendored three.js keeps its own MIT license in `vendor/THREE-LICENSE`.
