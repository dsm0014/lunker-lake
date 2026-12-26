import { makeRng, clamp, smoothstep } from '../core/rng.js';
export const DAY_START = 6, DAY_END = 15; // 6 AM to 3 PM
const SKIES = [
  { id: 'clear', name: 'BLUEBIRD', cloud: 0.1, rain: 0 }, { id: 'partly', name: 'PARTLY CLOUDY', cloud: 0.45, rain: 0 },
  { id: 'overcast', name: 'OVERCAST', cloud: 0.9, rain: 0 }, { id: 'rain', name: 'STEADY RAIN', cloud: 1, rain: 1 },
];
const CLARITY = ['clear', 'clear', 'clear', 'stain', 'stain', 'dark'];
/** Mutable conditions object. main.js advances `hour`; everyone else only reads. */
export function makeConditions(seed = Date.now()) {
  const r = makeRng(seed);
  const sky = r.pick(SKIES), wind = Math.round(r.range(0, 16));
  return {
    seed, sky, wind, windDir: r() * 6.283, tempF: Math.round(r.range(58, 84)), clarity: r.pick(CLARITY),
    hour: DAY_START,
    get sunUp() { return smoothstep(5.6, 8.5, this.hour) * (1 - smoothstep(17, 19.5, this.hour)); },
    /** 0 dark .. 1 bright midday sun */
    get light() { return clamp(this.sunUp * (1 - 0.6 * this.sky.cloud), 0.05, 1); },
    /** 0..1 how fired-up the lake is: dawn, clouds and a ripple all help */
    get activity() { return clamp(0.55 + 0.35 * (1 - smoothstep(7, 10.5, this.hour)) + 0.2 * (this.sky.cloud - 0.4) + 0.12 * smoothstep(2, 8, this.wind) - 0.15 * smoothstep(13, 17, this.wind), 0.25, 1); },
    /** how far fish and players see underwater, ft */
    get visibility() { return { clear: 34, stain: 22, dark: 14 }[this.clarity] * (0.6 + 0.4 * this.light); },
  };
}
export const fmtHour = (h) => { const H = Math.floor(h), m = Math.floor((h - H) * 60); return `${((H + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${H < 12 ? 'AM' : 'PM'}`; };
