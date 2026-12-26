// Renders samples off the main thread. In: [key, ...]  Out: { key, data, sr } per key.
import { render } from './render.js';
let queue = [];
const step = () => {
  const key = queue.shift(); if (!key) return;
  try { const r = render(key); postMessage({ key, data: r.data, sr: r.sr }, [r.data.buffer]); } catch (e) { postMessage({ key, error: String(e) }); }
  if (queue.length) setTimeout(step, 0);
};
// a new request jumps the queue: it is what the game wants to hear next
onmessage = (e) => { const idle = !queue.length; queue = [...e.data, ...queue.filter((k) => !e.data.includes(k))]; if (idle) step(); };
