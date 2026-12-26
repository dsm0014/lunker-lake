// Keyboard, touch and gamepad folded into one state object.
// a = primary (fish / cast / reel), b = twitch / set the hook, c = burn, d = back / reel in
export function createInput(canvas, touchRoot) {
  const keys = new Set(), edges = new Set(), nav = [];
  const ptr = { a: false, b: false, c: false, d: false }, stick = { x: 0, y: 0 };
  const st = { x: 0, y: 0, a: false, b: false, c: false, d: false, aDown: false, aUp: false, bDown: false, dDown: false, trigger: 0, touch: false, keys: false, pressed: (k) => edges.has(k), nav };
  const MAP = { a: ['Space', 'Enter'], b: ['KeyJ', 'KeyX', 'KeyK'], c: ['ShiftLeft', 'ShiftRight'], d: ['KeyF', 'Backspace'] };
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^(Arrow|Space|Tab|Backspace)/.test(e.code)) e.preventDefault();
    if (!e.repeat) edges.add(e.code);
    keys.add(e.code); st.keys = true; if (st.touch && !matchMedia('(pointer: coarse)').matches) setTouch(false);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); for (const k in ptr) ptr[k] = false; stick.x = stick.y = 0; });
  addEventListener('contextmenu', (e) => e.preventDefault());

  // Holding anywhere on the water works as the primary button; right click twitches.
  canvas.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') { setTouch(true); return; } ptr[e.button === 2 ? 'b' : 'a'] = true; });
  addEventListener('pointerup', (e) => { if (e.pointerType !== 'touch') { ptr.a = ptr.b = false; } });

  touchRoot.innerHTML = '<div class="stick" role="group" aria-label="Rod and steering stick"><div class="knob"></div></div><button class="a" aria-label="Action">CAST</button><button class="b" aria-label="Twitch">TWITCH</button><button class="c" aria-label="Burn">BURN</button><button class="d" aria-label="Back">BACK</button>';
  const pad = touchRoot.querySelector('.stick'), knob = pad.firstChild; let padId = null;
  const move = (e) => {
    const r = pad.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / (R * 0.8), y = (e.clientY - r.top - R) / (R * 0.8);
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    stick.x = Math.abs(x) < 0.16 ? 0 : x; stick.y = Math.abs(y) < 0.16 ? 0 : -y; knob.style.transform = `translate(${x * 38}px,${y * 38}px)`;
  };
  pad.addEventListener('pointerdown', (e) => { padId = e.pointerId; pad.setPointerCapture(padId); move(e); });
  pad.addEventListener('pointermove', (e) => { if (e.pointerId === padId) move(e); });
  const drop = (e) => { if (e.pointerId === padId) { padId = null; stick.x = stick.y = 0; knob.style.transform = ''; } };
  pad.addEventListener('pointerup', drop); pad.addEventListener('pointercancel', drop);
  const btn = {};
  for (const k of ['a', 'b', 'c', 'd']) {
    const el = (btn[k] = touchRoot.querySelector('.' + k));
    el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); ptr[k] = true; el.classList.add('on'); navigator.vibrate?.(8); });
    const up = () => { ptr[k] = false; el.classList.remove('on'); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  }
  function setTouch(v) { st.touch = v; }
  if (matchMedia('(pointer: coarse)').matches) setTouch(true);

  let padPrev = 0;
  st.labels = (a, b, c, d) => { for (const [k, v] of [['a', a], ['b', b], ['c', c], ['d', d]]) { if (btn[k].textContent !== (v || '')) btn[k].textContent = v || ''; btn[k].hidden = !v; } };
  st.showTouch = (v) => { v = v && st.touch; if (touchRoot.hidden === v) touchRoot.hidden = !v; if (!v) { for (const k in ptr) if (st.touch) ptr[k] = false; stick.x = stick.y = 0; } };
  st.poll = () => {
    const h = (k) => keys.has(k), any = (l) => l.some(h);
    let x = (h('ArrowRight') || h('KeyD') ? 1 : 0) - (h('ArrowLeft') || h('KeyA') ? 1 : 0), y = (h('ArrowUp') || h('KeyW') ? 1 : 0) - (h('ArrowDown') || h('KeyS') ? 1 : 0);
    x = x || stick.x; y = y || stick.y;
    const now = {}; for (const k in ptr) now[k] = ptr[k] || any(MAP[k]);
    // a fast tap can begin and end between frames: count the key edge too
    for (const k in MAP) if (MAP[k].some((c) => edges.has(c))) now[k] = true;
    st.trigger = 0;
    const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null;
    if (gp) {
      const B = (i) => !!gp.buttons[i]?.pressed, dz = (v) => (Math.abs(v) < 0.18 ? 0 : v);
      x = x || dz(gp.axes[0] || 0) || B(15) - B(14); y = y || -dz(gp.axes[1] || 0) || B(12) - B(13);
      st.trigger = gp.buttons[7]?.value || 0; now.a ||= B(0); now.b ||= B(2); now.c ||= B(5); now.d ||= B(1);
      const bits = [12, 13, 14, 15, 0, 1, 3, 9, 4, 8].reduce((m, i, n) => m | (B(i) << n), 0), hit = bits & ~padPrev; padPrev = bits;
      ['up', 'down', 'left', 'right', 'ok', 'back'].forEach((n, i) => hit & (1 << i) && nav.push(n));
      if (hit & 64) edges.add('KeyT'); if (hit & 128) edges.add('KeyP'); if (hit & 256) edges.add('KeyE'); if (hit & 512) edges.add('KeyM');
    }
    st.x = x; st.y = y;
    st.aDown = now.a && !st.a; st.aUp = !now.a && st.a; st.bDown = now.b && !st.b; st.dDown = now.d && !st.d;
    Object.assign(st, now);
    return st;
  };
  st.endFrame = () => { edges.clear(); nav.length = 0; };
  return st;
}
