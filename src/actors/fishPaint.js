// Paints each species as a side-view illustration. The fish mesh is planar-mapped with it, so what is drawn here is what you see.
// Texture is 1024x1024: rows 0..703 = fish (nose at the left), rows 704..1023 = atlas cells for paired fins, eye, mouth, gills.
import { makeRng } from '../core/rng.js';
import { canvas, canvasTexture, curve, mix, rgba } from './geo.js';

export const TEX = 1024, CY = 352;
export const CELL = { pec: [8, 712, 300, 300], pel: [316, 712, 300, 300], eye: [632, 712, 184, 184], mouth: [832, 712, 184, 120], gill: [832, 844, 184, 88], web: [832, 944, 184, 70] };
export const uvFish = (s, y) => [s, 1 - (CY - y * TEX) / TEX];
export const uvCell = (name, u, v) => { const [x, y, w, h] = CELL[name]; return [(x + 3 + u * (w - 6)) / TEX, 1 - (y + 3 + (1 - v) * (h - 6)) / TEX]; };
const X = (s) => s * TEX, Y = (y) => CY - y * TEX;

export function mouthLine(sp, s) { // height of the lip line; meets the lateral centre behind the hinge
  const { tip, hinge } = sp.mouth; const t = Math.min(1, s / hinge[0]);
  if (s <= hinge[0]) return tip + (hinge[1] - tip) * (t * 0.75 + t * t * 0.25);
  const k = Math.min(1, (s - hinge[0]) / 0.14); return hinge[1] * (1 - k * k * (3 - 2 * k));
}
export function gillEdge(sp, y) { // s position of the opercle's trailing edge at height y
  const g = sp.gill, d = y > g.y ? (y - g.y) / (g.top - g.y) : (g.y - y) / (g.y - g.bot);
  let s = g.s - 0.062 * Math.abs(d) ** 1.9;
  if (g.ear) { const e = (y - g.y) / 0.021; if (Math.abs(e) < 1) s += g.ear * Math.sqrt(1 - e * e); }
  return s;
}

function path(ctx, pts, close = true) { ctx.beginPath(); pts.forEach(([s, y], i) => (i ? ctx.lineTo(X(s), Y(y)) : ctx.moveTo(X(s), Y(y)))); if (close) ctx.closePath(); }
function blob(ctx, r, s, y, rs, ry, wob = 0.3, n = 9) { // hand-cut irregular spot
  ctx.beginPath();
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, k = 1 - wob * r(); ctx.lineTo(X(s + Math.cos(a) * rs * k), Y(y + Math.sin(a) * ry * k)); }
  ctx.closePath(); ctx.fill();
}

