// Pixel art made from code: raster helper, fish, lures, Hank, icons, frames and tiles. All at art resolution.
import { mk } from './font.js';

export class Px {
  constructor(w, h, c) { this.c = c || mk(w, h); this.w = w; this.h = h; this.g = this.c.getContext('2d'); }
  clear() { this.g.clearRect(0, 0, this.w, this.h); return this; }
  r(x, y, w, h, c) { this.g.fillStyle = c; this.g.fillRect(x | 0, y | 0, w | 0, h | 0); return this; }
  d(x, y, c) { return this.r(Math.round(x), Math.round(y), 1, 1, c); }
  ell(cx, cy, rx, ry, c, test) {
    this.g.fillStyle = c;
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++)
      if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1 && (!test || test(x, y))) this.g.fillRect(x, y, 1, 1);
    return this;
  }
  poly(p, c, test) {
    this.g.fillStyle = c; const ys = p.map((q) => q[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) {
      const xs = [], yy = y + 0.5;
      for (let i = 0; i < p.length; i++) { const [ax, ay] = p[i], [bx, by] = p[(i + 1) % p.length]; if ((ay <= yy) !== (by <= yy)) xs.push(ax + ((yy - ay) / (by - ay)) * (bx - ax)); }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x < Math.round(xs[i + 1]); x++) if (!test || test(x, y)) this.g.fillRect(x, y, 1, 1);
    }
    return this;
  }
  line(x0, y0, x1, y1, c, w = 1) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); this.g.fillStyle = c;
    for (let i = 0; i <= n; i++) this.g.fillRect(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), w, w);
    return this;
  }
  /** one-pixel outline around everything drawn so far */
  outline(col) {
    const { w, h, g } = this, s = g.getImageData(0, 0, w, h).data, on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && s[(y * w + x) * 4 + 3] > 0;
    g.fillStyle = col;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) g.fillRect(x, y, 1, 1);
    return this;
  }
}
const lerpKeys = (k, t) => { for (let i = 1; i < k.length; i++) if (t <= k[i][0]) { const [a, va] = k[i - 1], [b, vb] = k[i]; let u = (t - a) / (b - a); u = u * u * (3 - 2 * u); return va + (vb - va) * u; } return k[k.length - 1][1]; };
const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5; return n - Math.floor(n); };

