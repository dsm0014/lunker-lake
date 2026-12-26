// Reads the player's hands: which technique is being worked, and how well.
import { clamp, smoothstep } from '../core/rng.js';

const band = (x, a, b, c, d) => smoothstep(a, b, x) * (1 - smoothstep(c, d, x));
const IDS = ['slow', 'fast', 'stopgo', 'twitch', 'walk', 'pop', 'hop', 'drag', 'dead', 'jig', 'rip'];
const N = 12;

export function createTechnique() {
  const T = { id: null, quality: 0, match: 0, beat: 0 }; // public view
  const tw = new Float64Array(N), lf = new Float64Array(N), pz = new Float64Array(N), pl = new Float64Array(N);
  const score = {}; for (const k of IDS) score[k] = 0;
  let nt, nl, np, t, contReel, contBurn, burnOff, offT, lastReel, duty, analog, onBot, botT, idle, ripT, ripN, ripLast, ry, low, armed, rx, sweep, pend, pendT, q, avg;
  function reset() {
    tw.fill(-99); lf.fill(-99); pz.fill(-99); pl.fill(0); nt = nl = np = 0; t = 0; contReel = contBurn = 0; burnOff = 99; offT = 99; lastReel = 0; duty = 0; analog = 0;
    onBot = 0; botT = 99; idle = 0; ripT = 99; ripN = 0; ripLast = -99; ry = 0; low = 0; armed = true; rx = 0; sweep = 0; pend = null; pendT = 0; q = 0; avg = 0;
    T.id = null; T.quality = T.match = T.beat = 0;
  }
  reset();

  /** Regularity of recent beats inside a tempo band. Fills R. */
  const R = { n: 0, good: 0, rhythm: 1 };
  function rhythm(buf, count, a, b, c, d, windowS, gapOk) {
    let n = 0, sum = 0, sq = 0, g = 0, bad = 0;
    for (let i = 0; i < Math.min(count, N) - 1; i++) {
      const hi = buf[(count - 1 - i + N * 99) % N], lo = buf[(count - 2 - i + N * 99) % N];
      if (t - lo > windowS) break;
      const iv = hi - lo, s = band(iv, a, b, c, d);
      if (s > 0.15) { g += s; n++; sum += iv; sq += iv * iv; } else if (!(gapOk && iv > c && iv < 2.8)) bad++;
    }
    const m = n ? sum / n : 0, cv = n > 1 ? Math.sqrt(Math.max(0, sq / n - m * m)) / m : 0.12;
    R.n = n; R.good = n ? (g / n) * (n / (n + bad)) : 0; R.rhythm = 1 - clamp((cv - 0.12) * 0.9, 0, 0.5);
  }
  const last = (buf, count) => (count ? buf[(count - 1) % N] : -99);

  function step(dt, input, L) {
    t += dt; const kind = L.spec.kind, works = L.spec.works;
    const burn = !!input.burn, reeling = burn || (input.reel || 0) > 0.12;
    let act = reeling, beat = false;
    // reel segments
    if (reeling) {
      if (offT > 0.2) { if (lastReel > 0.2 && offT < 6) { pz[np % N] = t; pl[np % N] = offT; np++; } contReel = 0; beat = true; }
      offT = 0; contReel += dt; lastReel = contReel;
    } else { if (offT <= 0.2 && offT + dt > 0.2) beat = true; offT += dt; if (offT > 0.2) contReel = 0; }
    if (burn) { contBurn += dt; burnOff = 0; } else { burnOff += dt; if (burnOff > 0.25) contBurn = 0; }
    duty += ((reeling ? 1 : 0) - duty) * (1 - Math.exp(-dt / 1.5));
    if (reeling) analog += ((burn ? 1 : input.reel) - analog) * Math.min(1, 4 * dt);
    if (L.onBottom) botT = 0; else botT += dt;
    onBot += ((botT < 0.35 ? 1 : 0) - onBot) * (1 - Math.exp(-dt / 0.9));
    // rod lifts
    const y = clamp(input.rodY || 0, -1, 1); ry += clamp(y - ry, -5 * dt, 5 * dt);
    if (ry < low) low = ry; if (armed && ry > low + 0.55) { armed = false; lf[nl++ % N] = t; beat = true; snap(L); }
    if (!armed && y < 0.35 && ry < 0.45) { armed = true; low = ry; }
    if (Math.abs(y - ry) > 0.03) act = true;
    const x = clamp(input.rodX || 0, -1, 1), mx = clamp(x - rx, -4 * dt, 4 * dt); rx += mx;
    sweep += (Math.min(1, Math.abs(mx) / dt / 1.5) - sweep) * (1 - Math.exp(-dt / 1.2)); if (Math.abs(mx) > 0.002) act = true;
    if (input.twitch) { tw[nt++ % N] = t; lf[nl++ % N] = t; act = true; beat = true; snap(L); }
    idle = act ? 0 : idle + dt; ripT += dt;
    T.beat = beat ? 1 : Math.max(0, T.beat - dt / 0.35);

    const sinceTw = t - last(tw, nt), sinceLf = t - last(lf, nl), top = kind === 'topwater', busy = sinceTw < 1.2 ? 0.45 : 1;
    // steady retrieves
    score.slow = burn || !reeling ? (offT < 0.2 && burnOff > 0.3 ? score.slow : 0) : smoothstep(0.35, 1.5, contReel) * busy * smoothstep(0.1, 0.3, analog);
    score.fast = contBurn > 0 ? smoothstep(0.15, 0.9, contBurn) * (sinceTw < 0.8 ? 0.6 : 1) : 0;
    // stop & go
    let good = 0;
    for (let i = 0; i < N; i++) if (t - pz[i] < 5.5) good += band(pl[i], 0.25, 0.4, 1.6, 2.4);
    if (offT > 0.2 && offT < 2.6 && lastReel > 0.35) good += 0.75 * band(offT, 0.15, 0.4, 1.7, 2.5);
    score.stopgo = (kind === 'bottom' ? 0.4 : 1) * Math.min(1, good * 0.62) * (1 - smoothstep(2.4, 3.8, contReel)) * (offT > 1.6 ? 1 - smoothstep(1.7, 2.6, offT) : 1) * (sinceTw < 2 ? 0.6 : 1);
    // rod beats
    rhythm(tw, nt, 0.2, 0.33, 0.95, 1.35, 4, false); const cnt = R.n >= 3 ? 1 : R.n === 2 ? 0.88 : R.n === 1 ? 0.6 : 0;
    const beatQ = cnt * R.good * R.rhythm;
    score.walk = top ? beatQ * (1 - smoothstep(1, 1.6, sinceTw)) : 0;
    rhythm(tw, nt, 0.2, 0.33, 1.0, 1.5, 4.5, true);
    score.twitch = (R.n >= 3 ? 1 : R.n === 2 ? 0.92 : R.n === 1 ? 0.7 : 0) * R.good * R.rhythm * (1 - smoothstep(1.6, 2.8, sinceTw));
    score.jig = top || kind === 'diver' ? 0 : beatQ * (1 - smoothstep(0.2, 0.45, duty)) * (1 - smoothstep(1.1, 1.9, sinceTw));
    // snap & rest
    rhythm(tw, nt, 0.85, 1.05, 3.2, 4.2, 8, false);
    const rest = top || kind === 'bobber';
    score.pop = !rest || !nt ? 0 : (R.n && t - tw[(nt - 1) % N] < 4 ? 0.8 * R.good + 0.2 * Math.min(1, R.n / 2) * R.good : 0.68 * smoothstep(0.45, 0.95, sinceTw))
      * (1 - smoothstep(3, 4, sinceTw)) * (1 - 0.7 * smoothstep(0.3, 0.7, duty));
    // lift & fall
    rhythm(lf, nl, 0.75, 1.0, 3.4, 4.6, 9, false);
    score.hop = kind !== 'bottom' && kind !== 'sinking' || !nl ? 0 : (R.n ? 0.8 * R.good + 0.2 * Math.min(1, R.n / 2) * R.good : 0.68 * smoothstep(0.25, 0.7, sinceLf))
      * (1 - smoothstep(3, 4.2, sinceLf)) * (1 - 0.6 * smoothstep(0.45, 0.8, duty)) * (botT < 4 ? 1 : 0.6);
    // crawl
    const crawl = Math.max(band(duty, 0.04, 0.16, 0.68, 0.95), analog < 0.62 ? band(duty, 0.04, 0.16, 2, 3) : 0, sweep);
    score.drag = kind === 'bottom' || kind === 'sinking' ? smoothstep(0.35, 0.75, onBot) * crawl * (sinceLf < 1.5 ? 0.55 : 1) * (kind === 'bottom' ? 1 : 0.7) * (burn ? 0 : 1) : 0;
    score.dead = smoothstep(0.9, 2.3, idle) * (sinceTw < 3 && rest ? 0.6 : 1);
    score.rip = ripN > 1 ? 1 - smoothstep(2.6, 3.8, ripT) : ripN ? 0.82 * (1 - smoothstep(1.5, 2.6, ripT)) : 0; // a repeated rip owns the whole cycle

    // context: when readings are close, believe the one this lure is made for
    let best = null, bs = 0.17;
    for (let i = 0; i < IDS.length; i++) { const k = IDS[i], s = score[k] * (0.5 + 0.5 * (works[k] || 0)); if (s > bs) { bs = s; best = k; } }
    const cur = T.id ? score[T.id] * (0.5 + 0.5 * (works[T.id] || 0)) : 0;
    if (best !== T.id) {
      if (best !== pend) { pend = best; pendT = 0; }
      pendT += dt;
      if (!T.id || pendT > (bs > cur + 0.12 ? 0.2 : best ? 0.7 : 0.6)) { T.id = best; pend = null; q *= 0.75; }
    } else { pend = null; pendT = 0; }
    const tq = T.id ? score[T.id] : 0;
    q += (tq - q) * (1 - Math.exp(-dt / (tq > q ? 0.3 : 0.55)));
    T.quality = clamp(q, 0, 1); T.match = (works[T.id] || 0) * T.quality;
    avg += (T.match - avg) * (1 - Math.exp(-dt / (T.match > avg ? 0.6 : 1.5)));
    return T;
  }
  function snap(L) {
    if (L.tickT < 1.1 || L.freeT < 0.8 || contBurn > 0.35 || (burnOff < 0.6 && contReel + burnOff > 0.3 && ripLast < t - 0.9 && burnOff > 0)) {
      ripN = t - ripLast < 7 ? ripN + 1 : 1; ripLast = t; ripT = 0;
    }
  }
  return { view: T, step, reset, score, /** match smoothed over a second or so: what a fish has been watching */ get avg() { return avg; } };
}
