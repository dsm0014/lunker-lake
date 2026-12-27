// Every menu screen. A screen is (ctx, data, keepState) => { el, first?, back?, nav?, tick?, dispose?, state? }
import { SPECIES, SPECIES_BY_ID } from '../sim/species.js';
import { LURE } from '../sim/tackle.js';
import { h, text, art, btn, ic, segBar, rankOf, RANKS, lbOz, clamp01, PAL, HEAT } from './kit.js';
import { bigCanvas, mk, stamp } from './font.js';
import { Px, drawFish, drawHank, arrow } from './art.js';
import { cadence, drawCadence } from './cadence.js';
import { tackle } from './tackle.js';
import { map, chart, chartRatio } from './map.js';
import { LAKE_IDS, getLake } from '../sim/lake.js';

const panel = (cls, title, onclose, ...kids) => h('div.panel.' + cls, h('div.hd', text(title, { big: 'gold', cls: 'hdt' }), onclose && btn('CLOSE', onclose, { cls: 'x' })), ...kids);
const stars = (n) => h('span.stars', { label: `${n} of 5 stars` }, [1, 2, 3, 4, 5].map((i) => ic(i <= n ? 'star' : 'starOff')));
const wt = (w) => { const [l, o] = lbOz(w); return l ? `${l} LB ${o} OZ` : `${o} OZ`; };

/* ------------------------------------------------------------- title */
function title(ctx, data, keep) {
  const S = keep || { menu: false }, wide = ctx.mode === 'desk' && ctx.aw >= 600 && ctx.ah >= 380, up = wide ? 6 : ctx.mode === 'desk' ? 4 : 3;
  const A = bigCanvas('LUNKER', { up, rim: '#fff3cf', depth: 2 }), Bc = bigCanvas('LAKE', { up, ramp: 'sky', rim: '#fff3cf', depth: 2 });
  const fw = Math.round(A.width * 1.02), fish = drawFish('largemouth', fw, { bend: fw * 0.1, open: 1, deep: 0.29 }), overlap = Math.round(fish.height * (ctx.mode === 'land' ? 0.5 : 0.4));
  const W = Math.max(A.width, fw) + 4, H = fish.height - overlap + A.height + Bc.height - 2, hero = new Px(W, H), im = fish.getContext('2d').getImageData(0, 0, fish.width, fish.height), m = im.data, ox = (W - fish.width) >> 1;
  const on = (x, y) => x >= 0 && y >= 0 && x < fish.width && y < fish.height && m[(y * fish.width + x) * 4 + 3], sil = fish;
  // the bass is the real drawing pushed through a moonlit five-tone ramp; only the travelling glint is redrawn
  const base = new Px(fish.width, fish.height), tone = ['#0a0d1c', '#101f4c', '#17337a', '#2352a8', '#4c94dc'];
  for (let y = 0; y < fish.height; y++) for (let x = 0; x < fish.width; x++) if (on(x, y)) { const i = (y * fish.width + x) * 4, l = m[i] * 0.3 + m[i + 1] * 0.59 + m[i + 2] * 0.11, rim = !on(x, y - 2) || !on(x, y - 1); base.r(x, y, 1, 1, m[i] > 220 && m[i + 2] < 120 ? '#ffd24a' : rim ? '#a8f4f8' : tone[l < 24 ? 0 : l < 62 ? 1 : l < 105 ? 2 : l < 175 ? 3 : 4]); }
  const paint = (f) => {
    hero.clear(); hero.g.drawImage(base.c, ox, 0); const s = ((f * 6) % (sil.width * 2.4)) - 40; hero.g.fillStyle = '#ffffff';
    for (let y = 0; y < sil.height; y++) for (const [o, w, c] of [[0, 9, '#6fe6ea'], [2, 4, '#ffffff'], [15, 3, '#2f7cc0']]) { hero.g.fillStyle = c; for (let i = 0; i < w * up / 3; i++) { const x = Math.round(s - y * 0.6 + (o * up) / 3 + i); if (on(x, y) && (x + y) % 3) hero.g.fillRect(x + ox, y, 1, 1); } }
    hero.g.drawImage(A, (W - A.width) >> 1, sil.height - overlap); hero.g.drawImage(Bc, (W - Bc.width) >> 1, sil.height - overlap + A.height - 2);
  };
  const go = (fn) => () => { fn(); }, item = (label, fn) => h('button.mi', { type: 'button', label, onclick: go(fn) }, ic('hook'), text(label, { bold: true, one: true }));
  const open = (screen) => () => ctx.emit('open', { screen });
  const menu = h('div.menu.wood', item('TOURNAMENT', () => ctx.emit('water', { mode: 'tournament' })), item('FREE FISHING', () => ctx.emit('water', { mode: 'free' })), item('TROPHY LOG', open('log')), item('HOW TO FISH', open('howto')), item('OPTIONS', open('options')));
  const start = h('button.press', { type: 'button', label: 'Press start', onclick: () => { S.menu = true; swap(); ctx.emit('sfx', { name: 'ui_ok' }); } }, art(bigCanvas('PRESS START', { ramp: 'cream', up: ctx.mode === 'desk' ? 2 : 1, depth: 1 }), 1));
  const slot = h('div.tslot'), best = Object.values(data.best || {}).reduce((a, b) => Math.max(a, b?.weight || 0), 0);
  const foot = h('div.foot', best ? text(`BEST FISH ${wt(best)}`, { color: 'brass', bold: true }) : text('A CARTRIDGE DREAM OF 1995', { color: 'dim' }));
  const swap = () => { slot.textContent = ''; slot.append(S.menu ? menu : start); (S.menu ? menu.firstChild : start).focus({ preventScroll: true }); }; slot.append(S.menu ? menu : start);
  const el = h('div.title' + (ctx.mode === 'desk' && ctx.ah < 440 ? '.side' : ''), { label: 'Lunker Lake' }, h('div.hero0', art(hero.c)), h('div.tcol', slot, foot)); paint(8);
  return { el, state: S, back: () => { if (S.menu) { S.menu = false; swap(); } }, tick: (f) => { if (!ctx.reduced) paint(f + 8); } };
}