// deep = body height / length. c = [back, upper side, side, belly, mark, fin]. mark(t,v) -> 0..1
const FISH = {
  largemouth: { deep: 0.3, c: ['#2f4a22', '#5a7a2c', '#a8b04c', '#f2ecc8', '#22301a', '#6d7a38'], mark: (t, v, x, y) => Math.abs(v - 0.02) < 0.11 + 0.08 * Math.sin(t * 46) && t > 0.2 || (v < -0.45 && hash(x >> 1, y >> 1) > 0.72), jaw: 0.24 },
  smallmouth: { deep: 0.3, c: ['#4a3418', '#7a5626', '#b08a3e', '#ece0b4', '#38240e', '#8a6428'], mark: (t, v, x) => v < 0.5 && Math.sin(t * 62) > 0.45 && t > 0.24, jaw: 0.17 },
  spotted: { deep: 0.27, c: ['#2c4a34', '#527a48', '#a6b870', '#f6f2de', '#1e3024', '#6c8244'], mark: (t, v, x, y) => (Math.abs(v) < 0.14 && Math.sin(t * 58) > -0.35 && t > 0.2) || (v > 0.25 && v < 0.8 && y % 3 === 0 && x % 3 === 0 && t > 0.3), jaw: 0.17 },
  whitebass: { deep: 0.34, c: ['#46566a', '#8ea4b4', '#d8e2e6', '#ffffff', '#38465a', '#8a9cae'], mark: (t, v, x, y) => t > 0.24 && [-0.6, -0.32, -0.04, 0.24].some((q) => Math.abs(v - q) < 0.07), jaw: 0.12 },
  bluegill: { deep: 0.52, c: ['#26405a', '#3e6a74', '#6f8f52', '#f09a34', '#1c3046', '#3e5a5c'], mark: (t, v) => v < 0.45 && Math.sin(t * 40) > 0.55 && t > 0.3, jaw: 0.08, ear: '#0a0d1c' },
  redear: { deep: 0.49, c: ['#4a5a2a', '#7c8a3c', '#bcb45c', '#f6e48c', '#465022', '#7c8440'], mark: (t, v, x, y) => t > 0.3 && v < 0.6 && hash(x >> 1, y >> 1) > 0.78, jaw: 0.08, ear: '#f03a28' },
  blackcrappie: { deep: 0.43, c: ['#24344a', '#5c7488', '#c2d2d4', '#f6faf4', '#121c2c', '#4c6074'], mark: (t, v, x, y) => t > 0.2 && v < 0.75 && hash(x >> 1, (y >> 1) + 7) > 0.56, jaw: 0.14, sail: 1 },
  whitecrappie: { deep: 0.4, c: ['#4e6058', '#8ea494', '#dce6d6', '#ffffff', '#3a4c48', '#7c9084'], mark: (t, v, x, y) => t > 0.24 && v < 0.35 && Math.sin(t * 52) > 0.35 && hash(x, y >> 1) > 0.2, jaw: 0.14, sail: 1 },
  muskellunge: { deep: 0.17, c: ['#3c4a2c', '#71804a', '#b4b57c', '#f4f0dc', '#4a3a1e', '#a2643a'], mark: (t, v, x) => t > 0.26 && v < 0.6 && x % 4 === 0, jaw: 0.16, back: 1 },
  northernpike: { deep: 0.18, c: ['#233a1c', '#3f6428', '#64883a', '#f4f0d0', '#e4e08c', '#b06a34'], mark: (t, v, x, y) => t > 0.26 && Math.abs(v) < 0.7 && y % 3 === 0 && (x + (y % 2) * 3) % 6 < 3, jaw: 0.16, back: 1 },
  walleye: { deep: 0.22, c: ['#3a3c1c', '#6e6628', '#c4a440', '#fffbe8', '#443e18', '#a08c48'], mark: (t, v, x, y) => t > 0.24 && v < 0 && (Math.sin(t * 62) > 0.6 || hash(x, y) > 0.86), jaw: 0.16 },
  channelcat: { deep: 0.24, c: ['#2c3844', '#566874', '#93a0a0', '#f4f2e8', '#1e262e', '#5e6a72'], mark: (t, v, x, y) => t > 0.24 && v < 0.4 && hash(x >> 1, y >> 1) > 0.88, jaw: 0.1, whisk: 1 },
  sturgeon: { deep: 0.17, c: ['#3a3a34', '#5c5a4c', '#8a8468', '#f0e8d0', '#d8ceaa', '#6a6656'], mark: (t, v, x) => t > 0.22 && (Math.abs(v + 0.05) < 0.14 || v < -0.8) && x % 4 < 2, jaw: 0.07, whisk: 1, back: 1 },
  yellowperch: { deep: 0.28, c: ['#38481c', '#8c8a2c', '#e8c040', '#fff6d8', '#2c3a16', '#e08a28'], mark: (t, v) => t > 0.26 && v < 0.45 && Math.sin(t * 68) > 0.35, jaw: 0.13 },
  rockbass: { deep: 0.4, c: ['#3a3a1c', '#6a6630', '#a89850', '#f0e8bc', '#2c2410', '#86783c'], mark: (t, v, x, y) => t > 0.26 && v < 0.75 && y % 3 === 0 && x % 3 === 0, jaw: 0.15 },
};
const TOP = [[0, 0.16], [0.1, 0.52], [0.24, 0.82], [0.42, 1], [0.62, 0.82], [0.8, 0.42], [0.92, 0.27], [1, 0.3]];
const BOT = [[0, 0.24], [0.08, 0.54], [0.24, 0.82], [0.44, 1], [0.62, 0.86], [0.78, 0.44], [0.92, 0.26], [1, 0.3]];
/** Side-on fish facing left. sil = flat silhouette colour. bend = upward arc in px. */
export function drawFish(id, W = 72, { sil, bend = 0, open = 0, deep } = {}) {
  const f = deep ? { ...FISH[id], deep } : FISH[id] || FISH.largemouth, L = W * 0.78, hh = (W * f.deep) / 2, H = Math.ceil(hh * 2 + W * 0.24 + Math.abs(bend)), p = new Px(W, H), x0 = W * 0.02, cy = Math.round(hh + W * 0.13 + Math.max(0, bend) * 0.35);
  const c = sil ? [sil, sil, sil, sil, sil, sil] : f.c, g = p.g, by = (x) => Math.round(-bend * (0.5 - ((x - W / 2) / (W / 2)) ** 2)), k = W / 72;
  const P = (t, v) => { const x = x0 + t * L; return [x, cy + by(x) + (v < 0 ? v * lerpKeys(TOP, t) : v * lerpKeys(BOT, t)) * hh]; };
  const fin = (pts, col) => p.poly(pts.map(([t, v]) => { const x = x0 + t * L; return [x, cy + by(x) + v * hh]; }), col);
  const s = f.sail ? 1.25 : 1, dk = sil || f.c[4];
  // fins behind the body
  if (f.sail || f.deep > 0.4) fin([[0.32, -0.8], [0.4, -1.42 * s], [0.6, -1.45 * s], [0.8, -1.05 * s], [0.84, -0.3]], c[5]);
  else if (f.back) fin([[0.66, -0.7], [0.72, -1.7], [0.84, -1.4], [0.88, -0.3]], c[5]);
  else { fin([[0.36, -0.9], [0.42, -1.45], [0.54, -1.32], [0.6, -0.7]], c[5]); fin([[0.58, -0.7], [0.64, -1.42], [0.76, -1.2], [0.82, -0.3]], c[5]); }
  fin(f.sail ? [[0.5, 0.8], [0.6, 1.5], [0.78, 1.25], [0.84, 0.3]] : f.back ? [[0.7, 0.7], [0.76, 1.6], [0.86, 1.2], [0.89, 0.3]] : [[0.62, 0.7], [0.7, 1.4], [0.8, 1.05], [0.83, 0.3]], c[5]);
  fin([[0.36, 0.85], [0.42, 1.42], [0.5, 1.2], [0.5, 0.85]], c[5]);
  const tx = x0 + L, ty = cy + by(tx), tw = W * 0.19, th = W * 0.15;
  p.poly([[tx - 3 * k, ty - hh * 0.28], [tx + tw * 0.5, ty - th * 0.85], [tx + tw, ty - th], [tx + tw * 0.68, ty], [tx + tw, ty + th], [tx + tw * 0.5, ty + th * 0.85], [tx - 3 * k, ty + hh * 0.28]], c[5]);
  if (!sil) for (let i = -2; i <= 2; i++) p.line(tx + 1, ty + i * hh * 0.1, tx + tw * 0.75, ty + i * th * 0.32, dk);
  if (!sil && !f.back) for (let t = 0.4; t < 0.8; t += 0.055) { const a = P(t, -1), top = f.deep > 0.4 ? 1.36 * s : 1.3; p.line(a[0], a[1], a[0] + 1.5 * k, cy + by(a[0]) - top * hh * (t > 0.7 ? 0.85 : 1), dk); }
  // body
  for (let x = Math.floor(x0); x < x0 + L; x++) {
    const t = (x - x0) / L, up = lerpKeys(TOP, t) * hh, dn = lerpKeys(BOT, t) * hh, o = cy + by(x);
    for (let y = Math.round(o - up); y <= Math.round(o + dn); y++) {
      const v = y < o ? (y - o) / (up || 1) : (y - o) / (dn || 1), dz = (x + y) & 1 ? 0.07 : -0.07;
      let q = v + dz < -0.55 ? c[0] : v + dz < -0.12 ? c[1] : v + dz < 0.45 ? c[2] : c[3];
      if (!sil && t > 0.2 && v < 0.8 && f.mark(t, v, x, y)) q = c[4];
      if (!sil && t > 0.92 && (t > 0.98 || hash(x, y) < (t - 0.92) * 16)) q = c[5];
      g.fillStyle = q; g.fillRect(x, y, 1, 1);
    }
  }
  if (f.whisk) for (const [a, b, q] of [[0.05, 0.3, 0.17], [0.03, 0.5, 0.1]]) { const m = P(a, b); p.line(m[0], m[1], m[0] + q * L * 0.5, m[1] + q * L * 0.42, sil || c[0]); }
  if (sil) return p.c;
  // head: gill plate, jaw, eye, pectoral
  const gx = x0 + L * 0.27;
  for (let a = -1.15; a <= 1.15; a += 0.04) p.d(gx + Math.cos(a) * hh * 0.28, cy + by(gx) + Math.sin(a) * hh * 0.72, c[4]);
  if (f.ear) p.ell(gx + hh * 0.3, cy + by(gx) - hh * 0.06, 2.6 * k, 2.4 * k, f.ear), f.ear !== '#0a0d1c' && p.d(gx + hh * 0.3 - 1, cy + by(gx) - hh * 0.06, '#0a0d1c');
  const jx = x0 + L * f.jaw, m = P(0.01, 0.2), j = [jx, cy + by(jx) + hh * (f.jaw > 0.2 ? 0.36 : 0.22)];
  p.line(m[0], m[1], j[0], j[1], c[4]);
  if (open) p.poly([[m[0], m[1] - 2 * k], j, [m[0] + 1, m[1] + 5 * k]], '#c84a4a');
  const ex = x0 + L * (f.deep > 0.4 ? 0.12 : 0.135), ey = cy + by(ex) - hh * 0.2, er = f.sail || f.deep > 0.4 ? 2.6 : 2.1;
  p.ell(ex, ey, er * k + 0.4, er * k + 0.4, '#f4d060').ell(ex, ey, er * k * 0.62, er * k * 0.62, '#0a0d1c'); p.d(ex - 1, ey - 1, '#fff');
  p.poly([[gx + hh * 0.32, cy + by(gx) + hh * 0.18], [gx + hh * 0.36 + 9 * k, cy + by(gx) + hh * 0.12], [gx + hh * 0.36 + 8 * k, cy + by(gx) + hh * 0.52], [gx + hh * 0.4, cy + by(gx) + hh * 0.42]], c[5]);
  p.line(gx + hh * 0.4, cy + by(gx) + hh * 0.3, gx + hh * 0.36 + 7 * k, cy + by(gx) + hh * 0.3, dk);
  return p.outline('#0a0d1c').c;
}

