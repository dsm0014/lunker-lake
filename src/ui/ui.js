// createUI(root, { portraits }): a pure view. Feed it a view model, listen for intents. See README.md.
import { text, art, bigCanvas, measure } from './font.js';
import { installSkin } from './art.js';
import { h, makePics, reduced } from './kit.js';
import { createHud } from './hud.js';
import { SCREENS } from './screens.js';

const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', Enter: 'ok', NumpadEnter: 'ok', Space: 'ok', Escape: 'back', Backspace: 'back' };
const FOCUS = 'button:not([disabled]):not([tabindex="-1"])';

export function createUI(root, { portraits = null } = {}) {
  const subs = {}, pics = makePics(portraits);
  const host = h('div.scr'), fx = h('div.fx'), toasts = h('div.toasts', { role: 'status', 'aria-live': 'polite' }), wrap = h('div.ll');
  const emit = (name, data = {}) => { for (const f of [...(subs[name] || [])]) f(data); };
  const hud = createHud({ emit, pics });
  installSkin(wrap); wrap.append(hud.el, host, toasts, fx); root.append(wrap);
  let cur = null, timer = 0, frame = 0;

  // ---- art pixel size. 1em = 10 art pixels; one art pixel is always a whole number of device pixels.
  function resize() {
    const w = root.clientWidth || innerWidth, H = root.clientHeight || innerHeight, dpr = devicePixelRatio || 1, port = w < H, desk = w >= 900 && H >= 560;
    const want = desk ? (w >= 1800 && H >= 1000 ? 3 : 2) : Math.min(port ? w / 224 : H / 236, 2.4);
    const p = Math.max(dpr >= 1.5 ? 1.5 : 2, Math.round(want * dpr) / dpr);
    wrap.style.fontSize = `${p * 10}px`; wrap.classList.toggle('port', port && !desk); wrap.classList.toggle('land', !port && !desk); wrap.classList.toggle('desk', desk); wrap.classList.toggle('squat', H / p < 440); wrap.classList.toggle('low', !port && !desk && H / p < 215); wrap.classList.toggle('slim', port && !desk && w / p < 220);
    const mode = desk ? 'desk' : port ? 'port' : 'land', aw = Math.floor(w / p), ah = Math.floor(H / p);
    const changed = ctx.mode !== mode || ctx.aw !== aw || ctx.ah !== ah; Object.assign(ctx, { mode, aw, ah, p });
    hud.layout(ctx); if (changed && cur?.def.redraw !== false && cur) mount(cur.id, cur.data, false);
  }
  const ctx = { emit, pics, mode: 'desk', aw: 640, ah: 400, p: 2, text, get reduced() { return reduced(); }, rerender: () => cur && mount(cur.id, cur.data, false) };

  function mount(id, data, fresh) {
    const def = SCREENS[id]; if (!def) throw new Error(`No such screen: ${id}`);
    const keep = !fresh && cur ? cur.view.state : null, idx = !fresh ? items().indexOf(document.activeElement) : -1;
    cur?.view.dispose?.(); clearInterval(timer);
    const view = def(ctx, data || {}, keep); host.textContent = ''; host.append(view.el); host.dataset.s = id; wrap.classList.add('open');
    cur = { id, data, view, def }; frame = 0;
    const it = items(), first = (idx >= 0 && it[idx]) || view.first?.() || it[0]; first?.focus({ preventScroll: true });
    if (view.tick) { view.tick(0); timer = setInterval(() => view.tick(++frame), 80); }
  }
  const items = () => [...host.querySelectorAll(FOCUS)].filter((e) => e.offsetParent !== null);

  function show(id, data) {
    const same = cur?.id === id; mount(id, data, !same);
    if (!same && !reduced()) { const w = h('div.wipe', { 'aria-hidden': 'true' }); for (let i = 0; i < 10; i++) w.append(h('i', { style: { animationDelay: `${(i % 2 ? 9 - i : i) * 18}ms` } })); fx.append(w); setTimeout(() => w.remove(), 480); }
  }
  function hide() { if (!cur) return; cur.view.dispose?.(); clearInterval(timer); cur = null; host.textContent = ''; delete host.dataset.s; wrap.classList.remove('open'); }

  /** 'up' | 'down' | 'left' | 'right' | 'ok' | 'back'. Also what the keyboard calls. */
  function nav(dir) {
    if (!cur) return false;
    if (cur.view.nav?.(dir)) return true;
    const it = items(), a = it.includes(document.activeElement) ? document.activeElement : null;
    if (dir === 'back') { cur.view.back?.(); return true; }
    if (dir === 'ok') { if (a) a.click(); else it[0]?.focus(); return true; }
    if (a?.adjust && (dir === 'left' || dir === 'right')) { a.adjust(dir === 'right' ? 1 : -1); return true; }
    if (!a) { it[0]?.focus(); return true; }
    const r = a.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, v = dir === 'up' || dir === 'down', s = dir === 'down' || dir === 'right' ? 1 : -1;
    let best = null, bd = 1e9;
    for (const e of it) {
      if (e === a) continue; const q = e.getBoundingClientRect(), dx = q.left + q.width / 2 - cx, dy = q.top + q.height / 2 - cy;
      const main = (v ? dy : dx) * s; if (main < 4) continue;
      const over = v ? Math.max(0, Math.max(q.left, r.left) - Math.min(q.right, r.right)) : Math.max(0, Math.max(q.top, r.top) - Math.min(q.bottom, r.bottom)); // gap on the cross axis
      if (!v && over > r.height) continue;
      const d = main + over * 3 + Math.abs(v ? dx : dy) * 0.25; if (d < bd) { bd = d; best = e; }
    }
    if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); emit('sfx', { name: 'ui_move' }); }
    return true;
  }
  const onKey = (e) => {
    if (!cur || e.metaKey || e.ctrlKey || e.altKey) return;
    const d = KEYS[e.code]; if (!d) return;
    e.preventDefault(); e.stopImmediatePropagation(); // the game must not also read this press
    if (e.repeat && (d === 'ok' || d === 'back')) return;
    nav(d);
  };
  addEventListener('keydown', onKey, true);

  // ---- arcade words and message plates
  let banT = 0, toastT = 0, vmNow = null; const busy = () => vmNow?.screen === 'fish' && /working|strike|fight/.test(vmNow.phase); const BAN = { good: 'gold', gold: 'gold', strike: 'red', bad: 'steel', red: 'red', warn: 'sky', blue: 'sky', lunker: 'gold', green: 'green', perfect: 'green' };
  function banner(str, kind = 'gold') {
    str = String(str).toUpperCase();
    if (vmNow && !vmNow.hidden && !cur && (kind === 'strike' || (/^JUMP/.test(str) && vmNow.fight))) return; // the HUD already shouts these, for exactly as long as they are true
    fx.querySelector('.banner')?.remove(); clearTimeout(banT);
    const w = measure(str, true); let up = 4; while (up > 1 && (w + 5) * up > ctx.aw * (ctx.mode === 'port' ? 0.92 : 0.6)) up--;
    if (ctx.mode !== 'desk') up = Math.min(up, 3);
    let lines = [str]; if (up < 2 && str.includes(' ')) { const k = str.lastIndexOf(' ', str.length * 0.65 | 0); lines = [str.slice(0, k), str.slice(k + 1)]; const m = Math.max(...lines.map((l) => measure(l, true))); up = 2; while (up > 1 && (m + 5) * up > ctx.aw * 0.92) up--; }
    const b = h('div.banner.' + kind, { role: 'status', label: str }, h('div.streak'), ...lines.map((l) => art(bigCanvas(l, { ramp: /PERFECT/.test(str) ? 'green' : BAN[kind] || 'gold', up, rim: kind === 'bad' ? null : '#fff3cf', depth: 2 }))));
    for (const c of b.querySelectorAll('canvas')) c.style.setProperty('--from', Math.max(1, Math.min(1.25, (ctx.aw * 0.92) / c.width)).toFixed(3));
    fx.append(b); banT = setTimeout(() => b.remove(), kind === 'lunker' ? 2200 : 1300);
  }
  /** One note at a time. Chatter waits its turn: nothing informational appears while a lure or a fish is on. */
  function toast(str, kind = 'info') {
    if (kind === 'info' && busy()) return; clearTimeout(toastT); toasts.textContent = '';
    toasts.append(h('div.toast.' + kind, text(str, { color: kind === 'good' ? 'greenDk' : kind === 'warn' || kind === 'bad' ? 'redDk' : 'brown', center: true })));
    toastT = setTimeout(() => { toasts.textContent = ''; }, 2600);
  }
  // a stray tap on a menu must reach neither the lake nor the keyboard cursor
  for (const n of ['pointerdown', 'pointerup', 'mousedown', 'click', 'touchstart', 'wheel']) host.addEventListener(n, (e) => { e.stopPropagation(); if (n === 'mousedown' && !e.target.closest('button')) e.preventDefault(); }, { passive: n !== 'mousedown' });

  const ro = new ResizeObserver(resize); ro.observe(root); addEventListener('resize', resize); resize();
  return {
    on(name, fn) { (subs[name] ||= new Set()).add(fn); return () => subs[name].delete(fn); },
    update(vm) { const on = !cur && vm && !vm.hidden && (vm.mode === 'tournament' || vm.mode === 'free'); const was = busy(); vmNow = on ? vm : null; if (toasts.firstChild && (vm?.hidden || (!was && busy() && toasts.querySelector('.info')))) toasts.textContent = ''; hud.update(vmNow); },
    show, hide, nav, toast, banner,
    get screen() { return cur?.id || null; },
    dispose() { hide(); ro.disconnect(); removeEventListener('resize', resize); removeEventListener('keydown', onKey, true); wrap.remove(); },
  };
}
