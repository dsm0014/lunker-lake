// Two hand-drawn bitmap fonts and the text element built on them.
// Every word is a canvas holding one texel per art pixel; CSS scales it with image-rendering: pixelated,
// so text wraps like normal text, never blurs and needs no font file.

// ---- SMALL: 5x7 plus a 2-row descender. One base-32 digit per row; the leading number is the glyph width.
const S = {
  A: '5ehhvhhh', B: '5uhhuhhu', C: '5ehggghe', D: '5uhhhhhu', E: '4f88e88f', F: '4f88e888', G: '5ehgnhhf', H: '5hhhvhhh', I: '37222227', J: '41111996',
  K: '5hikokih', L: '4888888f', M: '5hrllhhh', N: '5hhpljhh', O: '5ehhhhhe', P: '5uhhuggg', Q: '5ehhhlid', R: '5uhhukih', S: '5fgge11u', T: '5v444444',
  U: '5hhhhhhe', V: '5hhhhha4', W: '5hhhllla', X: '5hha4ahh', Y: '5hha4444', Z: '5v1248gv',
  a: '40061797', b: '488e999e', c: '40078887', d: '41179997', e: '40069f87', f: '33474444', g: '4007999716', h: '488e9999', i: '11011111', j: '2101111112',
  k: '4889aca9', l: '22222221', m: '500qllll', n: '400e9999', o: '40069996', p: '400e999e88', q: '4007999711', r: '30056444', s: '4007861e', t: '32272223',
  u: '40099997', v: '500hhha4', w: '500hhlla', x: '40099699', y: '4009999716', z: '400f168f',
  0: '5ehjlphe', 1: '54c4444e', 2: '5eh1248v', 3: '5v2421he', 4: '526aiv22', 5: '5vgu11he', 6: '568guhhe', 7: '5v124888', 8: '5ehhehhe', 9: '5ehhf12c',
  '.': '20000033', ',': '2000003312', ':': '20330330', ';': '2033003312', '!': '23333033', '?': '5eh12404', "'": '11100000', '"': '35500000', '-': '30007000',
  '+': '5044v440', '/': '41122448', '(': '21222221', ')': '22111112', '[': '23222223', ']': '23111113', '&': '5cik8lid', '%': '5op248j3', '#': '5aavavaa',
  '*': '504lel40', '=': '400f0f00', '<': '41248421', '>': '48421248', '_': '5000000v', '°': '46996000', '|': '11111111', $: '54fke5u4',
  '▶': '48cefec8', '◀': '4137f731', '▲': '50004ev0', '▼': '5000ve40', '•': '20033000', ' ': '30000000',
};
// ---- BIG: 10 rows, three-pixel stems, for logo and score words. [width, hex rows]
const B = {
  A: [8, '3c 7e e7 e7 e7 ff ff e7 e7 e7'], B: [8, 'fe ff e7 e7 fe ff e7 e7 ff fe'], C: [8, '7e ff e7 e0 e0 e0 e0 e7 ff 7e'], D: [8, 'fc fe e7 e7 e7 e7 e7 e7 fe fc'],
  E: [7, '7f 7f 70 70 7e 7e 70 70 7f 7f'], F: [7, '7f 7f 70 70 7e 7e 70 70 70 70'], G: [8, '7e ff e7 e0 e0 ef ef e7 ff 7e'], H: [8, 'e7 e7 e7 e7 ff ff e7 e7 e7 e7'],
  I: [3, '7 7 7 7 7 7 7 7 7 7'], J: [8, '07 07 07 07 07 07 e7 e7 ff 7e'], K: [8, 'e7 e7 ee fc f8 f8 fc ee e7 e7'], L: [7, '70 70 70 70 70 70 70 70 7f 7f'],
  M: [10, '387 3cf 3ff 3ff 3b7 3b7 387 387 387 387'], N: [9, '1c7 1e7 1f7 1f7 1ff 1df 1df 1cf 1c7 1c7'], O: [8, '7e ff e7 e7 e7 e7 e7 e7 ff 7e'],
  P: [8, 'fe ff e7 e7 e7 ff fe e0 e0 e0'], Q: [8, '7e ff e7 e7 e7 e7 ef ee ff 7b'], R: [8, 'fe ff e7 e7 ff fe fc ee e7 e7'], S: [8, '7e ff e7 e0 fe 7f 07 e7 ff 7e'],
  T: [9, '1ff 1ff 038 038 038 038 038 038 038 038'], U: [8, 'e7 e7 e7 e7 e7 e7 e7 e7 ff 7e'], V: [8, 'e7 e7 e7 e7 e7 e7 7e 7e 3c 18'],
  W: [10, '387 387 387 3b7 3b7 3ff 3ff 1fe 1ce 186'], X: [8, 'e7 e7 7e 7e 3c 3c 7e 7e e7 e7'], Y: [9, '1c7 1c7 1c7 1ef 0fe 07c 038 038 038 038'],
  Z: [8, 'ff ff 07 0e 1c 38 70 e0 ff ff'], 0: [8, '7e ff e7 ef ef f7 f7 e7 ff 7e'], 1: [6, '0e 1e 3e 0e 0e 0e 0e 0e 3f 3f'], 2: [8, '7e ff e7 07 0e 3c 70 e0 ff ff'],
  3: [8, '7e ff e7 07 1e 1e 07 e7 ff 7e'], 4: [8, '0e 1e 3e 6e ee ff ff 0e 0e 0e'], 5: [8, 'ff ff e0 fe ff 07 07 e7 ff 7e'], 6: [8, '7e ff e7 e0 fe ff e7 e7 ff 7e'],
  7: [8, 'ff ff 07 07 0e 0e 1c 1c 38 38'], 8: [8, '7e ff e7 e7 7e ff e7 e7 ff 7e'], 9: [8, '7e ff e7 e7 ff 7f 07 e7 ff 7e'],
  '!': [3, '7 7 7 7 7 7 7 0 7 7'], '?': [8, '7e ff e7 07 0e 1c 1c 00 1c 1c'], '.': [3, '0 0 0 0 0 0 0 0 7 7'], ',': [3, '0 0 0 0 0 0 0 7 7 6'], '-': [5, '0 0 0 0 1f 1f 0 0 0 0'],
  "'": [3, '7 7 6 0 0 0 0 0 0 0'], ':': [3, '0 0 7 7 0 0 7 7 0 0'], '&': [8, '3c 7e 66 7c 38 7b ff ee ff 7b'], '/': [6, '03 03 07 06 0e 0c 1c 18 38 30'],
  '+': [7, '0 0 1c 1c 7f 7f 1c 1c 0 0'], '%': [8, 'c3 c7 0e 0e 1c 38 70 70 e3 c3'], '#': [8, '66 66 ff ff 66 66 ff ff 66 66'], '(': [4, '3 7 e e e e e e 7 3'], ')': [4, 'c e 7 7 7 7 7 7 e c'],
  ' ': [4, '0 0 0 0 0 0 0 0 0 0'],
};
const SMALL = {}, BIG = {};
for (const k in S) { const g = S[k]; SMALL[k] = { w: +g[0], rows: [...g.slice(1).padEnd(9, '0')].map((c) => parseInt(c, 32)) }; }
for (const k in B) BIG[k] = { w: B[k][0], rows: B[k][1].split(' ').map((v) => parseInt(v, 16)) };

