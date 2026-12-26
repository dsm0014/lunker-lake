// The rhythm of every technique, drawn as a little two-track tape: what the reel does, what the rod does,
// and the path the lure swims because of it. 16 steps, one loop is about two seconds.
import { Px } from './art.js';
import { stamp, PAL } from './font.js';
// reel: 0 stop, 1 reel, 2 burn. rod: t twitch, u lift, d drop on slack, s shake, R rip. path: 0 high .. 8 bottom. top = seen from above, on the surface.
export const CADENCE = {
  slow: { reel: '1111111111111111', rod: '................', path: '55555455555455555', say: 'Slow, steady reel. No stops.' },
  fast: { reel: '2222222222222222', rod: '................', path: '33323332333233323', say: 'Burn it as fast as you can.' },
  stopgo: { reel: '1111100011111000', rod: '................', path: '44444456544444565', say: 'Reel... stop... reel. Bites come on the stop.' },
  twitch: { reel: '0010010000100100', rod: 't..t....t..t....', path: '42553544442553544', say: 'Snap, snap, then a long pause.' },
  walk: { reel: '0101010101010101', rod: 't.t.t.t.t.t.t.t.', path: '27272727272727272', top: 1, say: 'Even twitches, never stop the beat.' },
  pop: { reel: '0110000001100000', rod: 't.......t.......', path: '44444444444444444', top: 1, say: 'One snap. Wait for the rings to die.' },
  hop: { reel: '0001100000011000', rod: 'uu..dd..uu..dd..', path: '84211368842113688', say: 'Lift the rod, then drop it on slack.' },
  drag: { reel: '0110001100011000', rod: '................', path: '88888888888888888', say: 'Crawl it. Keep it touching bottom.' },
  dead: { reel: '0000000000000000', rod: '................', path: '77777777777777777', say: 'Do nothing. Really. Watch your line.' },
  jig: { reel: '0000000000000000', rod: 's.s.s.s.s.s.s.s.', path: '65656565656565656', say: 'Tiny shakes. Do not reel.' },
  rip: { reel: '1111001111110011', rod: '....R.......R...', path: '66666124466661244', say: 'Let it load up, then RIP it loose.' },
};
export const CAD_H = 33;
/** Draw one frame. f = step position 0..16 (stepped by the caller). */
export function drawCadence(p, id, f) {
  const c = CADENCE[id], x0 = 25, sw = Math.floor((p.w - x0 - 2) / 16), W = sw * 16, at = Math.floor(f) % 16, g = p.g;
  p.r(0, 0, p.w, CAD_H, '#0a1430');
  // swim lane
  p.r(x0, 1, W, 13, c.top ? '#2a6aa8' : '#1c4a88'); if (c.top) for (let i = 0; i < W; i += 9) p.r(x0 + i, 2 + ((i * 5) % 11), 4, 1, '#5aa8f0'); else p.r(x0, 1, W, 1, '#8deef4').r(x0, 12, W, 2, '#8a6a34').r(x0, 12, W, 1, '#c8a058');
  stamp(g, c.top ? 'TOP' : 'LURE', 1, 4, PAL.dim);
  const y = (s) => 2 + Math.round(+c.path[s] * 1.15); let py = y(0);
  for (let s = 0; s < 16; s++) { p.line(x0 + s * sw, py, x0 + (s + 1) * sw, y(s + 1), s < at ? '#ffffff' : '#5a86c4'); py = y(s + 1); }
  if (c.top && id === 'pop') { const k = at % 8; if (k < 6) for (let a = 0; a < 6.28; a += 0.35) p.d(x0 + (at - k) * sw + 3 + Math.cos(a) * k * 1.6, 7 + Math.sin(a) * Math.min(5, k), '#d4fbff'); }
  p.r(x0 + at * sw, y(at) - 1, 5, 3, PAL.ink).r(x0 + at * sw + 1, y(at) - 1, 4, 2, PAL.brass);
  // tapes
  stamp(g, 'REEL', 1, 16, PAL.dim); stamp(g, 'ROD', 1, 25, PAL.dim);
  for (let s = 0; s < 16; s++) {
    const x = x0 + s * sw, now = s === at, r = +c.reel[s], q = c.rod[s];
    p.r(x, 15, sw - 1, 8, now ? '#2f58b0' : '#17295a').r(x, 24, sw - 1, 8, now ? '#2f58b0' : '#17295a');
    if (r) p.r(x, r > 1 ? 15 : 17, c.reel[s + 1] > 0 ? sw : sw - 1, r > 1 ? 8 : 5, now ? '#fff' : r > 1 ? '#ff9a30' : '#6fe04c'); else p.r(x + (sw >> 1) - 1, 19, 2, 1, '#5a76ac');
    const k = now ? '#fff' : q === 'R' ? '#ff5040' : '#ffd24a';
    if (q === 't') p.r(x, 26, sw - 1, 4, k).r(x + 1, 25, sw - 3, 6, k); else if (q === 'R') p.r(x - 1, 24, sw + 1, 8, k); else if (q === 'u') p.poly([[x, 31], [x + sw / 2, 24], [x + sw, 31]], k); else if (q === 'd') p.poly([[x, 25], [x + sw, 25], [x + sw / 2, 32]], now ? '#fff' : '#5aa8f0'); else if (q === 's') p.r(x + 1, 25, 1, 6, k).r(x + 3, 26, 1, 4, k); else p.r(x + (sw >> 1) - 1, 28, 2, 1, '#5a76ac');
  }
  p.r(x0 + at * sw - 1, 14, 1, 18, '#fff');
}
export function cadence(id, w = 156) { const p = new Px(w, CAD_H); p.c.draw = (f) => drawCadence(p, id, f); p.c.draw(0); return p.c; }