/* ------------------------------------------------------------- pick your water */
function water(ctx, data) {
  const W = ctx.mode === 'desk' ? 208 : ctx.mode === 'port' ? 132 : 84, FW = ctx.mode === 'desk' ? 64 : 60, go = (id) => ctx.emit('start', { mode: data.mode, lake: id });
  const cards = LAKE_IDS.map((id) => { const l = getLake(id), src = chart(W, Math.round(W / chartRatio(l)), l), c = mk(src.width, src.height); c.getContext('2d').drawImage(src, 0, 0);
    return h('button.lakec' + (id === data.lake ? '.last' : ''), { type: 'button', label: `${l.name}, ${l.place}. ${l.blurb}`, onclick: () => go(id) }, h('div.lchart', art(c)),
      h('div.linfo', text(l.name, { bold: true, color: 'brass' }), text(`${l.place}, ${l.season.toLowerCase()}`, { color: 'sky' }), text(l.blurb, { color: 'cream' }), h('div.lfish', l.faces.map((f) => ctx.pics.fish(f, SPECIES_BY_ID[f].typical, FW, { maxH: 30 }))), data.mode === 'tournament' && ctx.mode !== 'land' && text(l.rules, { color: 'dim' }))); });
  return { el: panel('water', 'PICK YOUR WATER', () => ctx.emit('close'), h('div.lakes', cards)), first: () => cards[Math.max(0, LAKE_IDS.indexOf(data.lake))], back: () => ctx.emit('close') };
}

/* ------------------------------------------------------------- briefing */
function hankBox() { const c = mk(72, 72); drawHank(c); return h('div.hank', art(c), h('div.tag', text('HANK', { bold: true, one: true, color: 'brown' }))); }
function briefing(ctx, data) {
  const c = data.conditions || {}, hank = hankBox(), cv = hank.querySelector('canvas'), line = data.host || data.line || 'Mornin\'. Let\'s get you on some fish.', tips = data.tips || [];
  const say = text(line, { color: 'brown' }), words = [...say.children]; words.forEach((w) => (w.style.visibility = 'hidden'));
  const sky = c.sky?.id || 'clear', deg = c.windDir || 0, dirs = ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'], from = dirs[(Math.round((deg + Math.PI) / (Math.PI / 4)) + 8) % 8];
  const g = (i, label, v, sub) => h('div.gz', ic(i), h('div', text(label, { color: 'dim', one: true }), text(v, { bold: true, color: 'brass' }), sub && text(sub, { color: 'cream' })));
  const warm = c.tempF < 50 ? 'Ice cold. Long pauses' : c.tempF > 76 ? 'Fish go deep by noon' : c.tempF < 64 ? 'Slow it way down' : 'Prime feeding range';
  const el = panel('brief', data.lake ? data.lake.name.toUpperCase() : data.mode === 'free' ? 'FREE FISHING' : 'MORNING REPORT', null,
    h('div.bbody', h('div.talk', hank, h('div.bubble', say)),
      h('div.gzs', g(sky, 'SKY', c.sky?.name || '', { clear: 'Bright. Fish tight to cover', partly: 'Light comes and goes', overcast: 'Fish will roam and chase', rain: 'Topwater all day long' }[sky]), g('water', 'CLARITY', { clear: 'CLEAR', stain: 'STAINED', dark: 'MUDDY' }[c.clarity] || '', { clear: 'Natural colors, long casts', stain: 'Chartreuse and craw', dark: 'Dark or loud lures' }[c.clarity]), g('wind', 'WIND', `${c.wind ?? 0} MPH ${c.wind ? from : ''}`, c.wind > 12 ? 'Rough. Use heavy lures' : c.wind > 4 ? 'A nice ripple helps' : 'Slick calm. Go quiet'), g('temp', 'WATER', `${c.tempF ?? 70}°`, warm)),
      tips.length > 0 && h('div.paper.tips', h('div.ttl', text(`HANK'S PICKS`, { bold: true, color: 'redDk', one: true })), tips.slice(0, 3).map((t) => { const [a, ...b] = String(t).split(':'); return h('div.tip', ic('hook'), h('div', b.length ? [text(a, { bold: true, color: 'greenDk' }), text(b.join(':').trim(), { color: 'brown' })] : text(t, { color: 'brown' }))); }))),
    h('div.acts', btn('TACKLE BOX', () => ctx.emit('open', { screen: 'tackle' }), { icon: 'tackle' }), btn('LAUNCH!', () => ctx.emit('launch'), { cls: 'go' })));
  let shown = ctx.reduced ? words.length : 0; words.slice(0, shown).forEach((w) => (w.style.visibility = ''));
  return { el, first: () => el.querySelector('.b.go'), tick: (f) => { if (f % 2 === 0 && shown < words.length) words[shown++].style.visibility = ''; drawHank(cv, { talk: shown < words.length && f % 4 < 2, blink: f % 46 > 43 }); } };
}