export const PAL = {
  ink: '#0a0d1c', navy: '#101b3c', blue: '#2a56b4', sky: '#5aa8f0', cyan: '#6fe6ea', cream: '#fff3cf', white: '#ffffff', dim: '#9fb0cf',
  brass: '#ffd24a', gold: '#e09a28', bronze: '#7c4a14', wood: '#7a4322', woodDk: '#3a1c10', red: '#ff5040', redDk: '#8c1420', green: '#6fe04c', greenDk: '#1f6a30', orange: '#ff9a30', brown: '#3a1c10', grey: '#66738f',
};
const SHADE = { ink: null, brown: null, redDk: null, greenDk: null, wood: null, bronze: null };
const clean = (s) => String(s ?? '').replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '...').replace(/×/g, 'x');

export function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; }

export function measure(str, big, bold) {
  const F = big ? BIG : SMALL; let w = 0;
  for (const ch of str) w += (F[big ? ch.toUpperCase() : ch] || F['?']).w + (bold ? 2 : 1);
  return Math.max(0, w - 1);
}
/** Stamp small text straight onto an art-resolution 2D context. Returns the advance width. */
export function stamp(ctx, str, x, y, color = PAL.cream, { bold, shadow, align } = {}) {
  str = clean(str);
  const w = measure(str, false, bold);
  if (align === 'center') x -= w >> 1; else if (align === 'right') x -= w;
  if (shadow) stamp(ctx, str, x + 1, y + 1, shadow, { bold });
  ctx.fillStyle = PAL[color] || color;
  for (const ch of str) {
    const g = SMALL[ch] || SMALL['?'];
    for (let r = 0; r < 9; r++) for (let b = 0; b < g.w; b++) if (g.rows[r] >> (g.w - 1 - b) & 1) ctx.fillRect(x + b, y + r, bold ? 2 : 1, 1);
    x += g.w + (bold ? 2 : 1);
  }
  return w;
}

