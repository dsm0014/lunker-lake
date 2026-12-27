// len/weight: weight(lb) = k * len(in)^3. depth = preferred band (ft). light: 0 likes dark, 1 likes bright.
// lunker = weight (lb) that stops the music, 5 if not given.
// lures = appetite per lure (0..1.2). cover = affinity for structure types. fight: run (speed), stamina, jump, bulldog (dives).
const BASS_LURES = { popper: 0.9, walker: 0.85, frog: 0.95, spinner: 0.95, squarebill: 0.95, deepcrank: 0.9, lipless: 0.9, jerkbait: 0.75, swimbait: 0.6, worm: 1.0, jig: 0.95, dropshot: 0.7, tube: 0.25, beetle: 0.35, cricket: 0.08, minnow: 0.55, toad: 0.95, bucktail: 0.4, urchin: 0.8, cutbait: 0.08 };
export const SPECIES = [
  { id: 'largemouth', name: 'Largemouth Bass', short: 'LARGEMOUTH', family: 'bass', len: [9, 26], typical: 14, k: 0.00063, depth: [2, 14], light: 0.35, speed: 9, mouth: 1, aggression: 0.7, wary: 0.5,
    cover: { pads: 1, grass: 1, stump: 0.95, laydown: 1, dock: 0.9, timber: 0.7, brush: 0.7, rock: 0.4 }, lures: BASS_LURES,
    fight: { run: 1, stamina: 1, jump: 0.55, bulldog: 0.6 }, blurb: 'Ambushes from cover. Big mouth, bigger attitude.' },
  { id: 'smallmouth', name: 'Smallmouth Bass', short: 'SMALLMOUTH', family: 'bass', len: [9, 22], typical: 13.5, k: 0.00062, depth: [6, 20], light: 0.55, speed: 10.5, mouth: 0.8, aggression: 0.75, wary: 0.55,
    cover: { rock: 1, laydown: 0.3 }, lures: { ...BASS_LURES, frog: 0.2, jerkbait: 1.1, jig: 1.05, dropshot: 1.05, tube: 0.5, deepcrank: 1.0, swimbait: 0.35, worm: 0.65, squarebill: 0.8, toad: 0.25, bucktail: 0.35, urchin: 1.1 },
    fight: { run: 1.25, stamina: 1.25, jump: 0.9, bulldog: 0.7 }, blurb: 'Pound for pound the meanest thing in the lake.' },
  { id: 'spotted', name: 'Alabama Bass', short: 'SPOTTED', family: 'bass', len: [8, 20], typical: 12.5, k: 0.0006, depth: [8, 24], light: 0.5, speed: 10, mouth: 0.75, aggression: 0.95, wary: 0.35,
    cover: { rock: 0.9, brush: 0.8, dock: 0.35 }, lures: { ...BASS_LURES, frog: 0.15, jerkbait: 1.0, deepcrank: 1.05, dropshot: 1.1, tube: 0.55, walker: 1.0, spinner: 0.9, swimbait: 0.3, minnow: 0.7, toad: 0.2, bucktail: 0.25, urchin: 1.05 },
    fight: { run: 1.15, stamina: 1.15, jump: 0.35, bulldog: 1 }, blurb: 'Schools offshore and pulls like a truck.' },
  { id: 'whitebass', name: 'White Bass', short: 'WHITE BASS', family: 'bass', len: [8, 17], typical: 12, k: 0.00055, depth: [5, 22], light: 0.4, speed: 11, mouth: 0.5, aggression: 1.05, wary: 0.2,
    cover: { rock: 0.3, open: 1 }, lures: { popper: 0.5, walker: 0.45, frog: 0, spinner: 0.8, squarebill: 0.7, deepcrank: 0.55, lipless: 1.15, jerkbait: 0.8, swimbait: 0.02, worm: 0.05, jig: 0.15, dropshot: 0.4, tube: 0.8, beetle: 0.95, cricket: 0.05, minnow: 1.0, bucktail: 0.04, urchin: 0.15, cutbait: 0.25 },
    fight: { run: 1.2, stamina: 0.8, jump: 0.1, bulldog: 0.6 }, blurb: 'Roams open water in wolf packs, chasing shad.' },
  { id: 'bluegill', name: 'Bluegill', short: 'BLUEGILL', family: 'panfish', len: [4, 11.5], typical: 7, k: 0.00105, depth: [1.5, 8], light: 0.75, speed: 5.5, mouth: 0.16, aggression: 0.95, wary: 0.25,
    cover: { bed: 1.2, dock: 1, pads: 0.7, laydown: 0.8, grass: 0.5 }, lures: { popper: 0.06, spinner: 0.03, dropshot: 0.12, tube: 0.55, beetle: 1.0, cricket: 1.2, minnow: 0.2, urchin: 0.2 },
    fight: { run: 0.75, stamina: 0.7, jump: 0.02, bulldog: 0.9 }, blurb: 'Hand-sized and fearless. Turns sideways and refuses.' },
  { id: 'redear', name: 'Redear Sunfish', short: 'SHELLCRACKER', family: 'panfish', len: [5, 13], typical: 8.5, k: 0.00105, depth: [3, 12], light: 0.6, speed: 5.5, mouth: 0.15, aggression: 0.55, wary: 0.45,
    cover: { bed: 1, stump: 0.9, dock: 0.5 }, lures: { dropshot: 0.25, tube: 0.45, beetle: 0.6, cricket: 1.0, worm: 0.04, urchin: 0.55 },
    fight: { run: 0.85, stamina: 0.95, jump: 0.02, bulldog: 1 }, blurb: 'Bottom-hugging snail eater. Dixie calls it shellcracker.' },
  { id: 'blackcrappie', name: 'Black Crappie', short: 'BLACK CRAPPIE', family: 'panfish', len: [6, 16], typical: 10, k: 0.00068, depth: [6, 16], light: 0.3, speed: 5.5, mouth: 0.34, aggression: 0.65, wary: 0.5,
    cover: { timber: 1.1, brush: 1.1, dock: 0.9, grass: 0.4 }, lures: { squarebill: 0.04, jerkbait: 0.08, spinner: 0.03, dropshot: 0.35, tube: 1.15, beetle: 0.75, cricket: 0.3, minnow: 1.2, urchin: 0.12 },
    fight: { run: 0.7, stamina: 0.55, jump: 0.03, bulldog: 0.3 }, soft: true, blurb: 'Paper mouth. Ease it in or tear it off.' },
  { id: 'whitecrappie', name: 'White Crappie', short: 'WHITE CRAPPIE', family: 'panfish', len: [6, 18], typical: 10.5, k: 0.00064, depth: [8, 20], light: 0.25, speed: 5.5, mouth: 0.36, aggression: 0.6, wary: 0.5,
    cover: { timber: 1.1, brush: 1.1, dock: 0.6, stump: 0.4 }, lures: { squarebill: 0.05, jerkbait: 0.08, spinner: 0.03, dropshot: 0.3, tube: 1.1, beetle: 0.65, cricket: 0.2, minnow: 1.25, urchin: 0.1 },
    fight: { run: 0.7, stamina: 0.6, jump: 0.03, bulldog: 0.3 }, soft: true, blurb: 'Slabs suspend over brush and look up.' },
  // ---- cold water
  { id: 'muskellunge', name: 'Muskellunge', short: 'MUSKIE', family: 'gamefish', len: [28, 54], typical: 38, k: 0.00028, depth: [4, 20], light: 0.35, speed: 13, mouth: 1, aggression: 0.35, wary: 0.9, lunker: 22,
    cover: { grass: 0.9, rock: 0.55, pads: 0.25, open: 1 }, lures: { swimbait: 1.3, spinner: 1.05, jerkbait: 0.95, walker: 0.85, deepcrank: 0.75, lipless: 0.65, squarebill: 0.4, jig: 0.35, frog: 0.35, popper: 0.3, minnow: 0.25, worm: 0.15, bucktail: 1.35, toad: 0.45, cutbait: 0.15 },
    fight: { run: 1.2, stamina: 1.05, jump: 0.5, bulldog: 0.5 }, blurb: 'Fish of ten thousand casts. Follows, stares, leaves.' },
  { id: 'northernpike', name: 'Northern Pike', short: 'PIKE', family: 'gamefish', len: [16, 44], typical: 25, k: 0.00026, depth: [2, 14], light: 0.45, speed: 12, mouth: 0.95, aggression: 1.05, wary: 0.2, lunker: 10,
    cover: { grass: 1.1, pads: 1.1, laydown: 0.4, timber: 0.2 }, lures: { spinner: 1.1, lipless: 1.0, jerkbait: 0.95, frog: 0.95, walker: 0.8, squarebill: 0.8, swimbait: 0.75, minnow: 0.8, deepcrank: 0.7, popper: 0.65, jig: 0.5, worm: 0.4, tube: 0.15, bucktail: 1.05, toad: 0.95, cutbait: 0.55, urchin: 0.1 },
    fight: { run: 1.3, stamina: 0.85, jump: 0.35, bulldog: 0.6 }, blurb: 'All teeth and bad temper. Hits first, thinks later.' },
  { id: 'walleye', name: 'Walleye', short: 'WALLEYE', family: 'gamefish', len: [11, 31], typical: 17.5, k: 0.00036, depth: [8, 25], light: 0.1, speed: 8, mouth: 0.7, aggression: 0.6, wary: 0.5, lunker: 7,
    cover: { rock: 1.15, grass: 0.45, brush: 0.4, open: 1 }, lures: { jig: 1.15, minnow: 1.1, deepcrank: 1.0, jerkbait: 0.95, dropshot: 0.85, tube: 0.7, lipless: 0.7, worm: 0.65, spinner: 0.55, squarebill: 0.5, swimbait: 0.25, beetle: 0.3, urchin: 0.6, cutbait: 0.35, bucktail: 0.15 },
    fight: { run: 0.8, stamina: 0.9, jump: 0.02, bulldog: 1 }, blurb: 'Glass eyes that own the dark. Hugs bottom, bites soft.' },
  { id: 'channelcat', name: 'Channel Catfish', short: 'CHANNEL CAT', family: 'gamefish', len: [12, 35], typical: 20, k: 0.00041, depth: [3, 18], light: 0.2, speed: 7, mouth: 0.6, aggression: 0.7, wary: 0.2, lunker: 10,
    cover: { timber: 1.1, laydown: 1, brush: 0.5, dock: 0.2, open: 0.15 }, lures: { minnow: 1.15, worm: 1.1, cricket: 0.7, dropshot: 0.65, jig: 0.55, tube: 0.3, deepcrank: 0.15, spinner: 0.1, cutbait: 1.25, urchin: 0.2 },
    fight: { run: 0.95, stamina: 1.35, jump: 0.02, bulldog: 1.2 }, blurb: 'Tastes with its whole skin. Leave the bait alone and wait.' },
  { id: 'sturgeon', name: 'Lake Sturgeon', short: 'STURGEON', family: 'gamefish', len: [30, 60], typical: 44, k: 0.00021, depth: [14, 30], light: 0.25, speed: 7, mouth: 0.16, aggression: 0.5, wary: 0.35, lunker: 30,
    cover: { open: 0.55 }, lures: { worm: 1.05, minnow: 0.85, dropshot: 0.6, cricket: 0.5, jig: 0.35, cutbait: 1.25, urchin: 0.3 },
    fight: { run: 0.95, stamina: 1.25, jump: 0.3, bulldog: 1.3 }, blurb: 'Older than the lake. Protected: admire it and let it go.' },
  { id: 'yellowperch', name: 'Yellow Perch', short: 'PERCH', family: 'panfish', len: [5, 14.5], typical: 8.5, k: 0.0005, depth: [4, 18], light: 0.6, speed: 5.5, mouth: 0.36, aggression: 0.95, wary: 0.2,
    cover: { grass: 1, dock: 0.9, brush: 0.6, rock: 0.35, open: 0.1 }, lures: { minnow: 1.25, tube: 1.1, cricket: 1.05, beetle: 0.95, dropshot: 0.9, spinner: 0.03, jerkbait: 0.05, urchin: 0.55, cutbait: 0.25 },
    fight: { run: 0.7, stamina: 0.65, jump: 0.01, bulldog: 0.5 }, blurb: 'Best eating in the Great Lakes. Where there is one, stay.' },
  { id: 'rockbass', name: 'Rock Bass', short: 'ROCK BASS', family: 'panfish', len: [5, 12], typical: 7.5, k: 0.00082, depth: [3, 14], light: 0.5, speed: 5.5, mouth: 0.42, aggression: 1.0, wary: 0.2,
    cover: { rock: 0.8, dock: 1, laydown: 0.9, brush: 0.7 }, lures: { tube: 1.1, beetle: 1.05, cricket: 1.05, minnow: 0.95, dropshot: 0.5, popper: 0.15, squarebill: 0.12, spinner: 0.08, urchin: 0.9, cutbait: 0.15 },
    fight: { run: 0.8, stamina: 0.6, jump: 0.02, bulldog: 0.7 }, blurb: 'Red eye, big mouth, no manners. Lives in the rocks.' },
];
export const SPECIES_BY_ID = Object.fromEntries(SPECIES.map((s) => [s.id, s]));
export const weightOf = (sp, lenIn) => sp.k * lenIn ** 3;
/** What a fish weighs to the rod. Past 12 lb it counts for less, so a 40 lb muskie is a war and not a siege. */
export const pullOf = (lb) => (lb <= 12 ? lb : 12 + (lb - 12) * 0.12);
export const isLunker = (f) => f.weight >= (SPECIES_BY_ID[f.species].lunker || 5);
/** "3 lb 4 oz" */
export function fmtWeight(lb) { let oz = Math.round(lb * 16); const l = Math.floor(oz / 16); oz -= l * 16; return l ? `${l} lb ${oz} oz` : `${oz} oz`; }
