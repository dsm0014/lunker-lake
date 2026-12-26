// WebAudio side: mixer graph, sample bank, sequencer, continuous layers, effect voices.
// Works against any BaseAudioContext, so tools/dev-audio.html can bounce everything through OfflineAudioContext.
import { TRACKS, compile } from './songs.js';
import { SFX } from './sfx.js';
import { render, noteKey, zone, trackKeys, sfxKeys, loopKeys } from './render.js';
import { PATCHES } from './fm.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---- sample bank ------------------------------------------------------------------------------------------------
export class Bank {
  constructor() { this.raw = new Map(); this.buf = new Map(); this.queue = []; this.worker = null; }
  /** Render everything in a worker, in the order given; falls back to pump() slices on the main thread. */
  start(keys) {
    this.queue = keys.slice();
    try {
      const w = (this.worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }));
      w.onmessage = ({ data: m }) => { if (m.data && !this.has(m.key)) this.raw.set(m.key, m); if (this.queue.every((k) => this.has(k))) this.kill(); };
      w.onerror = () => this.kill();
      w.postMessage(keys);
    } catch { this.worker = null; }
  }
  kill() { if (this.worker) this.worker.terminate(); this.worker = null; }
  has(k) { return this.raw.has(k) || this.buf.has(k); }
  ready(keys) { return keys.every((k) => this.has(k)); }
  prefer(keys) { const want = keys.filter((k) => !this.has(k)); if (!want.length) return; if (this.worker) this.worker.postMessage(want); else this.queue = [...want, ...this.queue]; }
  pump(ms) { // only does work when there is no worker
    if (this.worker) return;
    const t = performance.now();
    while (this.queue.length && performance.now() - t < ms) { const k = this.queue.shift(); if (!this.has(k)) this.raw.set(k, render(k)); }
  }
  get(ctx, k) {
    let b = this.buf.get(k);
    if (!b) {
      const r = this.raw.get(k) || render(k); // late: render it right here (a few ms at most)
      b = ctx.createBuffer(1, r.data.length, r.sr);
      b.getChannelData(0).set(r.data);
      this.buf.set(k, b); this.raw.delete(k);
    }
    return b;
  }
}
export const allKeys = () => [...new Set([...trackKeys('title'), ...sfxKeys(), ...loopKeys(), ...trackKeys('cruise'), ...trackKeys('fishing'), ...trackKeys('fight'), ...trackKeys('weighin')])];