// ---- big text with gradient, outline and extruded shadow, optionally smoothed up with Scale2x / Scale3x
const at = (m, x, y) => (x < 0 || y < 0 || x >= m.w || y >= m.h ? 0 : m.d[y * m.w + x]);
function scale2(m) {
  const o = { w: m.w * 2, h: m.h * 2, d: new Uint8Array(m.w * m.h * 4) };
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    const P = at(m, x, y), A = at(m, x, y - 1), b = at(m, x + 1, y), C = at(m, x - 1, y), D = at(m, x, y + 1), i = y * 2 * o.w + x * 2;
    o.d[i] = C === A && C !== D && A !== b ? A : P; o.d[i + 1] = A === b && A !== C && b !== D ? b : P;
    o.d[i + o.w] = D === C && D !== b && C !== A ? C : P; o.d[i + o.w + 1] = b === D && b !== A && D !== C ? D : P;
  }
  return o;
}
function scale3(m) {
  const o = { w: m.w * 3, h: m.h * 3, d: new Uint8Array(m.w * m.h * 9) };
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    const E = at(m, x, y), b = at(m, x, y - 1), d = at(m, x - 1, y), f = at(m, x + 1, y), h = at(m, x, y + 1), a = at(m, x - 1, y - 1), c = at(m, x + 1, y - 1), g = at(m, x - 1, y + 1), k = at(m, x + 1, y + 1);
    const r = [E, E, E, E, E, E, E, E, E];
    if (b !== h && d !== f) {
      r[0] = d === b ? d : E; r[1] = (d === b && E !== c) || (b === f && E !== a) ? b : E; r[2] = b === f ? f : E;
      r[3] = (d === b && E !== g) || (d === h && E !== a) ? d : E; r[5] = (b === f && E !== k) || (h === f && E !== c) ? f : E;
      r[6] = d === h ? d : E; r[7] = (d === h && E !== k) || (h === f && E !== g) ? h : E; r[8] = h === f ? f : E;
    }
    for (let j = 0; j < 9; j++) o.d[(y * 3 + (j / 3 | 0)) * o.w + x * 3 + j % 3] = r[j];
  }
  return o;
}
export const RAMPS = {
  gold: ['#fffbe0', '#ffef9a', '#ffd84a', '#ffb52a', '#f08a1c', '#c25a12', '#ffcf50', '#ffe98a'],
  sky: ['#ffffff', '#d4fbff', '#8deef4', '#4cc4ee', '#2a86dc', '#1c50b0', '#5ab8f0', '#b4f2ff'],
  red: ['#fff0c8', '#ffd070', '#ff9a3c', '#ff5a2a', '#e82a2a', '#b01030', '#ff7a3a', '#ffc060'],
  green: ['#fbffd8', '#e2fb8a', '#a8ec4c', '#62cc3c', '#2f9e3c', '#1c6e3a', '#7ad84a', '#d0f880'],
  cream: ['#ffffff', '#fff8e0', '#fff3cf', '#f4e0b0', '#e6c888', '#cfa868', '#f0d8a0', '#fff0c8'],
  steel: ['#e8eefa', '#c4cee4', '#9fb0cf', '#8494b8', '#66738f', '#4c5874', '#8494b8', '#c4cee4'],
};
const cache = new Map();
/** Canvas of arcade lettering. up = smoothing factor (1, 2, 3, 4, 6). */
export function bigCanvas(str, { ramp = 'gold', up = 1, edge = PAL.ink, rim = null, depth = 1, gap = 1 } = {}) {
  str = clean(str).toUpperCase();
  const key = [str, ramp, up, edge, rim, depth, gap].join('|');
  if (cache.has(key)) return copy(cache.get(key));
  let w = 0; for (const ch of str) w += (BIG[ch] || BIG['?']).w + gap;
  let m = { w: Math.max(1, w - gap), h: 10, d: null }; m.d = new Uint8Array(m.w * 10);
  let x = 0;
  for (const ch of str) { const g = BIG[ch] || BIG['?']; for (let r = 0; r < 10; r++) for (let b = 0; b < g.w; b++) if (g.rows[r] >> (g.w - 1 - b) & 1) m.d[r * m.w + x + b] = 1; x += g.w + gap; }
  if (up === 2) m = scale2(m); else if (up === 3) m = scale3(m); else if (up === 4) m = scale2(scale2(m)); else if (up === 6) m = scale3(scale2(m));
  const e = Math.max(1, up >> 1), rm = rim ? e : 0, pad = e + rm, dp = depth * Math.max(1, up >> 1);
  const c = mk(m.w + pad * 2 + dp, m.h + pad * 2 + dp), g = c.getContext('2d'), R = RAMPS[ramp] || RAMPS.gold;
  const blob = (col, r, ox, oy) => { g.fillStyle = col; for (let y = 0; y < m.h; y++) for (let xx = 0; xx < m.w; xx++) if (m.d[y * m.w + xx]) g.fillRect(xx + pad - r + ox, y + pad - r + oy, r * 2 + 1, r * 2 + 1); };
  for (let i = dp; i > 0; i--) blob(edge, pad, i, i);
  if (rim) blob(rim, pad, 0, 0);
  blob(edge, e, 0, 0);
  // light rolls down to a dark "horizon" at 62% and bounces back, like chrome under a sunset
  const col = (y) => { const f = y / (m.h - 1); return f < 0.68 ? R[Math.min(5, (f / 0.68) * 6 | 0)] : R[f < 0.86 ? 6 : 7]; };
  for (let y = 0; y < m.h; y++) for (let xx = 0; xx < m.w; xx++) if (m.d[y * m.w + xx]) {
    g.fillStyle = up > 1 && (!at(m, xx, y - 1) || !at(m, xx - 1, y)) ? R[0] : col(y); g.fillRect(xx + pad, y + pad, 1, 1);
  }
  if (cache.size > 160) cache.clear();
  cache.set(key, c); return copy(c);
}
function copy(c) { const o = mk(c.width, c.height); o.getContext('2d').drawImage(c, 0, 0); return o; }
/** Give an art-resolution canvas its CSS size. 1em = 10 art pixels everywhere in the UI. */
export function art(c, k = 1) { c.classList.add('px'); c.style.width = `calc(var(--k, ${k}) * ${c.width / 10}em)`; c.style.height = `calc(var(--k, ${k}) * ${c.height / 10}em)`; return c; }

