// THE TACKLE BOX. Pick a slot, pick a lure, dress it, learn how to work it.
import { LURES, LURE, COLORS, COLOR, RODS, ROD, TECHNIQUES, rodMatch } from '../sim/tackle.js';
import { h, text, art, btn, segBar, clamp01, PAL } from './kit.js';
import { mk } from './font.js';
import { cadence, CADENCE } from './cadence.js';

const CATS = { TOPWATER: '#a83430', REACTION: '#b06a1c', BOTTOM: '#6b4426', FINESSE: '#6a4296', PANFISH: '#2c7a40', 'LIVE BAIT': '#24689c' };
const ORDER = { wide: ['REACTION', 'LIVE BAIT', 'TOPWATER', 'BOTTOM', 'FINESSE', 'PANFISH'], four: ['TOPWATER', 'FINESSE', 'PANFISH', 'REACTION', 'BOTTOM', 'LIVE BAIT'] };
const castFt = (rod, lure) => Math.round(ROD[rod].maxCast * rodMatch(rod, lure));
const bestRod = (lure, cur) => (rodMatch(cur, lure) >= 0.95 ? cur : [...RODS].sort((a, b) => castFt(b.id, lure) - castFt(a.id, lure))[0].id);

export function tackle(ctx, data, keep) {
  const S = keep || { slots: data.loadout.map((r) => ({ ...r })), active: data.active || 0, tab: 'work' }, four = ctx.mode !== 'desk';
  const cur = () => S.slots[S.active];
  const commit = () => ctx.emit('loadout', { loadout: S.slots.map((r) => ({ ...r })), active: S.active });

  // ---- six rods in the rack
  const slotEls = S.slots.map((r, i) => h('button.slot', { type: 'button', onclick: () => { S.active = i; commit(); refresh(); } }));
  const paintSlot = (i) => { const r = S.slots[i], e = slotEls[i], k = r.lure + r.color; if (e.k !== k) { e.k = k; e.textContent = ''; e.append(h('b.no', text(String(i + 1), { one: true, color: 'dim', bold: true })), ctx.pics.lure(r.lure, r.color)); } e.classList.toggle('on', i === S.active); e.setAttribute('aria-pressed', i === S.active); e.setAttribute('aria-label', `Rod ${i + 1}: ${LURE[r.lure].name}, ${COLOR[r.color].name}`); };

  // ---- the tray
  const order = ORDER[four ? 'four' : 'wide'], sorted = [...LURES].sort((a, b) => order.indexOf(a.cat) - order.indexOf(b.cat)), cells = {}, cols = four ? 4 : 10;
  const tray = h('div.tray', { role: 'group', 'aria-label': 'Lures', style: { gridTemplateColumns: `repeat(${cols}, 1fr)` } }, sorted.map((l, i) => {
    const first = i === 0 || sorted[i - 1].cat !== l.cat || i % cols === 0, lastOf = !sorted[i + 1] || sorted[i + 1].cat !== l.cat || i % cols === cols - 1;
    const c = (cells[l.id] = h('button.cell', { type: 'button', label: `${l.name}, ${l.cat}`, onclick: () => { const r = cur(); r.lure = l.id; r.rod = bestRod(l.id, r.rod); commit(); refresh(); } }));
    return h('div.tc' + (first ? '.f' : '') + (lastOf ? '.e' : ''), h('div.cat', first && text(l.cat, { one: true, color: 'white' })), c);
  }));
  for (const el of tray.querySelectorAll('.tc')) el.style.setProperty('--cat', CATS[sorted[[...tray.children].indexOf(el)].cat]);
  const paintCell = (l) => { const on = cur().lure === l.id, col = on ? cur().color : S.slots.find((s) => s.lure === l.id)?.color || defaultColor(l.id), c = cells[l.id], k = col; if (c.k !== k) { c.k = k; c.textContent = ''; c.append(ctx.pics.lure(l.id, col)); } c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); c.classList.toggle('used', S.slots.some((s) => s.lure === l.id)); };

  // ---- nameplate + spec card
  const name = text('', { one: true, color: 'brass', bold: true }), cat = text('', { one: true, color: 'dim' }), big = h('div.hero'), plate = h('div.np', name, cat);
  const st = {}; const stat = (k, label, colors) => { const b = segBar(40, 6, { segs: 10, colors }), v = text('', { one: true, bold: true }); st[k] = { b, v }; return h('div.stat', text(label, { one: true, color: 'dim' }), b, v); };
  const spec = h('div.pane.spec', { 'data-t': 'spec' }, ctx.mode === 'desk' && big,
    stat('depth', 'DEPTH', ['#5ab8f0', '#2a86dc']), stat('fall', 'FALL', ['#8deef4']), stat('cast', 'CAST', ['#ff5040', '#ff9a30', '#ffd24a', '#6fe04c']), stat('size', 'SIZE', ['#ffd24a', '#ff9a30']), stat('snag', 'SNAG', ['#6fe04c', '#ffd24a', '#ff9a30', '#ff5040']));
  const sayDepth = h('div.say'); spec.append(sayDepth);

  // ---- colour, rod, float
  const sw = COLORS.map((c) => { const k = mk(22, 12), g = k.getContext('2d'); c.hex.forEach((q, i) => { g.fillStyle = q; g.fillRect(0, [4, 0, 9][i], 22, [5, 4, 3][i]); }); return h('button.sw', { type: 'button', label: c.name, onclick: () => { cur().color = c.id; commit(); refresh(); } }, art(k)); });
  const colName = text('', { one: true, bold: true }), water = ['clear', 'stain', 'dark'].map((w) => ({ w, b: segBar(17, 5, { segs: 4 }) }));
  const rods = RODS.map((r) => { const v = text('', { one: true }), b = segBar(40, 4, { segs: 8 }); const e = h('button.rod', { type: 'button', label: `${r.name}, ${r.line}`, onclick: () => { cur().rod = r.id; commit(); refresh(); } }, h('span.rn', text(r.name, { one: true, bold: ctx.mode === 'land' || (ctx.mode === 'desk' && ctx.ah >= 440) })), h('span.rl', text(r.line, { one: true, color: 'dim' })), h('span.rv', v), b); return Object.assign(e, { v, b, r }); });
  const leadT = text('', { one: true, bold: true, color: 'brass' }), step = (d) => { const r = cur(); r.leader = Math.max(1, Math.min(18, (r.leader || 4) + d)); commit(); refresh(); };
  const lead = h('div.lead', text('FLOAT DEPTH', { one: true, color: 'dim' }), btn('-', () => step(-1), { aria: 'Set the float shallower' }), leadT, btn('+', () => step(1), { aria: 'Set the float deeper' }));
  const rodSay = h('div.say');
  const rigP = h('div.pane.rigp', { 'data-t': 'rig' }, h('div.row.sb.ch', text('COLOR', { one: true, color: 'dim' }), colName), h('div.sws', sw), h('div.row.sb.wat', water.map(({ w, b }) => h('span.row', text({ clear: 'CLEAR', stain: 'STAIN', dark: 'MUD' }[w], { one: true, color: 'dim' }), b))), lead, h('div.rods', rods), rodSay);

  // ---- how to work it
  const tip = h('div'), cads = h('div.cads'), how = h('div.pane.how', { 'data-t': 'work' }, ctx.mode === 'desk' && h('div.ttl', text('HOW TO WORK IT', { one: true, bold: true, color: 'brown' })), tip, cads);
  let tapes = [];

  const TABS = [['work', 'WORK IT'], ['rig', 'COLOR+ROD'], ['spec', 'SPECS']];
  const tabs = h('div.tabs', { role: 'tablist' }, TABS.map(([id, label]) => Object.assign(btn(label, () => { S.tab = id; refresh(); }), { id2: id })));
  const el = h('div.panel.tackle', h('div.hd', text('THE TACKLE BOX', { big: 'gold', cls: 'hdt' }), btn('DONE', () => ctx.emit('close'), { cls: 'x', aria: 'Close the tackle box' })), h('div.slots', slotEls), tray, plate, ctx.mode !== 'desk' && tabs, h('div.panes', spec, rigP, how));

  function refresh() {
    const r = cur(), L = LURE[r.lure]; if (L.kind === 'bobber') r.leader ||= 4;
    S.slots.forEach((_, i) => paintSlot(i)); LURES.forEach(paintCell);
    name.set(L.name.toUpperCase()); cat.set(L.cat);
    if (big.k !== r.lure + r.color) { big.k = r.lure + r.color; big.textContent = ''; big.append(ctx.pics.lure(r.lure, r.color)); }
    const bob = L.kind === 'bobber', cast = castFt(r.rod, r.lure), m = rodMatch(r.rod, r.lure);
    st.depth.b.set(bob ? r.leader / 20 : L.dive / 20 || (L.sink > 0 ? 1 : 0)); st.depth.v.set(bob ? `${r.leader} FT` : L.dive ? `0-${L.dive} FT` : L.sink < 0 ? 'ON TOP' : 'ANY');
    st.fall.b.set(clamp01(Math.abs(L.sink) / 4)); st.fall.v.set(bob ? 'FLOAT' : L.sink < 0 ? 'FLOATS' : L.sink === 0 ? 'HANGS' : `${L.sink}/SEC`);
    st.cast.b.set(cast / 120); st.cast.v.set(`${cast} FT`); st.size.b.set(L.size / 7); st.size.v.set(`${L.size} IN`); st.snag.b.set(L.snag / 0.45); st.snag.v.set(L.snag < 0.08 ? 'WEEDLESS' : L.snag < 0.2 ? 'LOW' : L.snag < 0.36 ? 'MEDIUM' : 'HIGH');
    sayDepth.textContent = ''; sayDepth.append(text(bob ? 'Hangs right where you set the float.' : L.dive && L.sink < 0 ? 'Reel to dive. Stop and it floats up.' : L.dive ? 'Reel to dive. Stop and it hangs there.' : L.sink < 0 ? 'Stays on the surface the whole way.' : L.kind === 'bottom' ? 'Let it sink. It belongs on the bottom.' : `Count it down: ${L.sink} feet every second.`, { color: 'cream' }));
    sw.forEach((e, i) => { const on = COLORS[i].id === r.color; e.classList.toggle('on', on); e.setAttribute('aria-pressed', on); }); colName.set(COLOR[r.color].name.toUpperCase());
    water.forEach(({ w, b }) => { const v = COLOR[r.color][w]; b.set((v - 0.65) / 0.5, [v > 1.08 ? PAL.green : v > 0.95 ? PAL.brass : PAL.red]); });
    rods.forEach((e) => { const on = e.r.id === r.rod, q = rodMatch(e.r.id, r.lure); e.classList.toggle('on', on); e.setAttribute('aria-pressed', on); e.v.set(`${castFt(e.r.id, r.lure)} FT`, q > 0.9 ? 'green' : q > 0.6 ? 'brass' : 'red'); e.b.set(castFt(e.r.id, r.lure) / 120, [q > 0.9 ? PAL.green : q > 0.6 ? PAL.brass : PAL.red]); });
    lead.hidden = !bob; leadT.set(`${r.leader} FT`);
    rodSay.textContent = ''; rodSay.append(text(m < 0.9 ? (L.weight < ROD[r.rod].castWt[0] ? 'This rod is too stout to throw a bait that light.' : 'This rod is overloaded. It will not throw far.') : ROD[r.rod].desc, { color: m < 0.9 ? 'orange' : 'cream' }));
    if (how.k !== r.lure) {
      how.k = r.lure; tip.textContent = ''; tip.append(text(`"${L.tip}"`, { color: 'brown' }), h('div.best', text('BEST:', { one: true, bold: true, color: 'greenDk' }), text(L.best, { color: 'brown' })));
      cads.textContent = ''; tapes = [];
      for (const [id, v] of Object.entries(L.works).sort((a, b) => b[1] - a[1]).slice(0, 3)) { const c = cadence(id, 156), b = segBar(30, 5, { segs: 5, off: '#c8a870', colors: v > 0.8 ? ['#2f9e3c'] : v > 0.5 ? ['#d9901c'] : ['#a86a3c'] }); b.set(v); tapes.push(c); art(c); cads.append(h('div.cad', { label: `${TECHNIQUES[id]}: ${CADENCE[id].say}` }, h('div.cn', text(TECHNIQUES[id], { one: true, bold: true, color: 'redDk' }), b), c, text(CADENCE[id].say, { color: 'brown', cls: 'cs' }))); }
      how.scrollTop = 0;
    }
    el.dataset.tab = S.tab; for (const b of tabs.children) { b.classList.toggle('on', b.id2 === S.tab); b.setAttribute('aria-selected', b.id2 === S.tab); b.setAttribute('role', 'tab'); }
    rigP.classList.toggle('bob', bob);
  }
  refresh();
  return { el, state: S, first: () => slotEls[S.active], back: () => ctx.emit('close'), tick: (f) => { if (ctx.reduced && f) return; for (const c of tapes) if (c.isConnected) c.draw(((f * 80) / 140) % 16); } };
}
function defaultColor(id) { return { popper: 'bone', walker: 'bone', frog: 'green', spinner: 'chart', squarebill: 'craw', deepcrank: 'chart', lipless: 'craw', jerkbait: 'natural', swimbait: 'natural', worm: 'green', jig: 'blackblue', dropshot: 'green', tube: 'chart', beetle: 'chart', cricket: 'natural', minnow: 'natural', toad: 'green', bucktail: 'chart', urchin: 'green', cutbait: 'natural' }[id] || 'natural'; }