/** Fallback lure icons, 44x26, facing left. h = [main, back/accent, light] */
export function drawLure(id, h) {
  const p = new Px(44, 26), [a, b, l] = h, K = '#0a0d1c', M = '#d8dee8', G = '#7c879c';
  const hook = (x, y) => { p.line(x, y, x, y + 3, G); p.line(x - 2, y + 5, x + 2, y + 5, G); p.d(x - 3, y + 4, G); p.d(x + 3, y + 4, G); p.d(x - 3, y + 3, M); p.d(x + 3, y + 3, M); };
  const J = (x, y) => { p.line(x, y, x + 9, y, G); p.line(x + 9, y, x + 11, y - 2, G); p.line(x + 11, y - 2, x + 9, y - 5, G); p.d(x + 8, y - 4, M); };
  const eye = (x, y, r = 2) => { p.ell(x, y, r, r, '#ffe04a'); p.r(x - 1, y - 1, 2, 2, K); };
  const body = (cx, cy, rx, ry) => { p.ell(cx, cy, rx, ry, a); p.ell(cx, cy, rx, ry, b, (x, y) => y < cy - ry * 0.35 || (y < cy && (x + y) % 2 === 0 && y < cy - ry * 0.1)); p.ell(cx, cy, rx, ry, l, (x, y) => y > cy + ry * 0.4); };
  const skirt = (x, y, n = 6, len = 12) => { for (let i = 0; i < n; i++) { const v = (i - (n - 1) / 2) * 1.7; p.line(x, y + v * 0.4, x + len - Math.abs(v) * 0.5, y + v, i % 3 === 0 ? b : i % 3 === 1 ? a : l); } };
  switch (id) {
    case 'popper': body(22, 12, 11, 5); p.r(10, 7, 3, 10, b).r(10, 9, 1, 6, '#e04838'); eye(16, 10); hook(19, 17); hook(32, 15); skirt(33, 12, 4, 8); break;
    case 'walker': body(22, 11, 17, 4); eye(10, 10); hook(13, 15); hook(24, 15); hook(35, 14); break;
    case 'frog': p.ell(18, 12, 11, 7, a).ell(18, 12, 11, 7, b, (x, y) => y < 10 && (x * 3 + y) % 5 < 3).ell(18, 12, 11, 7, l, (x, y) => y > 15); eye(11, 7, 3); p.line(28, 11, 39, 6, a, 2).line(28, 14, 40, 19, b, 2).line(36, 8, 42, 9, l).line(37, 17, 43, 15, l); break;
    case 'toad': p.ell(15, 12, 10, 5.5, a).ell(15, 12, 10, 5.5, b, (x, y) => y < 9 || (x * 5 + y * 3) % 11 < 2).ell(15, 12, 10, 5.5, l, (x, y) => y > 15); eye(9, 8, 1.8); p.line(9, 16, 6, 20, a, 2).line(24, 10, 35, 7, a, 2).line(24, 14, 35, 17, a, 2).poly([[34, 8], [38, 1], [43, 3], [40, 9]], b).poly([[34, 16], [38, 23], [43, 21], [40, 15]], b); break;
    case 'bucktail': p.line(2, 12, 18, 12, G); p.ell(9, 6, 6, 4.5, '#ffe37a').ell(8, 5, 3, 1.5, '#fff'); p.ell(15, 18, 6, 4.5, '#ffe37a').ell(14, 17, 3, 1.5, '#fff'); p.ell(17, 12, 2.5, 2.5, '#e8382c'); skirt(18, 12, 9, 25); hook(27, 15); break;
    case 'urchin': for (let i = 0; i < 22; i++) { const t = i * 0.2856, r = i % 2 ? 12 : 10; p.line(21, 13, 21 + Math.cos(t) * r * 1.15, 13 + Math.sin(t) * r, i % 3 === 0 ? l : i % 3 === 1 ? a : b); } p.ell(21, 13, 5.5, 5.5, a).ell(21, 12, 5, 4, b, (x, y) => (x + y) % 3 === 0); p.d(19, 11, l); break;
    case 'cutbait': p.line(1, 5, 14, 10, G); p.ell(7, 7, 4, 3, G).d(6, 6, M); p.poly([[14, 5], [35, 6], [38, 13], [35, 20], [14, 20]], '#c9d4d8').poly([[14, 5], [35, 6], [36, 10], [14, 10]], b); p.ell(14, 12.5, 4, 7.5, '#e87a6a').ell(14, 12.5, 2.4, 5, '#f4a898').ell(14, 11, 1.2, 1.2, '#fff4e0'); p.line(24, 20, 28, 24, G).line(28, 24, 32, 21, M); break;
    case 'spinner': p.line(4, 13, 17, 4, G).line(17, 4, 33, 4, G).line(4, 13, 14, 19, G); p.ell(27, 6, 5, 3, '#ffe37a').ell(27, 5, 4, 1.5, '#fff'); p.ell(37, 6, 6, 4, '#e8eef6').ell(37, 5, 4, 1.5, '#fff'); p.ell(16, 19, 4, 3, a); eye(15, 18, 1.6); skirt(19, 19, 7, 17); break;
    case 'squarebill': body(23, 11, 10, 6.5); p.poly([[14, 12], [5, 15], [6, 20], [15, 16]], '#cfe8f4').line(6, 17, 13, 14, '#7cb0c8'); eye(17, 9); hook(21, 17); hook(32, 14); break;
    case 'deepcrank': body(26, 9, 11, 6); p.poly([[18, 11], [3, 17], [2, 23], [7, 24], [19, 14]], '#cfe8f4').line(5, 20, 17, 12, '#7cb0c8'); eye(20, 8); hook(25, 15); hook(36, 12); break;
    case 'lipless': p.poly([[7, 13], [16, 4], [28, 5], [38, 12], [28, 18], [15, 19]], a).poly([[8, 12], [16, 4], [28, 5], [37, 11], [26, 9]], b).poly([[9, 14], [28, 16], [26, 18], [15, 19]], l); eye(14, 11); hook(18, 18); hook(35, 13); break;
    case 'jerkbait': body(25, 11, 17, 3.6); p.poly([[10, 12], [3, 16], [5, 18], [12, 14]], '#cfe8f4'); eye(12, 10, 1.8); hook(16, 14); hook(26, 14); hook(37, 13); break;
    case 'swimbait': p.ell(16, 12, 13, 7.5, a).poly([[26, 6], [38, 11], [38, 14], [26, 18]], a).poly([[36, 12], [43, 5], [41, 12], [43, 20]], b); p.ell(16, 12, 13, 7.5, b, (x, y) => y < 8 || (y < 13 && x % 5 < 2)).ell(16, 12, 13, 7.5, l, (x, y) => y > 16); p.poly([[10, 5], [16, 0], [26, 6]], b).line(25, 6, 25, 18, K).line(32, 9, 32, 16, K); eye(8, 10, 2); hook(17, 18); break;
    case 'worm': for (let i = 0; i < 33; i++) { const y = 13 + Math.sin(i * 0.28) * 4 * Math.min(1, i / 12), w = i < 24 ? 3 : 2; p.r(9 + i, y, 1, w, i % 4 === 0 ? b : a); if (i % 3 === 0) p.d(9 + i, y, l); } p.poly([[2, 14], [9, 11], [9, 17]], G).d(6, 13, M); p.line(16, 17, 20, 21, G).line(20, 21, 24, 19, G).line(24, 19, 24, 15, M); break;
    case 'jig': J(14, 10); p.ell(11, 12, 6, 4.5, b).ell(10, 11, 3, 1.6, a); eye(10, 12, 1.6); skirt(16, 13, 9, 17); p.poly([[30, 13], [42, 8], [39, 13], [42, 18]], a); break;
    case 'dropshot': p.line(8, 1, 8, 19, G); p.ell(8, 21, 3.4, 3.4, G).d(7, 20, M); p.line(8, 9, 14, 9, G).line(14, 9, 14, 6, M); for (let i = 0; i < 27; i++) p.r(12 + i, 8 + Math.sin(i * 0.3) * 1.5, 1, i < 15 ? 3 : 2, i % 5 === 0 ? b : i > 20 ? l : a); break;
    case 'tube': J(16, 9); p.ell(11, 11, 4, 4, '#f0564a').d(10, 9, '#fff'); eye(10, 11, 1.4); p.r(14, 8, 13, 7, a).r(14, 8, 13, 2, b).r(14, 13, 13, 2, l); for (let i = 0; i < 5; i++) p.line(27, 8 + i * 1.6, 38, 5 + i * 3, i % 2 ? b : a); break;
    case 'beetle': p.line(5, 14, 14, 4, G).line(14, 4, 26, 5, G); p.ell(31, 6, 5, 3, '#ffe37a').ell(30, 5, 3, 1, '#fff'); p.line(5, 14, 11, 17, G).ell(12, 17, 3, 3, b); p.ell(20, 17, 7, 4, a).r(15, 16, 11, 1, b).r(17, 14, 6, 1, l); p.poly([[26, 17], [35, 13], [33, 17], [35, 21]], a); break;
    case 'cricket': case 'minnow': p.line(9, 0, 9, 3, G).ell(9, 8, 5, 5, '#f8f4e6').ell(9, 8, 5, 5, '#e8382c', (x, y) => y < 8); p.r(6, 5, 2, 1, '#ffb0a0').line(9, 13, 9, 17, G).line(9, 17, 21, 17, G);
      if (id === 'cricket') { p.ell(28, 17, 6, 3, '#8a5a28').ell(22, 17, 3, 2.6, '#5c3816').line(30, 15, 36, 9, '#8a5a28').line(36, 9, 40, 18, '#8a5a28').line(26, 19, 24, 23, '#5c3816').line(29, 19, 30, 23, '#5c3816').line(20, 15, 16, 10, '#c89048').line(22, 14, 21, 9, '#c89048').r(26, 15, 6, 1, '#c89048'); }
      else { p.ell(29, 17, 9, 3.4, '#c9d4d8').ell(29, 17, 9, 3.4, '#5d7a86', (x, y) => y < 16).poly([[36, 17], [43, 13], [41, 17], [43, 21]], '#5d7a86'); eye(23, 16, 1.5); } break;
    default: body(22, 12, 12, 5);
  }
  return p.outline(K).c;
}