export function paintFish(id, sp, finGeo) {
  const c = canvas(TEX, TEX), ctx = c.getContext('2d'), prof = curve(sp.body), r = makeRng(7 + id.length * 31 + id.charCodeAt(0));
  const top = (s) => prof(s)[0], bot = (s) => prof(s)[1];
  ctx.fillStyle = sp.fin; ctx.fillRect(0, 0, TEX, TEX);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';

  // ---- median fins + tail: membrane shaded base->tip, then rays
  for (const f of finGeo) {
    const e = f.rays, up = f.up;
    path(ctx, [...e.map((q) => q.b), ...e.slice().reverse().map((q) => q.t)]);
    ctx.save(); ctx.lineWidth = 10; ctx.strokeStyle = sp.fin; ctx.stroke(); ctx.clip();
    const hMax = 0.18;
    const g = f.tail ? ctx.createLinearGradient(X(0.83), 0, X(1), 0) : ctx.createLinearGradient(0, Y(up > 0 ? 0.09 : -0.09), 0, Y(up > 0 ? 0.09 + hMax : -0.09 - hMax));
    const st = FIN_STYLE[id] || {};
    const cols = (f.tail ? st.tail : up > 0 ? st.top : st.bot) || [mix(sp.fin, '#000000', 0.15), sp.fin, mix(sp.fin, '#ffffff', 0.12)];
    if (f.tail) { g.addColorStop(0, sp.flank); cols.forEach((k, i) => g.addColorStop(0.3 + (i / (cols.length - 1)) * 0.7, k)); } else cols.forEach((k, i) => g.addColorStop(i / (cols.length - 1), k));
    ctx.fillStyle = g; ctx.fillRect(0, 0, TEX, 704);
    e.forEach((q) => {
      ctx.strokeStyle = rgba(sp.finRay, f.spiny ? 0.95 : 0.75); ctx.lineWidth = f.spiny ? 5 : 3.2; path(ctx, [q.b, q.t], false); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,230,0.28)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X(q.b[0]) + 4, Y(q.b[1])); ctx.lineTo(X(q.t[0]) + 4, Y(q.t[1])); ctx.stroke();
    });
    if (st.spots) { // crappie fins: pale windows in a dark net
      const m0 = e.filter((q) => !q.web); m0.forEach((q, i) => { if (!i) return; const p = m0[i - 1];
        for (let k = 0; k < 7; k++) { const t = 0.12 + k * 0.14, m = 0.5; const s = (q.b[0] + (q.t[0] - q.b[0]) * t) * m + (p.b[0] + (p.t[0] - p.b[0]) * t) * m, y = (q.b[1] + (q.t[1] - q.b[1]) * t) * m + (p.b[1] + (p.t[1] - p.b[1]) * t) * m;
          ctx.fillStyle = (k + i) % 2 ? st.spots[0] : st.spots[1]; blob(ctx, r, s, y, 0.0075, 0.0075, 0.35); } });
    }
    if (st.flecks && !f.spiny) for (let i = 0; i < 46; i++) { const q = e[Math.floor(r() * e.length)], t = 0.15 + r() * 0.8; ctx.fillStyle = st.flecks; blob(ctx, r, q.b[0] + (q.t[0] - q.b[0]) * t, q.b[1] + (q.t[1] - q.b[1]) * t, 0.0065, 0.0055, 0.4, 7); }
    if (st.whiteTip && up <= 0) { ctx.fillStyle = '#fffdf0'; const q = f.tail ? e[0].t : e[1].t; blob(ctx, r, q[0] - 0.005, q[1] + 0.008, 0.026, 0.02, 0.15, 12); } // the walleye's calling card
    if (st.tip) { ctx.strokeStyle = st.tip; ctx.lineWidth = 9; path(ctx, e.map((q) => q.t), false); ctx.stroke(); }
    if (st.blotch && up > 0 && !f.spiny && !f.tail) { ctx.fillStyle = st.blotch; const q = e[e.length - 4]; blob(ctx, r, q.b[0] + (q.t[0] - q.b[0]) * 0.42, q.b[1] + (q.t[1] - q.b[1]) * 0.42, 0.03, 0.032, 0.15, 12); }
    ctx.restore();
  }

  // ---- body: column-wise countershading that follows the outline
  ctx.save();
  const N = 90, up = [], dn = [];
  for (let i = 0; i <= N; i++) { const s = (i / N) * 0.86; up.push([s, top(s) + 0.004]); dn.push([s, bot(s) - 0.004]); }
  path(ctx, [[-0.02, up[0][1]], ...up, ...dn.reverse(), [-0.02, dn[dn.length - 1][1]]]); ctx.closePath(); { const q = top(0.85), w = -bot(0.85); ctx.moveTo(X(0.855), Y(q)); ctx.quadraticCurveTo(X(0.905), Y(0), X(0.855), Y(-w)); ctx.lineTo(X(0.8), Y(0)); ctx.closePath(); } ctx.clip();
  for (let px = 0; px < 0.9 * TEX; px += 2) {
    const s = px / TEX, g = ctx.createLinearGradient(0, Y(top(s) + 0.004), 0, Y(bot(s) - 0.004)), q = sp.shade || [0, 0.2, 0.46, 0.7, 0.9];
    const fade = Math.max(0, Math.min(1, (s - 0.62) / 0.26)), low = mix(sp.low, sp.flank, fade * 0.7), bel = mix(sp.belly, sp.flank, fade * 0.8);
    [sp.back, sp.up, sp.flank, low, bel].forEach((k, i) => g.addColorStop(q[i], k)); g.addColorStop(1, bel);
    ctx.fillStyle = g; ctx.fillRect(px, 0, 3, 704);
  }
  // scales, staggered, only behind the head
  const sc = sp.scale;
  if (!sp.smooth) for (let row = 0, y = -0.22; y < 0.24; y += sc * 0.82, row++) for (let s = sp.gill.s - 0.05 + (row % 2) * sc * 0.5; s < 0.88; s += sc) {
    if (s < gillEdge(sp, Math.max(sp.gill.bot, Math.min(sp.gill.top, y)))) continue;
    ctx.beginPath(); ctx.arc(X(s), Y(y), sc * TEX * 0.55, -1.25, 1.25); ctx.strokeStyle = 'rgba(10,20,10,0.20)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.arc(X(s) - 3, Y(y), sc * TEX * 0.42, -0.9, 0.5); ctx.strokeStyle = 'rgba(255,255,230,0.17)'; ctx.stroke();
  }
  // lateral line follows the back
  ctx.strokeStyle = 'rgba(15,25,15,0.35)'; ctx.lineWidth = 2.5; ctx.beginPath();
  const lat = (s) => { const t = Math.min(1, (s - 0.25) / 0.5); return top(s) * (0.46 * (1 - t) + 0.06); };
  for (let s = sp.gill.s; s < 0.86; s += 0.01) ctx.lineTo(X(s), Y(lat(s))); ctx.stroke();

  const env = { ctx, r, top, bot, lat, sp, blob: (...a) => blob(ctx, r, ...a) };
  ctx.save(); MARK[id](env); ctx.restore();
  head(env, id);
  ctx.restore();

  cells(ctx, sp, id, r);
  return canvasTexture(c);
}

