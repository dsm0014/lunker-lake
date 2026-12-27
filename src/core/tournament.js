import { makeRng, clamp } from './rng.js';
import { DAY_START, DAY_END } from '../sim/conditions.js';
import { SPECIES_BY_ID } from '../sim/species.js';
import { LAKE } from '../sim/lake.js';
export const LIMIT = 5;
export const isKeeper = (f) => f.len >= (LAKE.keep[f.species] ?? Infinity);
/** Why a fish does not weigh in, in Hank's words. */
export function whyNot(f) {
  const sp = SPECIES_BY_ID[f.species], min = LAKE.keep[f.species];
  if (min) return `${sp.family === 'bass' ? 'Bass' : sp.name} must go ${min} inches to keep.`;
  return f.species === 'sturgeon' ? 'Sturgeon are protected. Take a picture and let it go.' : 'Panfish do not weigh in. Back she goes.';
}
/** Bonus game-minutes for a panfish worth cleaning. */
export const fryBonus = (f) => (SPECIES_BY_ID[f.species].family === 'panfish' && f.len >= 7 ? Math.round(clamp((f.len - 6) * 4, 6, 28)) : 0);
/** The rest of the field catches fish as the day goes on, better on better days. */
export function makeField(cond) {
  const r = makeRng(cond.seed ^ 0x5eed), F = LAKE.field, q = (0.7 + cond.activity * 0.27) * F.scale;
  return F.names.map((name, i) => {
    const skill = clamp(0.35 + i * 0.05 + r.gauss() * 0.17, 0.1, 1), n = clamp(Math.round(2 + skill * 4 + r()), 1, 8);
    const fish = Array.from({ length: n }, () => ({ at: r.range(DAY_START + 0.4, DAY_END - 0.3), w: F.giants && r() < F.giants ? r.range(21, 34) : clamp((0.95 + skill * 1.15 + Math.abs(r.gauss()) * 0.95) * q, 0.9, F.max) }));
    return { name, fish };
  });
}
export function standings(field, hour, you) {
  const rows = field.map((a) => { const w = a.fish.filter((f) => f.at <= hour).map((f) => f.w).sort((p, q) => q - p).slice(0, LIMIT); return { name: a.name, total: w.reduce((s, v) => s + v, 0), big: w[0] || 0 }; });
  rows.push({ name: 'YOU', total: you.reduce((s, f) => s + f.weight, 0), big: Math.max(0, ...you.map((f) => f.weight)), you: true });
  return rows.sort((a, b) => b.total - a.total || b.big - a.big);
}
