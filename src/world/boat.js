// 19 ft of candy-red metal flake. Origin at the waterline amidships, bow = +z, starboard = -x.
import * as THREE from 'three';
import { Mesher, mulc } from './util.js';
import { patchMaterial } from './shared.js';
import { clamp } from '../core/rng.js';

//        z    gunwale x,y    chine x,y    keel y
const ST = [[-9.2, 3.5, 1.6, 3.0, -0.2, -0.7], [-5, 3.8, 1.62, 3.2, -0.22, -0.78], [0, 3.92, 1.7, 3.22, -0.2, -0.8], [3.6, 3.6, 1.82, 2.75, -0.08, -0.72], [6.4, 2.85, 1.98, 1.85, 0.16, -0.45], [8.6, 1.7, 2.14, 0.85, 0.62, 0.12], [10.1, 0.62, 2.28, 0.22, 1.2, 0.85], [10.7, 0.1, 2.34, 0.04, 1.62, 1.5]];
const RED = '#d8101c', DEEP = '#6e0a24', CREAM = '#fff2d2', GOLD = '#ffc02c', CARPET = '#6c7480', DARK = '#23232c';

export function buildBoat(U) {
  const object = new THREE.Group(), hull = new THREE.Group(); object.add(hull); object.rotation.order = hull.rotation.order = 'YXZ';
  const F = new Mesher(71), B = new Mesher(72); F.jitter = 0.03; B.jitter = 0.04;
  const L = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const pt = (s, f, e, out = 0) => { const k = L([s[3], s[4]], [s[1], s[2]], f); return [e * (k[0] + out + Math.sin(f * 3.14) * 0.16), k[1], s[0]]; };
  for (let i = 0; i < ST.length - 1; i++) for (const e of [-1, 1]) {
    const a = ST[i], b = ST[i + 1], q = (m, f0, f1, c, k) => { const v = [pt(a, f0, e), pt(b, f0, e), pt(b, f1, e), pt(a, f1, e)]; e > 0 ? m.quad(v[1], v[0], v[3], v[2], c, k) : m.quad(v[0], v[1], v[2], v[3], c, k); };
    q(F, 0, 0.36, DEEP, 1); q(B, 0.36, 0.43, GOLD, 1); q(B, 0.43, 0.58, CREAM, 1); q(F, 0.58, 0.96, RED, 1.05); q(B, 0.96, 1, DARK, 1);
    const ka = [0, a[5], a[0]], kb = [0, b[5], b[0]], ca = pt(a, 0, e), cb = pt(b, 0, e); e > 0 ? B.quad(ka, ca, cb, kb, CREAM, 0.85) : B.quad(ca, ka, kb, cb, CREAM, 0.85);
    // gunwale cap and inner lip
    const g = (s, k) => [e * Math.max(0, s[1] - k), s[2] + 0.02, s[0]], dn = (s, k, y) => [e * Math.max(0, s[1] - k), y, s[0]];
    e > 0 ? F.quad(g(a, 0), g(a, 0.42), g(b, 0.42), g(b, 0), RED, 1.12) : F.quad(g(a, 0.42), g(a, 0), g(b, 0), g(b, 0.42), RED, 1.12);
    if (i < 6) { const y = 0.3; e > 0 ? B.quad(dn(a, 0.42, y), dn(b, 0.42, y), g(b, 0.42), g(a, 0.42), '#8d95a0', 0.8) : B.quad(dn(b, 0.42, y), dn(a, 0.42, y), g(a, 0.42), g(b, 0.42), '#8d95a0', 0.8); }
  }
  { const s = ST[0], f = (e) => [0, 0.36, 0.43, 0.58, 0.96, 1].map((q) => pt(s, q, e)), l = f(-1), r = f(1), c = [DEEP, GOLD, CREAM, RED, DARK]; for (let i = 0; i < 5; i++) (i === 0 || i === 3 ? F : B).quad(l[i], l[i + 1], r[i + 1], r[i], c[i]); B.tri([0, s[5], s[0]], pt(s, 0, -1), pt(s, 0, 1), CREAM); }
  // decks: [z0,z1,y]
  const hb = (z) => { let i = 0; while (i < ST.length - 2 && z > ST[i + 1][0]) i++; const a = ST[i], b = ST[i + 1]; return a[1] + (b[1] - a[1]) * clamp((z - a[0]) / (b[0] - a[0]), 0, 1) - 0.4; };
  const deck = (z0, z1, y, c, n = 1) => { for (let i = 0; i < n; i++) { const a = z0 + ((z1 - z0) * i) / n, b = z0 + ((z1 - z0) * (i + 1)) / n, w = Math.max(0.05, hb(a)), v = Math.max(0.05, hb(b)); B.at().quad([-w, y, a], [-v, y, b], [v, y, b], [w, y, a], c); } };
  const wall = (z, y0, y1, dir, c) => { const w = hb(z); dir > 0 ? B.at().quad([-w, y0, z], [w, y0, z], [w, y1, z], [-w, y1, z], c) : B.at().quad([w, y0, z], [-w, y0, z], [-w, y1, z], [w, y1, z], c); };
  deck(2.9, 9.7, 1.5, CARPET, 4); wall(2.9, 0.4, 1.5, -1, mulc(CARPET, 0.7)); deck(-8.2, -4.8, 1.32, CARPET, 2); wall(-4.8, 0.4, 1.32, 1, mulc(CARPET, 0.7)); deck(-4.8, 2.9, 0.42, '#4a505c', 3); deck(-9.2, -8.2, 0.75, DARK); wall(-8.2, 0.75, 1.32, -1, DARK);
  const hatch = (x, z, w, d, y, c = '#8a93a0') => { B.at(x, y, z).box(w, 0.05, d, c); B.at(x, y + 0.05, z + d * 0.32).box(0.35, 0.05, 0.12, '#e8e8e8'); };
  hatch(-1.35, 4.3, 2.1, 1.9, 1.5); hatch(1.35, 4.3, 2.1, 1.9, 1.5); hatch(0, 8.0, 1.5, 1.2, 1.5); hatch(-2, -5.9, 1.8, 1.5, 1.32); hatch(2, -5.9, 1.8, 1.5, 1.32);
  B.at(0, 1.32, -6.6).box(2.1, 0.14, 1.7, '#e8ecec', { top: '#cfe8ee' }); B.at(0, 1.46, -6.6).box(1.7, 0.05, 1.3, '#3a8ea8'); // live well
  B.at(0, 1.5, 6.3).tube([0, 0, 0], [0, 0.07, 0], 0.5, 0.5, 8, '#c8ccd0'); // casting pedestal plate
  // consoles, wheel, electronics
  for (const [x, w] of [[-1.75, 2.3], [2.0, 1.7]]) { F.at(x, 0.42, 1.5).box(w, 1.95, 1.7, RED, { taper: 0.92, taperZ: 0.7, slide: 0.2 }); B.at(x, 2.3, 1.55).box(w * 0.86, 0.12, 1.1, DARK); }
  B.at(-1.75, 2.0, 0.55, 0, -0.5).tube([0, 0, -0.05], [0, 0, 0.05], 0.62, 0.62, 9, DARK); B.at(-1.75, 2.0, 0.5, 0, -0.5).tube([0, 0, -0.08], [0, 0, 0.02], 0.4, 0.4, 8, '#9aa2aa');
  B.at(-0.95, 2.4, 1.3, Math.PI, 0.2).box(1.0, 0.72, 0.16, DARK); B.at(-0.95, 2.46, 1.2, Math.PI, 0.2).box(0.84, 0.56, 0.08, '#38e0d0');
  // buckets
  for (const x of [-1.75, 1.75]) { B.at(x, 0.42, -2.6).box(1.9, 0.75, 1.9, DARK); B.at(x, 1.17, -2.5).box(1.95, 0.42, 1.9, CREAM, { taper: 0.94, top: RED }); B.at(x, 1.35, -3.5, 0, -0.16).box(1.95, 2.0, 0.45, RED, { taper: 0.82 }); B.at(x, 1.7, -3.25, 0, -0.16).box(1.1, 1.3, 0.14, CREAM, { taper: 0.85 }); }
  B.at(0, 0.42, -2.6).box(1.4, 1.05, 1.9, DARK, { top: '#7c8490' });
  // rods strapped down on the port deck, bow and stern lights, cleats
  [[2.35, '#2a2a34'], [2.05, '#2c6a4a'], [1.8, '#3a4a8a']].forEach(([x, c], i) => { B.at().tube([x, 1.62, 2.6 - i * 0.3], [x * 0.42, 1.7, 8.9 - i * 0.4], 0.055, 0.025, 3, c, { cap: false }); B.tube([x + 0.05, 1.62, 1.6 - i * 0.3], [x, 1.62, 2.7 - i * 0.3], 0.09, 0.09, 4, '#c89a5c'); B.at(x, 1.62, 2.9 - i * 0.3).blob(0.16, 0.16, 0.2, '#d8d8e0'); });
  B.at(0, 2.3, 10.35).box(0.35, 0.2, 0.3, '#e8f4e8', { top: '#60f0a0' }); B.at(2.9, 1.6, -8.6).tube([0, 0, 0], [0, 2.6, 0], 0.05, 0.05, 3, '#c8c8c8'); B.at(2.9, 4.2, -8.6).blob(0.16, 0.18, 0.16, '#fff8d0', { lump: 0 });
  for (const [x, z] of [[-3.55, -7.6], [3.55, -7.6], [-2.35, 6.9], [2.35, 6.9]]) B.at(x, z > 0 ? 2.0 : 1.66, z).box(0.16, 0.14, 0.6, '#e8e8f0');

  const flakeMat = patchMaterial(new THREE.MeshLambertMaterial({ vertexColors: true }), U, { flake: true }), mat = patchMaterial(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), U);
  hull.add(new THREE.Mesh(F.build(), flakeMat), new THREE.Mesh(B.build(), mat));
  const W = new Mesher(73); W.jitter = 0; for (const [x, w] of [[-1.75, 1.05], [2.0, 0.78]]) { W.at(); W.quad([x - w, 2.4, 2.1], [x + w, 2.4, 2.1], [x + w * 0.8, 3.5, 1.35], [x - w * 0.8, 3.5, 1.35], '#5ab8d8'); for (const e of [-1, 1]) W.tri([x + e * w, 2.4, 2.1], [x + e * w * 1.06, 2.4, 0.9], [x + e * w * 0.8, 3.5, 1.35], '#4aa0c4'); W.tube([x - w * 0.8, 3.5, 1.35], [x + w * 0.8, 3.5, 1.35], 0.05, 0.05, 3, '#ffffff'); }
  const glass = new THREE.Mesh(W.build(), patchMaterial(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.62, depthWrite: false }), U)); glass.renderOrder = 3; hull.add(glass);

  // outboard, steers with the turn
  const O = new Mesher(74); O.jitter = 0.03;
  O.at(0, 1.35, -1.0).box(1.75, 1.9, 2.5, '#1c1c24', { taper: 0.78, taperZ: 0.72, slide: 0.1, top: '#34343e' }); O.at(0, 1.72, -1.0).box(1.72, 0.34, 2.4, RED, { taper: 0.95 }); O.at(0, 2.12, -1.0).box(1.6, 0.14, 2.2, '#f0f0f4', { taper: 0.97 });
  O.at(0, -0.5, -0.9).box(0.9, 1.9, 1.3, '#1c1c24', { taper: 1.25 }); O.at(0, -0.62, -1.2).box(1.5, 0.12, 2, '#2a2a34'); O.at(0, -2.1, -0.95).box(0.34, 1.6, 1.0, '#1c1c24', { taper: 1.5 }); O.at(0, -1.75, -1.0).tube([0, 0, 0.8], [0, 0, -0.8], 0.24, 0.34, 6, '#1c1c24'); O.at(0, 0.5, -0.1).box(1.3, 1.1, 0.7, '#3a3a44');
  const motor = new THREE.Group(); motor.position.set(0, 0.35, -9.35); motor.add(new THREE.Mesh(O.build(), mat)); hull.add(motor);
  const PR = new Mesher(75); for (let i = 0; i < 3; i++) PR.at(0, 0, 0, 0, 0, i * 2.094).quad([-0.12, 0, 0], [0.16, 0, 0.14], [0.3, 0.72, 0.1], [-0.24, 0.66, -0.06], '#d0d4dc'); const prop = new THREE.Mesh(PR.build(), mat); prop.position.set(0, -1.75, -1.95); motor.add(prop);
  // trolling motor: stowed flat on the bow deck, swings down when the boat idles
  const TM = new Mesher(76); TM.jitter = 0.03; TM.at().tube([0, 1.4, 0], [0, -3.1, 0], 0.075, 0.075, 5, '#c8ccd4'); TM.at(0, 1.3, 0).box(0.5, 0.4, 0.8, DARK, { top: RED }); TM.at(0, -3.1, -0.1).tube([0, 0, -0.75], [0, 0, 0.65], 0.18, 0.24, 6, DARK); for (let i = 0; i < 2; i++) TM.at(0, -3.1, -0.9, 0, 0, i * 3.1416).quad([-0.08, 0, 0], [0.12, 0, 0.08], [0.16, 0.62, 0.06], [-0.12, 0.58, -0.02], '#30303a');
  const troll = new THREE.Group(); troll.position.set(-0.75, 2.25, 9.5); troll.add(new THREE.Mesh(TM.build(), mat)); hull.add(troll);
  const MB = new Mesher(77); MB.at(-0.55, 2.0, 9.2).box(0.7, 0.3, 1.5, '#2c2c36'); hull.add(new THREE.Mesh(MB.build(), mat));
  const deckPt = new THREE.Object3D(); deckPt.position.set(0, 1.55, 6.3); hull.add(deckPt);
  const driver = new THREE.Object3D(); driver.position.set(-1.75, 1.6, -2.5); hull.add(driver);

  const st = { x: 0, z: 0, h: 0, speed: 0, throttle: 0, turn: 0, rate: 0, ph: null, pitch: 0, roll: 0, lift: 0, steer: 0, troll: 0, spin: 0 };
  return {
    object, deck: deckPt, driver, state: st,
    setState(x, z, heading, speed = 0, throttle = 0, turn = 0) { st.x = x; st.z = z; st.h = heading; st.speed = speed; st.throttle = throttle; st.turn = turn; object.position.set(x, 0, z); object.rotation.y = heading; },
    update(dt, t, wind) {
      const e = (r) => 1 - Math.exp(-dt * r), sp = Math.abs(st.speed);
      if (st.ph === null) st.ph = st.h; let dh = st.h - st.ph; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); st.ph = st.h; if (dt > 1e-4) st.rate += (clamp(dh / dt, -2.5, 2.5) - st.rate) * e(8);
      const plane = clamp((sp - 8) / 26, 0, 1), hump = Math.exp(-(((sp - 15) / 9) ** 2)), accel = clamp(st.throttle - sp / 85, 0, 1);
      st.pitch += (-(0.055 * plane + 0.075 * hump * (0.3 + st.throttle) + 0.07 * accel) - st.pitch) * e(2.4);
      st.roll += (clamp(-st.rate * (0.12 + sp * 0.0085), -0.42, 0.42) - st.roll) * e(4.5); st.lift += (plane * 0.42 + hump * 0.12 - st.lift) * e(2.5);
      const w = 0.5 + wind, chop = plane * (0.4 + wind);
      hull.position.y = st.lift + Math.sin(t * 1.25) * 0.055 * w + Math.sin(t * 9.1) * 0.05 * chop + 0.05;
      hull.rotation.x = st.pitch + Math.sin(t * 0.93 + 1) * 0.011 * w + Math.sin(t * 7.3) * 0.009 * chop; hull.rotation.z = st.roll + Math.sin(t * 1.07) * 0.02 * w;
      st.steer += (clamp(st.rate * 0.6, -0.5, 0.5) - st.steer) * e(7); motor.rotation.y = -st.steer; st.spin += dt * (sp * 1.4 + st.throttle * 30); prop.rotation.z = st.spin;
      const want = sp < 5 ? 0 : 1; st.troll += (want - st.troll) * e(3); troll.rotation.x = 1.5 * st.troll; troll.rotation.z = 0; troll.position.z = 9.75 - st.troll * 0.9;
    },
  };
}