/** Hank, the dockside director. 72x72. blink / talk toggle the animated parts. */
export function drawHank(c, { blink = 0, talk = 0 } = {}) {
  const p = new Px(72, 72, c), K = '#1a0e10', S = ['#ffcf98', '#eda668', '#c97a42', '#96502c', '#6a3420'], H = ['#fff0a8', '#f2cf62', '#cf9a34', '#94621e', '#5c3812'];
  p.clear();
  // backdrop: dawn over the ramp
  ['#28407c', '#3f64a0', '#6f92b8', '#c89a8c', '#f0b060', '#ffd880'].forEach((q, i) => { p.r(0, i * 8, 72, 8, q); if (i) for (let x = 0; x < 72; x += 2) p.d(x, i * 8 - 1, q); });
  p.poly([[0, 42], [12, 34], [24, 38], [40, 33], [56, 37], [72, 31], [72, 48], [0, 48]], '#2c4a50'); p.r(0, 46, 72, 26, '#1f5a8c'); for (let i = 0; i < 22; i++) p.r((i * 29) % 70, 47 + ((i * 7) % 24), 5, 1, i % 3 ? '#3a86b8' : '#ffd880');
  // vest and shirt
  p.poly([[4, 72], [10, 60], [25, 54], [47, 54], [62, 60], [68, 72]], '#b03a28').poly([[4, 72], [10, 60], [22, 56], [28, 72]], '#7a7040').poly([[68, 72], [62, 60], [50, 56], [44, 72]], '#7a7040').poly([[8, 72], [12, 62], [20, 58], [16, 72]], '#978c54');
  for (let y = 58; y < 72; y += 4) p.r(27, y, 18, 1, '#7c2018'); p.r(35, 60, 2, 12, '#7c2018').r(52, 64, 9, 1, '#4c4424').r(52, 65, 9, 7, '#8c8248').r(12, 66, 8, 1, '#4c4424');
  p.poly([[25, 55], [36, 63], [32, 66], [23, 57]], '#d8563c').poly([[47, 55], [36, 63], [40, 66], [49, 57]], '#d8563c');
  // neck, ears, face
  p.r(27, 46, 18, 13, S[3]).poly([[28, 55], [44, 55], [36, 62]], S[2]);
  p.ell(18, 35, 3.6, 5.4, S[2]).ell(54, 35, 3.6, 5.4, S[3]).ell(18, 35, 1.6, 3, S[3]);
  p.ell(36, 35, 17, 20, S[1]).ell(36, 35, 17, 20, S[2], (x, y) => x > 45 + ((x + y) & 1) * 2 || y > 49).ell(36, 35, 17, 20, S[3], (x, y) => x > 49 + ((x + y) & 1) * 2);
  p.ell(27, 38, 6, 4.5, S[0]).ell(27, 39, 4, 2.4, '#f58f62').ell(46, 39, 3.8, 2.4, '#dc7248');
  // hair, stubble, chin
  p.r(18, 26, 3, 7, '#c4c8cc').r(51, 26, 3, 7, '#8c9098'); for (let i = 0; i < 40; i++) p.d(24 + (i * 7) % 25, 48 + ((i * 5) % 7), S[3]);
  // brows, squint, crow's feet
  p.poly([[22, 29], [32, 28], [33, 31], [22, 32]], '#dfe2e2').poly([[39, 28], [50, 29], [50, 32], [39, 31]], '#c0c4c8');
  if (blink) p.r(24, 34, 8, 1, S[4]).r(40, 34, 8, 1, S[4]); else p.r(24, 33, 8, 3, '#fffbe8').r(40, 33, 8, 3, '#f0e6cc').r(27, 33, 3, 3, '#2a6a9c').r(43, 33, 3, 3, '#2a6a9c').r(28, 34, 1, 1, K).r(44, 34, 1, 1, K).r(24, 32, 8, 1, S[4]).r(40, 32, 8, 1, S[4]).r(24, 36, 8, 1, S[3]).r(40, 36, 8, 1, S[3]);
  p.line(20, 34, 22, 35, S[3]).line(20, 37, 22, 36, S[3]).line(50, 35, 52, 34, S[4]).line(50, 36, 52, 37, S[4]);
  // nose
  p.r(34, 32, 4, 8, S[1]).r(34, 32, 1, 8, S[0]).ell(36, 41, 5, 3.6, '#f0915c').ell(34.5, 40, 2, 1.6, '#ffc090').r(33, 43, 2, 1, S[4]).r(38, 43, 2, 1, S[4]);
  // moustache like a push broom
  if (talk) p.ell(36, 51.5, 6, 3.6, '#5c1a1c').r(32, 50, 8, 1, '#fff4dc'); else p.r(31, 51, 10, 1, S[4]);
  p.poly([[35, 43], [27, 44], [20, 50], [19, 54], [23, 53], [29, 51], [36, 49]], '#e8eaea').poly([[37, 43], [45, 44], [52, 50], [53, 54], [49, 53], [43, 51], [36, 49]], '#c6cbd0');
  for (let i = 0; i < 6; i++) { p.line(33 - i * 2, 45 + i * 0.6, 31 - i * 2, 49 + i * 0.6, '#aeb4ba'); p.line(39 + i * 2, 45 + i * 0.6, 41 + i * 2, 49 + i * 0.6, '#8c939c'); }
  // straw hat
  p.ell(36, 24, 33, 7, H[3]).ell(36, 22, 33, 6.4, H[1]).ell(36, 22, 33, 6.4, H[2], (x, y) => (x + y * 2) % 5 === 0 || x > 56).ell(36, 20.5, 27, 3.4, H[0], (x, y) => (x + y) % 3);
  p.poly([[17, 21], [20, 6], [27, 2], [35, 5], [44, 2], [52, 6], [55, 21]], H[1]).poly([[45, 21], [47, 3], [52, 6], [55, 21]], H[2]);
  for (let y = 4; y < 17; y += 2) for (let x = 21; x < 49; x += 4) p.r(x + (y % 4 ? 2 : 0), y, 2, 1, x > 42 ? H[3] : H[0]);
  p.poly([[17, 21], [18, 15], [54, 15], [55, 21]], '#8c2a22').r(18, 16, 36, 1, '#c84a34'); p.r(46, 12, 2, 8, '#ffe04a').line(48, 13, 51, 17, '#d8dee8').line(44, 18, 48, 20, '#6fe04c');
  p.r(6, 27, 60, 1, S[4]); for (let x = 20; x < 53; x++) if (x % 2) p.d(x, 28, S[3]);
  return p.c;
}

