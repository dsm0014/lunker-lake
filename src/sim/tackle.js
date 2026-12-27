// Every lure is a small instrument. `works` = how much each technique makes it come alive (0..1).
// Techniques: slow (steady slow), fast (steady/burn), stopgo (reel-pause), twitch (rod snaps with slack),
//   walk (rhythmic twitches on top), pop (single snaps + pause on top), hop (lift & fall near bottom),
//   drag (slow bottom crawl), dead (sit still), jig (small vertical shakes in one spot), rip (big snap out of cover)
export const TECHNIQUES = {
  slow: 'SLOW ROLL', fast: 'BURN', stopgo: 'STOP & GO', twitch: 'TWITCH', walk: 'WALK THE DOG', pop: 'POP & PAUSE',
  hop: 'HOP', drag: 'DRAG', dead: 'DEADSTICK', jig: 'SHAKE', rip: 'RIP',
};
// kind: how it moves. sink = ft/s fall rate with slack (negative floats). dive = max running depth (0 = none).
// weedless: comes through pads and mats clean. buzz: gurgles along the top when you reel it.
// chase: a bait that runs away flat out is what makes big predators commit.
// size: inches (drives which fish can and will eat it). weight oz drives cast distance.
export const LURES = [
  { id: 'popper', name: 'Pond Popper', cat: 'TOPWATER', kind: 'topwater', size: 3, weight: 0.375, sink: -2, dive: 0, snag: 0.25, works: { pop: 1, twitch: 0.6, dead: 0.45, walk: 0.35, slow: 0.15 }, tip: 'Snap it once, then let the rings die. They eat it sitting still.', best: 'Low light, calm, shallow cover' },
  { id: 'walker', name: 'Dog Walker', cat: 'TOPWATER', kind: 'topwater', size: 4.5, weight: 0.6, sink: -2, dive: 0, snag: 0.3, works: { walk: 1, twitch: 0.5, stopgo: 0.4, dead: 0.2 }, tip: 'Steady beat on the rod: twitch, twitch, twitch.', best: 'Dawn over open water and points' },
  { id: 'frog', name: 'Mud Puppy Frog', cat: 'TOPWATER', kind: 'topwater', size: 3.5, weight: 0.6, sink: -2, dive: 0, snag: 0.02, weedless: true, works: { walk: 0.8, pop: 0.8, stopgo: 0.65, dead: 0.5, slow: 0.35 }, tip: 'Weedless. Throw it right in the pads and pause in the holes.', best: 'Lily pads and matted grass' },
  { id: 'toad', name: 'Kickin\' Toad', cat: 'TOPWATER', kind: 'topwater', size: 4, weight: 0.5, sink: -2, dive: 0, snag: 0.03, weedless: true, buzz: true, works: { slow: 1, fast: 0.45, stopgo: 0.75, twitch: 0.3 }, tip: 'Just reel. The feet gurgle all the way home. Weedless.', best: 'Covering pads and grass in a hurry' },
  { id: 'spinner', name: 'Hatchet Spinnerbait', cat: 'REACTION', kind: 'sinking', size: 4, weight: 0.5, sink: 2.2, dive: 0, snag: 0.12, works: { slow: 1, stopgo: 0.7, fast: 0.55, hop: 0.3 }, tip: 'Slow roll it. Pause at cover so the blades flutter down.', best: 'Wind, stain, wood and grass edges' },
  { id: 'bucktail', name: 'Big Twin Bucktail', cat: 'REACTION', kind: 'sinking', size: 7, weight: 1.75, sink: 2, dive: 0, snag: 0.3, chase: true, works: { fast: 1, slow: 0.8, stopgo: 0.4 }, tip: 'Burn it just under the top. Do not stop when one follows.', best: 'Muskie and pike over weeds' },
  { id: 'squarebill', name: 'Squarebill 1.5', cat: 'REACTION', kind: 'diver', size: 2.75, weight: 0.4, sink: -1.2, dive: 5, snag: 0.3, works: { stopgo: 1, slow: 0.65, fast: 0.6, twitch: 0.3 }, tip: 'Crank it into wood, then stop. The deflection is the trigger.', best: 'Stumps and shallow rock' },
  { id: 'deepcrank', name: 'Deep Six Crank', cat: 'REACTION', kind: 'diver', size: 3.5, weight: 0.75, sink: -1.0, dive: 17, snag: 0.4, works: { slow: 0.75, stopgo: 1, fast: 0.6 }, tip: 'Long cast, dig bottom, pause when you tick rock.', best: 'Offshore humps, 10 to 17 feet' },
  { id: 'lipless', name: 'Rattle Shad', cat: 'REACTION', kind: 'sinking', size: 3, weight: 0.5, sink: 3, dive: 0, snag: 0.45, works: { rip: 1, fast: 0.9, stopgo: 0.7, hop: 0.6, slow: 0.35 }, tip: 'Burn it over grass. When it loads up, RIP it free.', best: 'Grass flats' },
  { id: 'jerkbait', name: 'Slash Minnow 110', cat: 'REACTION', kind: 'diver', size: 4.3, weight: 0.5, sink: 0, dive: 6, snag: 0.4, works: { twitch: 1, stopgo: 0.65, dead: 0.45, slow: 0.25 }, tip: 'Twitch, twitch, pause. The colder the water, the longer the pause.', best: 'Clear water, rock, suspended fish' },
  { id: 'swimbait', name: 'Big Gill Swimbait', cat: 'REACTION', kind: 'sinking', size: 7, weight: 2, sink: 1.3, dive: 0, snag: 0.35, works: { slow: 1, stopgo: 0.7, dead: 0.2 }, tip: 'Few bites, all of them giants. Keep it slow.', best: 'Trophy hunting near cover' },
  { id: 'worm', name: 'Texas Rig Worm', cat: 'BOTTOM', kind: 'bottom', size: 6.5, weight: 0.3, sink: 2.4, dive: 0, snag: 0.05, works: { drag: 1, hop: 0.85, dead: 0.6, jig: 0.5 }, tip: 'Weedless. Lift, let it fall on slack, feel for the tick.', best: 'Any cover, any day, midday heat' },
  { id: 'jig', name: 'Football Jig', cat: 'BOTTOM', kind: 'bottom', size: 4, weight: 0.6, sink: 4, dive: 0, snag: 0.15, works: { drag: 0.95, hop: 1, dead: 0.4, jig: 0.35 }, tip: 'Drag it across rock and hop it over the big ones.', best: 'Rock, docks, big fish' },
  { id: 'dropshot', name: 'Finesse Drop Shot', cat: 'FINESSE', kind: 'bottom', size: 3, weight: 0.25, sink: 3, dive: 0, snag: 0.12, works: { jig: 1, dead: 0.75, drag: 0.6, hop: 0.3 }, tip: 'Weight on bottom, shake the slack and do not move the sinker.', best: 'Tough bites, clear and deep' },
  { id: 'urchin', name: 'Spiny Urchin', cat: 'FINESSE', kind: 'bottom', size: 2.2, weight: 0.3, sink: 2, dive: 0, snag: 0.1, works: { drag: 1, dead: 0.85, hop: 0.55, jig: 0.5 }, tip: 'Roll it a foot, then leave it. The spines keep breathing.', best: 'Pressured fish on clean rock' },
  { id: 'tube', name: 'Slab Tube 1/16', cat: 'PANFISH', kind: 'sinking', size: 1.6, weight: 0.0625, sink: 0.9, dive: 0, snag: 0.2, works: { jig: 1, slow: 0.85, hop: 0.6, dead: 0.45, stopgo: 0.5 }, tip: 'Count it down to the brush, then swim it slow above their heads.', best: 'Crappie on brush, timber and docks' },
  { id: 'beetle', name: 'Beetle Buzz', cat: 'PANFISH', kind: 'sinking', size: 1.3, weight: 0.09, sink: 1.2, dive: 0, snag: 0.15, works: { slow: 1, stopgo: 0.8, hop: 0.4, fast: 0.3 }, tip: 'Easy steady retrieve just off the bank.', best: 'Bluegill, shellcracker, bonus bass' },
  { id: 'cricket', name: 'Cricket & Bobber', cat: 'LIVE BAIT', kind: 'bobber', size: 0.9, weight: 0.15, sink: 1, dive: 0, snag: 0.12, works: { dead: 1, jig: 0.7, pop: 0.5, twitch: 0.5 }, tip: 'Set the float, let it sit, give it a nudge. Wait for it to go under.', best: 'Bluegill beds and docks' },
  { id: 'minnow', name: 'Minnow & Bobber', cat: 'LIVE BAIT', kind: 'bobber', size: 2.2, weight: 0.2, sink: 1, dive: 0, snag: 0.15, works: { dead: 1, jig: 0.6, twitch: 0.35 }, tip: 'Match the float depth to the brush. Crappie feed up.', best: 'Crappie; anything might eat it' },
  { id: 'cutbait', name: 'Cut Bait Rig', cat: 'LIVE BAIT', kind: 'bottom', size: 3, weight: 1, sink: 4, dive: 0, snag: 0.12, works: { dead: 1, drag: 0.45 }, tip: 'Let it hit bottom and put the rod down. They smell it coming.', best: 'Catfish and sturgeon, deep or muddy' },
];
export const LURE = Object.fromEntries(LURES.map((l) => [l.id, l]));