/* ------------------------------------------------------------- catch */
function board(len, mx, W) { // measuring board
  const p = new Px(W, 17), X = (v) => 2 + Math.round((v / mx) * (W - 5)); p.r(0, 0, W, 17, PAL.ink).r(1, 1, W - 2, 15, '#ecd6a0').r(1, 1, W - 2, 5, '#e09a28').r(1, 1, X(len) - 1, 5, '#6fe04c').r(1, 1, X(len) - 1, 1, '#fff');
  for (let i = 0; i <= mx; i++) { const m = i % 5 === 0; p.r(X(i), 6, 1, m ? 4 : 2, '#3a1c10'); if (m && i && i < mx && (mx <= 35 || i % 10 === 0)) stamp(p.g, String(i), X(i), 9, '#3a1c10', { align: 'center' }); }
  p.poly([[X(len) - 3, 0], [X(len) + 4, 0], [X(len) + 0.5, 6]], '#e0342b'); return art(p.c);
}
function katch(ctx, data) {
  const f = data.fish, sp = SPECIES_BY_ID[f.species], n = rankOf(f, sp), W = ctx.mode === 'desk' ? 210 : ctx.mode === 'port' ? 170 : 140, w = text(wt(f.weight), { big: 'gold', up: ctx.mode === 'desk' ? 3 : 2, depth: 1 });
  const rk = art(bigCanvas(n === 5 && sp.family === 'panfish' ? 'SLAB!' : RANKS[n], { ramp: n > 3 ? 'red' : n > 1 ? 'green' : 'steel', up: 1 })), well = data.livewell || [], full = !!data.cull, cull = data.cull && typeof data.cull === 'object' ? data.cull : null;
  const why = !data.isKeeper && data.why ? data.why : !data.isKeeper ? (sp.family === 'panfish' || f.species === 'whitebass' ? 'Panfish do not weigh in. Back she goes.' : 'Bass must go 12 inches to keep.') : full && !data.canKeep ? 'Livewell is full and this one will not help.' : cull ? `Livewell is full. Smallest is ${wt(cull.weight)}.` : `${well.length} of 5 in the livewell.`;
  const keepB = data.canKeep && btn(full ? 'CULL SMALLEST' : 'KEEP', () => ctx.emit('keep', { cull: full }), { cls: 'go', icon: 'fish' }), relB = btn('RELEASE', () => ctx.emit('release'), {});
  const win = h('div.tank', ctx.pics.fish(f.species, f.len, W - 20, { maxH: ctx.mode === 'desk' ? 108 : ctx.mode === 'port' ? 80 : 64 }));
  const el = panel('catch', sp.name, null, h('div.cbody', h('div.cl', win, board(f.len, Math.ceil(Math.max(sp.len[1], f.len) / 5) * 5, W)), h('div.cr', h('div.rk', stars(n), rk), w, text(`${f.len.toFixed(1)} INCHES`, { bold: true, one: true }), data.isRecord && h('div.rec', text('NEW PERSONAL BEST', { bold: true, one: true, color: 'brown' })), data.bonus > 0 && text(`FISH FRY BONUS +${data.bonus} MIN`, { bold: true, color: 'green' }), text(why, { color: 'dim' }))), h('div.acts', relB, keepB));
  const end = Math.round(f.weight * 16);
  return { el, first: () => keepB || relB, tick: (k) => { const t = ctx.reduced ? 1 : Math.min(1, k / 11); if (t <= 1 && !el.done) { w.set(wt((end * t) / 16)); if (t === 1) { el.done = true; el.classList.add('done'); } } } };
}

