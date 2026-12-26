// The Lunker Lake soundtrack: five original tunes as compact text patterns, plus the compiler that turns them into events.
//
// 16 steps per bar, bars split by '|'. '%' repeats the previous bar.
//   seq   notes:   E4.3 = E4 for 3 steps (default 2), '-' = rest, C4+E4 = double stop
//         prefix:  '/' bend up into it, '\' fall off at the end, '!' accent, ',' ghost, '\'' staccato
//   riff  chord degrees instead of notes: 1 b3 3 5 b7 8 (3 follows the chord quality), 'v5' = an octave lower,
//         '<' / '>' = chromatic step into the next bar's root from below / above. Bars cycle over the section.
//   comp  chord rhythm: x hit, X accent, - hold, . rest. Voicings are voice-led around `at` (midi).
//   arp   digits pick chord tones bottom-up (wrapping up an octave).
//   ch    chords, one or more per bar, evenly split.
//   beat  names from BEATS; `fill` replaces the last bar.

const BEATS = {
  // title: swaggering southern funk-rock
  swag:  { k: 'X..x..X...x.....|X..x..X...x..x..', s: '....X.......X..,|....X..,....X...', h: 'x.x.x.x.x.x.x.x.', o: '..............x.|................' },
  swag2: { k: 'X..x..X...x.....', s: '....X.......X..,', h: 'x,x,x,x,x,x,x,x,', t: '....x.......x...' },
  big:   { k: 'X..x..X.X.x.....|X..x..X...x..xx.', s: '....X.......X...', o: 'x...x...x...x...', t: '..x...x...x...x.' },
  roll:  { k: 'X.....x.X.......', r: '....x.......x..x', h: 'x.xxx.xxx.xxx.xx', z: '..x...x...x...x.' },
  // cruise: shuffle, notated two felt bars per bar
  shuf:  { k: 'X...x...X...x.x.', s: '..X...X...X...X.', h: 'x,xxx,xxx,xxx,xx' },
  shuf2: { k: 'X...x...X...x.x.', s: '..X...X...X...X,', o: 'x.x.x.x.x.x.x.x.', t: '.,.,.,.,.,.,.,.,' },
  train: { k: 'X...X...X...X...', s: ',,X,,,X,,,X,,,XX', w: 'x...x...x...x...', h: '..x...x...x...x.' },
  // fishing: back-porch pocket
  porch: { k: 'x.........x.....|x......,..x.....', r: '....x.......x...', z: 'x.,.x.,.x.,.x.,.' },
  float: { z: 'x.,.x.,.x.,.x.,.', b: '............x...' },
  pocket:{ k: 'x..,......x.....|x..,......x..,..', b: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', r: '...............,|.........,......' },
  // fight
  run0:  { k: 'X...x...X...x...', h: 'x.x.x.x.x.x.x.x.' },
  run1:  { s: '....X.......X...|....X..,.,..X...', o: '..x...x...x...x.' },
  run2:  { k: '..x...x...x...x.', t: 'x,x,x,x,x,x,x,x,', 3: '...x......x..x..', 2: '.............,.x' },
  toms0: { k: 'X.....x.X.......', 3: 'X..x..x...x.....', 2: '........x...x.x.', h: 'x.x.x.x.x.x.x.x.' },
  // weigh-in
  parade:{ k: 'X.....x.X...x...', s: '....X..,.,..X.,,', t: 'x.x.x.x.x.x.x.x.', p: '....x.......x...' },
  parade2:{ k: 'X...x...X...x...', s: '....X.......X...', o: '..x...x...x...x.', p: '....x.......x..x' },
  // fills
  f1:    { k: 'X.......X.......', s: 'x.xxX.xxx.x.....', 1: '............xx..', 3: '..............xx' },
  f2:    { k: 'X...X...X.......', 1: '....xxx.........', 2: '.......xxx......', 3: '..........xxxxxx', s: 'X...........X.X.' },
  f3:    { k: 'x.........x.....', r: '....x...........', 1: '..........x.x...', 3: '..............x.' },
  f4:    { s: 'xxxxxxxxxxxxXXXX', k: 'X...X...X...X...', o: '..............x.' },
  hit:   { c: 'X...............', k: 'X...............' },
};

export const TRACKS = {
  // ------------------------------------------------------------------ "Tournament Morning" (E mixolydian strut)
  title: {
    bpm: 124, swing: 0.14, gain: 0.8,
    parts: {
      bass:  { inst: 'slap', gain: 0.259 },
      gtr:   { inst: 'crunch', gain: 0.183, pan: -0.45, at: 52 },
      lead:  { inst: 'lead', gain: 0.356, pan: 0.08, echo: 0.28 },
      brass: { inst: 'brass', gain: 0.382, pan: 0.4, at: 64, echo: 0.08 },
      keys:  { inst: 'organ', gain: 0.227, pan: -0.25, at: 62 },
      banjo: { inst: 'banjo', gain: 0.161, pan: -0.5, at: 62 },
      harp:  { inst: 'harp', gain: 0.482, pan: 0.15, echo: 0.25 },
      kit:   { gain: 0.349 },
    },
    order: ['I', 'A', 'A2', 'B', 'C', 'A', 'B', 'D'],
    sections: {
      I: { bars: 4, ch: 'E7|E7|E7|B7', beat: 'swag', fill: 'f1',
        bass: { riff: '!1.3 ,1.1 - b7 8 5 b7 <' },
        gtr: { comp: '................|................|X-.x..X-..x.X-..|X-.x..X-..x.X-X-' },
        lead: { seq: '-.16|-.16|-.16|-.8 B3 D4 E4 F#4' } },
      A: { bars: 8, crash: 1, ch: 'E7|E7|G A|E7|E7|E7|G A|B7', beat: 'swag', fill: 'f1',
        bass: { riff: '!1.3 ,1.1 - b7 8 5 b7 <|!1.3 8.1 - 1 !b7.1 8.1 - 5 b7|!1.3 1.1 5 8 !1.3 1.1 5 <|!1.3 ,1.1 - 8 b7 5 b3.1 3.1 1' },
        gtr: { comp: '....X...x-..X.x.|....X..xX-..X...' },
        lead: { seq: 'E4.3 D4.1 E4 G4 /A4.4 G4 E4|D4 !E4.6 -.8|/B4.3 A4.1 G4 D4 /E4.3 D4.1 C#4 A3|B3 D4 !E4.8 -.4|'
                   + 'E4.3 D4.1 E4 G4 /A4.4 G4 E4|B4 D5 /!E5.6 D5 B4.4|D5.3 B4.1 A4 G4 A4.3 G4.1 E4 D4|/F#4.4 D#4 B3 D4 D#4 E4 F#4' },
        brass: { comp: '................|........xX-.x-X.|................|..........X-.xX-|................|................|................|X---x-X---x-X-X-' } },
      A2: { bars: 8, crash: 1, ch: 'E7|E7|G A|E7|E7|E7|G A|B7', beat: 'swag2', fill: 'f2',
        bass: { riff: '!1.3 8.1 - 1 !b7.1 8.1 - 5 b7|!1.3 ,1.1 - b7 8 5 b7 <|!1.3 1.1 5 8 !1.3 1.1 5 <|!1.3 ,1.1 - 8 b7 5 b3.1 3.1 1' },
        gtr: { comp: 'X-.x..X-..x.X-..|X-.x..X-..x.X-X-' },
        keys: { comp: 'x---------------|x-----------x-x-' },
        lead: { seq: 'G4.3 E4.1 G4 B4 /D5.4 B4 G4|E4 !G4 E4.4 -.8|/D5.3 B4.1 G4 B4 /C#5.3 B4.1 A4 E4|G4.1 G#4.1 B4 !E4.8 -.4|'
                   + 'G4.3 E4.1 G4 B4 /D5.4 E5 G5|/!E5.6 D5.1 B4.1 D5 B4 G4 E4|G4 B4 D5 G5 /E5 C#5 A4 G4|/F#4.6 A4 B4 D#5 F#5 A5' },
        brass: { comp: '................|........X..x..X-|................|........X--x..X-|................|........X..x..X-|................|X---x-X---x-X-X-' } },
      B: { bars: 8, crash: 1, ch: 'A|A|E|E|C|D|E|B7', beat: 'big', fill: 'f1',
        bass: { riff: '!1 1 -.1 1.1 8 5 6 8 <|!1 1 -.1 1.1 8 !8 6 5 <' },
        gtr: { comp: 'X-----x-X---X---|X-----x-X-x-X-X-' },
        keys: { comp: 'x---------------' },
        lead: { seq: 'C#5.4 B4 A4 E4.4 A4 B4|C#5 D5 /C#5.4 - A4 B4 C#5|/B4.6 G#4 E4.4 G#4 A4|!B4.8 -.4 E4 G#4|'
                   + 'G4.4 C5.4 /E5.4 D5 C5|A4.4 D5.4 /F#5.4 E5 D5|!/E5.12 -.4|D#5 B4 F#4 B4 A4 F#4 D#4 B3' },
        brass: { seq: 'A3+E4.12 -.4|A3+E4.4 -.4 !A3+E4 - A3+E4 -|G#3+E4.12 -.4|G#3+E4.4 B3+E4.4 E4+G#4.8|'
                    + 'C4+G4.8 C4+G4 -.6|D4+A4.8 D4+A4 -.6|E4+G#4.4 -.2 !E4+G#4 -.2 E4+G#4 -.2 E4+G#4|F#4+A4.6 -.2 D#4+A4 - D#4+A4 -' } },
      C: { bars: 8, ch: 'E|D|A|E|E|D|C D|B7', beat: 'roll', fill: 'f2',
        bass: { riff: '!1 -.4 5 !8 -.2 5.1 6.1 8|!1 -.4 5 !8.1 8.1 -.2 5 <' },
        banjo: { arp: '0213.21302134213|0213021343120213' },
        keys: { comp: '................|........x-x.....' },
        harp: { seq: '-.4 G#4 B4 /C#5.4 B4 G#4|A4 F#4 D4.4 -.8|-.4 E4 A4 C#5.4 E5 C#5|/B4.8 G#4.4 -.4|'
                   + '-.4 B4 D5 /E5.4 D5 B4|A4.3 F#4.1 D4.4 - F#4 A4 D5|E5.4 D5 C5 D5.4 E5 F#5|/F#5.4 D#5.4 B4.4 -.4' } },
      D: { bars: 4, crash: 1, ch: 'E7|G A|E7|D B7', beat: 'big', fill: 'f4',
        bass: { riff: '!1.3 ,1.1 - b7 8 5 b7 <|!1.3 1.1 5 8 !1.3 1.1 5 <' },
        gtr: { comp: 'X-.x..X-..x.X-..|X-.x..X-X-.x..X-' },
        lead: { seq: '!E5.3 D5.1 E5 G5 /A5.4 G5 E5|D5 B4 G4 B4 /C#5.4 A4 G4|!/E4.12 -.4|F#4 A4 D5 F#5 /B5.6 -' },
        brass: { comp: '....X-..x-X-....|X-.x..X-X-.x..X-|....X-..x-X-..X-|X---X---X-X-X---' } },
    },
  },

  // ------------------------------------------------------------------ "Full Throttle Slough" (A shuffle; bpm is half the felt tempo)
  cruise: {
    bpm: 80, swing: 0.34, gain: 0.8,
    parts: {
      bass:  { inst: 'drive', gain: 0.262 },
      gtr:   { inst: 'crunch', gain: 0.177, pan: -0.5, base: 45 },
      lead:  { inst: 'twang', gain: 0.304, pan: 0.15, echo: 0.22 },
      harp:  { inst: 'harp', gain: 0.405, pan: 0.45, echo: 0.2 },
      brass: { inst: 'brass', gain: 0.344, pan: -0.15 },
      keys:  { inst: 'epiano', gain: 0.222, pan: 0.35, at: 67 },
      banjo: { inst: 'banjo', gain: 0.186, pan: -0.35, at: 64 },
      kit:   { gain: 0.361 },
    },
    order: ['I', 'A', 'A2', 'B', 'C', 'A', 'B', 'D'],
    sections: {
      I: { bars: 2, crash: 1, ch: 'A7|A7 E7', beat: 'train', fill: 'f1',
        bass: { riff: '!1.1 1.1 3.1 3.1 5.1 5.1 6.1 6.1 !b7.1 b7.1 6.1 6.1 5.1 5.1 3.1 3.1' },
        gtr: { riff: '!1+5.1 1+5.1 1+6.1 1+6.1 !1+5.1 1+5.1 1+6.1 1+6.1 !1+5.1 1+5.1 1+b7.1 1+b7.1 !1+6.1 1+6.1 1+5.1 1+5.1' },
        lead: { seq: '-.16|-.8 E4.1 G4.1 A4.1 C5.1 C#5.1 E5.1 G5.1 G#5.1' } },
      A: { bars: 8, crash: 1, ch: 'A7|A7|D7|A7|E7|D7|A7|A7 E7', beat: 'shuf', fill: 'f1',
        bass: { riff: '!1.1 1.1 3.1 3.1 5.1 5.1 6.1 6.1 !b7.1 b7.1 6.1 6.1 5.1 5.1 3.1 <.1|!1 3 5 6.1 b7.1 !8 b7.1 6.1 5 3.1 <.1' },
        gtr: { riff: '!1+5.1 1+5.1 1+6.1 1+6.1 !1+5.1 1+5.1 1+6.1 1+6.1 !1+5.1 1+5.1 1+b7.1 1+b7.1 !1+6.1 1+6.1 1+5.1 1+5.1' },
        lead: { seq: '- E4.1 G4.1 /!A4.3 G4.1 E4 D4.1 E4.1 C4.1 C#4.3|A3.4 -.12|- D4.1 F4.1 /!F#4.3 A4.1 C5 A4.1 F#4.1 D4.4|-.16|'
                   + 'B4 B4.1 D5.1 /!E5.4 D5.1 B4.1 G#4 E4.4|A4 A4.1 C5.1 /!D5.4 C5.1 A4.1 F#4 D4.4|E4.1 G4.1 A4 C5.1 C#5.1 /E5.4 C#5.1 A4.1 G4.1 E4.1 A4|!A4.6 -.10' },
        harp: { seq: '-.16|-.6 C5.1 C#5.1 !E5 F#5.1 E5.1 C#5 A4|-.16|-.4 A4.1 C5.1 C#5 A4 G4.1 E4.1 /A4.4|-.16|-.16|-.16|-.8 G#4.1 B4.1 D5 !/E5.4' },
        keys: { comp: '.x.x.x.x.x.x.x.x|.x.x.x.xX-.x.x.x' } },
      A2: { bars: 8, crash: 1, ch: 'A7|A7|D7|A7|E7|D7|A7|A7 E7', beat: 'shuf2', fill: 'f2',
        bass: { riff: '!1 3 5 6.1 b7.1 !8 b7.1 6.1 5 3.1 <.1|!1.1 1.1 3.1 3.1 5.1 5.1 6.1 6.1 !b7.1 b7.1 6.1 6.1 5.1 5.1 3.1 <.1' },
        gtr: { riff: '!1+5.1 1+5.1 1+6.1 1+6.1 !1+5.1 1+5.1 1+6.1 1+6.1 !1+5.1 1+5.1 1+b7.1 1+b7.1 !1+6.1 1+6.1 1+5.1 1+5.1' },
        harp: { seq: '!E5.4 C#5.1 A4.1 C#5 /E5.3 G5.1 E5 C#5|A4.1 C5.1 C#5.6 -.8|!F#5.4 D5.1 A4.1 D5 /F#5.3 A5.1 F#5 D5|C5.1 A4.1 /C#5.6 -.8|'
                   + 'B4.1 D5.1 E5.4 D5.1 B4.1 !/E5.4 B4 G#4|A4.1 C5.1 D5.4 C5.1 A4.1 !/D5.4 A4 F#4|G4.1 A4.1 C5 C#5 E5 /G5.3 E5.1 C#5.1 A4.3|A4.8 -.8' },
        lead: { seq: '-.16|-.8 A4.1 G4.1 E4.1 C#4.1 D4.1 E4.1 A3|-.16|-.8 E4.1 G4.1 A4.1 C5.1 /C#5.1 A4.3|-.16|-.16|-.16|-.8 !E4 G#4.1 B4.1 D5 E5' },
        keys: { comp: '.x.x.x.x.x.x.x.x|.x.x.x.xX-.x.x.x' } },
      B: { bars: 8, crash: 1, ch: 'D7|D7|A7|A7|B7|B7|E7|E7', beat: 'shuf2', fill: 'f1',
        bass: { riff: '!1 1.1 1.1 v5 v6.1 v7.1 !1 1.1 1.1 3 5.1 3.1|!1.1 1.1 3.1 3.1 5.1 5.1 6.1 6.1 !b7.1 b7.1 6.1 6.1 5.1 5.1 3.1 <.1' },
        gtr: { riff: '!1+5.3 -.3 !1+5 - !1+6.3 !1+5.3|!1+5.1 1+5.1 1+6.1 1+6.1 !1+5.1 1+5.1 1+6.1 1+6.1 !1+5.1 1+5.1 1+b7.1 1+b7.1 !1+6.1 1+6.1 1+5.1 1+5.1' },
        brass: { seq: '!D4+D5.3 A3+A4.1 F#4+A4.4 A3+A4 B3+B4 D4+D5.4|!C4+C5.3 A3+A4.1 F#4+A4.4 -.8|!C#4+C#5.3 A3+A4.1 E4+A4.4 A3+A4 B3+B4 C#4+C#5.4|B3+B4 A3+A4 G3+G4 E3+E4 -.8|'
                    + '!D#4+D#5.3 B3+B4.1 F#4+B4.4 B3+B4 C#4+C#5 D#4+D#5.4|A3+A4 F#3+F#4 D#3+D#4.4 -.8|E3+E4 G#3+G#4 B3+B4 D4+D5 !E4+E5.8|-.4 -.8 !E4+G#4.4' },
        lead: { seq: '-.16|-.8 F#4.1 A4.1 C5.1 A4.1 /D5.4|-.16|-.8 E4.1 G4.1 A4.1 C5.1 /C#5 A4|-.16|-.8 D#4.1 F#4.1 A4.1 B4.1 /D#5 B4|-.16|-.4 E5.1 D5.1 B4.1 G#4.1 B4.1 G#4.1 E4.1 D4.1 E4.4' },
        keys: { comp: 'x-------x-------|.x.x.x.x.x.x.x.x' } },
      C: { bars: 8, ch: 'A|G|D|A|A|G|D E|A', beat: 'train', fill: 'f2',
        bass: { riff: '!1 5 1 5 !1 5 v5 <|!1 5 8 5 !1 3 5 <' },
        banjo: { arp: '0213021321302132|2130213043210213' },
        gtr: { riff: '-.2 1+5.1 1+5.1 -.2 1+5.1 1+5.1 -.2 1+5.1 1+5.1 -.2 1+5.1 1+5.1' },
        lead: { seq: '/A4 C#5.1 E5.1 /F#5.3 E5.1 C#5 A4 B4 C#5|/!B4.4 G4 D4 G4 A4 B4.4|/A4.3 F#4.1 D4 F#4 A4 D5 F#5.4|/!E5.8 -.8|'
                   + 'C#5.1 E5.1 A5 G5.1 E5.1 C#5 /E5.3 C#5.1 A4 E4|D5.1 B4.1 G4 B4.1 D5.1 G5 /F#5 D5 B4 G4|F#5 D5 A4.4 G#5 E5 B4.4|/!A5.6 E5 C#5 A4 -.4' },
        harp: { seq: '-.16|-.16|-.16|-.8 E4 A4 /C#5.4|-.16|-.16|-.16|-.16' } },
      D: { bars: 4, crash: 1, ch: 'F|G|A7|A7 E7', beat: 'shuf2', fill: 'f4',
        bass: { riff: '!1 1.1 1.1 5 8 !1 1.1 1.1 5 <' },
        gtr: { riff: '!1+5.6 1+5 !1+5.4 1+5 1+5' },
        brass: { seq: 'A3+F4.4 C4+A4.4 F4+C5.8|B3+G4.4 D4+B4.4 G4+D5.8|!C#4+A4+E5.6 -.2 C#4+A4+E5 -.6|!C#4+A4.4 -.4 !G#3+E4+B4 G#3+E4+B4 G#3+E4+B4.4' },
        lead: { seq: '/C5.4 A4 F4 A4 C5 F5.4|/D5.4 B4 G4 B4 D5 G5.4|/!A5.8 G5.1 E5.1 C#5.1 A4.1 G4.1 E4.1 A4|/A4.8 -.8' } },
    },
  },

  // ------------------------------------------------------------------ "Slack Line" (D, back-porch electric piano; about 3:50 before it repeats)
  fishing: {
    bpm: 84, swing: 0.2, gain: 1.15,
    parts: {
      bass:  { inst: 'finger', gain: 0.261 },
      keys:  { inst: 'epiano', gain: 0.357, pan: -0.25, at: 62, echo: 0.1 },
      lead:  { inst: 'clean', gain: 0.297, pan: 0.25, echo: 0.35 },
      steel: { inst: 'steel', gain: 0.344, pan: 0.45, echo: 0.3 },
      mal:   { inst: 'mallet', gain: 0.376, pan: -0.45, at: 69, echo: 0.3 },
      harp:  { inst: 'harp', gain: 0.303, pan: 0.1, echo: 0.35 },
      kit:   { gain: 0.311 },
    },
    order: ['A0', 'A1', 'B', 'A2', 'D', 'C', 'A1', 'B2', 'A0', 'D2', 'C'],
    sections: {
      A0: { bars: 8, ch: 'Dmaj9|Dmaj9|Gmaj9|Gmaj9|Bm9|Em9|A7sus|A9', beat: 'porch', fill: 'f3',
        bass: { riff: '1.6 - 5 - 8 ,<|1.4 -.4 5.3 ,6.1 -.4' },
        keys: { comp: 'x---------......|..x---....x-----' } },
      A1: { bars: 8, ch: 'Dmaj9|Dmaj9|Gmaj9|Gmaj9|Bm9|Em9|A7sus|A9', beat: 'porch', fill: 'f3',
        bass: { riff: '1.6 - 5 - 8 ,<|1.4 -.4 5.3 ,6.1 -.4' },
        keys: { comp: 'x---------......|..x---....x-----' },
        lead: { seq: '-.16|-.8 F#4 A4 /B4.4|A4.6 F#4 D4.8|-.16|-.4 D4 F#4 /A4.4 F#4 E4|/G4.6 E4 B3.8|-.16|-.6 E4 G4 B4 A4.4' } },
      A2: { bars: 8, ch: 'Dmaj9|Dmaj9|Gmaj9|Gmaj9|Bm9|Em9|A7sus|A9', beat: 'pocket', fill: 'f3',
        bass: { riff: '1.6 - 5 - 8 ,<|1.3 ,1.1 -.4 5.3 ,6.1 -.4' },
        keys: { comp: 'x---------......|..x---....x-----' },
        steel: { seq: '-.4 /A4.12|F#4.8 -.8|-.4 /B4.8 A4.4|F#4.12 -.4|-.8 /D5.8|B4.8 G4.8|/A4.12 -.4|-.16' },
        mal: { arp: '................|................|................|..........0.1.2.|................|................|................|........3.2.1.0.' } },
      B: { bars: 8, ch: 'Gmaj7|F#m7|Em7|Dmaj9|Gmaj7|F#m7|Bbmaj7|C6 A7sus', beat: 'pocket', fill: 'f3',
        bass: { riff: '1.6 ,1 5.4 8 ,<|1.6 ,5 8.4 5 ,>' },
        keys: { comp: 'x-----..x---....|x-----....x-----' },
        lead: { seq: 'B4.3 D5.5 B4 A4 F#4.4|A4.3 C#5.5 -.8|G4.3 B4.5 G4 F#4 D4.4|E4.4 F#4.4 -.8|B4.3 D5.5 F#5 E5 D5.4|C#5.3 A4.5 -.8|D5.6 C5 A4.4 F4.4|G4.4 E4.4 /A4.8' } },
      B2: { bars: 8, ch: 'Gmaj7|F#m7|Em7|Dmaj9|Gmaj7|F#m7|Bbmaj7|C6 A7sus', beat: 'porch', fill: 'f3',
        bass: { riff: '1.6 ,1 5.4 8 ,<|1.6 ,5 8.4 5 ,>' },
        keys: { comp: 'x-----..x---....|x-----....x-----' },
        steel: { seq: '/B4.12 A4.4|/C#5.8 -.8|/B4.12 G4.4|F#4.8 -.8|/D5.12 B4.4|/C#5.6 A4 F#4.8|/D5.8 A4.8|G4.8 /A4.8' },
        lead: { seq: '-.16|-.8 E4 F#4 A4.4|-.16|-.8 D4 E4 F#4.4|-.16|-.16|-.16|-.16' } },
      C: { bars: 8, ch: 'Bm9|Gmaj9|Dmaj9|A7sus|Bm9|Gmaj9|Em9|A7sus', beat: 'float',
        bass: { riff: '1.12 -.4|1.8 -.4 5.4' },
        keys: { comp: 'x-------------..' },
        mal: { arp: '0..1..2...3.....|..2...1.....0...|0..2..3...2.....|................' },
        lead: { seq: '-.16|-.16|-.6 A4 D5 E5 F#5.4|/E5.8 -.8|-.16|-.16|-.6 B4 D5 E5 /G5.4|E5.8 -.8' } },
      D: { bars: 8, ch: 'Em9|A9|Dmaj9|Bm9|Em9|A9|Dmaj9|D9', beat: 'pocket', fill: 'f3',
        bass: { riff: "1.3 '8.1 -.2 5.3 ,6.1 b7 8 ,<|1.3 '1.1 -.2 3.3 ,5.1 6 5 ,<" },
        keys: { comp: 'x--..x----..x-..|..x-..x-----....' },
        harp: { seq: '-.8 B4 D5 /E5.4|C#5.4 A4.4 -.8|-.16|-.16|-.8 G4 B4 /D5.4|E5.4 C#5 A4 -.8|F#4.6 A4 F#4.4 E4.4|/F#4.8 -.8' } },
      D2: { bars: 8, ch: 'Em9|A9|Dmaj9|Bm9|Em9|A9|Dmaj9|D9', beat: 'pocket', fill: 'f3',
        bass: { riff: "1.3 '8.1 -.2 5.3 ,6.1 b7 8 ,<|1.3 '1.1 -.2 3.3 ,5.1 6 5 ,<" },
        keys: { comp: 'x--..x----..x-..|..x-..x-----....' },
        lead: { seq: "-.4 G4.1 B4.1 D5.2 E5.4 -.4|-.8 E5.1 C#5.1 B4.1 G4.1 A4.4|-.16|-.4 F#4.1 A4.1 B4.2 /D5.4 -.4|-.4 'E5 'E5 D5 B4 G4.4|-.4 C#5.3 B4.1 A4 G4 E4.4|/F#4.10 -.6|-.8 A3 D4 F#4 A4" },
        mal: { arp: '................|................|....0.1.2.3.4...|................' } },
    },
  },

  // ------------------------------------------------------------------ "Sore Lips" (E minor; `layer` parts fade in with set('tension'))
  fight: {
    bpm: 152, swing: 0, gain: 0.74,
    parts: {
      bass:  { inst: 'drive', gain: 0.331 },
      gtr:   { inst: 'crunch', gain: 0.178, pan: -0.45, base: 40 },
      lead:  { inst: 'lead', gain: 0.308, pan: 0.12, echo: 0.2 },
      kit:   { gain: 0.327 },
      kit1:  { gain: 0.462, layer: [0.12, 0.35], floor: 0.25 },
      brass: { inst: 'brass', gain: 0.373, pan: 0.4, at: 66, layer: [0.38, 0.6] },
      kit2:  { gain: 0.287, layer: [0.55, 0.8] },
      siren: { inst: 'organ', gain: 0.219, pan: -0.3, at: 78, layer: [0.65, 0.92] },
    },
    order: ['A', 'B', 'A2', 'C', 'B', 'A'],
    sections: {
      A: { bars: 8, crash: 1, ch: 'Em|Em|C|D|Em|Em|F|B7', beat: 'run0', beat1: 'run1', beat2: 'run2', fill: 'f4',
        bass: { riff: "!1.1 1.1 1.1 '8.1 1.1 1.1 5.1 1.1 !1.1 1.1 1.1 '8.1 1.1 5.1 8.1 5.1" },
        gtr: { riff: "!1+5.3 '1.1 '1.1 '1.1 !1+5.3 '1.1 '1.1 '1.1 !1+5.4" },
        lead: { seq: "!E5.1 -.1 E5.1 G5.1 - F#5.1 E5.1 D5 B4 -.4|!E5.1 -.1 E5.1 G5.1 - A5.1 G5.1 F#5 D5 -.4|G5.3 E5.3 C5 E5.3 G5.3 E5|A5.3 F#5.3 D5 F#5.3 A5.3 F#5|"
                   + "!E5.1 -.1 E5.1 G5.1 - F#5.1 E5.1 D5 B4 -.4|!B5.1 -.1 B5.1 A5.1 - G5.1 F#5.1 G5 E5 -.4|C6.3 A5.3 F5 A5.3 C6.3 A5|B5 A5 F#5 D#5 B4 D#5 F#5 A5" },
        brass: { comp: '............X.X.|............X-X.|X..X..X.X..X..X.|X..X..X.X..X..X.|............X.X.|............X-X.|X..X..X.X..X..X.|X---X---X-X-X-X-' },
        siren: { arp: '2020202020202020|3131313131313131' } },
      A2: { bars: 8, crash: 1, ch: 'Em|Em|C|D|Em|Em|F|B7', beat: 'run0', beat1: 'run1', beat2: 'run2', fill: 'f2',
        bass: { riff: "!1.1 1.1 1.1 '8.1 1.1 1.1 5.1 1.1 !1.1 1.1 1.1 '8.1 1.1 5.1 8.1 5.1" },
        gtr: { riff: "!1+5.3 '1.1 '1.1 '1.1 !1+5.3 '1.1 '1.1 '1.1 !1+5.4" },
        lead: { seq: '/!E5.8 B4.4 G4.4|A4.4 B4.4 E4.8|/!G5.6 E5 C5.4 E5.4|/F#5.6 D5 A4.4 D5.4|/!G5.8 E5.4 B4.4|D5.4 E5.4 /G5.8|/!A5.6 F5 C5.4 A4.4|F#5.3 D#5.3 B4 D#5.3 F#5.3 A5' },
        brass: { comp: 'X.X.......X.X...|X.X.......X.X-X.|X--X--X-........|X--X--X-....X.X.|X.X.......X.X...|X.X.......X.X-X.|X--X--X-..X.X-X.|X---X---X-X-X-X-' },
        siren: { arp: '0123321001233210|3210012332100123' } },
      B: { bars: 8, crash: 1, ch: 'Am|Am|Em|Em|F|G|F#dim|B7', beat: 'run0', beat1: 'run1', beat2: 'run2', fill: 'f4',
        bass: { riff: '!1 1.1 1.1 5 1.1 1.1 !8 1.1 1.1 5 8|!1 1.1 1.1 5 1.1 1.1 !8 5 1 <' },
        gtr: { riff: '!1+5.6 1+5 !1+5.4 1+5 1+5' },
        lead: { seq: '/!A5.8 G5.4 E5.4|C5.4 E5.4 A5.8|/!B5.8 A5.4 G5.4|F#5.4 G5.4 E5.8|A5.6 C6 A5.4 F5.4|B5.6 D6 B5.4 G5.4|C6.4 A5.4 F#5.4 C5.4|/!B5.12 -.4' },
        brass: { comp: 'X-----X-X---....|........X-X-X...' },
        siren: { arp: '0.1.2.3.2.1.0.1.|2.3.2.1.0.1.2.3.' } },
      C: { bars: 8, ch: 'Em|Em|F|F|Em|Em|F#dim|B7', beat: 'toms0', beat1: 'run1', beat2: 'run2', fill: 'f4',
        bass: { riff: "!1 -.2 '1.1 '1.1 !8 -.2 '1.1 '1.1 5 8|!1 -.2 '1.1 '1.1 !8 5 b3 5 1" },
        gtr: { riff: '!1+5.8 -.8|-.16' },
        lead: { seq: '-.8 E4.1 G4.1 A4.1 B4.1 D5 E5|-.16|-.8 F4.1 A4.1 C5.1 D5.1 F5 A5|-.16|-.8 G4.1 B4.1 D5.1 E5.1 G5 B5|-.16|A5 F#5 C5 A4 F#5 C5 A4 F#4|/!B4.8 D#5.4 F#5.4' },
        brass: { comp: '................|X..X..X.....X-X.|................|X..X..X.....X-X.' },
        siren: { arp: '0000000011111111|2222222233333333' } },
    },
  },

  // ------------------------------------------------------------------ "Heaviest Bag" (G gospel-ragtime parade)
  weighin: {
    bpm: 118, swing: 0.16, gain: 0.8,
    parts: {
      bass:  { inst: 'slap', gain: 0.229 },
      brass: { inst: 'brass', gain: 0.471, pan: 0.1, echo: 0.15 },
      low:   { inst: 'brass', gain: 0.305, pan: -0.3, at: 57 },
      keys:  { inst: 'organ', gain: 0.251, pan: 0.35, at: 64 },
      gtr:   { inst: 'crunch', gain: 0.137, pan: -0.5, at: 55 },
      lead:  { inst: 'lead', gain: 0.28, pan: 0.2, echo: 0.25 },
      banjo: { inst: 'banjo', gain: 0.162, pan: 0.5, at: 67 },
      bell:  { inst: 'bell', gain: 0.336, pan: -0.35, echo: 0.25 },
      kit:   { gain: 0.347 },
    },
    order: ['I', 'A', 'A2', 'B', 'A2', 'C'],
    sections: {
      I: { bars: 2, crash: 1, ch: 'C D|G', beat: 'parade2', fill: 'f1',
        bass: { riff: '!1.4 1.4 !1.4 1 <|!1.4 v5.4 !1.4 v5 v6.1 v7.1' },
        brass: { seq: '!G4+C5+E5.6 E5 !A4+D5+F#5.6 F#5|!B4+D5+G5.12 -.4' },
        low: { comp: 'X-----x-X-----x-|X-----------....' } },
      A: { bars: 8, crash: 1, ch: 'G|B7|Em|C|G|A7|C D|G', beat: 'parade', fill: 'f1',
        bass: { riff: '!1.3 ,1.1 5 8 !1 5 6.1 5.1 <|!1.3 ,1.1 3 5 !8 5 3 <' },
        keys: { comp: '..x...x...x...x.' },
        banjo: { arp: '..2130..2.130213|0.1302.30.213021' },
        brass: { seq: 'D4 G4 !B4.4 A4 G4 B4.4|A4.3 B4.1 A4 F#4 !D#4.4 -.4|E4 G4 !B4.4 D5 B4 G4.4|!/E5.6 D5 C5.4 -.4|'
                    + 'D5.3 B4.1 G4.4 B4 D5 !G5.4|E5.3 C#5.1 A4.4 - A4 C#5 E5|!G4+E5.4 E4+C5.4 !A4+F#5.4 F#4+D5.4|!B4+G5.10 -.6' },
        low: { comp: '........x-x.....|........x-x.x-..' } },
      A2: { bars: 8, crash: 1, ch: 'G|B7|Em|C|G|A7|C D|G', beat: 'parade2', fill: 'f2',
        bass: { riff: '!1.3 ,1.1 5 8 !1 5 6.1 5.1 <|!1.3 ,1.1 3 5 !8 5 3 <' },
        gtr: { comp: 'X-----x-X---X-x-' },
        keys: { comp: 'x-------x-----x-' },
        brass: { seq: 'D4 G4 !G4+B4.4 F#4+A4 D4+G4 !G4+B4.4|F#4+A4.3 G4+B4.1 F#4+A4 D#4+F#4 !A3+D#4.4 -.4|B3+E4 D4+G4 !G4+B4.4 B4+D5 G4+B4 E4+G4.4|!C5+E5.6 B4+D5 G4+C5.4 -.4|'
                    + 'B4+D5.3 G4+B4.1 D4+G4.4 G4+B4 B4+D5 !D5+G5.4|C#5+E5.3 A4+C#5.1 E4+A4.4 - E4+A4 A4+C#5 C#5+E5|!C5+E5.4 G4+C5.4 !D5+F#5.4 A4+D5.4|!B4+G5.10 -.6' },
        lead: { seq: '-.16|-.12 F#5.1 A5.1 B5|-.16|-.12 G5.1 E5.1 C5|-.16|-.6 A5 G5 E5 C#5 A4|-.16|- /D5.1 E5.1 G5 B5 /!D6.4 B5 G5' },
        bell: { seq: 'G5.4 B5.4 D6.4 B5.4|F#5.4 A5.4 D#6.4 -.4|E5.4 G5.4 B5.4 G5.4|C6.8 G5.8|D6.4 B5.4 G5.4 D6.4|C#6.8 A5.8|C6.4 G5.4 D6.4 A5.4|G6.12 -.4' } },
      B: { bars: 8, crash: 1, ch: 'C|D|Bm|Em|C|D|F|D7', beat: 'parade2', fill: 'f4',
        bass: { riff: '!1 1 5 8 !1 1 5 <' },
        gtr: { comp: 'X-----x-X---X-x-' },
        keys: { comp: 'x---------------' },
        lead: { seq: 'G4 C5 /!E5.6 D5 C5.4|A4 D5 /!F#5.6 E5 D5.4|/F#5.4 D5.4 B4.8|/G5.4 E5.4 B4.4 -.4|E5.4 /!G5.4 E5 D5 C5.4|F#5.4 /!A5.4 F#5 E5 D5.4|/A5.6 F5 C5.4 F5.4|F#5 E5 D5 C5 A4 F#4 D4.4' },
        low: { comp: 'X---..x-X---....' },
        brass: { seq: '-.16|-.16|-.16|-.8 E4+G4 -.2 !G4+B4 -|-.16|-.16|!F4+A4+C5.6 -.2 !F4+A4+C5.6 -|!F#4+A4+C5.12 -.4' } },
      C: { bars: 4, crash: 1, ch: 'Em A7|C D|G C|G D7', beat: 'parade', fill: 'f1',
        bass: { riff: '!1 1 5 8 !1 5 3 <' },
        gtr: { comp: 'X---X---X---X---' },
        keys: { comp: '..x...x...x...x.' },
        brass: { seq: '!G4+B4.4 E4+G4.4 !G4+C#5.4 E4+A4.4|!G4+E5.6 F#5 !A4+F#5.6 A5|!B4+G5.8 C5+E5.4 G4+C5.4|!B4+D5.6 -.2 F#4+C5.2 -.2 !F#4+D5.4' },
        bell: { seq: '-.8 A5.4 C#6.4|E6.8 D6.8|G6.4 D6.4 C6.4 G5.4|B5.8 -.8' } },
    },
  },
};

// ---- compiler ---------------------------------------------------------------------------------------------------

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const acc = (s) => (s === '#' ? 1 : s === 'b' ? -1 : 0);
export function noteToMidi(s) {
  const m = /^([A-G])([#b]?)(\d)$/.exec(s);
  if (!m) throw new Error(`bad note "${s}"`);
  return PC[m[1]] + acc(m[2]) + (Number(m[3]) + 1) * 12;
}
const QUAL = {
  '': [0, 4, 7], 5: [0, 7], m: [0, 3, 7], 6: [0, 4, 7, 9], 7: [0, 4, 7, 10], 9: [4, 7, 10, 14], m7: [0, 3, 7, 10], m9: [3, 7, 10, 14],
  maj7: [0, 4, 7, 11], maj9: [4, 7, 11, 14], '7sus': [0, 5, 7, 10], dim: [0, 3, 6],
};
function chord(s) {
  const m = /^([A-G])([#b]?)(.*)$/.exec(s);
  if (!m || !QUAL[m[3]]) throw new Error(`bad chord "${s}"`);
  return { root: (PC[m[1]] + acc(m[2]) + 12) % 12, iv: QUAL[m[3]], minor: /^m(?!aj)|dim/.test(m[3]), dim: m[3] === 'dim' };
}
const DEG = { 1: 0, 2: 2, 3: 4, 4: 5, 5: 7, 6: 9, 7: 11, 8: 12, 9: 14 };
function degree(tok, c) {
  const m = /^(v?)([b#]?)(\d)$/.exec(tok);
  if (!m) throw new Error(`bad degree "${tok}"`);
  let d = DEG[m[3]] + acc(m[2]);
  if (m[3] === '3' && !m[2] && c.minor) d--;
  if (m[3] === '5' && !m[2] && c.dim) d--;
  return d - (m[1] ? 12 : 0);
}
const inWindow = (pc, lo) => lo + ((((pc - lo) % 12) + 12) % 12);
const voicing = (c, at) => c.iv.map((i) => inWindow(c.root + i, at - 5)).sort((a, b) => a - b);
const bars = (s) => { const out = []; for (const b of s.split('|')) out.push(b.trim() === '%' ? out[out.length - 1] : b.trim()); return out; };
const VEL = { X: 1, x: 0.74, ',': 0.34 };

function tokens(bar, where) {
  let step = 0; const out = [];
  for (const t of bar.split(/\s+/)) {
    const m = /^([/\\!,']*)(.+?)(?:\.(\d+))?$/.exec(t), dur = Number(m[3] || 2);
    if (m[2] !== '-') out.push({ step, dur, what: m[2], fl: m[1] });
    step += dur;
  }
  if (step !== 16) throw new Error(`${where}: bar "${bar}" has ${step} steps`);
  return out;
}

const cache = {};
/** -> { events: [{ step, part, dur, vel, midi:[..] | drum, bend, fall }], steps, stepDur, sectionSteps } sorted by step. */
export function compile(name) {
  if (cache[name]) return cache[name];
  const T = TRACKS[name], ev = [], starts = [];
  let base = 0;
  T.order.forEach((sn) => {
    const S = T.sections[sn], ch = bars(S.ch).map((b) => b.split(/\s+/).map(chord));
    const at = (b, s) => { const c = ch[b % ch.length]; return c[Math.min(c.length - 1, Math.floor((s * c.length) / 16))]; };
    if (ch.length !== S.bars) throw new Error(`${name}.${sn}: ${ch.length} chords for ${S.bars} bars`);
    starts.push(base);
    const nextRoot = (b, s) => { const c = ch[b]; const i = Math.floor((s * c.length) / 16) + 1; return i < c.length ? c[i] : ch[(b + 1) % ch.length][0]; };
    const kit = (part, beat, b) => {
      for (const [d, pat] of Object.entries(beat)) {
        const p = bars(pat), row = p[b % p.length];
        if (row.length !== 16) throw new Error(`${name}.${sn} drum ${d}: "${row}"`);
        for (let s = 0; s < 16; s++) if (VEL[row[s]]) ev.push({ step: base + b * 16 + s, part, dur: 1, vel: VEL[row[s]], drum: d });
      }
    };
    for (let b = 0; b < S.bars; b++) {
      kit('kit', S.fill && b === S.bars - 1 ? BEATS[S.fill] : BEATS[S.beat], b);
      if (S.beat1) kit('kit1', BEATS[S.beat1], b);
      if (S.beat2) kit('kit2', BEATS[S.beat2], b);
      if (b === 0 && S.crash) kit('kit', BEATS.hit, 0);
      for (const [pn, P] of Object.entries(T.parts)) {
        const D = S[pn]; if (!D || !P.inst) continue;
        const push = (step, dur, midi, fl = '', vel = 0.8) => ev.push({
          step: base + b * 16 + step, part: pn, midi, dur: fl.includes("'") ? dur * 0.5 : dur,
          vel: fl.includes('!') ? 1 : fl.includes(',') ? vel * 0.5 : vel, bend: fl.includes('/'), fall: fl.includes('\\') });
        if (D.seq) {
          const l = bars(D.seq); if (l.length !== S.bars) throw new Error(`${name}.${sn}.${pn}: ${l.length} bars, want ${S.bars}`);
          for (const t of tokens(l[b], `${name}.${sn}.${pn}`)) push(t.step, t.dur, t.what.split('+').map(noteToMidi), t.fl);
        } else if (D.riff) {
          const l = bars(D.riff), lo = P.base || 28; // low E
          for (const t of tokens(l[b % l.length], `${name}.${sn}.${pn}`)) {
            const c = at(b, t.step), root = inWindow(c.root, lo);
            if (t.what === '<' || t.what === '>') { push(t.step, t.dur, [inWindow(nextRoot(b, t.step).root, lo) + (t.what === '<' ? -1 : 1)], t.fl); continue; }
            push(t.step, t.dur, t.what.split('+').map((d) => { const m = root + degree(d, c); return m < 26 ? m + 12 : m; }), t.fl);
          }
        } else if (D.comp) {
          const l = bars(D.comp), row = l[b % l.length];
          if (row.length !== 16) throw new Error(`${name}.${sn}.${pn}: "${row}"`);
          for (let s = 0; s < 16; s++) if (row[s] === 'x' || row[s] === 'X') {
            let d = 1; while (s + d < 16 && row[s + d] === '-') d++;
            push(s, d === 1 ? 0.8 : d, voicing(at(b, s), P.at), row[s] === 'X' ? '!' : '', 0.72);
          }
        } else if (D.arp) {
          const l = bars(D.arp), row = l[b % l.length];
          if (row.length !== 16) throw new Error(`${name}.${sn}.${pn}: "${row}"`);
          for (let s = 0; s < 16; s++) if (row[s] >= '0' && row[s] <= '9') {
            const v = voicing(at(b, s), P.at), i = Number(row[s]);
            push(s, 1.6, [v[i % v.length] + 12 * Math.floor(i / v.length)], '', s % 4 ? 0.62 : 0.85);
          }
        }
      }
    }
    base += S.bars * 16;
  });
  ev.sort((a, b) => a.step - b.step);
  const stepDur = 60 / T.bpm / 4;
  return (cache[name] = { name, events: ev, steps: base, stepDur, starts, swing: T.swing || 0, track: T });
}