// Colors read differently by light and water clarity. clear/stain/dark = multiplier in that condition.
export const COLORS = [
  { id: 'natural', name: 'Natural Shad', hex: ['#c9d4d8', '#5d7a86', '#f2f2ea'], clear: 1.15, stain: 0.95, dark: 0.75 },
  { id: 'chart', name: 'Chartreuse', hex: ['#d6ee2a', '#39a845', '#f6ffd0'], clear: 0.8, stain: 1.18, dark: 1.05 },
  { id: 'blackblue', name: 'Black & Blue', hex: ['#1b1b26', '#2b49b8', '#3a3a4c'], clear: 0.85, stain: 1.05, dark: 1.2 },
  { id: 'green', name: 'Green Pumpkin', hex: ['#5b6330', '#33391c', '#a08a3c'], clear: 1.12, stain: 1.0, dark: 0.85 },
  { id: 'craw', name: 'Fire Craw', hex: ['#b8371c', '#3a1a12', '#f08a2a'], clear: 0.92, stain: 1.12, dark: 1.0 },
  { id: 'bone', name: 'Bone White', hex: ['#f4efe0', '#c8bfa4', '#ffffff'], clear: 1.0, stain: 1.02, dark: 1.05 },
];
export const COLOR = Object.fromEntries(COLORS.map((c) => [c.id, c]));

