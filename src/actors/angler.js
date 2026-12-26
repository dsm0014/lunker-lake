// The tournament angler: pose vectors blended every frame, two-bone IK limbs, and a rod that actually bends.
import * as THREE from 'three';
import { clamp, lerp } from '../core/rng.js';
import { Geo, curve, tube, merge, xf, sweep, sweepIndex, canvas, canvasTexture } from './geo.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI, UP = V(0, 1, 0);
const mat = (color, glow = 0.12, o = {}) => { const c = new THREE.Color(color); return new THREE.MeshPhongMaterial({ color: c, emissive: c.clone().multiplyScalar(glow), flatShading: true, side: THREE.DoubleSide, specular: 0x222222, shininess: 25, ...o }); };

/** Rod looks: length ft, blank colour, accent, reel type, butt radius. */
export const ROD_LOOKS = {
  ultralight: { len: 5.6, blank: '#ffd21f', accent: '#1d8f4a', grip: '#c99a5e', reel: 'spin', r: 0.028, flex: 1.35 },
  spinning: { len: 6.6, blank: '#16c3dc', accent: '#ffffff', grip: '#c99a5e', reel: 'spin', r: 0.032, flex: 1.15 },
  baitcast: { len: 7.1, blank: '#ea3323', accent: '#ffd21f', grip: '#26262c', reel: 'cast', r: 0.036, flex: 1 },
  heavy: { len: 7.7, blank: '#7d35e8', accent: '#9dff3a', grip: '#1c1c22', reel: 'cast', r: 0.043, flex: 0.82 },
};

// Pose fields. Angler faces +z, so his right hand is on -x. rod yaw + = toward his left, pitch + = up (over PI/2 = behind him).
const P = (o) => ({ crouch: 0, lean: 0, twist: 0, hp: 0, hy: 0, rx: -0.42, ry: 3.55, rz: 0.85, yaw: 0, pitch: 0.6, onRod: 1, lx: 0.75, ly: 3.0, lz: 0.4, sit: 0, stance: 0.42, stag: 0.18, show: 1, grin: 0, steer: 0, ...o });
const POSES = {
  idle: P({ ry: 3.35, rz: 0.72, pitch: 0.95, yaw: 0.12, onRod: 0, lx: 0.86, ly: 2.95, lz: 0.12, hp: 0.05 }),
  aim: P({ rx: -0.5, ry: 4.15, rz: 0.75, pitch: 0.95, lean: 0.03, crouch: 0.08, twist: -0.12 }),
  aimBack: P({ rx: -0.66, ry: 5.0, rz: 0.12, pitch: 2.35, yaw: 0.08, lean: -0.12, crouch: 0.12, twist: -0.4, onRod: 0.0, lx: 0.55, ly: 4.0, lz: 0.9 }),
  castA: P({ rx: -0.68, ry: 5.05, rz: 0.05, pitch: 2.5, yaw: 0.05, lean: -0.14, crouch: 0.12, twist: -0.45, onRod: 0, lx: 0.5, ly: 4.1, lz: 0.95 }),
  castB: P({ rx: -0.32, ry: 4.25, rz: 1.4, pitch: 0.3, lean: 0.24, crouch: 0.16, twist: 0.3, onRod: 0, lx: 0.85, ly: 3.2, lz: -0.1, stag: 0.4, hp: -0.1 }),
  work: P({ rx: -0.34, ry: 3.45, rz: 0.92, pitch: 0.22, yaw: -0.22, lean: 0.07, crouch: 0.1, hp: 0.12, stag: 0.25 }),
  fight: P({ rx: -0.2, ry: 3.45, rz: 0.88, pitch: 0.95, lean: -0.2, crouch: 0.32, hp: 0.02, stance: 0.55, stag: 0.5, grin: 0.5 }),
  hoist: P({ rx: -0.92, ry: 3.0, rz: 0.35, pitch: 1.05, yaw: -0.75, onRod: 0, lx: 1.12, ly: 4.95, lz: 0.98, lean: -0.05, twist: -0.12, hy: 0.3, hp: -0.02, grin: 1, stance: 0.5 }),
  drive: P({ rx: -0.36, ry: 3.02, rz: 1.02, pitch: 1.2, onRod: 0, lx: 0.36, ly: 3.02, lz: 1.02, sit: 1, lean: -0.1, stance: 0.36, stag: 0, show: 0, steer: 1 }),
};
const KEYS = Object.keys(POSES.idle), mixPose = (o, a, b, t) => { for (const k of KEYS) o[k] = lerp(a[k], b[k], t); return o; };

