// One entry point for every pre-rendered sound, so the page and the worker share it. key -> { data, sr }
//   n:<patch>:<midi>   FM note      d:<id>   drum      s:<name>:<variant>   effect      l:<name>   seamless loop
import { renderNote, renderDrum, SR, DRUM_SR } from './fm.js';
import { SFX, renderSfx, LOOPS, SFX_SR } from './sfx.js';
import { compile } from './songs.js';

const STEP = 3; // sample every 3rd semitone; the rest is +-1 semitone of playbackRate
export const zone = (midi) => Math.round(midi / STEP) * STEP;
export const noteKey = (inst, midi) => `n:${inst}:${zone(midi)}`;

export function render(key) {
  const [k, a, b] = key.split(':');
  if (k === 'n') return { data: renderNote(a, Number(b)), sr: SR };
  if (k === 'd') return { data: renderDrum(a), sr: DRUM_SR };
  if (k === 'l') return { data: LOOPS[a](), sr: SFX_SR };
  return { data: renderSfx(a, Number(b)), sr: SFX_SR };
}
export function trackKeys(name) {
  const song = compile(name), set = new Set();
  for (const e of song.events) {
    if (e.drum) set.add(`d:${e.drum}`);
    else for (const m of e.midi) set.add(noteKey(song.track.parts[e.part].inst, m));
  }
  return [...set];
}
export function sfxKeys() {
  const out = [];
  for (const [n, s] of Object.entries(SFX)) for (let i = 0; i < (s.vars || 1); i++) out.push(`s:${n}:${i}`);
  return out;
}
export const loopKeys = () => Object.keys(LOOPS).map((n) => `l:${n}`);