// ---- small icons as rows of palette digits
const IP = { 1: '#0a0d1c', 2: '#fff3cf', 3: '#ffd24a', 4: '#e09a28', 5: '#7c4a14', 6: '#6fe6ea', 7: '#2a86dc', 8: '#ff5040', 9: '#6fe04c', a: '#9fb0cf', b: '#66738f', c: '#1f6a30', d: '#ffffff', e: '#8c1420', f: '#3a6aa8' };
const I = {
  star: '.....1.....|....131....|....131....|11113331111|13333333331|.133333331.|..1333331..|..1333331..|.133313331.|.13311.1331|.111...111.',
  starOff: '.....1.....|....1b1....|....1b1....|1111bbb1111|1bbbbbbbbb1|.1bbbbbbb1.|..1bbbbb1..|..1bbbbb1..|.1bbb1bbb1.|.1bb11.1bb1|.111...111.',
  clear: '.....3.....|.3...3...3.|..3.....3..|....333....|...33d33...|33.3dd33.33|...33333...|....333....|..3.....3..|.3...3...3.|.....3.....',
  partly: '...3...3...|.3..333....|...33d33.3.|...3d333...|....ddd3...|..ddddddd..|.ddddddddd.|dddddddddda|addddddddaa|.aaaaaaaaa.|...........',
  overcast: '...........|....aaa....|..aaaaaaa..|.aaaaaaaaab|aaaaaaaaabb|abbbbbbbbbb|..bbbbbbb..|...ddd.....|.ddddddddd.|addddddddaa|.aaaaaaaaa.',
  rain: '....aaa....|..aaaaaaa..|.aaaaaaaaa.|aaaaaaaaaab|bbbbbbbbbbb|...........|.6..6..6...|.6..6..6..6|6..6..6..6.|6..6..6..6.|...........',
  temp: '....11.....|...1dd1....|...1d21....|...1d81....|...1d81....|...1d81....|...1881....|..188881...|..182881...|..188881...|...1111....',
  water: '...........|...6.......|..666......|.66d66...6.|6666666.666|66666666666|77777777777|7f7777f777f|fff77fffff7|fffffffffff|...........',
  wind: '......11...|.....1221..|......1.21.|1111111121.|222222221..|.1111111111|..266666666|...11111116|111111..1.6|22222211.61|.11112..11.',
  tackle: '....1111....|...14..41...|.1111111111.|143333333341|144444444441|111113311111|155551155551|154444444451|155555555551|154444444451|155555555551|.1111111111.',
map: '1111......1111|1221111111f61|12222f11f6661|12282f61f6661|1888266116661|1228266116cc1|1222c66116cc1|122cc661f6cc1|12ccc661f6661|1111166166111|....11111....',
  pause: '............|.1111..1111.|.1331..1331.|.1331..1331.|.1331..1331.|.1331..1331.|.1331..1331.|.1431..1431.|.1441..1441.|.1441..1441.|.1111..1111.|............',
  fish: '...........1111....|.......111133331..1|.....11433333331.11|...114333333331131.|..13333333333333331|.13133333333333331.|1333333333333333331|.1333333333333333.1|..11444444444411131|....111444411...111|.......1111.......1',
  lock: '...1111...|..1aaaa1..|.1a1111a1.|.1a1..1a1.|1111111111|1333333331|1334114331|1334114331|1444444441|1111111111',
  bolt: '....11.|...131.|..1331.|.13331.|1333311|1133331|..1331.|..131..|.131...|.11....',
  keys: '1111111111111|1222122212221|12a212a212a21|1111111111111|1222222222221|12aaaaaaaaa21|1111111111111',
  hand: '...11.....|..1221....|..1221....|..122111..|1.1222221.|12122222221|122222222221|.12222222221|..1222222221|...12222221.|...1111111..',
  hook: '...11..|..1aa1.|...11..|...1a1.|...1a1.|...1a1.|1..1a1.|a1.1a1.|1a11a1.|.1aa1..|..11...',
  check: '........11|.......191|......1991|11...1991.|191.1991..|1991991...|.19991....|..191.....|...1......',
};
const icache = {};
export function icon(name) {
  const rows = (I[name] || I.star).split('|'), w = Math.max(...rows.map((r) => r.length));
  if (!icache[name]) { const p = new Px(w, rows.length); rows.forEach((r, y) => [...r].forEach((q, x) => IP[q] && p.r(x, y, 1, 1, IP[q]))); icache[name] = p.c; }
  const c = mk(w, rows.length); c.getContext('2d').drawImage(icache[name], 0, 0); return c;
}
/** Chunky arrow. dir: 'left' | 'right' | 'down' | 'up' */
export function arrow(dir, col = ['#fff3cf', '#ffd24a', '#e05a1c']) {
  const p = new Px(46, 38), pts = [[2, 19], [21, 2], [21, 12], [43, 12], [43, 26], [21, 26], [21, 36]];
  p.poly(pts, col[1]).poly(pts, col[0], (x, y) => y < 14).poly(pts, col[2], (x, y) => y > 22 + ((x + y) & 1));
  p.outline('#0a0d1c').outline('#0a0d1c'); const o = dir === 'down' || dir === 'up' ? mk(38, 46) : mk(46, 38), g = o.getContext('2d'); g.imageSmoothingEnabled = false;
  g.translate(o.width / 2, o.height / 2); g.rotate({ left: 0, up: Math.PI / 2, right: Math.PI, down: -Math.PI / 2 }[dir]); g.drawImage(p.c, -23, -19); return o;
}