function jersey() {
  const cv = canvas(512, 256), x = cv.getContext('2d');
  for (const ox of [0, 256]) {
    x.save(); x.beginPath(); x.rect(ox, 0, 256, 256); x.clip(); x.translate(ox, 0);
    x.fillStyle = '#1b3fa8'; x.fillRect(0, 0, 256, 256);
    const slash = (c, y, h) => { x.fillStyle = c; x.beginPath(); x.moveTo(0, y); x.lineTo(256, y - 90); x.lineTo(256, y - 90 + h); x.lineTo(0, y + h); x.fill(); };
    slash('#e9281e', 190, 190); slash('#ffffff', 176, 16); slash('#ffc81e', 200, 8); slash('#ffc81e', 250, 14);
    x.textAlign = 'center'; x.textBaseline = 'middle';
    const patch = (t, X, Y, w, h, bg, fg, s = 17) => { x.fillStyle = '#fff'; x.fillRect(X - w / 2 - 2, Y - h / 2 - 2, w + 4, h + 4); x.fillStyle = bg; x.fillRect(X - w / 2, Y - h / 2, w, h); x.fillStyle = fg; x.font = `900 ${s}px Arial Black, Arial, sans-serif`; x.fillText(t, X, Y + 1, w - 4); };
    if (!ox) { x.fillStyle = '#0f1c4c'; x.fillRect(122, 0, 12, 256); patch('BIG GILL', 84, 66, 56, 22, '#ff8a1e', '#1a1a1a'); patch('SLAB CO', 172, 66, 56, 22, '#111', '#7dff5a'); patch('MUD PUPPY', 84, 100, 56, 18, '#fff', '#2c7a2c', 14); patch('HAWG', 172, 100, 50, 24, '#ffd21f', '#c2181a', 20); }
    else { x.save(); x.translate(128, 84); x.rotate(-0.06); x.fillStyle = '#0f1c4c'; x.fillRect(-88, -40, 176, 74); x.fillStyle = '#ffd21f'; x.font = '900 34px Arial Black, Arial, sans-serif'; x.fillText('LUNKER', 0, -18, 164); x.fillStyle = '#fff'; x.fillText('LAKE', 0, 16, 120); x.restore(); patch('BIG GILL BAITS', 128, 168, 116, 22, '#ff8a1e', '#1a1a1a'); }
    x.restore();
  }
  const t = canvasTexture(cv); return new THREE.MeshPhongMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.12, flatShading: true, side: THREE.DoubleSide, specular: 0x222222 });
}
/** loft along y: rows [y, halfWidth, halfDepth, zCentre]; planar front/back UVs */
function loftY(rows, sides = 12, W = 1, y0 = 0, y1 = 1, rings = 8) {
  const g = new Geo(), f = curve(rows), a = rows[0][0], b = rows[rows.length - 1][0]; let p = null;
  for (let i = 0; i <= rings; i++) { const y = a + ((b - a) * i) / rings, [w, d, z] = f(y), row = [];
    for (let k = 0; k <= sides; k++) { const an = (k / sides) * 2 * PI, c = Math.cos(an), s = Math.sin(an), e = 0.75, x = Math.sign(c) * Math.abs(c) ** e * w, zz = Math.sign(s) * Math.abs(s) ** e * d, back = k > sides / 2; row.push(g.v(x, y, z + zz, back ? 0.75 - (x / W) * 0.25 : 0.25 + (-x / W) * -0.25, (y - y0) / (y1 - y0))); }
    if (p) for (let k = 0; k < sides; k++) { if (k === sides / 2) { const q = p[k], r = row[k]; const cp = (i0) => g.v(g.p[i0 * 3], g.p[i0 * 3 + 1], g.p[i0 * 3 + 2], 0.75 - (g.p[i0 * 3] / W) * 0.25, g.t[i0 * 2 + 1]); g.quad(cp(q), p[k + 1], row[k + 1], cp(r)); } else g.quad(p[k], p[k + 1], row[k + 1], row[k]); }
    if (i === 0 || i === rings) { const m = g.v(0, y, z, 0.25, (y - y0) / (y1 - y0)); for (let k = 0; k < sides; k++) g.tri(m, row[k], row[k + 1]); }
    p = row; }
  return g.build();
}
const taper = (l, r0, r1, bulge = 1.12, sides = 7) => tube([[0, 0, 0], [0, l * 0.1, 0], [0, l * 0.35, 0], [0, l, 0]], (i) => [r0 * 0.9, r0, r0 * bulge, r1][i], sides);

