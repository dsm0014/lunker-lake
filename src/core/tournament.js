import { makeRng, clamp } from './rng.js';
import { DAY_START, DAY_END } from '../sim/conditions.js';
import { SPECIES_BY_ID } from '../sim/species.js';
export const LIMIT = 5, MIN_BASS = 12;
export const COUNTS = new Set(['largemouth', 'smallmouth', 'spotted']);
export const isKeeper = (f) => COUNTS.has(f.species) && f.len >= MIN_BASS;
/** Bonus game-minutes for a panfish worth cleaning. */
export const fryBonus = (f) => (SPECIES_BY_ID[f.species].family === 'panfish' && f.len >= 7 ? Math.round(clamp((f.len - 6) * 4, 6, 28)) : 0);
const FIELD = ['Dub Tolliver', 'Earl Ray Pickens', 'Lonnie Mudge', 'Tammy Jo Birch', 'Skeeter Vance', 'Big Otis Crane', 'Wanda Finch'];
/** The rest of the field catches fish as the day goes on, better on better days. */
export function makeField(cond) {
  const r = makeRng(cond.seed ^ 0x5eed), q = 0.7 + cond.activity * 0.27;
  return FIELD.map((name, i) => {
    const skill = clamp(0.35 + i * 0.05 + r.gauss() * 0.17, 0.1, 1), n = clamp(Math.round(2 + skill * 4 + r()), 1, 8);
    const fish = Array.from({ length: n }, () => ({ at: r.range(DAY_START + 0.4, DAY_END - 0.3), w: clamp((0.95 + skill * 1.15 + Math.abs(r.gauss()) * 0.95) * q, 0.9, 7.8) }));
    return { name, fish };
  });
}
export function standings(field, hour, you) {
  const rows = field.map((a) => { const w = a.fish.filter((f) => f.at <= hour).map((f) => f.w).sort((p, q) => q - p).slice(0, LIMIT); return { name: a.name, total: w.reduce((s, v) => s + v, 0), big: w[0] || 0 }; });
  rows.push({ name: 'YOU', total: you.reduce((s, f) => s + f.weight, 0), big: Math.max(0, ...you.map((f) => f.weight)), you: true });
  return rows.sort((a, b) => b.total - a.total || b.big - a.big);
}
