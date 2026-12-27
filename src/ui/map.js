// Pixel chart of the lake, contoured straight from the same math the 3D lake uses.
import { LAKE, groundY, SPOTS } from '../sim/lake.js';
import { h, text, art, btn, ic } from './kit.js';
import { Px } from './art.js';
import { mk, stamp, PAL } from './font.js';

const BANDS = [[2, '#a8ecdc'], [5, '#7cd4e4'], [9, '#54b0e0'], [14, '#3a8ad0'], [20, '#2a66b4'], [27, '#1e4892'], [99, '#16326e']];
const cache = {};
/** The proportions of a lake's chart, width over height. */
export const chartRatio = ({ chart: B }) => (B.x1 - B.x0) / (B.z1 - B.z0);
export function chart(W, H, lake = LAKE) {
  const { groundY, STRUCTURES, chart: B } = lake, key = `${lake.id}${W}x${H}`; if (cache[key]) return cache[key];
  const p = new Px(W, H), im = p.g.createImageData(W, H), band = new Int8Array(W * H), rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const water = BANDS.map((b) => rgb(b[1])), land = ['#f0dc98', '#8cc058', '#6aa848', '#4e8c40', '#3c7438'].map(rgb), line = rgb('#e8fbff'), ink = rgb('#2a2010');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const g = groundY(B.x0 + ((x + 0.5) / W) * (B.x1 - B.x0), B.z0 + ((y + 0.5) / H) * (B.z1 - B.z0));
    band[y * W + x] = g < 0 ? BANDS.findIndex((b) => -g < b[0]) : -1 - (g < 0.55 ? 0 : g + ((x + y) & 1) * 1.6 < 3 ? 1 : g + ((x + y) & 1) * 2 < 9 ? 2 : g + ((x + y) & 1) * 4 < 24 ? 3 : 4);
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, b = band[i], r = x < W - 1 ? band[i + 1] : b, d = y < H - 1 ? band[i + W] : b; let c = b >= 0 ? water[b] : land[-1 - b];
    if ((b >= 0) !== (r >= 0) || (b >= 0) !== (d >= 0)) c = ink; else if (b >= 0 && (r !== b || d !== b)) c = b < 3 ? line : water[Math.max(0, b - 2)];
    im.data.set([c[0], c[1], c[2], 255], i * 4);
  }
  p.g.putImageData(im, 0, 0);
  const X = (x) => Math.round(((x - B.x0) / (B.x1 - B.x0)) * W), Y = (z) => Math.round(((z - B.z0) / (B.z1 - B.z0)) * H), s = W > 260 ? 1 : 0;
  for (let i = 0; i < W * H / 90; i++) { const x = (i * 97) % W, y = (i * 61 + (i >> 3) * 13) % H, q = band[y * W + x], up = band[Math.max(0, y - 4) * W + x]; if (q < -2 && up < 0) p.r(x, y - 1, 1, 2, '#5a3a1c').r(x - 1, y - 3, 3, 2, '#2c5c30').r(x, y - 4, 1, 1, '#4a8a40'); }
  for (const o of STRUCTURES) {
    const x = X(o.x), y = Y(o.z);
    if (o.type === 'dock') p.line(x, y, x - Math.sin(o.rot) * (4 + s * 3), y - Math.cos(o.rot) * (4 + s * 3), '#5a2c14', 2); else if (o.type === 'pads') p.r(x - 1, y, 3, 2, '#2f9e3c').r(x, y - 1, 1, 1, '#ff9ac0'); else if (o.type === 'grass') p.r(x, y - 1, 1, 3, '#1f7a3c').r(x + 1, y, 1, 1, '#6fe04c');
    else if (o.type === 'stump') p.r(x, y, 2, 2, '#5a3418'); else if (o.type === 'timber') p.r(x, y - 2, 1, 4, '#3a1c10').r(x - 1, y - 1, 3, 1, '#3a1c10'); else if (o.type === 'rock') p.r(x, y, 2, 1, '#c4cee4').r(x, y + 1, 2, 1, '#4c5874'); else if (o.type === 'laydown') p.line(x - 2, y - 1, x + 2, y + 1, '#5a3418');
    else if (o.type === 'brush') p.d(x - 1, y - 1, '#ffd24a').d(x + 1, y - 1, '#ffd24a').d(x, y, '#ffd24a').d(x - 1, y + 1, '#ffd24a').d(x + 1, y + 1, '#ffd24a'); else p.r(x, y, 1, 1, '#fff3cf');
  }
  if (W > 200) compass(p, W); return (cache[key] = Object.assign(p.c, { X, Y }));
}
// legend swatches reuse the same marks as the chart
const MARKS = [['Dock', (p) => p.r(1, 3, 9, 2, '#5a2c14')], ['Lily pads', (p) => p.r(1, 4, 4, 2, '#2f9e3c').r(6, 3, 4, 2, '#2f9e3c').r(3, 3, 1, 1, '#ff9ac0')], ['Grass', (p) => p.r(2, 2, 1, 5, '#1f7a3c').r(5, 1, 1, 6, '#6fe04c').r(8, 2, 1, 5, '#1f7a3c')], ['Stumps', (p) => p.r(2, 3, 3, 3, '#5a3418').r(7, 4, 2, 2, '#5a3418')], ['Timber', (p) => p.r(3, 0, 1, 7, '#3a1c10').r(1, 2, 5, 1, '#3a1c10').r(8, 2, 1, 5, '#3a1c10')], ['Rock', (p) => p.r(1, 4, 4, 2, '#c4cee4').r(1, 6, 4, 1, '#4c5874').r(6, 2, 4, 2, '#c4cee4').r(6, 4, 4, 1, '#4c5874')], ['Laydown', (p) => p.line(1, 1, 9, 6, '#5a3418').line(5, 3, 8, 1, '#5a3418')], ['Brush', (p) => p.line(3, 1, 7, 5, '#ffd24a').line(7, 1, 3, 5, '#ffd24a')]];
function compass(p, W) {
  const cx = W - 14, cy = 17; p.ell(cx, cy, 10, 10, '#ecd6a0').ell(cx, cy, 8.4, 8.4, '#2a2010').ell(cx, cy, 7.4, 7.4, '#fff3cf'); p.poly([[cx - 2, cy], [cx + 0.6, cy - 7], [cx + 3, cy]], '#e0342b').poly([[cx - 2, cy], [cx + 0.6, cy + 8], [cx + 3, cy]], '#2a56b4'); stamp(p.g, 'N', cx - 1, cy + 9, PAL.cream, { bold: true, shadow: PAL.ink });
}

