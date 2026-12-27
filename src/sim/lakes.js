// Every body of water in the game, as data. lake.js turns one of these into terrain, cover and a boat ramp.
// Units: 1 world unit = 1 foot. +x east, +z south. All water must stay inside LAKE_BOUNDS (see lake.js).
//
//  water    smooth union of tapered capsules [ax, az, bx, bz, radiusA, radiusB]
//  humps    lumps that pull the bottom up [x, z, radius, feetRaised]
//  islands  [x, z, radius]
//  bowl     [max depth, distance from the bank at which it gets there (e-folding)]
//  channel  (x, z, d) -> extra feet of depth where an old river or a dredge has been; d = distance to the bank
//  hills    how fast the land climbs behind the bank; marsh (x, z) -> 0..1 makes it low, wet and treeless
//  spots    named water. `cover` drives which species live there; `hint` feeds the map and Hank's tips
//  build    places the cover, using the helpers lake.js hands it
//  fish     how many of each species live here; keep = tournament minimum length, inches. Not listed = does not weigh in
import { clamp, smoothstep } from '../core/rng.js';

const PINHOOK = {
  id: 'pinhook', name: 'Lunker Lake', place: 'Alabama reservoir', season: 'EARLY SUMMER', event: 'BASS TOURNAMENT', rules: 'Best five bass, 12 inches or better',
  blurb: 'Red clay, lily pads and drowned timber. Largemouth, crappie and bream.', faces: ['largemouth', 'blackcrappie', 'bluegill'],
  water: [
    [-260, 40, 260, 0, 215, 235],     // main basin
    [-300, -20, -560, -330, 120, 62], // northwest creek arm
    [250, -60, 520, -350, 125, 55],   // northeast creek arm
    [300, 80, 600, 260, 130, 85],     // southeast bay
    [-250, 120, -470, 340, 110, 88],  // southwest cove
  ],
  humps: [
    [30, 40, 85, 17],    // hump
    [-120, -150, 80, 9], // point
    [330, 60, 70, 8],    // saddle
    [-475, 350, 95, 15], // cove flat
    [-540, -300, 95, 11], // stump flat
    [555, 270, 100, 7],  // grass flat
  ],
  islands: [[140, -110, 46]], bowl: [30, 88], hills: 1,
  // old river channel winding through the main basin
  channel(x, z, d) { const c = Math.abs(z - (55 + 60 * Math.sin(x * 0.009))) / 34; return 8 * Math.exp(-c * c) * smoothstep(60, 150, d); },
  spots: [
    { id: 'ramp', name: 'Pinhook Ramp', x: -40, z: 205, r: 60, cover: 'dock', hint: 'Launch and weigh-in. Bream hang under the courtesy dock.' },
    { id: 'dockrow', name: 'Dock Row', x: 330, z: 190, r: 120, cover: 'dock', hint: 'Skip a jig in the shade. Crappie stack on the deep posts.' },
    { id: 'lilypad', name: 'Lily Pad Cove', x: -470, z: 345, r: 105, cover: 'pads', hint: 'Shallow and nasty. Topwater early, then a worm in the holes.' },
    { id: 'stumps', name: 'Stump Flat', x: -540, z: -300, r: 110, cover: 'stumps', hint: 'Bump a squarebill off the wood.' },
    { id: 'timber', name: 'Drowned Timber', x: 500, z: -320, r: 110, cover: 'timber', hint: 'Standing brush. Slab crappie at 8 to 12 feet.' },
    { id: 'rocky', name: 'Rocky Point', x: -120, z: -165, r: 95, cover: 'rock', hint: 'Smallmouth and spots cruise the rocks. Jerkbait or football jig.' },
    { id: 'hump', name: 'The Hump', x: 30, z: 40, r: 95, cover: 'rock', hint: 'Offshore school. Crank it deep or drag a jig.' },
    { id: 'grass', name: 'Hydrilla Line', x: 560, z: 280, r: 120, cover: 'grass', hint: 'Rip a lipless out of the grass and hold on.' },
    { id: 'island', name: 'Heron Island', x: 140, z: -110, r: 95, cover: 'laydown', hint: 'Laydowns all around. Bluegill beds on the south side.' },
    { id: 'channel', name: 'Old River Channel', x: -200, z: 10, r: 110, cover: 'open', hint: 'Deep and open. Suspended fish chase shad.' },
  ],
  build({ spot, dock, scatter, laydown }) {
    dock(-40, 235);
    for (const [x, z] of [[235, 250], [300, 262], [365, 275], [430, 330]]) dock(x, z);
    scatter('pads', spot.lilypad, 26, 1.2, 5, 15, 5);
    scatter('stump', spot.stumps, 26, 2, 8, 5, 2.5);
    scatter('timber', spot.timber, 16, 5, 16, 8, 14);
    scatter('brush', spot.timber, 8, 7, 14, 9, 5);
    scatter('rock', spot.rocky, 26, 4, 20, 7, 3);
    scatter('rock', spot.hump, 16, 9, 20, 8, 3);
    scatter('brush', spot.hump, 3, 12, 20, 9, 5);
    scatter('grass', spot.grass, 40, 3, 11, 13, 6);
    scatter('laydown', spot.island, 8, 2.5, 9, 14, 4);
    scatter('bed', spot.island, 9, 2, 5, 4, 0.3);
    scatter('brush', spot.dockrow, 4, 8, 15, 8, 5);
    for (const [x, z] of [[-420, 180], [-150, 230], [-380, -170], [420, -190], [420, 60], [60, -230]]) laydown(x, z);
  },
  launch: [-40, 175],
  chart: { x0: -716, x1: 736, z0: -468, z1: 484 }, // the map, cropped to the water
  fish: { largemouth: 34, smallmouth: 14, spotted: 20, whitebass: 16, bluegill: 40, redear: 14, blackcrappie: 26, whitecrappie: 18 },
  keep: { largemouth: 12, smallmouth: 12, spotted: 12 },
  weather: { temp: [58, 84], wind: [0, 16], clarity: ['clear', 'clear', 'clear', 'stain', 'stain', 'dark'] },
  field: { names: ['Dub Tolliver', 'Earl Ray Pickens', 'Lonnie Mudge', 'Tammy Jo Birch', 'Skeeter Vance', 'Big Otis Crane', 'Wanda Finch'], scale: 1, max: 7.8, giants: 0 },
  picks: ['lilypad', 'hump', 'timber'],
  hank: [
    'Mornin\'. Coffee\'s on the dock and the fish are on the bank.',
    'Five best bass wins it. Panfish worth frying buy you extra time.',
    'Don\'t marry one lure. If they follow and quit, change what you\'re doing.',
    'Folks throw where the fish were. You throw where they are.',
  ],
  look: {
    clay: '#b4502c', tree: '#1f5a34', treeDim: '#25483c', bed: ['#d08a58', '#d6b478', '#a89a6a', '#7c7a5c'],
    bank: ['#a8452a', '#d2643a', '#e6c482'], turf: ['#6f9c36', '#8fb040', '#5a8434', '#a8783c', '#9a6434', '#6c7434'],
    forest: 'south', cypress: [['lilypad', 26], ['stumps', 10]], reeds: [[-470, 345, 150], [560, 280, 140]], reedMax: 420,
    herons: [['island', 0.3], ['island', 3.6], ['lilypad', 1], ['stumps', 2], ['rocky', 4], ['dockrow', 5], ['grass', 1.3]],
    sign: ['LUNKER LAKE', 'PINHOOK', 'RAMP'], cabins: [[-330, -165], [-20, -262]], tower: ['water', 170, -345],
  },
};