function buildHead(m) {
  const h = new THREE.Group(), add = (g, mt, p, r) => { const o = new THREE.Mesh(g, mt); if (p) o.position.set(...p); if (r) o.rotation.set(...r); h.add(o); return o; };
  add(loftY([[-0.42, 0.17, 0.15, 0.09], [-0.36, 0.23, 0.22, 0.06], [-0.16, 0.3, 0.31, 0.02], [0.1, 0.325, 0.35, 0], [0.34, 0.29, 0.32, -0.01]], 12), m.skin);
  add(new THREE.CylinderGeometry(0.155, 0.19, 0.34, 8), m.skin, [0, -0.44, -0.04]);
  add(loftY([[-0.2, 0.2, 0.12, -0.23], [0.0, 0.33, 0.16, -0.2], [0.16, 0.342, 0.2, -0.16]], 10, 1, 0, 1, 4), m.hair); // back + sides
  add(xf(new THREE.ConeGeometry(0.075, 0.2, 5), { r: [-0.35, 0, 0] }), m.skin, [0, -0.02, 0.37]);
  for (const s of [-1, 1]) { add(new THREE.SphereGeometry(0.075, 6, 5).scale(0.5, 1, 0.8), m.skin, [s * 0.33, -0.04, 0.0]); add(xf(new THREE.BoxGeometry(0.17, 0.07, 0.07), { r: [0, s * 0.35, s * -0.22] }), m.hair, [s * 0.085, -0.135, 0.33]); } // moustache
  const grin = add(xf(new THREE.BoxGeometry(0.2, 0.065, 0.03)), m.white, [0, -0.21, 0.305]);
  // wraparound mirrored shades
  const g = new Geo(); let p = null; for (let i = 0; i <= 8; i++) { const a = -1.32 + (2.64 * i) / 8, w = 1 - 0.45 * Math.abs(a / 1.32) ** 2, r = [g.v(Math.sin(a) * 0.345, 0.05 + 0.085 * w, Math.cos(a) * 0.375 + 0.005, i / 8, 1), g.v(Math.sin(a) * 0.36, 0.0, Math.cos(a) * 0.4 + 0.005, i / 8, 0.5), g.v(Math.sin(a) * 0.34, 0.05 - 0.15 * w, Math.cos(a) * 0.365 + 0.005, i / 8, 0)]; if (p) g.band(p, r); p = r; } add(g.build(), m.shade);
  add(tube([[-0.335, 0.05, 0.1], [-0.2, 0.125, 0.33], [0, 0.135, 0.4], [0.2, 0.125, 0.33], [0.335, 0.05, 0.1]], 0.02, 4), m.dark);
  // cap
  add(loftY([[0.1, 0.35, 0.375, -0.01], [0.22, 0.352, 0.38, -0.01], [0.38, 0.3, 0.32, -0.02], [0.47, 0.17, 0.18, -0.03], [0.49, 0.03, 0.03, -0.03]], 12, 1, 0, 1, 6), m.cap); add(new THREE.SphereGeometry(0.035, 5, 4), m.gold, [0, 0.5, -0.03]);
  const br = new Geo(); p = null; for (let i = 0; i <= 8; i++) { const a = -1.15 + (2.3 * i) / 8, c = Math.cos(a / 1.15 * 1.4), r = [br.v(Math.sin(a) * 0.34, 0.15, Math.cos(a) * 0.36), br.v(Math.sin(a) * 0.37, 0.145 - 0.07 * Math.abs(a) ** 1.5, Math.cos(a) * 0.36 + 0.36 * Math.max(0.03, c) ** 0.55)]; if (p) br.band(p, r); p = r; } add(br.build(), m.brim);
  const cv = canvas(64, 48), x = cv.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, 64, 48); x.fillStyle = '#1f8a3a'; x.beginPath(); x.ellipse(28, 24, 19, 10, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(42, 24); x.lineTo(60, 10); x.lineTo(56, 24); x.lineTo(60, 38); x.fill(); x.fillStyle = '#fff'; x.fillRect(16, 19, 5, 5); x.fillStyle = '#111'; x.fillRect(17, 20, 3, 3);
  add(xf(new THREE.PlaneGeometry(0.24, 0.17, 2, 1), { r: [-0.22, 0, 0] }), new THREE.MeshPhongMaterial({ map: canvasTexture(cv), flatShading: true, side: THREE.DoubleSide, emissive: 0x222222 }), [0, 0.285, 0.372]);
  h.scale.setScalar(1.14); return { h, grin };
}
function buildHand(m, s) { // fist closed around local z axis; origin = grip centre
  return new THREE.Mesh(merge([xf(new THREE.BoxGeometry(0.17, 0.2, 0.26), { p: [s * 0.03, -0.02, 0] }), xf(new THREE.BoxGeometry(0.12, 0.1, 0.24), { p: [s * -0.07, 0.07, 0.01], r: [0, 0, s * 0.4] }), xf(new THREE.BoxGeometry(0.08, 0.07, 0.2), { p: [s * -0.02, 0.13, 0.1], r: [0.2, s * 0.3, 0] })]), m.skin);
}
function buildReel(type, look, m) {
  const g = new THREE.Group(), crank = new THREE.Group(), add = (geo, mt, p, r, to = g) => { const o = new THREE.Mesh(geo, mt); if (p) o.position.set(...p); if (r) o.rotation.set(...r); to.add(o); return o; };
  const acc = mat(look.accent, 0.25, { specular: 0xaaaaaa }), sil = mat('#cfd6de', 0.2, { specular: 0xffffff, shininess: 80 });
  if (type === 'cast') { add(xf(new THREE.CylinderGeometry(0.115, 0.115, 0.2, 10), { r: [0, 0, PI / 2] }), acc, [0, 0.13, 0]); for (const s of [-1, 1]) add(xf(new THREE.CylinderGeometry(0.135, 0.135, 0.05, 10), { r: [0, 0, PI / 2] }), m.dark, [s * 0.12, 0.125, 0]); crank.position.set(0.17, 0.125, 0.03); }
  else { add(new THREE.BoxGeometry(0.05, 0.2, 0.09), sil, [0, -0.12, 0]); add(xf(new THREE.CylinderGeometry(0.1, 0.1, 0.17, 10), { r: [PI / 2, 0, 0] }), sil, [0, -0.27, 0.15]); add(xf(new THREE.CylinderGeometry(0.115, 0.13, 0.12, 10), { r: [PI / 2, 0, 0] }), acc, [0, -0.27, 0.02]); add(new THREE.TorusGeometry(0.135, 0.014, 4, 9, PI), m.dark, [0, -0.27, 0.12]); add(new THREE.BoxGeometry(0.12, 0.16, 0.17), m.dark, [0, -0.26, -0.1]); crank.position.set(0.1, -0.26, -0.08); }
  add(new THREE.BoxGeometry(0.03, 0.3, 0.045), sil, [0.03, 0, 0], null, crank); for (const s of [-1, 1]) add(xf(new THREE.CylinderGeometry(0.04, 0.045, 0.1, 6), { r: [0, 0, PI / 2] }), m.dark, [0.09, s * 0.15, 0], null, crank);
  g.add(crank); g.position.z = 0.3; return { g, crank };
}