/* ------------------------------------------------------------- trophy log */
function log(ctx, data) {
  const best = data.best || {}, got = SPECIES.filter((s) => best[s.id]?.count).length, W = ctx.mode === 'desk' ? 82 : ctx.mode === 'port' ? 76 : 70, maxH = ctx.mode === 'desk' ? 50 : ctx.mode === 'port' ? (ctx.aw < 220 ? 31 : 47) : 29;
  const cards = SPECIES.map((s) => { const b = best[s.id], ok = b && b.weight > 0; return h('button.tro' + (ok ? '' : '.no'), { type: 'button', label: ok ? `${s.name}, best ${wt(b.weight)}` : `${s.name}, not caught yet`, onclick: () => pick(s) }, h('div.tw', ok ? ctx.pics.fish(s.id, b.len, W, { maxH }) : ctx.pics.fish(s.id, s.typical, W, { sil: '#0a1430', maxH })), text(s.short, { one: true, bold: true, color: ok ? 'brass' : 'dim' }), ok ? text(wt(b.weight), { one: true }) : text('NOT YET', { one: true, color: 'dim' })); });
  const info = h('div.paper.info'); let cur = SPECIES.find((s) => best[s.id]) || SPECIES[0];
  function pick(s) { cur = s; const b = best[s.id]; info.textContent = ''; info.append(h('div.row.sb', text(s.name, { bold: true, color: 'redDk' }), b && stars(rankOf(b, s))), text(b ? `${wt(b.weight)}, ${b.len.toFixed(1)} IN on the ${LURE[b.lure]?.name || 'lure'}. ${b.count || 1} caught.` : s.blurb, { color: 'brown' })); cards.forEach((c, i) => c.classList.toggle('on', SPECIES[i] === s)); }
  cards.forEach((c, i) => c.addEventListener('focus', () => pick(SPECIES[i]))); pick(cur);
  return { el: panel('log', 'TROPHY LOG', () => ctx.emit('close'), h('div.tros', cards), h('div.lf', info, h('div.cnt', text(`${got}/${SPECIES.length}`, { big: 'sky' }), text('SPECIES', { one: true, color: 'dim' })))), first: () => cards[SPECIES.indexOf(cur)], back: () => ctx.emit('close') };
}

