// Small DOM kit shared by the HUD and the screens.
import { art, mk, stamp, text, PAL } from './font.js';
import { Px, drawFish, drawLure, icon } from './art.js';
import { COLOR } from '../sim/tackle.js';

export { text, art, mk, stamp, PAL, icon };
/** h('div.cls.cls2', props?, ...children). Strings become small text elements. */
export function h(sel, props, ...kids) {
  const [tag, ...cls] = sel.split('.'), el = document.createElement(tag || 'div'); if (cls.length) el.className = cls.join(' ');
  if (props && (props instanceof Node || typeof props !== 'object' || Array.isArray(props))) { kids.unshift(props); props = null; }
  for (const k in props) { const v = props[k]; if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k === 'style') Object.assign(el.style, v); else if (k === 'label') el.setAttribute('aria-label', v); else if (v === true) el.setAttribute(k, ''); else if (v !== false && v != null) el.setAttribute(k, v); }
  for (const c of kids.flat(3)) if (c != null && c !== false) el.append(c instanceof Node ? c : text(c));
  return el;
}
export const ic = (name, k) => { const c = art(icon(name), k); c.setAttribute('aria-hidden', 'true'); return c; };
export function btn(label, onclick, { cls = '', icon: i, color = 'brown', aria, off } = {}) {
  const t = text(label, { color: off ? 'dim' : color, bold: true, center: true });
  const b = h('button.b' + (cls ? '.' + cls.split(' ').join('.') : ''), { type: 'button', label: aria || label, onclick, disabled: !!off }, i && ic(i), t); b.tx = t; return b;
}
/** Segmented LCD-style bar canvas; redraws only when the lit count changes. */
export function segBar(w, hh, { segs = 12, colors = [PAL.green], off = '#1c2a54' } = {}) {
  const p = new Px(w, hh); let last = -1; art(p.c); p.c.setAttribute('aria-hidden', 'true');
  p.c.set = (v, cols = colors) => {
    const n = Math.round(Math.max(0, Math.min(1, v)) * segs), key = n + cols.join(); if (key === last) return p.c; last = key; p.clear();
    const sw = (w + 1) / segs;
    for (let i = 0; i < segs; i++) { const x = Math.round(i * sw), ww = Math.max(1, Math.round((i + 1) * sw) - x - 1), c = i < n ? cols[Math.min(cols.length - 1, Math.floor((i / segs) * cols.length))] : off; p.r(x, 0, ww, hh, c); if (i < n) p.r(x, 0, ww, 1, '#ffffff'); else p.r(x, hh - 1, ww, 1, '#2c3e70'); }
    return p.c;
  };
  return p.c;
}
export const HEAT = ['#5ab8f0', '#6fe04c', '#ffd24a', '#ff9a30', '#ff5040'];

/**
 * Portrait lookups with cache and pixel fallback. Portraits are rendered on the GPU by the caller, so new ones
 * are fetched one per tick: the hand-drawn icon shows first and is swapped out when the real thing is ready.
 */
export function makePics(portraits) {
  const urls = new Map(), queue = []; let busy = false;
  const pump = () => {
    let job; while ((job = queue.shift()) && !job.box.isConnected) if (job.tries++ < 1) { queue.push(job); break; }
    if (job?.box.isConnected) { if (!urls.has(job.key)) { let u = null; try { u = job.fn() || null; } catch { u = null; } urls.set(job.key, u); } const u = urls.get(job.key); if (u) { job.box.textContent = ''; job.box.append(img(u)); } }
    busy = queue.length > 0; if (busy) setTimeout(pump, 12);
  };
  const img = (u) => h('img.pic', { src: u, alt: '', draggable: 'false' });
  const box = (key, fn, fallback) => {
    if (urls.get(key)) return h('span.pb', img(urls.get(key)));
    const b = h('span.pb', art(fallback())); if (fn && !urls.has(key)) { queue.push({ box: b, key, fn, tries: 0 }); if (!busy) { busy = true; setTimeout(pump, 30); } }
    return b;
  };
  const fit = (id, W, opt) => { const c = drawFish(id, W, opt), m = opt?.maxH; return m && c.height > m ? drawFish(id, Math.floor((W * m) / c.height), opt) : c; };
  return {
    lure: (id, color) => box(`l${id}/${color}`, portraits?.lure && (() => portraits.lure(id, color)), () => drawLure(id, COLOR[color].hex)),
    fish: (id, len, W = 88, opt) => (opt?.sil ? h('span.pb', art(fit(id, W, opt))) : box(`f${id}/${Math.round(len)}`, portraits?.fish && (() => portraits.fish(id, len)), () => fit(id, W, opt))),
  };
}
export const clamp01 = (v) => Math.max(0, Math.min(1, v || 0));
export const lbs = (w) => `${(w || 0).toFixed(2)}`;
export function lbOz(w) { let oz = Math.round((w || 0) * 16); const l = Math.floor(oz / 16); return [l, oz - l * 16]; }
export const rankOf = (f, sp) => { const t = (f.len - sp.len[0]) / (sp.len[1] - sp.len[0]); return t > 0.78 ? 5 : t > 0.55 ? 4 : t > 0.35 ? 3 : t > 0.15 ? 2 : 1; };
export const RANKS = ['', 'DINK', 'KEEPER', 'GOOD ONE', 'HAWG', 'LUNKER!'];
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