// ---- frames (border-image, pre-enlarged 4x so no engine can blur them) and tiles
const big4 = (c) => { const o = mk(c.width * 4, c.height * 4), g = o.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(c, 0, 0, o.width, o.height); return `url(${o.toDataURL()})`; };
/** 24x24 frame from a list of ring colours [topLeft, bottomRight]. fill = centre colour. */
function frame(rings, fill, corner) {
  const p = new Px(24, 24); rings.forEach(([a, b], i) => { const n = 24 - i * 2; p.r(i, i, n, n, b); p.r(i, i, n - 1, 1, a).r(i, i, 1, n - 1, a); });
  const n = rings.length; if (fill) p.r(n, n, 24 - n * 2, 24 - n * 2, fill); else p.g.clearRect(n, n, 24 - n * 2, 24 - n * 2);
  if (corner) for (const [x, y] of [[0, 0], [16, 0], [0, 16], [16, 16]]) corner(p, x, y);
  return p.c;
}
export function installSkin(el) {
  const K = '#0a0d1c', set = (k, v) => el.style.setProperty(k, v);
  const wood = frame([[K, K], ['#d08a4a', '#5a2c14'], ['#a5622e', '#6b3a1c'], ['#a5622e', '#6b3a1c'], ['#84481f', '#6b3a1c'], ['#4a2410', '#b87238'], [K, K]], null, (p, x, y) => {
    p.r(x, y, 8, 8, K).r(x + 1, y + 1, 6, 6, '#e09a28').r(x + 1, y + 1, 5, 1, '#fff0a0').r(x + 1, y + 1, 1, 5, '#fff0a0').r(x + 2, y + 6, 5, 1, '#7c4a14').r(x + 6, y + 2, 1, 5, '#7c4a14').r(x + 3, y + 3, 2, 2, '#7c4a14').d(x + 3, y + 3, '#fff0a0');
  });
  set('--f-wood', big4(wood));
  set('--f-brass', big4(frame([[K, K], ['#fff0a0', '#a5661c'], ['#e09a28', '#7c4a14'], [K, K]], null)));
  set('--f-steel', big4(frame([[K, K], ['#c4cee4', '#4c5874'], ['#66738f', '#333e58'], [K, K]], null)));
  set('--f-in', big4(frame([['#050814', '#5a76ac'], [K, K]], null)));
  set('--f-btn', big4(frame([[K, K], ['#ffe9a0', '#8a4f16'], ['#f0b040', '#b06a1c']], '#d98f28')));
  set('--f-btnhi', big4(frame([[K, K], ['#ffffff', '#c06a18'], ['#fff0a0', '#e89a28']], '#ffcf48')));
  set('--f-btnoff', big4(frame([[K, K], ['#7a88a8', '#2c3650'], ['#56637f', '#38435e']], '#46526e')));
  set('--f-cell', big4(frame([[K, K], ['#0a1430', '#4a6ab0'], ['#12224c', '#1e3670']], '#17295a')));
  set('--f-cellhi', big4(frame([[K, K], ['#fff6c0', '#ffd24a'], ['#ffd24a', '#e09a28']], '#2f58b0')));
  set('--f-paper', big4(frame([[K, K], ['#fff8e0', '#a8844c'], ['#f0dca8', '#c8a468']], '#ecd6a0')));
  const w = new Px(48, 32); // plank grain
  w.r(0, 0, 48, 32, '#7a4322'); for (let y = 0; y < 32; y++) for (let x = 0; x < 48; x++) { const n = Math.sin(y * 1.9 + Math.sin(x * 0.131 + (y >> 4) * 2) * 1.6) + hash(x >> 3, y) * 0.7; if (n > 1.05) w.d(x, y, '#8c5029'); else if (n < -0.75) w.d(x, y, '#66361a'); }
  for (const y of [0, 16]) w.r(0, y, 48, 1, '#9c5c30').r(0, y + 15, 48, 1, '#3a1c10'); w.r(20, 1, 1, 14, '#3a1c10').r(42, 17, 1, 14, '#3a1c10');
  set('--t-wood', big4(w.c));
  const n = new Px(8, 8); n.r(0, 0, 8, 8, '#13224c'); for (let i = 0; i < 8; i++) n.d(i, i, '#172a5c').d((i + 4) % 8, i, '#101d42'); set('--t-navy', big4(n.c));
  const d = new Px(4, 4); for (const [x, y] of [[0, 0], [2, 0], [1, 1], [3, 1], [0, 2], [2, 2], [1, 3], [3, 3]]) d.d(x, y, '#0a0d1c'); set('--t-dither', big4(d.c));
  const e = new Px(4, 4); e.d(0, 0, K).d(2, 2, K); set('--t-dither2', big4(e.c));
  const s = new Px(8, 32), g = ['', '', K]; for (let y = 0; y < 32; y++) for (let x = 0; x < 8; x++) { const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5][(y % 4) * 4 + (x % 4)] / 16; if (y / 32 > B4) s.d(x, y, g[2]); } set('--t-fade', big4(s.c));
}