// ---- sequencer: one playing track ---------------------------------------------------------------------------------
class Player {
  constructor(eng, name, t0, section, fadeIn) {
    const ctx = eng.ctx, song = compile(name);
    this.eng = eng; this.name = name; this.song = song; this.i = 0; this.loop = 0; this.live = []; this.end = Infinity;
    const start = song.starts[section] || 0;
    while (this.i < song.events.length && song.events[this.i].step < start) this.i++;
    this.t0 = t0 - start * song.stepDur;
    this.bus = ctx.createGain();
    const g = this.bus.gain;
    if (fadeIn > 0) { g.setValueAtTime(0, t0); g.linearRampToValueAtTime(song.track.gain, t0 + fadeIn); } else g.value = song.track.gain;
    this.bus.connect(eng.musicIn);
    // dotted-eighth echo, one per track
    this.echo = ctx.createDelay(1); this.echo.delayTime.value = song.stepDur * 3;
    const fb = ctx.createGain(), lp = ctx.createBiquadFilter();
    fb.gain.value = 0.32; lp.type = 'lowpass'; lp.frequency.value = 2600;
    this.echo.connect(lp); lp.connect(fb); fb.connect(this.echo); lp.connect(this.bus);
    this.parts = {};
    for (const [n, P] of Object.entries(song.track.parts)) {
      const pg = ctx.createGain(), lv = P.layer ? this.layerGain(P) : 1;
      pg.gain.value = P.gain * lv;
      eng.pan(pg, P.pan || 0).connect(this.bus);
      if (P.echo) { const s = ctx.createGain(); s.gain.value = P.echo; pg.connect(s); s.connect(this.echo); }
      this.parts[n] = { g: pg, P, lv, rel: P.inst ? PATCHES[P.inst].rel : 0 };
    }
  }
  layerGain(P) { const f = P.floor || 0; return f + (1 - f) * ss(P.layer[0], P.layer[1], this.eng.p.tension); }
  layers(t) { for (const n in this.parts) { const q = this.parts[n]; if (!q.P.layer) continue; const v = this.layerGain(q.P); if (Math.abs(v - q.lv) > 0.004) { q.lv = v; q.g.gain.setTargetAtTime(q.P.gain * v, t, 0.18); } } }
  time(e) { const s = this.song; return this.t0 + (this.loop * s.steps + e.step + (e.step & 1 ? s.swing : 0)) * s.stepDur; }
  schedule(now, until) {
    const s = this.song, lim = Math.min(until, this.end);
    for (;;) {
      const e = s.events[this.i];
      let t = this.time(e);
      if (t >= lim) return;
      if (t < now) { const lag = now + 0.03 - t; this.t0 += lag; t += lag; } // woke up late: slide the song, never burst
      this.play(e, t);
      if (++this.i >= s.events.length) { this.i = 0; this.loop++; }
    }
  }
  play(e, t) {
    const { ctx, bank } = this.eng, q = this.parts[e.part];
    this.live = this.live.filter((x) => x > t);
    if (this.live.length > 40 && e.vel < 0.8) return; // voice limit: soft notes go first
    if (q.P.layer && q.lv < 0.01 && !this.eng.p.tension) return;
    const g = ctx.createGain(), human = 1 - 0.1 * Math.abs(Math.sin(e.step * 12.9 + this.loop));
    g.connect(q.g);
    if (e.drum) {
      const src = ctx.createBufferSource(); src.buffer = bank.get(ctx, `d:${e.drum}`);
      g.gain.value = e.vel * human; src.connect(g); src.start(t);
      src.onended = () => g.disconnect();
      this.live.push(t + src.buffer.duration); return;
    }
    const inst = q.P.inst, off = t + Math.max(0.03, e.dur * this.song.stepDur - 0.012), stop = off + q.rel;
    const v = e.vel * human / Math.pow(e.midi.length, 0.35);
    g.gain.setValueAtTime(v, t); g.gain.setValueAtTime(v, off); g.gain.linearRampToValueAtTime(0, stop);
    e.midi.forEach((m, i) => {
      const src = ctx.createBufferSource(), r = Math.pow(2, (m - zone(m)) / 12), R = src.playbackRate;
      src.buffer = bank.get(ctx, noteKey(inst, m));
      R.value = r;
      if (e.bend) { R.setValueAtTime(r * 0.8909, t); R.linearRampToValueAtTime(r, t + 0.085); }
      if (e.fall) { R.setValueAtTime(r, off - 0.06); R.linearRampToValueAtTime(r * 0.8, stop); }
      src.connect(g); src.start(t); src.stop(stop + 0.01);
      if (!i) src.onended = () => g.disconnect();
      this.live.push(Math.min(stop, t + src.buffer.duration));
    });
  }
  /** index of the section playing at time t (so a track can pick up where it left off) */
  sectionAt(t) { const s = this.song, st = ((t - this.t0) / s.stepDur) % s.steps; let k = 0; s.starts.forEach((x, i) => { if (x <= st) k = i; }); return k; }
  stop(t, fade) {
    const g = this.bus.gain;
    if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t); else { g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); }
    g.linearRampToValueAtTime(0, t + fade); this.end = t + fade;
  }
  dispose() { this.bus.disconnect(); this.echo.disconnect(); }
}

// ---- a continuous looping layer; its source only exists while audible ---------------------------------------------
class Loop {
  constructor(eng, name, dest, { lp = 0, tau = 0.08 } = {}) { Object.assign(this, { eng, name, dest, lp, tau, src: null, level: 0, rate: 1, cut: 0, quiet: 0 }); }
  set(t, level, rate = 1, cut = 0) {
    const { ctx, bank } = this.eng;
    if (level > 0.0005 && !this.src) {
      const s = (this.src = ctx.createBufferSource()); s.buffer = bank.get(ctx, `l:${this.name}`); s.loop = true; s.playbackRate.value = rate;
      this.g = ctx.createGain(); this.g.gain.value = 0;
      if (this.lp) { this.f = ctx.createBiquadFilter(); this.f.type = 'lowpass'; this.f.frequency.value = cut || this.lp; s.connect(this.f); this.f.connect(this.g); } else s.connect(this.g);
      this.g.connect(this.dest); s.start(t); this.level = 0; this.rate = rate; this.cut = cut;
    }
    if (!this.src) return;
    if (Math.abs(level - this.level) > 0.002 || (level === 0 && this.level !== 0)) { this.g.gain.setTargetAtTime(level, t, this.tau); this.level = level; }
    if (Math.abs(rate - this.rate) > 0.004) { this.src.playbackRate.setTargetAtTime(rate, t, this.tau); this.rate = rate; }
    if (this.f && Math.abs(cut - this.cut) > 20) { this.f.frequency.setTargetAtTime(cut, t, this.tau); this.cut = cut; }
    if (level > 0) this.quiet = 0;
    else if (!this.quiet) this.quiet = t + this.tau * 10;
    else if (t > this.quiet) { this.src.stop(); this.src.disconnect(); this.g.disconnect(); this.src = null; this.quiet = 0; }
  }
}