const FIN_STYLE = {
  largemouth: { tail: ['#7d8f3a', '#95a04a', '#5c6a2c'] },
  smallmouth: { tail: ['#b0842e', '#c89a3c', '#4a3210'], tip: 'rgba(60,38,10,0.8)' },
  spotted: { tail: ['#8f9c54', '#c08a4c', '#7e8c4a'] },
  whitebass: { top: ['#a8b6c0', '#8795a0', '#66747f'], bot: ['#e8eef0', '#c2ccd2', '#8fa0aa'], tail: ['#9fb0ba', '#7f909c', '#51616e'] },
  bluegill: { top: ['#3c5040', '#5d7048', '#7f8a4c'], bot: ['#6f7a46', '#7d6f8a', '#584a72'], tail: ['#6a7648', '#828a50', '#5a6248'], blotch: 'rgba(12,16,22,0.88)' },
  redear: { top: ['#7a7a2e', '#9c9440', '#b5a850'], bot: ['#c0ac4a', '#d8c05c', '#b0a048'], tail: ['#9a923c', '#b4a44a', '#8c8438'] },
  blackcrappie: { top: ['#5c6c62', '#4c5a54', '#3c4844'], bot: ['#74857a', '#54645c', '#3c4844'], tail: ['#64746a', '#505e58', '#3e4a46'], spots: ['rgba(226,236,214,0.92)', 'rgba(16,22,20,0.8)'] },
  whitecrappie: { top: ['#a8b2a0', '#98a496', '#87948a'], bot: ['#dfe4cf', '#c6cdba', '#a7b2a4'], tail: ['#b8c0ac', '#a2ae9e', '#8a978c'], spots: ['rgba(248,250,236,0.8)', 'rgba(74,88,80,0.55)'] },
  muskellunge: { top: ['#8c8a54', '#a4683c', '#8c4426'], bot: ['#c4a878', '#b06a40', '#8c4426'], tail: ['#a89a60', '#b0683c', '#8a3c22'], flecks: 'rgba(56,34,20,0.7)' },
  northernpike: { top: ['#7c8438', '#c07a34', '#9c4c20'], bot: ['#c4a050', '#d0803a', '#a85024'], tail: ['#7c8a3c', '#c8803a', '#9a4820'], flecks: 'rgba(34,30,14,0.75)' },
  walleye: { top: ['#a08c44', '#b8a45c', '#8c7a3c'], bot: ['#e4d49c', '#d8c484', '#fffbe8'], tail: ['#a8903c', '#b8a45c', '#7c6c34'], whiteTip: true },
  channelcat: { top: ['#586670', '#4c5962', '#38434c'], bot: ['#8c979a', '#66747c', '#444f58'], tail: ['#74828a', '#56646e', '#2e3840'] },
  sturgeon: { top: ['#6a6656', '#5c5848', '#4a473a'], bot: ['#a09878', '#7c765e', '#56523f'], tail: ['#807a62', '#625e4c', '#4a473a'] },
  yellowperch: { top: ['#8c8a34', '#a8963c', '#6c6026'], bot: ['#ff9a28', '#f47418', '#e05a10'], tail: ['#b0983c', '#b88c34', '#8c6824'], pel: '#f47418' },
  rockbass: { top: ['#6c6434', '#847842', '#544a24'], bot: ['#a0904e', '#7c6e3a', '#3a3218'], tail: ['#8c7e42', '#7c6e3a', '#544a24'], flecks: 'rgba(40,32,14,0.6)' },
};