function wordCanvas(word, color, bold) {
  const sh = color in SHADE ? null : PAL.ink, w = measure(word, false, bold) + (bold ? 1 : 0) + (sh ? 1 : 0), c = mk(w, sh ? 10 : 9), g = c.getContext('2d');
  stamp(g, word, 0, 0, color, { bold, shadow: sh }); return c;
}
/**
 * Text element. opts: { color, bold, big (ramp name), up, rim, center, one (single line), cls }
 * el.set(str, color?) re-renders only when something changed.
 */
export function text(str, opts = {}) {
  const el = document.createElement('span'); let last = null, col = opts.color || opts.big || 'cream';
  el.className = 'tx' + (opts.center ? ' c' : '') + (opts.one || opts.big ? ' one' : '') + (opts.cls ? ' ' + opts.cls : '');
  el.setAttribute('role', 'img');
  el.set = (s, color) => {
    s = clean(s); const c = color || col, key = s + '\u0001' + c; if (key === last) return el; last = key; col = c;
    el.textContent = ''; el.setAttribute('aria-label', s);
    if (opts.big) el.append(art(bigCanvas(s, { ramp: RAMPS[c] ? c : opts.big, up: opts.up, rim: opts.rim, depth: opts.depth }), 1));
    else for (const w of opts.one ? [s] : s.split(/\s+/)) if (w) el.append(art(wordCanvas(w, c, opts.bold)));
    return el;
  };
  return el.set(str);
}