/* Lake St. Clair, on the Michigan / Ontario line between Lake Huron and Lake Erie. The real one is 430 square miles and
 * barely 20 feet deep, so this is a caricature: the right pieces in the right places, a long way closer together.
 * North: Anchor Bay and the St. Clair Flats, the big river delta. East: Mitchell's Bay and the muddy Thames.
 * South: Belle River. The dredged ship channel cuts the corner from the South Channel to the head of the Detroit River. */
const SHIP = [[372, -470], [300, -300], [215, -130], [40, 60], [-190, 205], [-380, 300], [-590, 415]];
const offShip = (x, z) => { // distance to the ship channel's centre line
  let b = 1e9;
  for (let i = 1; i < SHIP.length; i++) { const [ax, az] = SHIP[i - 1], dx = SHIP[i][0] - ax, dz = SHIP[i][1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1); b = Math.min(b, Math.hypot(x - ax - dx * t, z - az - dz * t)); }
  return b;
};
const STCLAIR = {
  id: 'stclair', name: 'Lake St. Clair', place: 'Michigan and Ontario', season: 'LATE FALL', event: 'COLD WATER CLASSIC', rules: 'Best five: bass, walleye, pike, catfish or muskie',
  blurb: 'Big, cold, clear water. Muskie, pike, walleye, channel cats and sturgeon.', faces: ['muskellunge', 'channelcat', 'northernpike'],
  water: [
    [-130, 60, 190, 90, 235, 245],    // the open lake
    [-190, -70, -400, -330, 165, 125], // Anchor Bay
    [-110, -170, -25, -462, 50, 30],  // Middle Channel, through the Flats
    [215, -130, 372, -470, 62, 42],   // South Channel
    [340, 0, 560, -110, 150, 105],    // Mitchell's Bay
    [340, 190, 660, 330, 110, 36],    // Thames River
    [95, 280, 125, 480, 80, 34],      // Belle River
    [-250, 200, -610, 425, 130, 55],  // head of the Detroit River
  ],
  humps: [
    [110, 290, 85, 9],    // Belle River reef
    [-400, -320, 130, 6], // Anchor Bay weed flat
    [545, -110, 120, 8],  // Mitchell's Bay
    [-40, -190, 90, 5],   // mouth of the Flats
    [470, 245, 90, 3],    // Thames mud bar
    [-330, 190, 60, 4],   // Peche Island shelf
  ],
  islands: [[-385, 232, 34], [60, -215, 40]], bowl: [20, 62], hills: 0.3,
  channel: (x, z, d) => { const c = offShip(x, z) / 27; return 11 * Math.exp(-c * c * c * c) * smoothstep(14, 46, d); }, // dredged: flat floor, steep walls
  marsh: (x, z) => smoothstep(-215, -270, z) * smoothstep(-230, -170, x) * smoothstep(420, 330, x) + smoothstep(90, 50, Math.hypot(x - 60, z + 215)),
  spots: [
    { id: 'ramp', name: 'Metro Beach Ramp', x: -340, z: 22, r: 60, cover: 'dock', hint: 'Launch and weigh-in. Perch bite right off the courtesy dock.' },
    { id: 'mileroads', name: 'Mile Roads', x: -330, z: 105, r: 85, cover: 'dock', hint: 'Seawalls and marina docks. Rock bass and perch in the shade.' },
    { id: 'anchor', name: 'Anchor Bay', x: -390, z: -315, r: 125, cover: 'grass', hint: 'Miles of cabbage weed. Pike own it, and muskie visit.' },
    { id: 'flats', name: 'St. Clair Flats', x: -50, z: -235, r: 95, cover: 'grass', hint: 'Where the river fans out. Perch, pike and walleye on the weed edge.' },
    { id: 'southchannel', name: 'South Channel', x: 285, z: -285, r: 95, cover: 'open', hint: 'Fast, deep river. Walleye on the bottom, and sturgeon under them.' },
    { id: 'mitchells', name: 'Mitchell\'s Bay', x: 545, z: -115, r: 120, cover: 'pads', hint: 'Skinny water and lily pads. Big pike sit in the holes.' },
    { id: 'thames', name: 'Thames River Mouth', x: 505, z: 262, r: 115, cover: 'timber', hint: 'Mud and drowned wood. Channel cats eat bait sitting still.' },
    { id: 'belle', name: 'Belle River Reef', x: 112, z: 285, r: 95, cover: 'rock', hint: 'Smallmouth on every boulder. Muskie cruise the edge.' },
    { id: 'peche', name: 'Peche Island', x: -385, z: 232, r: 95, cover: 'laydown', hint: 'Willows in the water under the old light. Smallmouth and rock bass.' },
    { id: 'shipping', name: 'Ship Channel', x: 10, z: 82, r: 110, cover: 'open', hint: 'Dredged ledge. Muskie hang over it. Bring something big and slow.' },
  ],
  build({ spot, dock, scatter, laydown }) {
    dock(-430, 25);
    for (const [x, z] of [[-385, 90], [-372, 128], [-350, 165]]) dock(x, z);
    scatter('grass', spot.anchor, 42, 3, 12, 13, 6);
    scatter('grass', spot.flats, 26, 2.5, 13, 11, 5);
    scatter('grass', { x: 430, z: -60, r: 90 }, 14, 5, 13, 12, 6);
    scatter('pads', spot.mitchells, 24, 1.2, 6, 14, 5);
    scatter('timber', spot.thames, 13, 3.5, 14, 8, 11);
    scatter('laydown', spot.thames, 7, 2.5, 9, 13, 4);
    scatter('rock', spot.belle, 30, 4, 20, 8, 3);
    scatter('rock', spot.southchannel, 12, 18, 30, 7, 2.5);
    scatter('rock', spot.shipping, 9, 12, 24, 8, 2.5);
    scatter('laydown', spot.peche, 7, 2.5, 9, 13, 4);
    scatter('rock', spot.peche, 12, 4, 14, 7, 2.5);
    scatter('brush', spot.mileroads, 5, 6, 16, 8, 5);
    for (const [x, z] of [[300, 330], [-60, 310], [-520, -240]]) laydown(x, z);
  },
  launch: [-370, 25],
  chart: { x0: -716, x1: 736, z0: -516, z1: 524 },
  fish: { smallmouth: 26, muskellunge: 8, northernpike: 26, walleye: 28, channelcat: 24, sturgeon: 6, yellowperch: 42, rockbass: 22 },
  keep: { smallmouth: 14, walleye: 13, northernpike: 24, channelcat: 14, muskellunge: 42 },
  weather: { temp: [42, 57], wind: [3, 18], clarity: ['clear', 'clear', 'clear', 'clear', 'stain', 'stain'] },
  field: { names: ['Stosh Kowalczyk', 'Bev Lindqvist', 'Gordie Pelletier', 'Walt Zielinski', 'Marcy Vandenberg', 'Big Reg Tremblay', 'Dot Hanrahan'], scale: 1.75, max: 13, giants: 0.02 },
  picks: ['anchor', 'thames', 'shipping'],
  hank: [
    'Drove fourteen hours north for this. I can not feel my hands. Let\'s go.',
    'Best five of whatever pulls hard. Perch worth frying buy you extra time.',
    'Muskie is the fish of ten thousand casts. You might want to get started.',
    'Cat fishing is easy. Put it on the bottom, then do nothing. I am a natural.',
  ],
  look: {
    clay: '#a08c62', tree: '#5e5a2c', treeDim: '#4a4a38', bed: ['#c8b88c', '#cfc49c', '#8f9a80', '#6a7a74'],
    bank: ['#8a7c58', '#b8a878', '#dccb9c'], turf: ['#a09a48', '#b8a850', '#8a8038', '#a8783c', '#8a6a34', '#74703c'],
    water: { clear: ['#c4f0f4', '#3f94b0', '#164a70', '#dcf4ff', '#70b4d4', '#12486c', '#4c98a0'] },
    forest: 'north', cypress: [], reeds: [[-60, -330, 190], [150, -330, 170], [60, -215, 90], [545, -115, 170], [-400, -330, 170]], reedMax: 1100,
    herons: [['flats', 0.3], ['flats', 3.6], ['mitchells', 1], ['mitchells', 4], ['peche', 4], ['anchor', 5], ['thames', 1.3]],
    sign: ['COLD WATER CLASSIC', 'METRO', 'BEACH'], cabins: [[180, 390], [-560, -180]], tower: ['light', -385, 232],
  },
};

export const LAKE_DEFS = [PINHOOK, STCLAIR];