const MARK = {
  largemouth({ ctx, r, blob, top }) {
    for (let i = 0; i < 90; i++) { const s = 0.2 + r() * 0.62; ctx.fillStyle = 'rgba(22,44,14,0.45)'; blob(s, top(s) * (0.35 + r() * 0.6), 0.006 + r() * 0.008, 0.004 + r() * 0.006); }
    ctx.fillStyle = 'rgba(16,30,12,0.93)'; // the ragged black stripe
    for (let s = 0.27; s < 0.85; s += 0.0125) { const big = Math.sin(s * 62) * 0.5 + 0.5; blob(s, 0.008 - (s - 0.3) * 0.012 + (r() - 0.5) * 0.008, 0.013, 0.011 + big * 0.014 * (1.1 - s * 0.6) + r() * 0.005, 0.4); }
    ctx.fillStyle = 'rgba(30,54,18,0.75)'; blob(0.2, 0.012, 0.03, 0.009); blob(0.24, 0.005, 0.026, 0.01);
    for (let i = 0; i < 60; i++) { ctx.fillStyle = 'rgba(50,70,24,0.4)'; blob(0.3 + r() * 0.5, -0.03 - r() * 0.045, 0.004, 0.004); }
  },
  smallmouth({ ctx, r, blob, top, bot }) {
    for (let i = 0; i < 9; i++) { // broken vertical tiger bars
      const s = 0.325 + i * 0.059, h = top(s) - bot(s);
      ctx.fillStyle = 'rgba(48,28,6,0.82)';
      for (let k = 0; k < 8; k++) { const t = 0.06 + k * 0.1; blob(s + (r() - 0.5) * 0.008 + (k % 2 ? 0.004 : -0.004), top(s) - h * t, 0.0125 * (1.1 - Math.abs(t - 0.4)), h * 0.066, 0.35); }
    }
    for (let i = 0; i < 260; i++) { const s = 0.27 + r() * 0.56; ctx.fillStyle = r() < 0.5 ? 'rgba(54,34,8,0.42)' : 'rgba(255,214,120,0.32)'; blob(s, bot(s) * 0.6 + r() * (top(s) - bot(s) * 0.6), 0.004 + r() * 0.004, 0.004 + r() * 0.004); }
  },
  spotted({ ctx, r, blob, top, bot }) {
    for (let i = 0; i < 26; i++) { const s = 0.3 + (i / 26) * 0.52; ctx.fillStyle = 'rgba(24,48,22,0.75)'; blob(s, top(s) * (0.5 + r() * 0.4), 0.013, 0.012, 0.4); }
    for (let i = 0; i < 12; i++) { const s = 0.305 + i * 0.0455; ctx.fillStyle = 'rgba(18,34,18,0.93)'; // separate diamonds, not a stripe
      ctx.beginPath(); const w = 0.0195, h = 0.022 * (1.15 - s * 0.55) + r() * 0.004; [[-w, 0], [-w * 0.3, h], [w * 0.35, h * 0.8], [w, 0], [w * 0.2, -h], [-w * 0.4, -h * 0.75]].forEach(([a, b]) => ctx.lineTo(X(s + a), Y(0.006 + b))); ctx.fill(); }
    ctx.fillStyle = 'rgba(32,44,30,0.92)'; // neat rows of belly spots
    for (let row = 0; row < 6; row++) for (let s = 0.29 + (row % 2) * 0.0085; s < 0.8; s += 0.017) { const y = -0.029 - row * 0.0125; if (y < bot(s) * 0.86) continue; blob(s, y, 0.0056, 0.0036, 0.25, 7); }
  },
  whitebass({ ctx, r, top, bot }) {
    for (let k = 0; k < 9; k++) { // thin pinstripes
      const f = 0.84 - k * 0.165; ctx.lineWidth = k === 3 ? 6.5 : 5; ctx.strokeStyle = 'rgba(44,56,68,0.82)';
      for (let s = 0.245; s < 0.83; s += 0.024) {
        if (f < 0 && r() < 0.3) continue; const at = (q) => (f > 0 ? top(q) : -bot(q)) * f; const j = f < 0.2 ? (r() - 0.5) * 0.004 : 0;
        ctx.beginPath(); ctx.moveTo(X(s), Y(at(s) + j)); ctx.lineTo(X(s + 0.02), Y(at(s + 0.02) + j)); ctx.stroke();
      }
    }
  },
  bluegill({ ctx, r, blob, top, bot }) {
    const g = ctx.createRadialGradient(X(0.27), Y(-0.13), 10, X(0.30), Y(-0.11), 235); // copper breast
    g.addColorStop(0, 'rgba(255,120,20,1)'); g.addColorStop(0.5, 'rgba(240,120,26,0.82)'); g.addColorStop(1, 'rgba(230,130,40,0)'); ctx.fillStyle = g; ctx.fillRect(0, 352, 700, 352);
    for (let i = 0; i < 7; i++) { const s = 0.33 + i * 0.066, h = top(s) - bot(s) * 0.45; const b = ctx.createLinearGradient(X(s - 0.022), 0, X(s + 0.022), 0);
      b.addColorStop(0, 'rgba(18,34,36,0)'); b.addColorStop(0.5, 'rgba(18,34,40,0.72)'); b.addColorStop(1, 'rgba(18,34,36,0)'); ctx.fillStyle = b; for (let k = 0; k < 12; k++) { const cut = h * TEX * (1 - k * 0.055); ctx.globalAlpha = 0.17; ctx.fillRect(X(s - 0.022), Y(top(s)) - 6, 0.044 * TEX, cut); } ctx.globalAlpha = 1; }
    for (let i = 0; i < 150; i++) { ctx.fillStyle = r() < 0.6 ? 'rgba(110,190,225,0.35)' : 'rgba(196,120,220,0.28)'; const s = 0.3 + r() * 0.5; blob(s, bot(s) * 0.6 + r() * (top(s) - bot(s) * 0.6) * 0.8, 0.005, 0.004); }
  },
  redear({ ctx, r, blob, top, bot }) {
    for (let i = 0; i < 330; i++) { const s = 0.28 + r() * 0.55, t = r(); ctx.fillStyle = t > 0.4 ? 'rgba(74,66,18,0.62)' : 'rgba(120,96,24,0.5)'; blob(s, bot(s) * 0.75 + t * (top(s) - bot(s) * 0.75), 0.0055, 0.0048); }
    for (let i = 0; i < 6; i++) { const s = 0.36 + i * 0.075; ctx.fillStyle = 'rgba(70,70,20,0.2)'; ctx.fillRect(X(s), Y(top(s)), 26, 150); }
    ctx.fillStyle = 'rgba(255,208,60,0.5)'; blob(0.27, -0.12, 0.13, 0.045, 0.1, 16);
  },
  blackcrappie({ ctx, r, blob, top, bot }) {
    for (let i = 0; i < 620; i++) { // salt and pepper: random, never bars
      const s = 0.2 + r() * 0.64, t = r(), y = bot(s) * 0.86 + t * (top(s) * 0.98 - bot(s) * 0.86), d = 0.45 + t * 0.7;
      ctx.fillStyle = `rgba(12,20,20,${0.62 + r() * 0.36})`; blob(s, y, (0.0045 + r() * 0.0075) * d, (0.004 + r() * 0.006) * d, 0.45);
    }
    for (let i = 0; i < 90; i++) { const s = 0.25 + r() * 0.5; ctx.fillStyle = 'rgba(140,225,190,0.32)'; blob(s, bot(s) * 0.4 + r() * 0.16, 0.006, 0.005); }
  },
  whitecrappie({ ctx, r, blob, top, bot }) {
    for (let i = 0; i < 9; i++) { const s = 0.27 + i * 0.066, h = top(s) - bot(s); // ghost bars made of flecks
      ctx.fillStyle = 'rgba(70,98,88,0.27)'; blob(s, top(s) - h * 0.36, 0.017, h * 0.4, 0.15, 14);
      for (let k = 0; k < 26; k++) { const t = r() ** 1.3 * 0.78; ctx.fillStyle = `rgba(48,70,64,${0.75 - t * 0.5})`; blob(s + (r() - 0.5) * 0.025, top(s) - h * t, 0.0052, 0.0046, 0.4); } }
    for (let i = 0; i < 70; i++) { const s = 0.25 + r() * 0.5; ctx.fillStyle = 'rgba(214,190,250,0.3)'; blob(s, bot(s) * 0.6 + r() * 0.16, 0.007, 0.005); }
  },
  muskellunge({ ctx, r, blob, top, bot }) { // dark bars on a light fish
    for (let i = 0; i < 22; i++) { const s = 0.27 + i * 0.026, h = top(s) - bot(s);
      for (let k = 0; k < 7; k++) { const t = 0.04 + k * 0.115; if (r() < 0.12) continue; ctx.fillStyle = `rgba(58,46,24,${0.8 - t * 0.35})`; blob(s + (r() - 0.5) * 0.007, top(s) - h * t, 0.0062 + r() * 0.002, h * 0.068, 0.35); } }
    for (let i = 0; i < 80; i++) { ctx.fillStyle = 'rgba(58,46,24,0.4)'; const s = 0.26 + r() * 0.56; blob(s, bot(s) * 0.7 + r() * 0.05, 0.004, 0.0035); }
  },
  northernpike({ ctx, r, blob, top, bot }) { // light beans on a dark fish
    for (let row = 0; row < 7; row++) for (let s = 0.275 + (row % 2) * 0.017; s < 0.83; s += 0.034) { const h = top(s) - bot(s), y = top(s) - h * (0.13 + row * 0.105); ctx.fillStyle = `rgba(240,236,158,${0.92 - row * 0.03})`; blob(s + (r() - 0.5) * 0.007, y + (r() - 0.5) * 0.004, 0.0115 + r() * 0.003, 0.0048, 0.22, 10); }
  },
  walleye({ ctx, r, blob, top, bot }) {
    for (let i = 0; i < 6; i++) { const s = 0.33 + i * 0.09; ctx.fillStyle = 'rgba(44,40,14,0.62)'; for (let k = 0; k < 4; k++) blob(s + (r() - 0.5) * 0.012, top(s) * (0.95 - k * 0.24), 0.021 - k * 0.003, top(s) * 0.17, 0.3); }
    for (let i = 0; i < 420; i++) { const s = 0.26 + r() * 0.57, t = r(); ctx.fillStyle = r() < 0.45 ? 'rgba(255,220,96,0.5)' : 'rgba(58,50,16,0.42)'; blob(s, bot(s) * 0.45 + t * (top(s) - bot(s) * 0.45), 0.0045, 0.0036); }
    ctx.fillStyle = 'rgba(20,18,10,0.85)'; blob(0.515, top(0.515) + 0.004, 0.022, 0.012);
  },
  channelcat({ ctx, r, blob, top, bot }) {
    for (let i = 0; i < 74; i++) { const s = 0.25 + r() * 0.57, k = 0.7 + r() * 0.7; ctx.fillStyle = 'rgba(22,28,34,0.82)'; blob(s, bot(s) * 0.35 + r() * (top(s) * 0.85 - bot(s) * 0.35), 0.0052 * k, 0.0047 * k, 0.2); } // pepper spots
    for (let i = 0; i < 90; i++) { const s = 0.24 + r() * 0.58; ctx.fillStyle = 'rgba(214,226,214,0.16)'; blob(s, bot(s) * 0.6 + r() * 0.12, 0.012, 0.005); }
  },
  sturgeon({ ctx, r, blob, top, bot }) {
    for (let i = 0; i < 340; i++) { const s = 0.2 + r() * 0.64; ctx.fillStyle = r() < 0.5 ? 'rgba(34,32,24,0.32)' : 'rgba(214,204,164,0.26)'; blob(s, bot(s) * 0.5 + r() * (top(s) - bot(s) * 0.5), 0.005, 0.0035); }
    for (let i = 0; i < 30; i++) { const s = 0.24 + i * 0.0195; ctx.fillStyle = 'rgba(226,216,178,0.85)'; blob(s, 0.006, 0.0068, 0.0088, 0.1, 4); }
    for (let i = 0; i < 12; i++) { const s = 0.27 + i * 0.03; ctx.fillStyle = 'rgba(206,196,158,0.8)'; blob(s, bot(s) * 0.78, 0.0075, 0.006, 0.1, 4); }
  },
  yellowperch({ ctx, r, blob, top, bot }) {
    for (let i = 0; i < 7; i++) { const s = 0.3 + i * 0.077, h = top(s) - bot(s); ctx.fillStyle = 'rgba(38,52,20,0.86)'; // seven dark saddles that taper to a point
      ctx.beginPath(); [[-0.021, 0.01], [-0.017, -0.3 * h], [-0.007, -0.62 * h], [0.001, -0.74 * h], [0.008, -0.6 * h], [0.017, -0.28 * h], [0.021, 0.01]].forEach(([a, b]) => ctx.lineTo(X(s + a + (r() - 0.5) * 0.004), Y(top(s) + b))); ctx.fill(); }
    ctx.fillStyle = 'rgba(16,20,12,0.8)'; blob(0.5, top(0.5) + 0.004, 0.02, 0.012);
  },
  rockbass({ ctx, r, blob, top, bot }) {
    for (let row = 0; row < 14; row++) for (let s = 0.28 + (row % 2) * 0.007; s < 0.83; s += 0.0145) { const y = top(s) * 0.86 - row * 0.0175; if (y < bot(s) * 0.86) continue; ctx.fillStyle = 'rgba(38,30,12,0.78)'; blob(s, y, 0.0048, 0.0042, 0.25, 7); }
    for (let i = 0; i < 5; i++) { const s = 0.36 + i * 0.1; ctx.fillStyle = 'rgba(42,36,16,0.36)'; blob(s, top(s) * 0.35, 0.03, top(s) * 0.55, 0.3, 12); }
  },
};