/* ------------------------------------------------------------- how to fish */
const PAGES = [
  { t: 'FIND THEM', d: ['Drive to a named spot and stop. Arches on the sonar are fish.', 'Shallow cover early, deeper as the sun climbs. The map has hints.'], k: [['ARROWS', 'Steer and throttle'], ['SPACE', 'Drop the trolling motor and fish'], ['M', 'Lake map']], p: [['STICK', 'Steer and throttle'], ['RED', 'Stop and fish']] },
  { t: 'CAST', d: ['Aim first. Hold to fill the power bar, let go to throw.', 'Land past the cover and bring the lure back through it.'], k: [['LEFT RIGHT', 'Aim'], ['HOLD SPACE', 'Power'], ['1-6', 'Swap rigs']], p: [['STICK', 'Aim'], ['HOLD RED', 'Power, let go to cast']] },
  { t: 'WORK THE LURE', d: ['Every lure wants its own rhythm. The tackle box shows it.', 'Watch the fish gauge. If they follow and quit, change something.'], k: [['SPACE', 'Reel'], ['J', 'Twitch'], ['SHIFT', 'Burn'], ['F', 'Reel in']], p: [['RED', 'Reel'], ['BLUE', 'Twitch'], ['GOLD', 'Burn'], ['GRAY', 'Reel in']] },
  { t: 'SET THE HOOK', d: ['When STRIKE! flashes, hit it. Quick hands get a perfect hookset.', 'Bobber lures: wait until the float goes all the way under.'], k: [['J', 'Set the hook']], p: [['BLUE', 'Set the hook']] },
  { t: 'LAND IT', d: ['Keep line tension in the green. Stop reeling when it runs.', 'Lean the rod the way the arrow points. If it jumps, drop the rod.', 'Crappie have paper mouths. Easy does it.'], k: [['SPACE', 'Reel'], ['LEFT RIGHT', 'Lean the rod'], ['DOWN', 'Bow to a jump']], p: [['RED', 'Reel'], ['STICK', 'Lean, or pull down to bow']] },
];
function picture(p, n, f) {
  const { w: W, h: H } = p, half = f % 8 < 4, g = p.g, water = (y) => { p.r(0, 0, W, y, '#8fd0f0').r(0, y - 9, W, 9, '#3c7a4c'); for (let x = 0; x < W; x += 6) p.r(x, y - 12 - ((x * 7) % 5), 5, 8, '#2c6440'); p.r(0, y, W, H - y, '#2462a6').r(0, y, W, 1, '#fff'); for (let i = 0; i < 24; i++) p.r((i * 37 + (half ? 2 : 0)) % W, y + 4 + ((i * 11) % (H - y)), 6, 1, '#3a8ad0'); };
  if (n === 0) {
    p.r(0, 0, W, H, '#07152e').r(0, 0, W, 2, '#5aa8f0'); for (let x = 0; x < W; x++) { const y = H - 16 - Math.round(9 * Math.sin((x + f) * 0.045) + 4 * Math.sin((x + f) * 0.13)); p.r(x, y, 1, 2, '#fff0a0').r(x, y + 2, 1, 4, '#ff9a30').r(x, y + 6, 1, H, '#7a2418'); }
    for (const [x, y, r] of [[40, 26, 7], [58, 32, 5], [118, 22, 8], [150, 18, 4]]) { const q = ((x - f) % W + W) % W; for (let i = -r; i <= r; i++) p.r(q + i, y + Math.round((i * i) / r * 0.8), 1, 2, r > 6 ? '#ff5040' : '#ffd24a'); }
    stamp(g, 'BIG ONE', 6, 5, PAL.cream, { bold: true, shadow: PAL.ink });
  } else if (n === 1) {
    water(38); const t = (f % 24) / 24, x = 26 + t * (W - 60), y = 36 - Math.sin(t * Math.PI) * 28; p.poly([[2, 44], [40, 44], [34, 52], [6, 52]], '#e0342b').r(6, 44, 30, 2, '#fff').ell(20, 24, 4, 4, '#eda668').ell(20, 21, 7, 2, '#f2cf62').r(16, 28, 8, 16, '#7a7040').line(24, 30, 34, 14, '#3a1c10');
    for (let i = 0; i <= 20; i++) { const u = i / 20 * t; p.d(34 + (x - 34) * (u / (t || 1)), 14 + (y - 14) * (u / (t || 1)) - Math.sin((u / (t || 1)) * Math.PI) * 6, '#fff'); } p.ell(x, y, 3, 2, '#ffd24a'); for (let i = 0; i < 7; i++) p.ell(W - 30 + (i * 5) % 22, 46 + (i * 7) % 12, 5, 2, i % 2 ? '#2f9e3c' : '#4fbf4c');
  } else if (n === 2) { p.r(0, 0, W, H, '#0a1430'); const c = p.sub ||= [cadence('stopgo', 156), cadence('hop', 156)]; ['stopgo', 'hop'].forEach((id, i) => { const q = new Px(156, 33, c[i]); drawCadence(q, id, f / 1.7); g.drawImage(c[i], (W - 156) >> 1, i * 34 + 1); }); }
  else if (n === 3) { p.r(0, 0, W, H, half ? '#8c1420' : '#0f1c40'); for (let i = 0; i < 14; i++) p.poly([[W / 2, H / 2], [W / 2 + Math.cos(i * 0.449) * 200, H / 2 + Math.sin(i * 0.449) * 200], [W / 2 + Math.cos(i * 0.449 + 0.2) * 200, H / 2 + Math.sin(i * 0.449 + 0.2) * 200]], half ? '#c02828' : '#1c3a7c'); const s = p.st ||= bigCanvas('STRIKE!', { ramp: 'red', up: 2, rim: '#fff3cf', depth: 1 }); g.drawImage(s, (W - s.width) >> 1, half ? 21 : 23); }
  else {
    p.r(0, 0, W, H, '#1c4a88'); const d = Math.floor(f / 14) % 2, fi = p.fi ||= drawFish('largemouth', 64), a = d ? (p.a1 ||= arrow('left')) : (p.a2 ||= arrow('right')), fx = d ? W - 74 : 10; for (let i = 0; i < 20; i++) p.r((i * 41 + f * 2) % W, (i * 17) % H, 5, 1, '#2a66b4');
    g.save(); if (d) { g.translate(fx + 64, 0); g.scale(-1, 1); g.drawImage(fi, 0, 6); } else g.drawImage(fi, fx, 6); g.restore(); g.drawImage(a, d ? 14 : W - 60, 4 + (half ? 0 : 1)); stamp(g, 'LEAN', d ? 27 : W - 47, 42, PAL.cream, { bold: true, shadow: PAL.ink });
    const t = 0.55 + Math.sin(f * 0.2) * 0.28; for (let i = 0; i < 30; i++) { const v = i / 30, c = v < 0.35 ? '#5ab8f0' : v < 0.75 ? '#6fe04c' : v < 0.88 ? '#ff9a30' : '#ff5040'; p.r(((W - 150) >> 1) + i * 5, 55, 4, 9, v < t ? c : '#0a1430'); }
  }
}
function howto(ctx, data, keep) {
  const S = keep || { i: 0 }, p = new Px(176, 69), body = h('div.htxt'), tch = h('div.htch'), ttl = text('', { bold: true, one: true, color: 'brass' }), cnt = text('', { one: true, color: 'dim' });
  const chips = (l, list, i) => h('div.ctl', h('div.row', ic(i), text(l, { one: true, color: 'dim' })), list.map(([k, v]) => h('div.kv', h('span.key1', text(k, { one: true, bold: true, color: 'brown' })), text(v, {}))));
  const prev = btn('BACK', () => turn(-1)), next = btn('NEXT', () => turn(1), { cls: 'go' });
  const turn = (d) => { const j = S.i + d; if (j >= PAGES.length) return ctx.emit('close'); if (j < 0) return; S.i = j; paint(); ctx.emit('sfx', { name: 'ui_move' }); };
  function paint() { const q = PAGES[S.i]; ttl.set(`${S.i + 1}. ${q.t}`); cnt.set(`PAGE ${S.i + 1} OF 5`); body.textContent = ''; body.append(...q.d.map((d) => h('div.li', ic('fish'), text(d))), chips('KEYBOARD', q.k, 'keys')); tch.textContent = ''; tch.append(chips('TOUCH', q.p, 'hand')); prev.disabled = S.i === 0; next.tx.set(S.i === 4 ? 'DONE' : 'NEXT'); next.setAttribute('aria-label', S.i === 4 ? 'Done' : 'Next page'); picture(p, S.i, 6); if (prev.disabled && document.activeElement === document.body) next.focus(); body.scrollTop = 0; }
  const el = panel('howto', 'HOW TO FISH', () => ctx.emit('close'), h('div.hbody', h('div.hl', h('div.tank', art(p.c)), h('div.row.sb', ttl, cnt), tch), body), h('div.acts', prev, next)); paint();
  return { el, state: S, first: () => next, back: () => ctx.emit('close'), nav: (d) => { if (d === 'left' || d === 'right') { if (d === 'left' || S.i < 4) turn(d === 'right' ? 1 : -1); next.focus(); return true; } }, tick: (f) => { if (!ctx.reduced) picture(p, S.i, f); } };
}

