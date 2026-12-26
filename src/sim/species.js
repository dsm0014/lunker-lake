// len/weight: weight(lb) = k * len(in)^3. depth = preferred band (ft). light: 0 likes dark, 1 likes bright.
// lures = appetite per lure (0..1.2). cover = affinity for structure types. fight: run (speed), stamina, jump, bulldog (dives).
const BASS_LURES = { popper: 0.9, walker: 0.85, frog: 0.95, spinner: 0.95, squarebill: 0.95, deepcrank: 0.9, lipless: 0.9, jerkbait: 0.75, swimbait: 0.6, worm: 1.0, jig: 0.95, dropshot: 0.7, tube: 0.25, beetle: 0.35, cricket: 0.08, minnow: 0.55 };
export const SPECIES = [
  { id: 'largemouth', name: 'Largemouth Bass', short: 'LARGEMOUTH', family: 'bass', len: [9, 26], typical: 14, k: 0.00063, depth: [2, 14], light: 0.35, speed: 9, mouth: 1, aggression: 0.7, wary: 0.5, count: 34,
    cover: { pads: 1, grass: 1, stump: 0.95, laydown: 1, dock: 0.9, timber: 0.7, brush: 0.7, rock: 0.4 }, lures: BASS_LURES,
    fight: { run: 1, stamina: 1, jump: 0.55, bulldog: 0.6 }, blurb: 'Ambushes from cover. Big mouth, bigger attitude.' },
  { id: 'smallmouth', name: 'Smallmouth Bass', short: 'SMALLMOUTH', family: 'bass', len: [9, 22], typical: 13.5, k: 0.00062, depth: [6, 20], light: 0.55, speed: 10.5, mouth: 0.8, aggression: 0.75, wary: 0.55, count: 14,
    cover: { rock: 1, laydown: 0.3 }, lures: { ...BASS_LURES, frog: 0.2, jerkbait: 1.1, jig: 1.05, dropshot: 1.05, tube: 0.5, deepcrank: 1.0, swimbait: 0.35, worm: 0.65, squarebill: 0.8 },
    fight: { run: 1.25, stamina: 1.25, jump: 0.9, bulldog: 0.7 }, blurb: 'Pound for pound the meanest thing in the lake.' },
  { id: 'spotted', name: 'Alabama Bass', short: 'SPOTTED', family: 'bass', len: [8, 20], typical: 12.5, k: 0.0006, depth: [8, 24], light: 0.5, speed: 10, mouth: 0.75, aggression: 0.95, wary: 0.35, count: 20,
    cover: { rock: 0.9, brush: 0.8, dock: 0.35 }, lures: { ...BASS_LURES, frog: 0.15, jerkbait: 1.0, deepcrank: 1.05, dropshot: 1.1, tube: 0.55, walker: 1.0, spinner: 0.9, swimbait: 0.3, minnow: 0.7 },
    fight: { run: 1.15, stamina: 1.15, jump: 0.35, bulldog: 1 }, blurb: 'Schools offshore and pulls like a truck.' },
  { id: 'whitebass', name: 'White Bass', short: 'WHITE BASS', family: 'bass', len: [8, 17], typical: 12, k: 0.00055, depth: [5, 22], light: 0.4, speed: 11, mouth: 0.5, aggression: 1.05, wary: 0.2, count: 16,
    cover: { rock: 0.3, open: 1 }, lures: { popper: 0.5, walker: 0.45, frog: 0, spinner: 0.8, squarebill: 0.7, deepcrank: 0.55, lipless: 1.15, jerkbait: 0.8, swimbait: 0.02, worm: 0.05, jig: 0.15, dropshot: 0.4, tube: 0.8, beetle: 0.95, cricket: 0.05, minnow: 1.0 },
    fight: { run: 1.2, stamina: 0.8, jump: 0.1, bulldog: 0.6 }, blurb: 'Roams open water in wolf packs, chasing shad.' },
  { id: 'bluegill', name: 'Bluegill', short: 'BLUEGILL', family: 'panfish', len: [4, 11.5], typical: 7, k: 0.00105, depth: [1.5, 8], light: 0.75, speed: 5.5, mouth: 0.16, aggression: 0.95, wary: 0.25, count: 40,
    cover: { bed: 1.2, dock: 1, pads: 0.7, laydown: 0.8, grass: 0.5 }, lures: { popper: 0.06, spinner: 0.03, dropshot: 0.12, tube: 0.55, beetle: 1.0, cricket: 1.2, minnow: 0.2 },
    fight: { run: 0.75, stamina: 0.7, jump: 0.02, bulldog: 0.9 }, blurb: 'Hand-sized and fearless. Turns sideways and refuses.' },
  { id: 'redear', name: 'Redear Sunfish', short: 'SHELLCRACKER', family: 'panfish', len: [5, 13], typical: 8.5, k: 0.00105, depth: [3, 12], light: 0.6, speed: 5.5, mouth: 0.15, aggression: 0.55, wary: 0.45, count: 14,
    cover: { bed: 1, stump: 0.9, dock: 0.5 }, lures: { dropshot: 0.25, tube: 0.45, beetle: 0.6, cricket: 1.0, worm: 0.04 },
    fight: { run: 0.85, stamina: 0.95, jump: 0.02, bulldog: 1 }, blurb: 'Bottom-hugging snail eater. Dixie calls it shellcracker.' },
  { id: 'blackcrappie', name: 'Black Crappie', short: 'BLACK CRAPPIE', family: 'panfish', len: [6, 16], typical: 10, k: 0.00068, depth: [6, 16], light: 0.3, speed: 5.5, mouth: 0.34, aggression: 0.65, wary: 0.5, count: 26,
    cover: { timber: 1.1, brush: 1.1, dock: 0.9, grass: 0.4 }, lures: { squarebill: 0.04, jerkbait: 0.08, spinner: 0.03, dropshot: 0.35, tube: 1.15, beetle: 0.75, cricket: 0.3, minnow: 1.2 },
    fight: { run: 0.7, stamina: 0.55, jump: 0.03, bulldog: 0.3 }, soft: true, blurb: 'Paper mouth. Ease it in or tear it off.' },
  { id: 'whitecrappie', name: 'White Crappie', short: 'WHITE CRAPPIE', family: 'panfish', len: [6, 18], typical: 10.5, k: 0.00064, depth: [8, 20], light: 0.25, speed: 5.5, mouth: 0.36, aggression: 0.6, wary: 0.5, count: 18,
    cover: { timber: 1.1, brush: 1.1, dock: 0.6, stump: 0.4 }, lures: { squarebill: 0.05, jerkbait: 0.08, spinner: 0.03, dropshot: 0.3, tube: 1.1, beetle: 0.65, cricket: 0.2, minnow: 1.25 },
    fight: { run: 0.7, stamina: 0.6, jump: 0.03, bulldog: 0.3 }, soft: true, blurb: 'Slabs suspend over brush and look up.' },
];
export const SPECIES_BY_ID = Object.fromEntries(SPECIES.map((s) => [s.id, s]));
export const weightOf = (sp, lenIn) => sp.k * lenIn ** 3;
/** "3 lb 4 oz" */
export function fmtWeight(lb) { let oz = Math.round(lb * 16); const l = Math.floor(oz / 16); oz -= l * 16; return l ? `${l} lb ${oz} oz` : `${oz} oz`; }