function head({ ctx, r, blob, sp, top, bot }, id) {
  const g = sp.gill, m = sp.mouth, ink = mix(sp.back, '#000000', 0.45), sun = id === 'bluegill' || id === 'redear';
  // smooth head plate over the scales
  const edge = []; for (let i = 0; i <= 24; i++) { const y = g.bot + (g.top - g.bot) * (i / 24); edge.push([gillEdge(sp, y), y]); }
  if (id === 'bluegill') { // powder-blue lower cheek and chin
    const q = ctx.createLinearGradient(0, Y(0.03), 0, Y(-0.09)); q.addColorStop(0, 'rgba(74,120,190,0)'); q.addColorStop(0.45, 'rgba(66,138,232,0.92)'); q.addColorStop(1, 'rgba(56,150,255,1)'); ctx.fillStyle = q;
    for (let k = 0; k < 6; k++) { ctx.globalAlpha = 0.4; const d = k * 0.006; ctx.beginPath(); ctx.moveTo(0, Y(0.01)); ctx.lineTo(X(0.13), Y(0.03)); ctx.quadraticCurveTo(X(0.236 - d), Y(0.015), X(0.228 - d), Y(-0.05)); ctx.quadraticCurveTo(X(0.2 - d), Y(-0.125), X(0.12), Y(-0.16)); ctx.lineTo(0, Y(-0.12)); ctx.closePath(); ctx.fill(); } ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(150,225,255,0.75)'; ctx.lineWidth = 4; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(X(0.04), Y(-0.018 - i * 0.014)); ctx.quadraticCurveTo(X(0.12), Y(-0.03 - i * 0.018), X(0.215), Y(0.0 - i * 0.02)); ctx.stroke(); }
  }
  if (id === 'redear') { ctx.fillStyle = 'rgba(176,110,40,0.65)'; for (let i = 0; i < 34; i++) blob(0.05 + r() * 0.17, -0.07 + r() * 0.09, 0.006, 0.005); }
  if (id === 'smallmouth') { ctx.strokeStyle = 'rgba(58,32,6,0.88)'; ctx.lineWidth = 9; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(X(0.142), Y(0.03 - i * 0.012)); ctx.quadraticCurveTo(X(0.2), Y(0.012 - i * 0.026), X(0.262 - i * 0.012), Y(0.018 - i * 0.034)); ctx.stroke(); } }
  if (id === 'largemouth' || id === 'spotted') { ctx.strokeStyle = 'rgba(28,46,18,0.8)'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(X(0.13), Y(0.03)); ctx.lineTo(X(0.265), Y(0.012)); ctx.stroke(); ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(X(0.14), Y(0.012)); ctx.lineTo(X(0.235), Y(-0.022)); ctx.stroke(); }
  if (id === 'northernpike' || id === 'muskellunge') { ctx.strokeStyle = 'rgba(24,28,12,0.8)'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(X(sp.eye.s - 0.004), Y(sp.eye.y - 0.012)); ctx.lineTo(X(sp.eye.s - 0.018), Y(-0.03)); ctx.stroke();
    ctx.fillStyle = 'rgba(240,236,170,0.55)'; for (let i = 0; i < 16; i++) blob(0.13 + r() * 0.1, -0.035 + r() * 0.05, 0.008, 0.0035); }
  if (id === 'rockbass') { ctx.strokeStyle = 'rgba(30,24,10,0.8)'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(X(0.12), Y(0.02)); ctx.lineTo(X(0.15), Y(-0.04)); ctx.stroke(); }
  if (id.endsWith('crappie')) { ctx.fillStyle = id[0] === 'b' ? 'rgba(12,20,20,0.75)' : 'rgba(60,84,76,0.45)'; for (let i = 0; i < 46; i++) blob(0.03 + r() * 0.2, -0.05 + r() * 0.13, 0.005, 0.0045); }
  // preopercle crease
  ctx.strokeStyle = rgba(ink, 0.42); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(X(g.s - 0.075), Y(g.top * 0.75)); ctx.quadraticCurveTo(X(g.s - 0.066), Y(g.bot * 0.75), X(g.s - 0.145), Y(g.bot * 0.78)); ctx.stroke();
  // shadow behind the opercle, then its edge
  path(ctx, edge.map(([s, y]) => [s + 0.008, y]), false); ctx.strokeStyle = 'rgba(10,14,10,0.4)'; ctx.lineWidth = 12; ctx.stroke();
  path(ctx, edge, false); ctx.strokeStyle = rgba(ink, 0.9); ctx.lineWidth = 5; ctx.stroke();
  path(ctx, edge.map(([s, y]) => [s - 0.007, y]), false); ctx.strokeStyle = 'rgba(255,255,235,0.35)'; ctx.lineWidth = 4; ctx.stroke();
  if (sun) { // ear flap
    const e = g.s + g.ear * 0.1; ctx.fillStyle = id === 'redear' ? '#ff2a14' : '#0c1220';
    ctx.beginPath(); ctx.ellipse(X(e), Y(g.y), g.ear * TEX * 0.98, 23, 0, 0, 7); ctx.fill();
    if (id === 'redear') { ctx.fillStyle = '#ffe9b0'; ctx.beginPath(); ctx.ellipse(X(e - 0.004), Y(g.y), g.ear * TEX * 0.76, 20, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#10120c'; ctx.beginPath(); ctx.ellipse(X(e - 0.01), Y(g.y), g.ear * TEX * 0.7, 17, 0, 0, 7); ctx.fill(); }
    else { ctx.fillStyle = '#1b2c66'; ctx.beginPath(); ctx.ellipse(X(e - 0.012), Y(g.y + 0.004), g.ear * TEX * 0.5, 9, 0, 0, 7); ctx.fill(); }
  } else { ctx.fillStyle = rgba(ink, 0.8); blob(g.s - 0.008, g.y + 0.006, 0.012, 0.012); }
  // jaw: maxilla plate, dark lip crease, pale lower lip
  const L = (s) => mouthLine(sp, s), H = m.hinge[0], lip = [], n = 14; for (let i = 0; i <= n; i++) lip.push([(i / n) * H, L((i / n) * H)]);
  const big = Math.min(1, H / 0.12);
  path(ctx, [...lip, [H + 0.006 * big, m.hinge[1] - 0.004], [H + 0.008 * big, m.hinge[1] + 0.016 * big], [H * 0.6, L(H * 0.6) + 0.018 * big], [H * 0.25, L(H * 0.25) + 0.012 * big], [0, L(0) + 0.008]]);
  ctx.fillStyle = rgba(mix(sp.flank, sp.back, 0.35), 0.9); ctx.fill(); ctx.strokeStyle = rgba(ink, 0.7); ctx.lineWidth = 3.5 * big; ctx.stroke();
  path(ctx, lip.map(([s, y]) => [s, y - 0.008 * big]), false); ctx.strokeStyle = mix(sp.belly, sp.flank, 0.15); ctx.lineWidth = 11 * big; ctx.stroke();
  path(ctx, lip, false); ctx.strokeStyle = 'rgba(20,10,8,0.95)'; ctx.lineWidth = 5; ctx.stroke();
  // nostril + eye socket
  ctx.fillStyle = rgba(ink, 0.8); blob(sp.eye.s * 0.5, sp.eye.y * 0.55 + top(sp.eye.s * 0.5) * 0.42, 0.005, 0.004);
  ctx.fillStyle = rgba(ink, 0.75); ctx.beginPath(); ctx.arc(X(sp.eye.s), Y(sp.eye.y), sp.eye.r * TEX * 1.06, 0, 7); ctx.fill();
}

function cells(ctx, sp, id, r) {
  const st = FIN_STYLE[id] || {};
  for (const [name, col, tip] of [['pec', mix(sp.fin, '#fff2c0', 0.3), mix(sp.fin, '#ffffff', 0.45)], ['pel', st.pel ? st.pel : id === 'bluegill' ? '#c8772c' : mix(sp.fin, sp.belly, 0.35), mix(sp.fin, '#ffffff', 0.35)]]) {
    const [x, y, w, h] = CELL[name]; ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    const g = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, mix(col, sp.finRay, 0.25)); g.addColorStop(1, tip); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    for (let i = 0; i <= 12; i++) { ctx.strokeStyle = rgba(sp.finRay, 0.72); ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x, y + (h * i) / 12); ctx.lineTo(x + w, y + (h * i) / 12); ctx.stroke(); }
    if (st.spots) for (let i = 0; i < 40; i++) { ctx.fillStyle = 'rgba(40,52,48,0.35)'; ctx.fillRect(x + r() * w, y + r() * h, 16, 8); }
    ctx.restore();
  }
  { const [x, y, w, h] = CELL.eye, cx = x + w / 2, cy = y + h / 2; // eye
    ctx.fillStyle = '#14120e'; ctx.fillRect(x, y, w, h);
    const g = ctx.createRadialGradient(cx, cy, 30, cx, cy, 86); g.addColorStop(0, mix(sp.iris, '#ffffff', 0.35)); g.addColorStop(0.55, sp.iris); g.addColorStop(1, mix(sp.iris, '#000000', 0.45)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 82, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(20,16,10,0.55)'; ctx.fillRect(cx - 60, cy - 86, 120, 20);
    ctx.fillStyle = '#060608'; ctx.beginPath(); ctx.ellipse(cx - 4, cy, 45, 43, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(cx - 17, cy - 19, 14, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(160,200,255,0.5)'; ctx.beginPath(); ctx.arc(cx + 18, cy + 20, 8, 0, 7); ctx.fill(); }
  { const [x, y, w, h] = CELL.mouth, g = ctx.createLinearGradient(x, 0, x + w, 0); // lips -> throat
    g.addColorStop(0, '#fff4ea'); g.addColorStop(0.3, '#ffcfc0'); g.addColorStop(0.62, '#c84a48'); g.addColorStop(1, '#2a0608'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h); }
  { const [x, y, w, h] = CELL.gill; ctx.fillStyle = '#b8101c'; ctx.fillRect(x, y, w, h); for (let i = 0; i < 22; i++) { ctx.fillStyle = i % 2 ? '#ff3a3a' : '#7c0610'; ctx.fillRect(x, y + (i * h) / 22, w, h / 26); } }
  { const [x, y, w, h] = CELL.web, g = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, '#fbe3d2'); g.addColorStop(1, '#e09a8c'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h); }
}