/* ------------------------------------------------------------- options */
function options(ctx, data, keep) {
  const S = keep || { s: { retro: true, music: 0.6, sfx: 0.8, camShake: true, dayLength: 'normal', ...data.settings } }, s = S.s, send = () => ctx.emit('settings', { settings: { ...s } });
  const row = (label, sub, paint, adjust, click) => { const v = h('span.ov'), e = h('button.opt', { type: 'button', onclick: (ev) => { if (ev.target.closest?.('.st')) return; click ? click() : adjust(1); } }, h('span.ol', text(label, { bold: true, one: true, color: 'brass' }), text(sub, { color: 'dim' })), v); const re = () => { const said = paint(v); e.setAttribute('aria-label', `${label}: ${said}`); }; e.adjust = (d) => { adjust(d); re(); send(); }; const c0 = click; click = () => { (c0 || (() => adjust(1)))(); re(); send(); }; re(); return e; };
  const tog = (label, sub, k, a, b) => row(label, sub, (v) => { v.textContent = ''; v.append(h('span.tg' + (s[k] ? '.on' : ''), text(a, { one: true, bold: true, color: s[k] ? 'brown' : 'dim' })), h('span.tg' + (s[k] ? '' : '.on'), text(b, { one: true, bold: true, color: s[k] ? 'dim' : 'brown' }))); return s[k] ? a : b; }, () => { s[k] = !s[k]; });
  const vol = (label, sub, k) => { const b = segBar(68, 11, { segs: 10, colors: HEAT.slice(1, 3) }), st = (d) => h('span.st', { onclick: () => { e.adjust(d); e.focus(); } }, text(d < 0 ? '-' : '+', { one: true, bold: true, color: 'brown' })), box = [st(-1), b, st(1)]; const e = row(label, sub, (v) => { if (!v.firstChild) v.append(...box); b.set(s[k]); return `${Math.round(s[k] * 100)} percent`; }, (d) => { s[k] = Math.round(clamp01(s[k] + d * 0.1) * 10) / 10; }, () => { s[k] = s[k] >= 1 ? 0 : Math.round((s[k] + 0.1) * 10) / 10; }); return e; };
  const D = ['short', 'normal', 'long'];
  const rows = [tog('PICTURE', 'Chunky 16-bit or clean and sharp', 'retro', '16-BIT', 'HI-RES'), vol('MUSIC', 'FM synth tunes', 'music'), vol('SOUND', 'Splashes, reels, Hank', 'sfx'), tog('CAMERA SHAKE', 'Rattle on big strikes', 'camShake', 'ON', 'OFF'), row('DAY LENGTH', '7, 11 or 18 minutes', (v) => { v.textContent = ''; v.append(...D.map((d) => h('span.tg' + (s.dayLength === d ? '.on' : ''), text(d.toUpperCase(), { one: true, bold: true, color: s.dayLength === d ? 'brown' : 'dim' })))); return s.dayLength; }, (d) => { s.dayLength = D[(D.indexOf(s.dayLength) + d + 3) % 3]; })];
  return { el: panel('options', 'OPTIONS', () => ctx.emit('close'), h('div.opts', rows)), state: S, first: () => rows[0], back: () => ctx.emit('close') };
}