export const PARAMS = { engine: 0, reel: 0, drag: 0, underwater: 0, tension: 0, wind: 0, rain: 0, hour: 7, ambience: 1 };
const MAX_SFX = 14;

export class Engine {
  constructor(ctx, bank, { p, vol } = {}) {
    this.ctx = ctx; this.bank = bank; this.p = p || { ...PARAMS }; this.vol = vol || { music: 1, sfx: 1 }; this.isMuted = false;
    this.player = null; this.fading = []; this.want = null; this.wantAt = 0; this.resume = {}; this.voices = []; this.last = {};
    this.nextLife = 0; this.uw = -1; this.rnd = Math.random;
    const G = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    const LP = (f, to) => { const b = ctx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = f; b.Q.value = 0.5; b.connect(to); return b; };
    this.master = G(1, ctx.destination);
    // limiter: fast compressor, then a soft-knee shaper that physically cannot exceed +-0.95
    const clip = ctx.createWaveShaper(), n = 2049, curve = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 4 - 2, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.25 * Math.tanh((a - 0.7) / 0.25)); }
    clip.curve = curve; clip.connect(this.master);
    const post = G(0.5 * 0.66, clip); // 0.5: shaper input range is +-2; 0.66: undo the compressor's built-in makeup gain
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -9; comp.knee.value = 6; comp.ratio.value = 12; comp.attack.value = 0.003; comp.release.value = 0.14;
    comp.connect(post);
    this.musicVol = G(this.curve(this.vol.music), comp);
    this.duck = G(1, this.musicVol);
    // console-to-TV-speaker tilt: less sub, more pick and stick
    const shelf = (type, f, db, to) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.gain.value = db; b.connect(to); return b; };
    this.musicIn = LP(18000, shelf('lowshelf', 130, -3.5, shelf('highshelf', 1500, 5, this.duck)));
    this.sfxVol = G(this.curve(this.vol.sfx), comp);
    this.ui = LP(18000, this.sfxVol);
    this.world = LP(18000, this.sfxVol);
    const L = (name, dest, o) => new Loop(this, name, dest, o);
    this.loops = { idle: L('idle', this.world, { tau: 0.12 }), rev: L('rev', this.world, { lp: 1200, tau: 0.12 }), reel: L('reel', this.ui, { tau: 0.04 }), drag: L('drag', this.ui, { tau: 0.035 }),
      wind: L('wind', this.world, { tau: 0.6 }), rain: L('rain', this.world, { tau: 0.6 }), lap: L('lap', this.world, { tau: 0.8 }), under: L('under', this.sfxVol, { tau: 0.2 }) };
  }
  curve(v) { return Math.pow(clamp(v, 0, 1), 1.5); }
  pan(node, v) {
    if (!v || !this.ctx.createStereoPanner) return node;
    const p = this.ctx.createStereoPanner(); p.pan.value = clamp(v, -1, 1); node.connect(p); return p;
  }
  applyVolume() {
    const t = this.ctx.currentTime;
    this.musicVol.gain.setTargetAtTime(this.curve(this.vol.music), t, 0.03);
    this.sfxVol.gain.setTargetAtTime(this.curve(this.vol.sfx), t, 0.03);
    this.master.gain.setTargetAtTime(this.isMuted ? 0 : 1, t, 0.015);
  }

  // -- music
  music(name) {
    if (name === this.want) return;
    if (name !== null && !TRACKS[name]) return;
    this.want = name; this.wantAt = this.ctx.currentTime;
    if (name) this.bank.prefer(trackKeys(name));
  }
  switchTrack(t) {
    const cur = this.player, name = this.want;
    if ((cur ? cur.name : null) === name) return;
    if (name && !this.bank.ready(trackKeys(name)) && this.ctx.currentTime - this.wantAt < 4) return; // old track keeps playing until the new one is rendered
    const quick = name === 'fight' || name === 'weighin', fade = quick ? 0.35 : name ? 1.1 : 0.8;
    if (cur) {
      if (cur.name === 'fishing' || cur.name === 'cruise') this.resume[cur.name] = cur.sectionAt(t);
      cur.stop(t, fade); this.fading.push(cur);
    }
    this.player = name ? new Player(this, name, t + 0.05, this.resume[name] || 0, cur && !quick ? fade : 0) : null;
  }

  // -- effects
  sfx(name, opts, when) {
    const d = typeof name === 'string' && Object.prototype.hasOwnProperty.call(SFX, name) ? SFX[name] : null;
    if (!d) return;
    const ctx = this.ctx, t = Math.max(ctx.currentTime, when || 0), o = opts || {};
    if (t - (this.last[name] ?? -9) < (d.gap ?? 0.02)) return;
    const num = (v, dflt, a, b) => (Number.isFinite(v) ? clamp(v, a, b) : dflt);
    const gain = num(o.gain, 1, 0, 2); if (gain === 0) return;
    this.last[name] = t;
    this.voices = this.voices.filter((v) => v.end > t);
    if (this.voices.length >= MAX_SFX) { const v = this.voices.shift(); v.g.gain.setTargetAtTime(0, t, 0.01); v.src.stop(t + 0.06); }
    const src = ctx.createBufferSource(), g = ctx.createGain(), fixed = d.ui || d.duck;
    src.buffer = this.bank.get(ctx, `s:${name}:${d.vars ? (this.rnd() * d.vars) | 0 : 0}`);
    const rate = (src.playbackRate.value = num(o.pitch, 1, 0.25, 4) * (fixed ? 1 : 0.96 + 0.08 * this.rnd()));
    g.gain.value = d.gain * gain; src.connect(g);
    const out = this.pan(g, num(o.pan, 0, -1, 1)); out.connect(d.ui ? this.ui : name.startsWith('_bub') ? this.sfxVol : this.world);
    src.onended = () => out.disconnect();
    src.start(t);
    const end = t + src.buffer.duration / rate;
    this.voices.push({ src, g, end });
    if (d.duck) { const a = this.duck.gain; a.cancelScheduledValues(t); a.setTargetAtTime(d.duck[0], t, 0.03); a.setTargetAtTime(1, t + d.duck[1], 0.35); }
  }

  // -- continuous layers
  apply(t) {
    const p = this.p, L = this.loops, e = p.engine, uw = p.underwater > 0.5 ? 1 : 0;
    L.idle.set(t, e > 0 ? 0.25 * (1 - ss(0.12, 0.42, e)) : 0, 0.85 + 1.9 * e);
    L.rev.set(t, e > 0 ? 0.21 * ss(0.05, 0.5, e) : 0, 0.42 + 0.95 * e, 700 + 4200 * e * e);
    L.reel.set(t, p.reel > 0.01 ? 0.07 + 0.11 * p.reel : 0, 0.5 + 1.0 * p.reel);
    L.drag.set(t, p.drag > 0.01 ? 0.06 + 0.2 * p.drag : 0, 0.7 + 0.55 * p.drag + (p.drag > 0.01 ? 0.05 * Math.sin(t * 23) + 0.04 * Math.sin(t * 9.1) : 0));
    L.wind.set(t, 0.24 * p.wind * p.wind + 0.05 * p.wind, 0.8 + 0.45 * p.wind);
    L.rain.set(t, 0.21 * p.rain, 1);
    L.lap.set(t, 0.075 * p.ambience * (1 - ss(0.05, 0.4, e)) * (uw ? 0 : 1), 1);
    L.under.set(t, uw ? 0.3 : 0, 1);
    if (uw !== this.uw) {
      const first = this.uw < 0; this.uw = uw;
      const f = (n, hz) => { if (first) n.frequency.value = hz; else n.frequency.setTargetAtTime(hz, t, 0.07); };
      f(this.musicIn, uw ? 1500 : 18000); f(this.ui, uw ? 4200 : 18000); f(this.world, uw ? 620 : 18000);
    }
    if (this.player) this.player.layers(t);
  }
  life(t) { // birds and frogs above, stray bubbles below
    if (t < this.nextLife) return;
    const p = this.p, r = this.rnd, first = !this.nextLife;
    this.nextLife = t + (p.underwater > 0.5 ? 1.2 + 2.6 * r() : 2.2 + 6 * r());
    if (first || !p.ambience) return;
    if (p.underwater > 0.5) return this.sfx(`_bub${(r() * 3) | 0}`, { pan: r() * 1.4 - 0.7, gain: 0.5 + 0.5 * r() });
    if (p.engine > 0.3 || this.want === 'fight' || this.want === 'weighin') return;
    const dawn = 1 - ss(7.5, 11, p.hour), roll = r();
    if (roll > 0.35 + 0.6 * dawn) return;
    const frog = r() < 0.12 + 0.4 * (1 - ss(6, 7.5, p.hour)) + 0.35 * p.rain;
    if (!frog && p.rain > 0.5) return;
    this.sfx(frog ? `_frog${(r() * 2) | 0}` : `_bird${(r() * 3) | 0}`, { pan: r() * 1.7 - 0.85, gain: p.ambience * (0.4 + 0.6 * r()) });
  }

  tick(ahead) {
    const t = this.ctx.currentTime;
    this.switchTrack(t); this.apply(t); this.life(t);
    if (this.player) this.player.schedule(t, t + ahead);
    if (this.fading.length) this.fading = this.fading.filter((f) => { if (t > f.end + 0.6) { f.dispose(); return false; } f.schedule(t, t + ahead); return true; });
  }
}