export function map(ctx, data, keep) {
  const S = keep || { sel: null }, can = data.canTravel !== false, seen = new Set(data.visited || []), boat = data.boat || LAKE.SPAWN;
  // pick the largest chart that fits, keeping the lake's proportions
  const ar = chartRatio(LAKE), side = ctx.mode !== 'port', W = Math.floor(side ? Math.min(ctx.aw - (ctx.mode === 'desk' ? 202 : 152), (ctx.ah - (ctx.mode === 'desk' ? 68 : 22)) * ar) : ctx.aw - 24), H = Math.round(W / ar);
  const src = chart(W, H), c = mk(W, H); c.getContext('2d').drawImage(src, 0, 0);
  const near = [...SPOTS].sort((a, b) => Math.hypot(a.x - boat.x, a.z - boat.z) - Math.hypot(b.x - boat.x, b.z - boat.z))[0]; if (!S.sel) S.sel = near.id;
  const go = (id) => ctx.emit('fasttravel', { spotId: id });
  // keyboard and pad: focusing a pin already showed its card, so OK runs there. Touch and mouse: first tap reads, second tap goes.
  const pick = (id, e) => { if (S.sel === id && (S.armed || e.detail === 0)) return can && go(id); S.sel = id; S.armed = true; paint(); };
  const pins = SPOTS.map((s, i) => h('button.pin' + (seen.has(s.id) ? '.seen' : ''), { type: 'button', label: `${s.name}. ${s.hint}`, onclick: (e) => pick(s.id, e), onfocus: () => { if (S.sel !== s.id) { S.sel = s.id; S.armed = false; paint(); } }, style: { left: `${(src.X(s.x) / W) * 100}%`, top: `${(src.Y(s.z) / H) * 100}%` } }, h('i.dot', text(String(i + 1), { one: true, color: seen.has(s.id) ? 'brown' : 'white', bold: true })), W > 330 && h('span.lab', text(s.name, { one: true, color: 'cream' }))));
  // the boat, drawn at 16 headings
  const bt = new Px(15, 15), a = -Math.round((boat.heading / (Math.PI * 2)) * 16) / 16 * Math.PI * 2 + Math.PI, R = (x, y) => [7.5 + x * Math.cos(a) - y * Math.sin(a), 7.5 + x * Math.sin(a) + y * Math.cos(a)];
  bt.poly([R(0, -6.5), R(3.4, 0), R(3, 5.5), R(-3, 5.5), R(-3.4, 0)], '#e0342b').poly([R(0, -3.5), R(1.6, 0), R(1.4, 3.6), R(-1.4, 3.6), R(-1.6, 0)], '#fff'); bt.outline(PAL.ink);
  const me = h('div.me', { label: 'Your boat', style: { left: `${(src.X(boat.x) / W) * 100}%`, top: `${(src.Y(boat.z) / H) * 100}%` } }, art(bt.c));
  const card = h('div.mcard'), goB = btn(can ? 'RUN THERE' : 'REEL IN FIRST', () => can && go(S.sel), { off: !can, cls: 'go' }), tag = { dock: 'DOCKS', pads: 'LILY PADS', stumps: 'STUMPS', timber: 'TIMBER', rock: 'ROCK', grass: 'GRASS', laydown: 'LAYDOWNS', open: 'OPEN WATER' };
  function paint() {
    pins.forEach((p, i) => { const on = SPOTS[i].id === S.sel; p.classList.toggle('on', on); p.setAttribute('aria-pressed', on); });
    const s = SPOTS.find((q) => q.id === S.sel); card.textContent = '';
    card.append(h('div.row.sb', text(s.name, { bold: true, color: 'redDk' }), seen.has(s.id) && ic('check')), text((tag[s.cover] || '') + (groundY(s.x, s.z) < -1 ? `, ${Math.round(-groundY(s.x, s.z))} FT DEEP` : ''), { color: 'greenDk', bold: true }), text(s.hint, { color: 'brown' }));
  }
  paint();
  const key = h('div.key', BANDS.slice(0, 7).map(([d, col], i) => h('span.row', h('i', { style: { background: col } }), text(i === 6 ? '27+' : String(d), { one: true, color: 'dim' }))), text('FT', { one: true, color: 'dim' }));
  const leg = h('div.leg', MARKS.map(([n, f]) => { const p = new Px(11, 8); p.r(0, 0, 11, 8, '#54b0e0'); f(p); return h('span.row', art(p.c), text(n, { one: true })); }));
  const el = h('div.panel.map', h('div.hd', text(LAKE.name.toUpperCase(), { big: 'gold', cls: 'hdt' }), btn('CLOSE', () => ctx.emit('close'), { cls: 'x' })), h('div.mbody', h('div.chart', art(c), me, pins), h('div.mside', card, goB, leg, key)));
  return { el, state: S, first: () => pins[SPOTS.findIndex((s) => s.id === S.sel)], back: () => ctx.emit('close') };
}