/* ------------------------------------------------------------- pause */
function pause(ctx) {
  const b = (l, f, o) => btn(l, f, o), first = b('KEEP FISHING', () => ctx.emit('resume'), { cls: 'go' });
  return { el: h('div.panel.pause', h('div.hd', text('PAUSED', { big: 'gold' })), h('div.pcol', first, b('TACKLE BOX', () => ctx.emit('open', { screen: 'tackle' })), b('HOW TO FISH', () => ctx.emit('open', { screen: 'howto' })), b('OPTIONS', () => ctx.emit('open', { screen: 'options' })), b('HEAD IN EARLY', () => ctx.emit('headin')), b('QUIT TO TITLE', () => ctx.emit('quit'), { cls: 'red', color: 'cream' }))), first: () => first, back: () => ctx.emit('resume') };
}

/* ------------------------------------------------------------- weigh-in */
function dial(p, v, mx, bump) {
  p.clear(); const cx = 48, cy = 46; p.r(20, 84, 56, 8, '#3a1c10').r(24, 80, 48, 6, '#7a4322').r(24, 80, 48, 1, '#d08a4a'); p.ell(cx, cy, 44, 44, PAL.ink).ell(cx, cy, 42, 42, '#e09a28').ell(cx, cy, 42, 42, '#fff0a0', (x, y) => x + y < 62).ell(cx, cy, 38, 38, PAL.ink).ell(cx, cy, 36.5, 36.5, '#fff3cf');
  const A = (q) => -Math.PI * 1.25 + clamp01(q / mx) * Math.PI * 1.5, st = mx > 100 ? 50 : mx > 40 ? 20 : mx >= 20 ? 5 : mx > 10 ? 2 : 1;
  for (let i = 0; i <= mx; i += mx > 40 ? 5 : 1) { const a = A(i), m = i % st === 0; p.line(cx + Math.cos(a) * 34, cy + Math.sin(a) * 34, cx + Math.cos(a) * (m ? 28 : 31), cy + Math.sin(a) * (m ? 28 : 31), i > mx * 0.8 ? '#e0342b' : '#3a1c10'); if (m) stamp(p.g, String(i), Math.round(cx + Math.cos(a) * 22) + 1, Math.round(cy + Math.sin(a) * 22) - 3, '#3a1c10', { align: 'center' }); }
  const a = A(v + bump); p.line(cx - Math.cos(a) * 8, cy - Math.sin(a) * 8, cx + Math.cos(a) * 30, cy + Math.sin(a) * 30, '#e0342b', 2).ell(cx, cy, 4, 4, PAL.ink).ell(cx, cy, 2.4, 2.4, '#ffd24a');
}
function weighin(ctx, data, keep) {
  const bag = [...(data.bag || [])].sort((a, b) => a.weight - b.weight), total = data.total ?? bag.reduce((s, f) => s + f.weight, 0), mx = [10, 15, 20, 30, 40, 60, 80, 100, 150].find((m) => m >= total * 1.08) || 250, S = keep || { done: false };
  const d = new Px(96, 94), num = text('0.00', { big: 'gold', up: 2, depth: 1 }), fly = h('div.fly'), tally = h('div.tally'), hank = hankBox(), cv = hank.querySelector('canvas'), say = h('div.bubble'), board2 = h('div.lead-b', h('div.soon', text('STANDINGS TO FOLLOW', { color: 'dim', one: true }))), award = h('div.award');
  const speak = (s) => { say.textContent = ''; say.append(text(s, { color: 'brown' })); talkT = 14; }; let talkT = 0, at = -1, shown = 0, target = 0, v = 0, wait = 6, kick = 0;
  const next = btn(S.done ? 'DONE' : 'SKIP', () => { if (!S.done) finish(); else ctx.emit('done'); }, { cls: 'go' });
  const rows = (data.standings || []).map((r, i) => ({ ...r, i }));
  function addTally(f) { tally.append(h('div.ty', ctx.pics.fish(f.species, f.len, 44, { maxH: 26 }), text(f.weight.toFixed(2), { one: true, bold: true }))); }
  function standings(anim) {
    board2.textContent = ''; board2.append(h('div.lr.lh', text('', { one: true }), text('ANGLER', { one: true, color: 'dim' }), text('BIG', { one: true, color: 'dim' }), text('TOTAL', { one: true, color: 'dim' })));
    rows.forEach((r) => board2.append(h('div.lr' + (r.you ? '.you' : ''), { style: anim ? { animationDelay: `${(rows.length - r.i) * 140}ms` } : { animation: 'none' } }, text(String(r.i + 1), { one: true, bold: true, color: r.i < 3 ? 'brass' : 'dim' }), text(r.name, { one: true, bold: !!r.you, color: r.you ? 'brass' : 'cream' }), text((r.big || 0).toFixed(2), { one: true, color: 'dim' }), text((r.total || 0).toFixed(2), { one: true, bold: true, color: r.you ? 'green' : 'cream' }))));
  }
  function finish() { S.done = true; while (shown < bag.length) addTally(bag[shown++]); fly.textContent = ''; v = target = total; num.set(total.toFixed(2)); dial(d, v, mx, 0); const p = rows.findIndex((r) => r.you) + 1; speak(!bag.length ? 'Zeroed, huh? Lake does that. Come back tomorrow.' : p === 1 ? 'Well I will be. We got us a new champion!' : p <= 3 ? `Number ${p}! That is a check, friend.` : `${p}th place. Respectable sack. They will bite tomorrow.`); el.classList.add('fin'); standings(true); next.tx.set('DONE'); next.setAttribute('aria-label', 'Done'); next.focus({ preventScroll: true }); if (p === 1) el.classList.add('win'); award.textContent = ''; if (p) award.append(text(p + (['', 'ST', 'ND', 'RD'][p] || 'TH'), { big: p === 1 ? 'gold' : p <= 3 ? 'sky' : 'steel', up: 2 }), text(p === 1 ? 'CHAMPION' : 'PLACE', { one: true, bold: true, color: 'brass' })); if (bag.length) award.append(text(`BIG FISH ${(data.big || 0).toFixed(2)}`, { one: true })); }
  const el = panel('weigh', 'THE WEIGH-IN', null, h('div.wbody', h('div.scale', h('div.dialbox', art(d.c), fly), h('div.num', num, text('POUNDS', { one: true, color: 'dim' })), award), h('div.wr', h('div.talk', hank, say), tally, board2)), h('div.acts', next));
  dial(d, 0, mx, 0); if (S.done) finish(); else speak(bag.length ? 'Alright, let\'s see what you drug in here.' : 'Go on, tip that livewell out for me.');
  return { el, state: S, first: () => next, tick: (f) => {
    drawHank(cv, { talk: talkT-- > 0 && f % 4 < 2, blink: f % 50 > 47 }); if (S.done) return;
    if (ctx.reduced) return finish();
    if (Math.abs(target - v) > 0.004) { const s = Math.max(0.06, (target - v) * 0.22); v = Math.min(target, v + s); num.set(v.toFixed(2)); }
    kick *= -0.72; if (Math.abs(kick) < 0.05) kick = 0; dial(d, v, mx, kick);
    if (--wait > 0) return;
    if (at >= 0 && shown <= at) { addTally(bag[at]); shown = at + 1; fly.textContent = ''; }
    at++; if (at >= bag.length) { if (Math.abs(target - v) < 0.01) finish(); else { at--; wait = 3; } return; }
    const q = bag[at]; fly.textContent = ''; fly.append(h('div.fl', art(drawFish(q.species, 74)))); wait = 19; setTimeout(() => { if (S.done || !el.isConnected) return; target += q.weight; kick = mx * 0.12; ctx.emit('sfx', { name: 'thump' }); if (at === bag.length - 1 && q.weight > 4) speak(`Ooh wee! ${wt(q.weight)}. That is a mule.`); else speak(`${wt(q.weight)}. ${['Good one.', 'That will help.', 'Pretty fish.', 'Now we are talking.'][at % 4]}`); }, 480);
  } };
}

export const SCREENS = { title, water, briefing, tackle, catch: katch, log, howto, options, pause, map, weighin };