// castWt: [min,max] oz the rod loads with. power = hookset/turning strength. feel = strike-window bonus.
export const RODS = [
  { id: 'ultralight', name: 'Bream Buster UL', line: 'mono 4 lb', lb: 4, castWt: [0.05, 0.25], maxCast: 75, power: 0.35, feel: 1.25, reel: 5.2, stealth: 1.2, desc: 'Throws tiny baits. Every bluegill is a battle.' },
  { id: 'spinning', name: 'Finesse Spinning M', line: 'fluoro 8 lb', lb: 8, castWt: [0.12, 0.5], maxCast: 95, power: 0.6, feel: 1.15, reel: 6.0, stealth: 1.1, desc: 'Finesse rigs and jerkbaits on light line.' },
  { id: 'baitcast', name: 'Workhorse MH', line: 'fluoro 15 lb', lb: 15, castWt: [0.3, 1.0], maxCast: 115, power: 0.85, feel: 1.0, reel: 6.8, stealth: 1.0, desc: 'Spinnerbaits, cranks, worms. Does it all.' },
  { id: 'heavy', name: 'Hawg Stick XH', line: 'braid 50 lb', lb: 50, castWt: [0.5, 2.5], maxCast: 120, power: 1.15, feel: 0.92, reel: 7.4, stealth: 0.82, desc: 'Winch them out of pads. Clear-water fish see the line.' },
];
export const ROD = Object.fromEntries(RODS.map((r) => [r.id, r]));

// A loadout is six tied-on rigs you can swap between casts. leader = bobber depth (ft), only used by kind 'bobber'.
export const DEFAULT_LOADOUT = [
  { lure: 'popper', color: 'bone', rod: 'baitcast', leader: 4 },
  { lure: 'spinner', color: 'chart', rod: 'baitcast', leader: 4 },
  { lure: 'squarebill', color: 'craw', rod: 'baitcast', leader: 4 },
  { lure: 'worm', color: 'green', rod: 'baitcast', leader: 4 },
  { lure: 'tube', color: 'chart', rod: 'ultralight', leader: 4 },
  { lure: 'cricket', color: 'natural', rod: 'ultralight', leader: 4 },
];
/** 0..1: how well this rod throws this lure. Under/over-loaded rods lose distance. */
export function rodMatch(rodId, lureId) {
  const [lo, hi] = ROD[rodId].castWt, w = LURE[lureId].weight;
  if (w < lo) return Math.max(0.3, 1 - ((lo - w) / lo) * 0.85);
  if (w > hi) return Math.max(0.35, 1 - ((w - hi) / hi) * 0.6);
  return 1;
}
