// createAudio(): the game-facing facade. Everything is safe to call before unlock(), or with no WebAudio at all.
import { Engine, Bank, PARAMS, allKeys } from './engine.js';

const TICK = 40, AHEAD = 0.22;

export function createAudio() {
  const G = globalThis, AC = G.AudioContext || G.webkitAudioContext, doc = G.document;
  const p = { ...PARAMS }, vol = { music: 1, sfx: 1 };
  let ctx = null, eng = null, bank = null, track = null, muted = false, timer = 0, lastTick = 0, ahead = AHEAD;

  if (AC) { bank = new Bank(); try { bank.start(allKeys()); } catch { /* samples then render on demand */ } }

  const hidden = () => !!(doc && doc.hidden);
  const quiet = (pr) => { if (pr && pr.catch) pr.catch(() => {}); };
  const tick = () => {
    const now = performance.now(), gap = (now - lastTick) / 1000; lastTick = now;
    // throttled or janky timers: look further ahead, then relax back
    ahead = Math.max(AHEAD, Math.min(2.4, gap * 1.8), ahead * 0.98);
    if (ctx.state !== 'running') return;
    bank.pump(5);
    eng.tick(ahead);
  };
  const run = (on) => {
    if (!ctx) return;
    if (on) { if (ctx.state !== 'running') quiet(ctx.resume()); lastTick = performance.now(); if (!timer) timer = setInterval(tick, TICK); }
    else { clearInterval(timer); timer = 0; if (ctx.state === 'running') quiet(ctx.suspend()); }
  };
  if (doc && AC) {
    doc.addEventListener('visibilitychange', () => run(!hidden()));
    G.addEventListener?.('pageshow', () => run(!hidden()));
  }

  return {
    /** Call inside a user gesture. Cheap to call on every gesture: it also revives a context iOS has interrupted. */
    unlock() {
      if (!AC) return;
      if (!ctx) {
        try {
          ctx = new AC({ latencyHint: 'interactive' });
          eng = new Engine(ctx, bank, { p, vol });
          eng.isMuted = muted; if (muted) eng.master.gain.value = 0;
          eng.music(track);
          const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 64, 22050); s.connect(ctx.destination); s.start(); // iOS wants a sound in the gesture
        } catch { ctx = eng = null; return; }
      }
      if (!hidden()) run(true);
    },
    music(name) { track = name || null; if (eng) eng.music(track); },
    sfx(name, opts) { if (eng && ctx.state === 'running' && !muted) eng.sfx(name, opts); },
    /** engine reel drag underwater tension wind rain: 0..1. Extras: 'hour' (0..24, birds/frogs by time of day), 'ambience' (0..1). */
    set(param, value) {
      const v = Number(value);
      if (!Object.prototype.hasOwnProperty.call(PARAMS, param) || !Number.isFinite(v)) return;
      p[param] = param === 'hour' ? v : v < 0 ? 0 : v > 1 ? 1 : v;
    },
    volume(v) {
      for (const k of ['music', 'sfx']) if (v && Number.isFinite(v[k])) vol[k] = Math.min(1, Math.max(0, v[k]));
      if (eng) eng.applyVolume();
      return { ...vol };
    },
    get muted() { return muted; },
    set muted(m) { muted = !!m; if (eng) { eng.isMuted = muted; eng.applyVolume(); } },
    get state() { return ctx ? ctx.state : AC ? 'locked' : 'unavailable'; },
  };
}