const _d = V(), _a = V(), _b = V(), _c = V(), _q = new THREE.Quaternion();
function ik(a, t, l1, l2, pole, mid, end) { // two-bone solve
  _d.subVectors(t, a); const D = clamp(_d.length(), 0.05, (l1 + l2) * 0.999); _d.normalize(); end.copy(a).addScaledVector(_d, D);
  const k = clamp((l1 * l1 + D * D - l2 * l2) / (2 * D), -l1, l1), h = Math.sqrt(Math.max(0, l1 * l1 - k * k)); _a.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize(); mid.copy(a).addScaledVector(_d, k).addScaledVector(_a, h);
}
const place = (mesh, a, b) => { mesh.position.copy(a); mesh.quaternion.setFromUnitVectors(UP, _b.subVectors(b, a).normalize()); };

export function createAngler() {
  const object = new THREE.Group(); object.name = 'angler';
  const m = { skin: mat('#d99a6c', 0.14), hair: mat('#4a2c18'), white: mat('#ffffff', 0.35), dark: mat('#17181d', 0.1, { specular: 0x888888 }), shade: mat('#ff8a1e', 0.35, { specular: 0xffffff, shininess: 90 }), cap: mat('#e9281e', 0.16), brim: mat('#ffc81e', 0.16), gold: mat('#ffc81e', 0.2), pants: mat('#c2a36a', 0.1), boot: mat('#f2f2ee', 0.12), sole: mat('#e9281e', 0.12), sleeve: mat('#1b3fa8', 0.16), cuff: mat('#e9281e', 0.16), belt: mat('#3a2416') };
  const jm = jersey(), hips = new THREE.Group(), chest = new THREE.Group(); object.add(hips); hips.add(chest);
  const add = (p, g, mt, pos) => { const o = new THREE.Mesh(g, mt); if (pos) o.position.set(...pos); p.add(o); return o; };
  add(hips, loftY([[-0.32, 0.4, 0.27, 0], [-0.1, 0.44, 0.3, 0], [0.12, 0.42, 0.29, 0]], 12, 1, 0, 1, 3), m.pants); add(hips, loftY([[0.08, 0.435, 0.305, 0], [0.17, 0.43, 0.3, 0]], 12, 1, 0, 1, 1), m.belt); add(hips, new THREE.BoxGeometry(0.17, 0.11, 0.05), m.gold, [0, 0.125, 0.31]);
  add(chest, loftY([[0.12, 0.43, 0.32, 0.01], [0.45, 0.47, 0.34, 0.03], [1.0, 0.6, 0.35, 0.02], [1.35, 0.62, 0.32, 0], [1.6, 0.46, 0.25, -0.02], [1.72, 0.2, 0.18, -0.02]], 14, 0.64, 0.1, 1.75, 9), jm); add(chest, loftY([[1.62, 0.22, 0.22, -0.02], [1.8, 0.2, 0.2, -0.02]], 10, 1, 0, 1, 1), m.cuff);
  const { h: head, grin } = buildHead(m); head.position.set(0, 2.2, 0.02); chest.add(head);
  const limbs = {}; for (const s of [-1, 1]) { const g = {}; const mk = (geo, mt) => add(object, geo, mt);
    g.up = mk(merge([taper(0.98, 0.185, 0.135)]), m.sleeve); g.lo = mk(taper(0.86, 0.135, 0.085), m.sleeve); g.cuff = add(g.lo, taper(0.12, 0.1, 0.1, 1.05), m.cuff, [0, 0.74, 0]); g.pad = add(g.up, new THREE.SphereGeometry(0.2, 7, 6).scale(1, 1.15, 1), m.cuff, [0, 0.03, 0]); add(g.lo, new THREE.SphereGeometry(0.14, 7, 5), m.sleeve);
    g.hand = buildHand(m, s); object.add(g.hand); g.th = mk(taper(1.43, 0.25, 0.185, 1.08), m.pants); g.sh = mk(taper(1.4, 0.18, 0.135, 1.12), m.pants); add(g.sh, new THREE.SphereGeometry(0.19, 7, 6), m.pants); g.boot = new THREE.Group(); object.add(g.boot);
    add(g.boot, xf(loftY([[0.05, 0.145, 0.33, 0.13], [0.17, 0.14, 0.3, 0.1], [0.3, 0.125, 0.17, 0.0], [0.42, 0.12, 0.13, -0.02]], 10, 1, 0, 1, 4)), m.boot); add(g.boot, loftY([[0, 0.155, 0.35, 0.13], [0.06, 0.155, 0.35, 0.13]], 10, 1, 0, 1, 1), m.sole); limbs[s] = g; }
  const gripPoint = new THREE.Object3D(); object.add(gripPoint); // catch hangs here in 'hoist'
  // ---- rod
  const SEG = 16, SD = 6, rodRoot = new THREE.Group(), handle = new THREE.Group(), pts = Array.from({ length: SEG + 1 }, () => V()), lpts = Array.from({ length: SEG + 1 }, () => V());
  const mkSweep = (n, sd, mt) => { const g = new THREE.BufferGeometry(), pos = new Float32Array((n + 1) * sd * 3); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(sweepIndex(n + 1, sd)); g.computeVertexNormals(); const o = new THREE.Mesh(g, mt); o.frustumCulled = false; o.userData.pos = pos; return o; };
  const blankMat = mat('#ffffff', 0.3, { specular: 0xffffff, shininess: 70 }), tipMat = mat('#ffffff', 0.5), blank = mkSweep(SEG, SD, blankMat), rodLine = mkSweep(SEG, 3, mat('#eef8d8', 0.6)), rings = [];
  object.add(rodRoot); rodRoot.add(blank, rodLine, handle); const ringG = new THREE.TorusGeometry(1, 0.22, 4, 8), ringM = mat('#d8dee6', 0.35, { specular: 0xffffff });
  for (let i = 0; i < 7; i++) { const r = new THREE.Mesh(ringG, ringM); rodRoot.add(r); rings.push(r); }
  const tipBead = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), tipMat); rodRoot.add(tipBead);
  let look = null, crank = null, rodId = null; const gripM = mat('#ffffff', 0.1);
  function setRod(id) { if (id === rodId) return; rodId = ROD_LOOKS[id] ? id : 'baitcast'; look = ROD_LOOKS[rodId];
    handle.traverse((o) => o.isMesh && o.geometry.dispose()); handle.clear(); gripM.color.set(look.grip); gripM.emissive.set(look.grip).multiplyScalar(0.12); blankMat.color.set(look.blank); blankMat.emissive.set(look.blank).multiplyScalar(0.3); tipMat.color.set(look.accent); tipMat.emissive.set(look.accent).multiplyScalar(0.5);
    const z = V(0, 0, 1), T = (a, b, r0, r1, mt) => handle.add(new THREE.Mesh(tube([z.clone().multiplyScalar(a), z.clone().multiplyScalar(b)], (i) => (i ? r1 : r0), 8), mt));
    T(-0.95, -0.72, 0.055, 0.06, gripM); T(-0.72, -0.12, 0.03, 0.03, blankMat); T(-0.14, 0.18, 0.05, 0.055, gripM); T(0.18, 0.46, 0.038, 0.038, m.dark); T(0.46, 0.78, 0.055, 0.036, gripM); T(0.78, 0.83, 0.045, 0.04, tipMat);
    const r = buildReel(look.reel, look, m); handle.add(r.g); crank = r.crank; handle.userData.reelY = look.reel === 'cast' ? 0.26 : -0.27; }
  // ---- state
  const cur = { ...POSES.idle }, goal = { ...POSES.idle }; let pose = 'idle', poseT, clock = Math.random() * 6, castClock = 0, ctl = { x: 0, y: 0, load: 0, reel: 0 }, spin = 0, first = true;
  const dir = V(0, 0, 1), lag = V(0, 0, 1), load = V(), tgt = V(), hasT = { v: false }, sh = V(), el = V(), hd = V(), rg = V(), hip = V(), M = new THREE.Matrix4(), side = V(), upv = V(), t1 = V();
  setRod('baitcast');

  function setPose(p, t) { if (p !== pose) { castClock = 0; pose = POSES[p] ? p : p === 'cast' ? 'cast' : 'idle'; } poseT = t; }

  function update(dt, { rodX = 0, rodY = 0, load: ld = 0, reeling = 0 } = {}) {
    clock += dt; const f = (r) => (first ? 1 : 1 - Math.exp(-dt * r));
    let rate = 7;
    if (pose === 'aim') { mixPose(goal, POSES.aim, POSES.aimBack, clamp(poseT ?? 0, 0, 1)); rate = 12; }
    else if (pose === 'cast') { castClock += dt; const t = poseT ?? castClock / 0.42, e = clamp(t, 0, 1); mixPose(goal, POSES.castA, POSES.castB, e * e * (3 - 2 * e)); rate = 28; }
    else Object.assign(goal, POSES[pose]);
    const k = f(rate); for (const q of KEYS) cur[q] += (goal[q] - cur[q]) * k;
    const c = f(13); ctl.x += (clamp(rodX, -1, 1) - ctl.x) * c; ctl.y += (clamp(rodY, -1, 1) - ctl.y) * c; ctl.load += (clamp(ld, 0, 1.1) - ctl.load) * f(16); ctl.reel += (Math.abs(reeling) - ctl.reel) * f(10); spin += dt * ctl.reel * 15;
    const live = pose === 'work' || pose === 'fight' ? 1 : pose === 'idle' || pose === 'aim' ? 0.5 : 0, X = ctl.x * live, Y = ctl.y * live, br = Math.sin(clock * 1.9), steer = pose === 'drive' ? ctl.x : 0;
    // body
    const pull = ctl.load * (pose === 'fight' ? 1 : 0.3), shake = pose === 'fight' ? Math.sin(clock * 23) * 0.012 * ctl.load : 0;
    hips.position.set(shake + X * 0.05, 3.14 - cur.crouch * 0.55 - cur.sit * 1.15 - pull * 0.1, -0.05 - cur.crouch * 0.12 - cur.sit * 0.35 - pull * 0.12); hips.rotation.set(0, cur.twist * 0.4 - X * 0.15, 0);
    chest.rotation.set(cur.lean - pull * 0.12 + br * 0.008, cur.twist * 0.6 - X * 0.28, -steer * 0.08 + X * 0.04); chest.scale.setScalar(1 + br * 0.006);
    head.rotation.set(cur.hp + pull * 0.1 - cur.lean * 0.5, cur.hy - cur.twist * 0.8 + Math.sin(clock * 0.43) * 0.08 * (1 - live * 0.6) - X * 0.1, 0); grin.visible = cur.grin > 0.4;
    object.updateMatrixWorld(); // local chain below only uses .matrix, refreshed here
    // rod aim, in angler space
    const yaw = cur.yaw - X * 0.95 + cur.twist * 0.15, pit = cur.pitch + Y * (pose === 'fight' ? 0.5 : 0.65); dir.set(Math.sin(yaw) * Math.cos(pit), Math.sin(pit), Math.cos(yaw) * Math.cos(pit)); lag.lerp(dir, first ? 1 : f(17));
    rg.set(cur.rx - X * 0.28, cur.ry + Y * 0.28 - cur.crouch * 0.25 - pull * 0.08, cur.rz - pull * 0.12); if (cur.steer > 0.01) { rg.y += -steer * 0.22 * cur.steer; rg.x += Math.abs(steer) * 0.06; }
    // arms: right first, rod hangs off whatever the arm can really reach
    const arm = (s, target, pole) => { const L = limbs[s]; sh.set(s * 0.55, 1.4, 0); sh.applyMatrix4(chest.matrix).applyMatrix4(hips.matrix); ik(sh, target, 0.95, 0.95, pole, el, hd); place(L.up, sh, el); place(L.lo, el, hd); L.hand.position.copy(hd); return hd; };
    arm(-1, rg, t1.set(-0.75, -0.8, -0.35)); rg.copy(hd);
    side.crossVectors(UP, dir); if (dir.y > 0.99 || side.lengthSq() < 1e-3) side.set(1, 0, 0); side.normalize(); if (pit > PI / 2) side.negate(); upv.crossVectors(dir, side); M.makeBasis(side, upv, dir);
    handle.position.copy(rg); handle.quaternion.setFromRotationMatrix(M); limbs[-1].hand.quaternion.copy(handle.quaternion); crank.rotation.x = spin; rodRoot.visible = cur.show > 0.5;
    // left hand on the reel knob, or free
    const kr = 0.15; t1.set(0.25, (look.reel === 'cast' ? 0.125 : -0.26) + Math.cos(spin) * kr, (look.reel === 'cast' ? 0.33 : 0.22) + Math.sin(spin) * kr).applyMatrix4(M).add(rg);
    _c.set(cur.lx, cur.ly + br * 0.015 - cur.crouch * 0.2, cur.lz); if (cur.steer > 0.01) _c.y += steer * 0.22 * cur.steer; _c.lerp(t1, clamp(cur.onRod, 0, 1));
    arm(1, _c.clone(), t1.set(0.8, -0.75, -0.3)); const lh = limbs[1].hand; if (cur.onRod > 0.5) lh.quaternion.copy(handle.quaternion); else lh.quaternion.slerp(_q.setFromEuler(new THREE.Euler(pose === 'hoist' ? -0.6 : 0.3, 0, 0)), first ? 1 : k);
    gripPoint.position.copy(hd).add(t1.set(0, 0.03, 0.1));
    // legs
    for (const s of [-1, 1]) { const L = limbs[s]; hip.set(s * 0.22, -0.12, 0).applyMatrix4(hips.matrix); const fz = (s > 0 ? 1 : -1) * cur.stag + cur.sit * 0.95; t1.set(s * cur.stance, 0.34, fz - 0.03); ik(hip, t1, 1.42, 1.38, _c.set(s * 0.25, 0.1, 1), el, hd); place(L.th, hip, el); place(L.sh, el, hd); L.boot.position.set(hd.x, hd.y - 0.34, hd.z); L.boot.rotation.y = s * 0.22; }
    // rod blank: each segment turns further toward the pull, plus whip lag
    if (hasT.v) { load.copy(tgt); object.worldToLocal(load).sub(rg).normalize(); } else load.set(0, -0.45, 1).normalize();
    const n = SEG, step = (look.len - 0.75) / n, bend = clamp(ctl.load, 0, 1.1) * look.flex, wh = 1.6; pts[0].copy(rg).addScaledVector(dir, 0.75);
    for (let i = 1; i <= n; i++) { const s = i / n, w = clamp(bend * 0.92 * s ** 1.55, 0, 0.93); t1.copy(dir).multiplyScalar(1 - w).addScaledVector(load, w).addScaledVector(_a.subVectors(lag, dir), s * s * wh); if (t1.lengthSq() < 0.02) t1.copy(dir); t1.normalize(); pts[i].copy(pts[i - 1]).addScaledVector(t1, step); }
    const lo = look.reel === 'cast' ? 1 : -1; for (let i = 0; i <= n; i++) { const s = i / n; lpts[i].copy(pts[i]).addScaledVector(upv, lo * (0.085 * (1 - s) + 0.018)); }
    sweep(blank.userData.pos, pts, (i) => look.r * (1 - 0.66 * (i / n)), SD, side); sweep(rodLine.userData.pos, lpts, () => 0.007, 3, side); blank.geometry.attributes.position.needsUpdate = rodLine.geometry.attributes.position.needsUpdate = true;
    rings.forEach((r, i) => { const s = 0.06 + 0.94 * (i / (rings.length - 1)) ** 0.85, j = Math.min(n - 1, Math.floor(s * n)), q = s * n - j; r.position.lerpVectors(lpts[j], lpts[j + 1], q); r.quaternion.setFromUnitVectors(_c.set(0, 0, 1), t1.subVectors(pts[j + 1], pts[j]).normalize()); r.scale.setScalar(0.062 * (1 - s * 0.66)); });
    tipBead.position.copy(pts[n]); first = false;
  }
  hips.updateMatrix(); chest.updateMatrix(); update(0);
  return {
    object, gripPoint, setPose, setRod, update,
    get pose() { return pose; },
    /** world-space tip of the bent rod */
    rodTip(out = V()) { object.updateWorldMatrix(true, false); return out.copy(pts[SEG]).applyMatrix4(object.matrixWorld); },
    /** optional: bend toward this world position (the lure/fish). null = default forward-down */
    setLoadTarget(v) { hasT.v = !!v; if (v) tgt.copy(v); },
    /** Hang a createFish() result from the raised hand, nose up, flank toward the viewer in front of him. null lets go. */
    holdFish(fish) {
      gripPoint.clear(); if (!fish) return; const g = new THREE.Group(), lip = fish.lip.position; g.rotation.set(-PI / 2, 0, -PI / 2 - 0.25, 'YXZ'); fish.object.position.copy(lip).multiplyScalar(-fish.length * 0.97); fish.object.rotation.set(0, 0, 0); g.add(fish.object); gripPoint.add(g);
    },
    dispose() { object.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } }); object.removeFromParent(); },
  };
}
