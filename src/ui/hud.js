// The on-water HUD. Everything diffs against the last value it drew.
import { h, text, art, ic, segBar, HEAT, clamp01, PAL } from './kit.js';
import { stamp, bigCanvas, mk } from './font.js';
import { Px, drawFish, arrow } from './art.js';
import { LURE } from '../sim/tackle.js';

const CLARITY = { clear: 'CLEAR', stain: 'STAIN', dark: 'MUDDY' };
export function createHud({ emit, pics }) {
  const memo = {}, diff = (k, v, fn) => { if (memo[k] !== v) { memo[k] = v; fn(v); } };
  const vis = (el, on) => diff(el.vk ||= Symbol(), on, (v) => { el.hidden = !v; });
  // ---- top strip
  const clock = text('6:00 AM', { color: 'brass', bold: true, one: true }), day = new Px(48, 6); art(day.c);
  const skyBox = h('span.icb'), skyT = text('', { one: true, cls: 'skyn' }), windT = text('', { one: true }), windA = new Px(9, 9), tempT = text('', { one: true }), clarT = text('', { one: true, color: 'cyan' });
  const wellB = h('span'), tot = text('0.00', { color: 'brass', bold: true, one: true });
  const tb = (name, label) => h('button.tb', { type: 'button', label, onclick: () => emit('open', { screen: name }) }, ic(name));
  const bTackle = tb('tackle', 'Open the tackle box'), bMap = tb('map', 'Open the lake map'), bPause = tb('pause', 'Pause');
  const btns = h('div.h-btns', bTackle, bMap, bPause);
  const top = h('div.h-top', h('div.gp.h-clock', clock, day.c), h('div.gp.h-cond', skyBox, skyT, h('i.sep'), art(windA.c), windT, h('i.sep'), ic('temp'), tempT, h('i.sep'), ic('water'), clarT), h('div.gp.h-well', { label: 'Livewell' }, wellB, h('span.wt', tot, text('LB', { color: 'dim', one: true }))), btns);
  // ---- driving: sonar
  let son = new Px(118, 58), slim = false, port = false; const scope = h('div.scope', art(son.c)), spot = text('', { color: 'brass', bold: true, one: true }), depT = text('', { color: 'cream', bold: true, one: true }), spdT = text('', { bold: true, one: true });
  const drive = h('div.h-drive.steel', h('div.row.sb', spot), scope, h('div.row.sb', h('span.row', text('DEPTH', { color: 'dim', one: true }), depT), h('span.row', spdT, text('MPH', { color: 'dim', one: true }))));
  // ---- rigs
  const rigs = h('div.h-rigs', { role: 'group', 'aria-label': 'Rigs' }), rb = [], rigName = text('', { one: true, color: 'brass', bold: true }), rigWrap = h('div.h-rigw', h('div.h-rn', rigName), rigs);
  for (let i = 0; i < 6; i++) { const b = h('button.rig', { type: 'button', onclick: () => emit('rig', { index: i }) }); rb.push(b); rigs.append(b); }
  // ---- working a lure
  let lad = new Px(44, 72); const ladder = h('div.h-lad.steel');
  const tech = text('', { color: 'brass', bold: true, one: true }), qual = segBar(66, 6, { segs: 8, colors: HEAT }), mat = segBar(66, 6, { segs: 8, colors: ['#5ab8f0', '#6fe04c', '#6fe04c', '#ffd24a'] });
  const plate = h('div.h-tech.steel', h('div.row.tl', tech), h('div.row.sb', text('RHYTHM', { color: 'dim', one: true }), qual), h('div.row.sb', text('LURE FIT', { color: 'dim', one: true }), mat));
  const heat = new Px(84, 37), note = text('', { color: 'cream', bold: true, one: true }), gauge = h('div.h-int', { label: 'Fish interest' }, art(heat.c), h('div.h-note', note));
  const work = h('div.h-work', ladder, plate, gauge);
  // ---- cast power
  const pow = new Px(150, 20), power = h('div.h-pow.steel', art(pow.c));
  // ---- fight
  let ten = new Px(180, 47), tight = false; const tenB = h('div'), fsp = text('', { color: 'brass', bold: true, one: true }), fds = text('', { bold: true, one: true }), fight = h('div.h-fight.steel', h('div.row.sb', fsp, fds), tenB);
  const arL = art(arrow('left')), arR = art(arrow('right')), arD = art(arrow('down'));
  const word = (s, ramp, up = 2) => art(bigCanvas(s, { ramp, up, depth: 1 }));
  const leanL = h('div.h-lean.l', arL, word('LEAN', 'cream', 1)), leanR = h('div.h-lean.r', arR, word('LEAN', 'cream', 1)), bow = h('div.h-bow', word('JUMP!', 'sky'), arD);
  let stw; const strike = h('div.h-strike', { role: 'status', label: 'Strike! Set the hook!' }, h('div.edge'), h('div.sth', stw = h('div.stw'), word('SET THE HOOK!', 'cream', 1)));
  const hint = text('', { one: false, center: true }), hintB = h('div.h-hint', hint);
  const el = h('div.hud', top, drive, rigWrap, work, power, fight, leanL, leanR, bow, strike, hintB); el.hidden = true;

  function sonar(s, depth) {
    const by = (s?.bottomY || []).map((v) => Math.abs(v)), W = 118, H = son.h, mx = [10, 15, 20, 30, 40, 60].find((m) => m >= Math.max(depth || 0, ...by) * 1.12) || 60, n = by.length;
    son.r(0, 0, W, H, '#07152e'); for (let i = 1; i < 4; i++) for (let x = 0; x < W; x += 4) son.r(x, (H * i / 4) | 0, 1, 1, '#2a4a80');
    son.r(0, 0, W, 2, '#5aa8f0');
    for (let x = 0; x < W; x++) { const d = n ? by[Math.min(n - 1, (x / W * n) | 0)] : depth, y = Math.min(H - 2, Math.round((d / mx) * H)); son.r(x, y, 1, 2, '#fff0a0').r(x, y + 2, 1, 3, '#ff9a30').r(x, y + 5, 1, 5, '#c0441c').r(x, y + 10, 1, H, '#5a1c14'); if ((x * 7 + y) % 5 === 0) son.r(x, y + 7, 1, 1, '#ff9a30'); }
    for (const f of s?.fish || []) { const x = Math.round(f.x01 * W), y = Math.round((Math.abs(f.depth) / mx) * H), r = f.size > 1 ? Math.min(6, 2 + f.size / 5) : 2 + f.size * 4, c = r > 4.4 ? '#ff5040' : r > 3.2 ? '#ffd24a' : '#6fe04c'; for (let i = -r | 0; i <= r; i++) { const q = Math.round((i * i) / r * 0.7); son.r(x + i, y + q, 1, 2, c); } }
    stamp(son.g, '0', W - 7, 3, PAL.dim); stamp(son.g, String(mx), W - 1, H - 11, PAL.cream, { align: 'right', shadow: PAL.ink });
  }
  function drawLadder(L, blink) {
    const W = 44, H = lad.h, wy = H - 13, bt = Math.max(0.5, L.bottomDepth || 1), mx = [5, 10, 15, 20, 30, 40].find((m) => m >= bt * 1.08) || 40, Y = (d) => 5 + Math.round((d / mx) * (wy - 5)), by = Y(bt), y = Math.min(by - 2, Y(Math.max(0, L.depth || 0)));
    lad.r(0, 0, W, H, '#9fd8f4'); ['#3f9ad4', '#2f7cc0', '#2462a6', '#1c4a88', '#15376c'].forEach((c, i) => lad.r(0, 5 + Math.round(i * (H - 5) / 5), W, H, c)); lad.r(0, 4, W, 1, '#fff');
    for (let d = 0; d <= mx; d += H < 60 ? 5 : mx > 20 ? 5 : mx > 10 ? 2 : 1) { const m = d % 5 === 0; lad.r(0, Y(d), m ? 6 : 3, 1, m ? '#fff3cf' : '#8deef4'); if (m && d && Y(d) < by - 4) stamp(lad.g, String(d), 8, Y(d) - 3, '#8deef4'); }
    lad.r(0, by, W, H - by, '#6a4424').r(0, by, W, 2, '#d0a058'); for (let x = 0; x < W; x += 5) lad.r(x, by + 3 + (x % 3), 2, 1, '#7c5028');
    const c = L.snagged ? '#ff5040' : L.onBottom ? '#ffd24a' : '#ffffff'; if (!L.snagged || blink) lad.poly([[21, y], [27, y - 5], [27, y + 6]], PAL.ink).poly([[23, y], [27, y - 4], [27, y + 4]], c);
    for (let q = 0; q < W; q += 3) lad.r(q, y, 1, 1, c);
    const s = L.snagged ? 'SNAG' : `${Math.round(L.depth || 0)}'`, ty = Math.max(1, Math.min(by - 7, y - 4)); lad.r(28, ty - 1, 16, 10, PAL.ink); if (L.snagged) { lad.r(16, ty - 1, 28, 10, PAL.ink); } stamp(lad.g, s, 43, ty, c, { align: 'right', bold: s.length < 4 });
    stamp(lad.g, `${Math.round(bt)} FT`, 22, by + 3, PAL.cream, { align: 'center', shadow: PAL.ink });
  }
  let mask = null;
  function drawHeat(v, blink) {
    if (!mask) { const f = drawFish('largemouth', 78, { sil: '#fff' }), c = mk(84, 37); c.getContext('2d').drawImage(f, 2, 37 - f.height >> 1); mask = c.getContext('2d').getImageData(0, 0, 84, 37).data; }
    heat.clear(); const fx = 80 - v * 78, on = (x, y) => x >= 0 && y >= 0 && x < 84 && y < 37 && mask[(y * 84 + x) * 4 + 3];
    const top = HEAT[Math.min(4, (v * 5) | 0)];
    for (let y = 0; y < 37; y++) for (let x = 0; x < 84; x++) {
      if (on(x, y)) heat.r(x, y, 1, 1, x > fx ? ((x + y) % 7 === 0 ? '#ffffff' : x < fx + 3 ? '#fff' : HEAT[Math.min(4, ((80 - x) / 78 * 5) | 0)]) : (x + y) % 2 ? '#101b3c' : '#1c2c5c');
      else if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)) heat.r(x, y, 1, 1, v > 0.8 && blink ? '#fff' : v > 0.08 ? top : '#5a76ac');
    }
    if (v > 0.72) heat.poly([[14, 8], [7, 18], [12, 18], [9, 27], [20, 15], [15, 15], [19, 8]], blink ? '#fff' : '#ffd24a').line(14, 8, 7, 18, PAL.ink).line(20, 15, 9, 27, PAL.ink); else heat.ell(12, 16, 3.2, 3.2, v > 0.3 ? '#ffd24a' : '#5a76ac').r(11, 15, 2, 2, PAL.ink);
  }
  function drawPower(v) {
    pow.r(0, 0, 150, 20, '#0a1430'); const n = Math.round(v * 24);
    for (let i = 0; i < 24; i++) { const hh = 4 + Math.round(i * 0.42), c = i > 21 ? '#ff5040' : i > 17 ? '#6fe04c' : i > 9 ? '#ffd24a' : '#5ab8f0'; pow.r(3 + i * 6, 18 - hh, 5, hh, i < n ? c : '#1c2a54'); if (i < n) pow.r(3 + i * 6, 18 - hh, 5, 1, '#fff'); }
    stamp(pow.g, 'POWER', 3, 1, PAL.cream, { bold: true });
  }
  function drawTension(F, blink) {
    const [lo, hi] = F.zone || [0.35, 0.75], x0 = 2, W = 176, t = Math.max(0, F.tension), X = (v) => x0 + Math.round(clamp01(v / 1.04) * W), hot = t > Math.max(hi, 0.86); // sim breaks the line past 1.0
    const g = ten.g; g.setTransform(1, 0, 0, 1, 0, 0); ten.r(0, 0, 180, 47, '#0a1430'); if (tight) g.setTransform(1, 0, 0, 1, 0, -9); else stamp(ten.g, 'SLACK', 2, 1, PAL.sky); if (!tight) stamp(ten.g, 'SNAP!', 178, 1, hot && blink ? '#fff' : PAL.red, { align: 'right' }); if (!tight) stamp(ten.g, 'SWEET', X((lo + hi) / 2), 1, PAL.green, { align: 'center' });
    for (let i = 0; i < 44; i++) { const v = ((i + 0.5) / 44) * 1.04, c = v < lo ? ['#5ab8f0', '#1c3a6c'] : v <= hi ? ['#6fe04c', '#1f5a34'] : v < 0.9 ? ['#ff9a30', '#6a3a18'] : ['#ff5040', '#701c28'], k = v <= t, n = v >= lo && v <= hi ? 0 : 2; ten.r(x0 + i * 4, 11 + n, 3, 14 - n * 2, k && !(hot && blink) ? c[0] : k ? '#fff' : c[1]); if (k) ten.r(x0 + i * 4, 11 + n, 3, 2, '#fff'); }
    for (const v of [lo, hi]) ten.r(X(v) - 1, 9, 2, 18, '#fff3cf'); const nx = Math.min(176, X(t)); ten.poly([[nx - 5, 31], [nx + 6, 31], [nx + 0.5, 23]], PAL.ink).poly([[nx - 3, 30], [nx + 4, 30], [nx + 0.5, 25]], '#fff').r(nx, 10, 1, 16, '#fff');
    const bar = (x, w, label, v, c) => { stamp(ten.g, label, x, 36, PAL.dim); const lx = x + label.length * 6 + 2, n = Math.floor((w - label.length * 6) / 5); for (let i = 0; i < n; i++) ten.r(lx + i * 5, 36, 4, 7, i / n < v ? c : '#1c2a54'); };
    bar(2, 100, 'FISH', clamp01(F.stamina), F.stamina < 0.25 ? '#ff9a30' : '#5ab8f0'); bar(104, 74, 'HOOK', clamp01(F.hook), F.hook < 0.35 ? '#ff5040' : '#ffd24a');
  }

  let n = 0;
  function update(vm) {
    vis(el, !!vm); if (!vm) return; n++;
    const blink = ((performance.now() / 130) | 0) & 1, ph = vm.phase, S = vm.screen, fishing = S === 'fish', out = fishing && (ph === 'working' || ph === 'strike' || ph === 'flight'), show = ph === 'working', F = fishing && vm.fight;
    diff('cls', `${S} ${ph} ${vm.touch ? 'touch' : ''}`, () => { el.dataset.s = S; el.dataset.p = ph; el.classList.toggle('touch', !!vm.touch); });
    clock.set(vm.clock);
    diff('day', vm.mode === 'free' ? -1 : Math.round(clamp01(vm.timeLeft01) * 40), (v) => { day.r(0, 0, 48, 6, '#0a1430'); if (v < 0) { for (let i = 0; i < 12; i++) day.r(1 + i * 4, 2, 2, 2, '#5ab8f0'); return; } const w = Math.round((v / 40) * 46); day.r(1, 1, 46, 4, '#24386c').r(1, 1, w, 4, v < 5 ? '#ff5040' : v < 14 ? '#ff9a30' : '#ffd24a').r(1, 1, w, 1, '#fff'); });
    const sky = vm.sky?.id || String(vm.sky || 'clear').toLowerCase(), sn = vm.sky?.name || String(vm.sky || '').toUpperCase();
    diff('sky', sky + sn, () => { skyBox.textContent = ''; skyBox.append(ic(['clear', 'partly', 'overcast', 'rain'].find((k) => sky.includes(k)) || (sky.includes('blue') ? 'clear' : 'partly'))); skyT.set(sn); });
    windT.set(`${Math.round(vm.wind || 0)}${slim ? '' : ' MPH'}`); tempT.set(`${Math.round(vm.tempF || 0)}°`); clarT.set(CLARITY[vm.clarity] || String(vm.clarity || '').toUpperCase());
    diff('wa', Math.round((vm.windDir || 0) * 4), () => { windA.clear(); windA.line(0, 2, 5, 2, '#fff3cf').line(6, 1, 5, 0, '#fff3cf').line(0, 5, 7, 5, '#6fe6ea').line(8, 4, 7, 3, '#6fe6ea').line(1, 7, 4, 7, '#fff3cf'); });
    diff('well', `${(vm.livewell || []).length}/${vm.limit}/${port}`, () => { const lim = vm.limit || 5, k = (vm.livewell || []).length, w = port ? 8 : 13, q = port ? 3 : 5, p = new Px(lim * w, 11); for (let i = 0; i < lim; i++) { const x = i * w, c = i < k ? ['#6fe04c', '#1f6a30'] : ['#24386c', '#16244c']; p.ell(x + q, 5.5, q, port ? 2.6 : 3.6, c[0]).ell(x + q, 5.5, q, port ? 2.6 : 3.6, c[1], (a, y) => y < 4).poly([[x + w - 3, 5.5], [x + w, 2], [x + w, 9]], c[0]); if (i < k && !port) p.r(x + 2, 4, 1, 1, '#0a0d1c'); } wellB.textContent = ''; wellB.append(art(p.c)); });
    tot.set((vm.total || 0).toFixed(2));

    vis(drive, !fishing); vis(rigWrap, !out && !F && ph !== 'power' && ph !== 'flight'); vis(work, fishing && show && !F); vis(power, fishing && ph === 'power'); vis(fight, !!F); vis(strike, fishing && ph === 'strike');
    for (const b of [bTackle, bMap]) vis(b, !out && !F && ph !== 'power');
    vis(leanL, !!F && !F.jumping && F.dir > 0); vis(leanR, !!F && !F.jumping && F.dir < 0); vis(bow, !!F && F.jumping);
    if (!fishing) { spot.set(vm.spotName || 'Open Water'); depT.set(`${(vm.depth || 0).toFixed(1)}'`); spdT.set(String(Math.round(vm.speed || 0))); if (n % 4 === 1) sonar(vm.sonar, vm.depth); }
    if (!rigWrap.hidden) {
      (vm.rigs || []).forEach((r, i) => diff('rig' + i, `${r.lure}/${r.color}`, () => { const b = rb[i]; b.textContent = ''; b.append(h('b.no', text(String(i + 1), { one: true, color: 'dim' })), pics.lure(r.lure, r.color)); b.setAttribute('aria-label', `Rig ${i + 1}: ${LURE[r.lure].name}`); memo.act = null; }));
      diff('act', vm.activeRig, (a) => { rb.forEach((b, i) => { b.classList.toggle('on', i === a); b.setAttribute('aria-pressed', i === a); }); });
      const r = vm.rigs?.[vm.activeRig]; if (r) rigName.set(LURE[r.lure].name + (LURE[r.lure].kind === 'bobber' ? `  ${r.leader} FT` : ''));
    }
    if (!work.hidden) { const L = vm.lure || {}; diff('lad', `${Math.round((L.depth || 0) * 5)}|${Math.round((L.bottomDepth || 0) * 2)}|${L.onBottom}|${L.snagged && blink}`, () => drawLadder(L, blink)); }
    if (!work.hidden) {
      const T = vm.technique || {}; tech.set(T.label || 'WORK THE LURE', T.label ? (T.match > 0.55 ? 'green' : 'brass') : 'dim'); qual.set(T.id ? T.quality : 0); mat.set(T.id ? T.match : 0);
      const v = clamp01(vm.interest); diff('heat', Math.round(v * 60) + (v > 0.72 && blink ? 'b' : ''), () => drawHeat(v, blink));
    }
    if (!work.hidden) note.set(vm.fishNote || '', /FAST|SLOW|SPOOK|NOT|WRONG|REFUS|QUIT/i.test(vm.fishNote || '') ? 'orange' : 'cream');
    if (!power.hidden) diff('pow', Math.round(clamp01(vm.castPower) * 24), (v) => drawPower(v / 24));
    if (F) { fsp.set(`${F.species || 'FISH ON'}${F.running ? '  RUNNING!' : ''}`, F.running ? 'orange' : 'brass'); fds.set(`${Math.round(F.distance || 0)} FT`); diff('ten', [Math.round(F.tension * 60), Math.round(F.stamina * 20), Math.round(F.hook * 20), F.zone?.map((z) => Math.round(z * 40)), F.tension > 0.8 && blink].join(), () => drawTension(F, blink)); }
    const ht = F && (F.jumping || F.dir) && !/REEL/.test(vm.hint) ? '' : work.hidden && vm.fishNote && !F ? vm.fishNote : vm.hint || ''; vis(hintB, !!ht && ph !== 'strike'); if (ht) hint.set(ht.replace(/\s{2,}/g, ' • '));
  }
  function layout(c) {
    const low = c.mode === 'land' && c.ah < 215, m = c.mode; port = m === 'port'; slim = port && c.aw < 220;
    diff('lay', m + low + slim, () => {
      stw.textContent = ''; stw.append(word('STRIKE!', 'red', m === 'desk' ? 6 : m === 'port' ? 3 : low ? 2 : 3));
      son = new Px(118, low ? 29 : m === 'land' ? 44 : 58); scope.textContent = ''; scope.append(art(son.c));
      lad = new Px(44, m === 'desk' ? 72 : port ? 70 : low ? 37 : 46); ladder.textContent = ''; ladder.append(art(lad.c)); memo.lad = null;
      tight = m === 'land' || slim; ten = new Px(180, tight ? 37 : 47); tenB.textContent = ''; tenB.append(art(ten.c)); memo.ten = null;
    });
  }
  return { el, update, layout };
}
