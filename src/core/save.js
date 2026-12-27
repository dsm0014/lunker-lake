import { LAKE_IDS } from '../sim/lake.js';
import { DEFAULT_LOADOUT, LURE, COLOR, ROD } from '../sim/tackle.js';
const KEY = 'lunker-lake-v1';
const blank = () => ({ settings: { retro: true, music: 0.6, sfx: 0.8, camShake: true, dayLength: 'normal' }, loadout: DEFAULT_LOADOUT.map((r) => ({ ...r })), best: {}, seenHowto: false, titles: 0, lake: LAKE_IDS[0] });
export function loadSave() {
  const b = blank();
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!s || typeof s !== 'object') return b;
    Object.assign(b.settings, s.settings);
    if (Array.isArray(s.loadout) && s.loadout.length === 6 && s.loadout.every((r) => LURE[r?.lure] && COLOR[r?.color] && ROD[r?.rod])) b.loadout = s.loadout;
    b.best = s.best || {}; b.seenHowto = !!s.seenHowto; b.titles = s.titles | 0; if (LAKE_IDS.includes(s.lake)) b.lake = s.lake;
  } catch { /* private mode or blocked storage: play without saving */ }
  return b;
}
export function storeSave(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } }
