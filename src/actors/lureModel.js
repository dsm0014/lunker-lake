// All twenty baits. Modelled in inches (nose at +z), then scaled to feet times displayScale so they read on a 240-line screen.
import * as THREE from 'three';
import { LURE, COLOR } from '../sim/tackle.js';
import { makeRng } from '../core/rng.js';
import { Geo, curve, tube, merge, xf, sweep, sweepIndex, canvas, canvasTexture, mix, rgba } from './geo.js';
import { portrait } from './portrait.js';

/** How much bigger than life each bait is drawn. Tiny panfish baits get the most help. */
export const DISPLAY_SCALE = { popper: 2, walker: 1.8, frog: 1.9, spinner: 1.8, squarebill: 2.1, deepcrank: 1.9, lipless: 2, jerkbait: 1.8, swimbait: 1.5, worm: 1.7, jig: 1.8, dropshot: 2, tube: 2.8, beetle: 2.8, cricket: 3.2, minnow: 2.3, toad: 1.8, bucktail: 1.4, urchin: 2.2, cutbait: 1.9 };

const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI;
const phong = (o) => new THREE.MeshPhongMaterial({ flatShading: true, side: THREE.DoubleSide, shininess: 60, specular: 0x666666, ...o });
function plain(color, glow = 0.28, o = {}) { const c = new THREE.Color(color); return phong({ color: c, emissive: c.clone().multiplyScalar(glow), ...o }); }
const steel = () => plain('#c9d2dc', 0.32, { specular: 0xffffff, shininess: 90 });
const gold = () => plain('#f5bf3a', 0.36, { specular: 0xfff0b0, shininess: 90 });
const silver = () => plain('#e6eef6', 0.36, { specular: 0xffffff, shininess: 110 });

// ---------- parts (inches)
const arc = (cx, cy, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
function hookGeo(shank, gape, wire = 0.035) { // eye at origin, shank along -z, point up (+y)
  const r = gape / 2, pts = [[0, 0], [0, -shank]].concat(arc(r, -shank, r, PI, PI * 1.98, 8).slice(1)).map(([y, z]) => V(0, y, z));
  const e = pts[pts.length - 1]; pts.push(V(0, e.y + gape * 0.02, e.z + gape * 0.55));
  const barb = tube([V(0, e.y, e.z + gape * 0.3), V(0, e.y - gape * 0.26, e.z + gape * 0.1)], (i) => (i ? 0.004 : wire * 0.9), 4);
  return merge([tube(pts, (i) => (i === pts.length - 1 ? 0.004 : wire), 5), barb, ringGeo(0.07, wire * 0.8)]);
}
const ringGeo = (r, wire) => new THREE.TorusGeometry(r, wire, 4, 7).rotateY(PI / 2).translate(0, 0, r * 0.6);
function trebleGeo(size = 0.5) { const l = []; for (let i = 0; i < 3; i++) l.push(xf(hookGeo(size * 0.62, size * 0.62, 0.036), { r: [0, 0, (i * 2 * PI) / 3 + PI] })); return merge(l); }

/** Planar-painted lofted bait body. rows: [z, top, bottom, halfWidth], z descending from nose. */
function bodyGeo(rows, { sides = 6, z0, z1, yMax, noseCap = true, p = 2.1, rings = 14 } = {}) {
  const R = rows.map((r) => [-r[0], r[1], r[2], r[3]]), prof = curve(R), g = new Geo(), a = R[0][0], b = R[R.length - 1][0], lo = z0 ?? a, hi = z1 ?? b; let prev = null;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, q = a + (b - a) * (t < 0.3 ? t * t * 1.4 + t * 0.58 : t), [tp, bt, w] = prof(Math.min(b, q)), c = (tp + bt) / 2, h = (tp - bt) / 2, row = [];
    for (let k = 0; k < sides * 2; k++) { const an = (k / (sides * 2)) * 2 * PI + PI / 2, s = Math.sin(an), x = Math.sign(Math.cos(an)) * w * Math.max(0, 1 - Math.abs(s) ** p) ** (1 / p), y = c + h * s; row.push(g.v(x, y, -q, (q - lo) / (hi - lo), 0.5 + y / (2 * yMax))); }
    if (prev) g.band(prev, row, true);
    if ((i === 0 && noseCap) || i === rings) { const m = g.v(0, c, -q, (Math.min(b, q) - lo) / (hi - lo), 0.5 + c / (2 * yMax)); for (let k = 0; k < row.length; k++) g.tri(m, row[k], row[(k + 1) % row.length]); }
    prev = row;
  }
  return g.build();
}
const TW = 256, TH = 128;
/** Paint a bait: back / side / belly shading plus a pattern callback. ctx drawn nose-left, X 0..1, Y -1..1 */
function skin(c, pattern, { back = c[1], side = c[0], belly = c[2], scales = true } = {}) {
  const cv = canvas(TW, TH), x = cv.getContext('2d'), g = x.createLinearGradient(0, 0, 0, TH);
  [[0, back], [0.24, back], [0.42, mix(back, side, 0.75)], [0.55, side], [0.72, mix(side, belly, 0.6)], [0.85, belly], [1, belly]].forEach(([t, k]) => g.addColorStop(t, k)); x.fillStyle = g; x.fillRect(0, 0, TW, TH);
  if (scales) { x.strokeStyle = 'rgba(255,255,255,0.22)'; x.lineWidth = 1.5; for (let r = 0; r < 12; r++) for (let i = 0; i < 24; i++) { x.beginPath(); x.arc(60 + i * 8 + (r % 2) * 4, 22 + r * 7, 4, -1.2, 1.2); x.stroke(); } }
  const X = (u) => u * TW, Y = (v) => TH / 2 - (v * TH) / 2, r = makeRng(5); if (pattern) pattern({ x, X, Y, r, c });
  const m = phong({ map: canvasTexture(cv), specular: 0x3c3c3c, shininess: 40 }); m.emissive.set(0xffffff); m.emissiveMap = m.map; m.emissiveIntensity = 0.3; return m;
}
const dot = (x, X, Y, u, v, r, col, sy = 1) => { x.fillStyle = col; x.beginPath(); x.ellipse(X(u), Y(v), r, r * sy, 0, 0, 7); x.fill(); };
const gillMark = ({ x, X, Y, c }, u = 0.24, col = mix(c[1], '#000000', 0.35)) => { x.strokeStyle = col; x.lineWidth = 5; x.beginPath(); x.arc(X(u - 0.1), Y(-0.1), 24, -0.95, 0.95); x.stroke(); };
const bars = (n, a, b, col, len = 0.55) => ({ x, X, Y }) => { x.fillStyle = col; for (let i = 0; i < n; i++) { const u = a + ((b - a) * i) / (n - 1); x.beginPath(); x.moveTo(X(u - 0.022), Y(0.95)); x.lineTo(X(u + 0.022), Y(0.95)); x.lineTo(X(u + 0.004), Y(0.95 - len * 1.7)); x.fill(); } };
const eyeWhite = plain('#fff4b8', 0.5), eyeRed = plain('#ff3b24', 0.45), black = plain('#0b0b10', 0.1, { specular: 0xffffff });
function eyes(parent, w, y, z, r, mat = eyeWhite) { for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6).scale(0.5, 1, 1), mat), p = new THREE.Mesh(new THREE.SphereGeometry(r * 0.58, 7, 5).scale(0.5, 1, 1), black); e.position.set(s * w, y, z); p.position.set(s * (w + r * 0.3), y, z + r * 0.12); parent.add(e, p); } }
/** crankbait bill: a thin scoop */
function lipGeo(len, w, ang, square) { const sh = new THREE.Shape(); if (square) { sh.moveTo(-w * 0.55, 0); sh.lineTo(-w, len * 0.45); sh.lineTo(-w, len); sh.lineTo(w, len); sh.lineTo(w, len * 0.45); sh.lineTo(w * 0.55, 0); } else { sh.moveTo(-w * 0.55, 0); sh.quadraticCurveTo(-w * 1.15, len * 0.7, -w * 0.7, len * 0.94); sh.quadraticCurveTo(0, len * 1.1, w * 0.7, len * 0.94); sh.quadraticCurveTo(w * 1.15, len * 0.7, w * 0.55, 0); }
  return new THREE.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: false, curveSegments: 5 }).rotateX(PI / 2 + ang); }
const clearLip = () => plain('#dff6ff', 0.35, { specular: 0xffffff, transparent: true, opacity: 0.72 });
function bladeGeo(l, w, cup = 0.16) { // willow / colorado spoon: pivot at origin, hangs along -z
  const g = new Geo(); let p = null; for (let i = 0; i <= 8; i++) { const t = i / 8, hw = w * Math.sin(PI * Math.min(1, t * 0.9 + 0.07)) ** 0.8, row = []; for (let k = -2; k <= 2; k++) row.push(g.v((k / 2) * hw, -cup * l * Math.sin(PI * t) * (1 - (k / 2) ** 2 * 0.9), -t * l)); if (p) g.band(p, row); p = row; } return g.build(); }

/** Soft strands (skirts, feathers, tentacles, legs) as one CPU-bent mesh. */
class Strands {
  constructor(n, { len, spread = 0.35, w = 0.05, seg = 4, colors, origin = [0, 0, 0], r0 = 0.08, flare = 0, arcs = 2 * PI, a0 = 0, jitter = 0.25, taper = 0.6 }) {
    const rnd = makeRng(n * 7 + 3); this.o = { n, len, w, seg, origin, r0, flare, taper }; this.t = 0;
    this.s = Array.from({ length: n }, (_, i) => ({ a: a0 + (arcs * (i + 0.5)) / n, L: len * (1 - jitter * rnd()), k: spread * (0.55 + 0.7 * rnd()), ph: rnd() * 6 }));
    this.pos = new Float32Array(n * (seg + 1) * 2 * 3); const col = new Float32Array(this.pos.length), ix = [];
    this.s.forEach((q, i) => { const c = colors.map((h) => new THREE.Color(h)); for (let j = 0; j <= seg; j++) for (let k = 0; k < 2; k++) { const v = (i * (seg + 1) + j) * 2 + k, cc = c[i % c.length]; col.set([cc.r, cc.g, cc.b], v * 3); if (j < seg && !k) ix.push(v, v + 1, v + 3, v, v + 3, v + 2); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals();
    this.mesh = new THREE.Mesh(g, phong({ vertexColors: true, color: 0xffffff, emissive: 0x2a2a2a, specular: 0x444444 })); this.mesh.frustumCulled = false; this.pose(0, 0, 0);
  }
  /** t clock, open 0 streamlined .. 1 flared, wob amplitude */
  pose(t, open, wob) { const { seg, w, origin, r0, taper } = this.o; let i = 0;
    for (const q of this.s) for (let j = 0; j <= seg; j++) { const f = j / seg, sp = (q.k * (0.35 + open * 1.5)) * f * q.L, a = q.a + wob * 0.5 * f * Math.sin(t * 7 + q.ph + f * 2), r = r0 + sp * (1 - 0.3 * f * (1 - open)), z = -q.L * f * (1 - open * 0.35 * f) + Math.sin(t * 9 + q.ph) * wob * 0.04 * f, ww = w * (1 - taper * f * 0.9) * 0.5;
      const cx = Math.cos(a), cy = Math.sin(a), wx = -cy * ww, wy = cx * ww; for (const s of [-1, 1]) { this.pos[i++] = origin[0] + cx * r + wx * s; this.pos[i++] = origin[1] + cy * r + wy * s; this.pos[i++] = origin[2] + z; } }
    this.mesh.geometry.attributes.position.needsUpdate = true; }
}
/** Bendy tube (worms, tails). shape(f, out) gives the centreline, rad(f) the radius ([rx, ry] allowed). */
class Flex {
  constructor(n, sides, rad, mat, colorAt) { this.pts = Array.from({ length: n + 1 }, () => V(0, 0, 0)); this.n = n; this.sides = sides; this.rad = (i) => rad(i / n); this.pos = new Float32Array((n + 1) * sides * 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setIndex(sweepIndex(n + 1, sides));
    if (colorAt) { const c = [], k = new THREE.Color(); for (let i = 0; i <= n; i++) for (let s = 0; s < sides; s++) { k.set(colorAt(i / n, s / sides)); c.push(k.r, k.g, k.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); }
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; }
  pose(shape) { this.pts.forEach((p, i) => shape(i / this.n, p)); sweep(this.pos, this.pts, this.rad, this.sides); this.mesh.geometry.attributes.position.needsUpdate = true; return this; }
}
const soft = (o = {}) => phong({ vertexColors: true, emissive: 0x262626, specular: 0x999999, shininess: 45, ...o });

// ---------- shared assembly
function base(tie = [0, 0, 0]) { const root = new THREE.Group(), tieObj = new THREE.Object3D(); tieObj.position.set(...tie); root.add(tieObj); return { root, tie: tieObj, add(g, m, p, r) { const o = g.isObject3D ? g : new THREE.Mesh(g, m); if (p) o.position.set(...p); if (r) o.rotation.set(...r); root.add(o); return o; } }; }
function trebles(b, list, size) { const m = steel(), g = trebleGeo(size); return list.map(([y, z], i) => { const p = b.add(new THREE.Group(), null, [0, y, z]); const h = new THREE.Mesh(g, m); h.position.z = -0.08; p.add(h, new THREE.Mesh(ringGeo(0.07, 0.022), m)); p.rotation.x = -0.95; p.userData.ph = i * 1.7; return p; }); }
const swingHooks = (hs, t, a) => hs.forEach((h) => { h.rotation.x = -0.95 + a * 0.35 + Math.sin(t * 11 + h.userData.ph) * a * 0.22; h.rotation.y = Math.sin(t * 9 + h.userData.ph) * a * 0.35; });
/** hard bait: wobble = [yaw, roll, pitch] amplitude, hz base */
function hardBait(b, hooks, [wy, wr, wp], hz, extra) { return (t, d) => { const a = d.action, w = t * hz; b.root.rotation.set(Math.sin(w * 0.5) * wp * a, Math.sin(w) * wy * a, Math.sin(w + 0.6) * wr * a); swingHooks(hooks, t, a); extra?.(t, d); }; }

function wireRig(b, m, { drop, up, back, wire = 0.04 }) { // safety-pin frame: R-bend at the nose, head below, blades above
  b.add(tube([V(0, -drop, -0.55), V(0, -drop * 0.35, -0.12), V(0, 0, 0.06), V(0, 0.09, 0), V(0, up, -back)], wire, 5), m); }

const BUILD = {
  popper(c) {
    const b = base([0, 0.08, 1.42]), rows = [[1.4, 0.52, -0.5, 0.5], [1.1, 0.47, -0.47, 0.46], [0.5, 0.42, -0.42, 0.41], [-0.4, 0.36, -0.34, 0.33], [-1.1, 0.2, -0.18, 0.18], [-1.4, 0.09, -0.09, 0.09]];
    b.add(bodyGeo(rows, { yMax: 0.52, noseCap: false, p: 2 }), skin(c, (e) => { gillMark(e, 0.42, '#d8281c'); bars(5, 0.42, 0.85, rgba(mix(c[1], '#000000', 0.4), 0.7))(e); }));
    const cup = new Geo(); let p = null; for (const [r, z] of [[0.52, 1.41], [0.42, 1.26], [0.24, 1.1], [0.001, 1.05]]) { const row = []; for (let k = 0; k < 12; k++) row.push(cup.v(Math.cos((k / 12) * 2 * PI) * r, Math.sin((k / 12) * 2 * PI) * r, z)); if (p) cup.band(p, row, true); p = row; } b.add(cup.build(), plain('#e3281e', 0.4));
    b.add(ringGeo(0.08, 0.03), steel(), [0, 0.05, 1.3]); b.add(tube([[0, 0.05, 1.05], [0, 0.05, 1.32]], 0.03, 4), steel()); eyes(b.root, 0.4, 0.16, 0.8, 0.17);
    const hk = trebles(b, [[-0.42, 0.45], [0, -1.42]], 0.62), f = new Strands(16, { len: 1.5, spread: 0.2, w: 0.17, colors: ['#ffffff', c[0], '#ffffff', mix(c[0], c[1], 0.4)], origin: [0, 0, -1.5], r0: 0.05, taper: 0.7 }); b.root.add(f.mesh);
    return { b, tick: hardBait(b, hk, [0.1, 0.35, 0.3], 9, (t, d) => { f.pose(t, 0.35 + 0.5 * (1 - Math.min(1, d.speed / 2)), 0.3 + d.action * 0.6); }) };
  },
  walker(c) {
    const b = base([0, 0, 2.3]), rows = [[2.2, 0.1, -0.1, 0.1], [2.05, 0.24, -0.24, 0.22], [1.5, 0.34, -0.34, 0.31], [0.3, 0.41, -0.41, 0.36], [-1.0, 0.42, -0.42, 0.36], [-1.9, 0.3, -0.32, 0.26], [-2.2, 0.12, -0.14, 0.11]];
    b.add(bodyGeo(rows, { yMax: 0.44, rings: 16 }), skin(c, (e) => { gillMark(e, 0.22, '#d8281c'); bars(9, 0.3, 0.92, rgba(mix(c[1], '#000000', 0.45), 0.65), 0.45)(e); }));
    b.add(ringGeo(0.08, 0.03), steel(), [0, 0, 2.2]); eyes(b.root, 0.26, 0.1, 1.66, 0.15, eyeRed); const hk = trebles(b, [[-0.4, 1.0], [-0.42, -0.6], [0, -2.24]], 0.62);
    return { b, tick: hardBait(b, hk, [0.6, 0.3, 0.06], 6) };
  },
  frog(c) {
    const b = base([0, 0.02, 1.32]), rows = [[1.25, 0.1, -0.08, 0.14], [1.05, 0.27, -0.2, 0.4], [0.5, 0.45, -0.34, 0.62], [-0.3, 0.46, -0.4, 0.68], [-0.9, 0.3, -0.34, 0.46], [-1.2, 0.1, -0.16, 0.16]];
    b.add(bodyGeo(rows, { yMax: 0.48, p: 2.2, sides: 7 }), skin(c, ({ x, X, Y, r }) => { for (let i = 0; i < 26; i++) dot(x, X, Y, 0.15 + r() * 0.8, 0.12 + r() * 0.8, 5 + r() * 8, rgba(mix(c[1], '#000000', 0.55), 0.85), 0.7); x.strokeStyle = '#10100c'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, Y(-0.05)); x.lineTo(X(0.24), Y(-0.2)); x.stroke(); }, { scales: false, belly: mix(c[2], '#fff8d0', 0.65) }));
    for (const s of [-1, 1]) { b.add(new THREE.SphereGeometry(0.2, 8, 6), plain(mix(c[1], c[0], 0.4)), [s * 0.3, 0.36, 0.7]); b.add(new THREE.SphereGeometry(0.145, 8, 6), plain('#ffd42a', 0.5), [s * 0.4, 0.42, 0.75]); b.add(new THREE.SphereGeometry(0.085, 7, 5), black, [s * 0.5, 0.45, 0.79]); }
    for (const s of [-1, 1]) b.add(hookGeo(0.7, 0.7, 0.045), steel(), [s * 0.12, -0.18, -0.6], [0.25, s * 0.5, s * -0.5]);
    const legs = [-1, 1].map((s) => { const f = new Flex(8, 5, (q) => (q < 0.7 ? 0.2 - q * 0.13 : [0.12 + (q - 0.7) * 0.9, 0.05]), soft(), (q) => (Math.floor(q * 9) % 3 === 1 ? c[1] : q > 0.72 ? mix(c[0], c[2], 0.6) : mix(c[0], c[2], 0.2))); b.root.add(f.mesh); f.side = s; return f; });
    return { b, tick(t, d) { const k = d.action, kick = Math.max(0, Math.sin(t * 8)) * k; b.root.rotation.set(-0.06 + Math.sin(t * 8) * 0.08 * k, Math.sin(t * 4) * 0.45 * k, Math.sin(t * 4 + 1) * 0.12 * k);
      for (const f of legs) { const open = 1 - kick; f.pose((q, o) => o.set(f.side * (0.3 + Math.sin(q * PI) * (0.3 + 0.75 * open) + q * (0.15 + 0.5 * open)), -0.12 - q * 0.1 + Math.sin(t * 5 + q * 3) * 0.04, -0.85 - q * (1.3 + 0.8 * kick) + Math.sin(q * PI * 1.5) * 0.35 * open)); } } };
  },
  toad(c) { // flat soft-plastic toad: no hollow body, two boot feet that churn on a steady reel
    const b = base([0, 0.05, 1.5]), rows = [[1.45, 0.06, -0.06, 0.12], [1.2, 0.18, -0.14, 0.36], [0.6, 0.28, -0.22, 0.5], [-0.2, 0.28, -0.26, 0.5], [-0.8, 0.2, -0.2, 0.36], [-1.1, 0.08, -0.1, 0.16]];
    b.add(bodyGeo(rows, { yMax: 0.3, p: 2.3, sides: 7 }), skin(c, ({ x, X, Y, r }) => { for (let i = 0; i < 40; i++) dot(x, X, Y, 0.1 + r() * 0.85, 0.05 + r() * 0.85, 2 + r() * 4, rgba(i % 3 ? mix(c[1], '#000000', 0.5) : c[2], 0.8)); }, { scales: false, belly: c[2] }));
    for (const s of [-1, 1]) { b.add(new THREE.SphereGeometry(0.12, 7, 5), plain(c[2], 0.4), [s * 0.28, 0.24, 0.95]); b.add(new THREE.SphereGeometry(0.06, 6, 4), black, [s * 0.36, 0.28, 0.99]); b.add(tube([[s * 0.4, -0.08, 0.6], [s * 0.72, -0.16, 0.5], [s * 0.86, -0.2, 0.8]], (i) => [0.1, 0.08, 0.05][i], 5), plain(c[0], 0.3)); }
    b.add(hookGeo(1.3, 0.62, 0.045), steel(), [0, 0.02, 0.9]); b.add(tube([[0, 0.05, 1.5], [0, 0.03, 1.36], [0, 0.03, 1.2]], (i) => [0.05, 0.1, 0.12][i], 7), plain('#4a4f58', 0.3));
    const legs = [-1, 1].map((s) => { const f = new Flex(10, 6, (q) => (q < 0.66 ? 0.14 - q * 0.07 : [0.06, 0.1 + 0.3 * Math.sin(((q - 0.66) / 0.34) * PI * 0.8)]), soft(), (q) => (q > 0.66 ? mix(c[1], c[2], 0.25) : mix(c[0], c[1], 0.3))); f.side = s; b.root.add(f.mesh); return f; });
    return { b, tick(t, d) { const k = 0.15 + d.action * 0.85, w = t * (7 + d.speed * 4); b.root.rotation.set(-0.05, Math.sin(w * 0.5) * 0.06 * k, Math.sin(w) * 0.12 * k);
      for (const f of legs) f.pose((q, o) => { const u = Math.max(0, q - 0.6) / 0.4; o.set(f.side * (0.26 + q * 0.42), -0.04 + Math.sin(w + f.side * 1.57 - q * 2.5) * 0.3 * q * k + u * u * 0.45, -0.85 - q * 1.9 + u * u * 0.35); }); } };
  },
  bucktail(c) { // muskie inline: two big round blades on a wire shaft, then a foot of hair
    const b = base([0, 0, 3.4]), m = steel(); b.add(tube([[0, 0, 3.3], [0, 0, 1.4], [0, 0, -0.5]], 0.04, 5), m); b.add(ringGeo(0.11, 0.04), m, [0, 0, 3.26]);
    b.add(tube([[0, 0, 1.55], [0, 0, 1.4], [0, 0, 0.9], [0, 0, 0.55]], (i) => [0.08, 0.2, 0.24, 0.16][i], 8), plain(c[1], 0.35, { specular: 0xaaaaaa })); for (const [z, r, k] of [[1.75, 0.15, '#e3281e'], [2.02, 0.11, c[2]], [2.75, 0.11, '#e3281e']]) b.add(new THREE.SphereGeometry(r, 7, 5), plain(k, 0.4), [0, 0, z]);
    const hair = new Strands(64, { len: 3.9, spread: 0.24, w: 0.15, seg: 5, colors: [c[0], c[0], c[1], c[2]], origin: [0, 0, 0.7], r0: 0.17 }), flash = new Strands(14, { len: 4.3, spread: 0.3, w: 0.08, seg: 5, colors: ['#ffffff', '#ffe37a'], origin: [0, 0, 0.65], r0: 0.12 }); b.root.add(hair.mesh, flash.mesh);
    const hk = trebles(b, [[0, -0.5], [0, -2.1]], 1), blades = [[2.88, 1, gold()], [2.42, -1, gold()]].map(([z, dir, mat]) => { const q = new THREE.Group(), pv = new THREE.Group(), k = new THREE.Mesh(bladeGeo(1.45, 0.62, 0.2), mat); k.position.y = 0.06; pv.add(k); q.add(pv); q.position.z = z; b.root.add(q); return { q, pv, dir, spin: dir > 0 ? 0.5 : 3.6 }; });
    return { b, tick(t, d, dt) { const v = d.falling ? 4 : 2 + d.speed * 6; for (const s of blades) { s.spin += dt * v * s.dir; s.q.rotation.z = s.spin; s.pv.rotation.x = 0.35 + Math.min(0.5, d.speed * 0.13) + (d.falling ? 0.3 : 0); }
      const open = d.falling ? 0.6 : 0.4 - Math.min(0.32, d.speed * 0.06); hair.pose(t, open, 0.35); flash.pose(t * 1.2, open, 0.5); b.root.rotation.set(0, Math.sin(t * 11) * 0.04, Math.sin(t * 13) * 0.05); swingHooks(hk, t, d.action * 0.6); } };
  },
  urchin(c) { // rubber ball full of soft spines. It does nothing, beautifully.
    const b = base([0, 0.3, 0.62]), g = new THREE.Group(); b.root.add(g); g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.46, 1), plain(mix(c[0], c[1], 0.5), 0.3)));
    const N = 84, rnd = makeRng(41), sets = [0, 1, 2].map(() => []); for (let i = 0; i < N; i++) { const y = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - y * y), a = i * 2.39996, d = V(Math.cos(a) * r, y, Math.sin(a) * r), L = 0.98 + rnd() * 0.26; sets[i % 3].push(tube([d.clone().multiplyScalar(0.38), d.clone().multiplyScalar(0.72), d.clone().multiplyScalar(L)], (k) => [0.075, 0.05, 0.016][k], 4)); }
    const sp = sets.map((l, i) => { const q = new THREE.Mesh(merge(l), plain([c[0], c[1], c[2]][i], 0.34, { specular: 0x999999 })); g.add(q); return q; });
    b.add(hookGeo(0.75, 0.7, 0.045), steel(), [0, 0.28, 0.45]); b.add(tube([[0, 0.2, 0.3], [0, 0.3, 0.62]], 0.035, 4), steel()); b.add(ringGeo(0.08, 0.028), steel(), [0, 0.3, 0.6]);
    let roll = 0; return { b, tick(t, d, dt) { roll = Math.sin(t * 0.9) * 0.15 + (roll + dt * Math.min(3, d.speed) * 0.5) * 0.9; g.rotation.x = roll; const k = 0.05 + d.action * 0.12; sp.forEach((q, i) => { q.rotation.set(Math.sin(t * 5 + i * 2.1) * k, Math.sin(t * 4.1 + i * 2.1) * k, Math.sin(t * 6.3 + i * 2.1) * k); q.scale.setScalar(1 + Math.sin(t * 2.6 + i * 2.1) * 0.035); }); } };
  },
  cutbait(c) { // a steak of baitfish on a circle hook under a sliding sinker
    const b = base([0, 0.35, 2.15]), g = new THREE.Group(); b.root.add(g); const coat = skin([mix(c[0], '#dfe8ec', 0.4), mix(c[1], '#3c5a64', 0.35), '#ffffff']), flesh = plain('#e8705e', 0.4), pale = plain('#f7b3a2', 0.45), bone = plain('#fff4e0', 0.5);
    g.add(new THREE.Mesh(bodyGeo([[0.85, 0.74, -0.7, 0.36], [0.3, 0.76, -0.72, 0.38], [-0.4, 0.66, -0.6, 0.33], [-0.95, 0.5, -0.46, 0.25]], { yMax: 0.76, noseCap: false, rings: 6 }), coat));
    for (const [z, w, h] of [[0.86, 0.36, 0.72], [-0.96, 0.25, 0.48]]) { const s = Math.sign(z); for (const [k, mat, o] of [[0.99, flesh, 0], [0.7, pale, 0.03], [0.2, bone, 0.06]]) { const q = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6).scale(w * k, h * k, 0.05), mat); q.position.z = z + s * o; g.add(q); } }
    const fin = new Geo(); fin.quad(fin.v(0, 0.7, 0.3), fin.v(0, 1.12, -0.1), fin.v(0, 1.0, -0.5), fin.v(0, 0.6, -0.45)); g.add(new THREE.Mesh(fin.build(), plain(mix(c[1], '#3c5a64', 0.4), 0.35)));
    const hook = new THREE.Mesh(hookGeo(0.7, 0.85, 0.05), steel()); hook.position.set(0, 0.35, 0.75); g.add(hook); b.add(tube([[0, 0.35, 0.8], [0, 0.38, 1.5], [0, 0.35, 2.15]], 0.02, 4), plain('#f2ffe0', 0.6)); b.add(new THREE.SphereGeometry(0.27, 8, 6).scale(1, 1, 1.35), plain('#8d97a5', 0.35, { specular: 0xffffff }), [0, 0.37, 1.72]); b.add(new THREE.SphereGeometry(0.08, 6, 5), plain('#e3281e', 0.4), [0, 0.38, 1.3]);
    return { b, tick(t, d) { const k = 0.25 + d.action; g.rotation.set(Math.sin(t * 2.2) * 0.07 * k, Math.sin(t * 1.7) * 0.12 * k, Math.sin(t * 2.9) * 0.08 * k); } };
  },
  spinner(c) {
    const b = base([0, 0.02, 1.32]), m = steel(), g = new THREE.Group(); b.root.add(g);
    g.add(new THREE.Mesh(tube([V(0, -0.72, 0.6), V(0, -0.3, 1.08), V(0, 0, 1.3), V(0, 0.1, 1.24), V(0, 0.78, 0.0), V(0, 0.98, -0.6)], 0.045, 5), m));
    const hd = new THREE.Mesh(bodyGeo([[0.95, 0.08, -0.1, 0.07], [0.75, 0.2, -0.24, 0.18], [0.45, 0.24, -0.28, 0.2], [0.12, 0.15, -0.16, 0.14]], { yMax: 0.28, rings: 8 }), skin(c, null, { scales: false })); hd.position.y = -0.76; g.add(hd); const he = new THREE.Group(); he.position.y = -0.76; eyes(he, 0.17, 0.03, 0.62, 0.12, eyeRed); g.add(he);
    const hook = new THREE.Mesh(hookGeo(1.35, 0.72, 0.05), m); hook.position.set(0, -0.78, 0.2); g.add(hook);
    const sk = new Strands(38, { len: 1.95, spread: 0.3, w: 0.16, colors: [c[0], c[2], c[0], c[1]], origin: [0, -0.76, 0.25], r0: 0.14 }); g.add(sk.mesh);
    const blades = [[bladeGeo(0.95, 0.36, 0.2), gold(), V(0, 0.62, 0.3), 1], [bladeGeo(1.65, 0.36), silver(), V(0, 0.98, -0.62), -1]].map(([geo, mat, p, dir]) => { const q = new THREE.Group(), pv = new THREE.Group(); q.position.copy(p); pv.rotation.x = 0.38; const k = new THREE.Mesh(geo, mat); k.position.y = 0.05; pv.add(k); const bd = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 5), plain('#e3281e', 0.4)); q.add(pv, bd); g.add(q); q.dir = dir; q.pv = pv; q.spin = 1.1; return q; });
    return { b, tick(t, d, dt) { const v = d.falling ? 5 : 3 + d.speed * 7; for (const q of blades) { q.spin += dt * v * q.dir; q.rotation.z = q.spin; q.pv.rotation.x = d.falling ? 0.9 : 0.28 + Math.min(0.3, d.speed * 0.05); } b.root.rotation.set(0, Math.sin(t * 15) * 0.05, Math.sin(t * 17) * 0.07 * (0.3 + d.action)); sk.pose(t, d.falling ? 0.8 : 0.45 - Math.min(0.35, d.speed * 0.07) + d.action * 0.2, 0.3); } };
  },
  squarebill(c) {
    const b = base([0, 0.02, 1.32]), rows = [[1.28, 0.12, -0.1, 0.1], [1.12, 0.34, -0.3, 0.27], [0.55, 0.6, -0.48, 0.45], [0.0, 0.62, -0.54, 0.47], [-0.7, 0.36, -0.36, 0.29], [-1.25, 0.12, -0.12, 0.09]];
    b.add(bodyGeo(rows, { yMax: 0.62 }), skin(c, (e) => { gillMark(e, 0.32); bars(6, 0.4, 0.86, rgba(mix(c[1], '#000000', 0.45), 0.75))(e); dot(e.x, e.X, e.Y, 0.36, 0.02, 7, '#141414'); }));
    b.add(lipGeo(0.78, 0.36, 0.72, true), clearLip(), [0, -0.12, 1.12]); b.add(ringGeo(0.08, 0.03), steel(), [0, 0.02, 1.24]); eyes(b.root, 0.3, 0.2, 0.86, 0.17); const hk = trebles(b, [[-0.5, 0.25], [-0.02, -1.24]], 0.66);
    return { b, tick: hardBait(b, hk, [0.3, 0.5, 0.05], 19) };
  },
  deepcrank(c) {
    const b = base([0, -0.42, 1.95]), rows = [[1.6, 0.12, -0.12, 0.1], [1.42, 0.36, -0.34, 0.26], [0.8, 0.6, -0.56, 0.42], [0.1, 0.62, -0.6, 0.44], [-0.8, 0.38, -0.38, 0.28], [-1.6, 0.12, -0.12, 0.09]];
    b.add(bodyGeo(rows, { yMax: 0.62 }), skin(c, (e) => { gillMark(e, 0.3); bars(7, 0.38, 0.88, rgba(mix(c[1], '#000000', 0.45), 0.7))(e); }));
    b.add(lipGeo(1.75, 0.44, 0.42, false), clearLip(), [0, -0.16, 1.38]); b.add(ringGeo(0.09, 0.032), steel(), [0, -0.44, 1.9]); b.add(tube([[0, -0.2, 1.4], [0, -0.44, 1.9]], 0.03, 4), steel()); eyes(b.root, 0.27, 0.2, 1.14, 0.18, eyeRed); const hk = trebles(b, [[-0.56, 0.4], [-0.02, -1.6]], 0.7);
    return { b, tick: hardBait(b, hk, [0.22, 0.42, 0.04], 15) };
  },
  lipless(c) {
    const b = base([0, 0.62, 0.72]), rows = [[1.42, 0.12, -0.24, 0.06], [1.15, 0.36, -0.36, 0.17], [0.6, 0.62, -0.5, 0.25], [0.05, 0.62, -0.5, 0.25], [-0.7, 0.34, -0.32, 0.18], [-1.4, 0.1, -0.12, 0.06]];
    b.add(bodyGeo(rows, { yMax: 0.62, p: 1.8 }), skin(c, (e) => { gillMark(e, 0.3); dot(e.x, e.X, e.Y, 0.37, 0.12, 8, '#101014'); bars(8, 0.42, 0.9, rgba(mix(c[1], '#000000', 0.45), 0.55), 0.4)(e); }));
    b.add(ringGeo(0.09, 0.03), steel(), [0, 0.62, 0.62], [-0.9, 0, 0]); eyes(b.root, 0.16, 0.12, 1.0, 0.18, eyeRed); const hk = trebles(b, [[-0.46, 0.55], [-0.02, -1.4]], 0.66);
    return { b, tick(t, d) { const a = d.action; b.root.rotation.set(0.3 + (d.falling ? 0.3 : 0), Math.sin(t * 30) * 0.22 * a, Math.sin(t * 30 + 0.5) * 0.35 * a); swingHooks(hk, t, a); } };
  },
  jerkbait(c) {
    const b = base([0, 0.02, 2.24]), rows = [[2.18, 0.07, -0.08, 0.06], [1.95, 0.2, -0.19, 0.14], [1.2, 0.31, -0.3, 0.21], [0.1, 0.32, -0.32, 0.22], [-1.2, 0.21, -0.21, 0.15], [-2.15, 0.07, -0.07, 0.05]];
    b.add(bodyGeo(rows, { yMax: 0.33, rings: 18 }), skin(c, (e) => { gillMark(e, 0.2, '#c8281c'); e.x.fillStyle = 'rgba(255,255,255,0.65)'; e.x.fillRect(e.X(0.24), e.Y(0.16), 190, 7); bars(10, 0.26, 0.94, rgba(mix(c[1], '#000000', 0.45), 0.5), 0.3)(e); }));
    b.add(lipGeo(0.5, 0.17, 0.62, false), clearLip(), [0, -0.08, 2.0]); b.add(ringGeo(0.07, 0.025), steel(), [0, 0.02, 2.16]); eyes(b.root, 0.155, 0.07, 1.66, 0.13); const hk = trebles(b, [[-0.3, 1.0], [-0.3, -0.45], [0, -2.18]], 0.52);
    return { b, tick: hardBait(b, hk, [0.42, 0.45, 0.08], 13) };
  },
  swimbait(c) {
    const b = base([0, 0.1, 3.42]), rows = [[3.35, 0.12, -0.14, 0.1], [3.05, 0.5, -0.46, 0.34], [2.2, 1.02, -0.86, 0.52], [1.0, 1.28, -1.08, 0.58], [-0.4, 1.1, -0.98, 0.5], [-1.5, 0.62, -0.58, 0.32], [-2.4, 0.4, -0.38, 0.16]], prof = curve(rows.map((r) => [-r[0], r[1], r[2], r[3]]));
    const breast = mix(c[2], '#ff9a2a', 0.45), mat = skin([mix(c[0], '#7d9a4a', 0.35), mix(c[1], '#26482c', 0.35), breast], (e) => { bars(6, 0.34, 0.92, rgba(mix(c[1], '#0c1a14', 0.7), 0.85), 0.72)(e); dot(e.x, e.X, e.Y, 0.29, 0.08, 9, '#0a1020', 0.75); gillMark(e, 0.26, 'rgba(20,24,20,0.7)'); });
    const seg = [[3.35, 0.75], [0.62, -0.75], [-0.88, -2.4]], parts = []; let par = b.root, at = 0;
    const fin = plain(mix(mix(c[1], c[0], 0.45), '#8a7a30', 0.45), 0.4), fan = (pts) => { const g = new Geo(); for (let i = 0; i < pts.length - 1; i++) { const [a, d] = pts[i], [e, f] = pts[i + 1]; g.quad(g.v(0, ...a), g.v(0, ...e), g.v(0, ...f), g.v(0, ...d)); } return g.build(); };
    seg.forEach(([a, z], i) => { const G = new THREE.Group(), piv = i ? a + 0.06 : 0; G.position.z = piv - at; par.add(G); const rr = [0, 0.12, 0.3, 0.5, 0.7, 0.88, 1].map((t) => { const q = a + (z - a) * t, [tp, bt, w] = prof(-q); const e = (i && t === 0) || (i < 2 && t === 1) ? 0.72 : 1; return [q, tp * e, bt * e, w * e]; });
      const m = new THREE.Mesh(bodyGeo(rr, { yMax: 1.28, z0: -3.35, z1: 2.4, rings: 8 }), mat); m.position.z = -piv; G.add(m); par = G; at = piv; parts.push(G);
      const F = (pts) => { const q = new THREE.Mesh(fan(pts), fin); q.position.z = -piv; G.add(q); };
      if (i === 0) { F([[[1.0, 2.0], [1.35, 1.85]], [[1.18, 1.6], [1.75, 1.4]], [[1.2, 1.2], [1.8, 0.95]], [[1.2, 0.78], [1.72, 0.55]]]); eyes(m, 0.4, 0.28, 2.6, 0.25, eyeRed); }
      if (i === 1) { F([[[1.12, 0.5], [1.7, 0.3]], [[1.0, 0.0], [1.78, -0.35]], [[0.75, -0.65], [1.3, -1.05]]]); F([[[-0.95, 0.0], [-1.35, -0.25]], [[-0.85, -0.35], [-1.5, -0.75]], [[-0.65, -0.68], [-1.1, -1.1]]]); }
      if (i === 2) F([[[0.36, -2.3], [0.92, -3.45]], [[0.12, -2.3], [0.45, -3.25]], [[-0.12, -2.3], [-0.45, -3.25]], [[-0.36, -2.3], [-0.92, -3.45]]]);
      if (i < 2) { const hb = { add: (g, mm, p) => { g.position.set(...p); G.add(g); return g; } }; parts.hooks = (parts.hooks || []).concat(trebles(hb, [[i ? -0.85 : -1.02, (i ? -0.1 : 1.6) - piv]], 0.95)); } });
    b.add(ringGeo(0.11, 0.04), steel(), [0, 0.1, 3.32]);
    return { b, tick(t, d) { const a = 0.16 + 0.34 * Math.max(d.action, Math.min(1, d.speed / 4)) * (d.speed > 0.1 || d.action > 0.05 ? 1 : 0), w = t * (3.5 + d.speed * 1.2); parts.forEach((p, i) => (p.rotation.y = Math.sin(w - i * 1.25) * a * [0.45, 1, 1.35][i])); b.root.rotation.z = Math.sin(w + 0.4) * 0.08; swingHooks(parts.hooks, t, d.action); } };
  },
  worm(c) {
    const b = base([0, 0, 1.72]); const wt = plain('#4a4f58', 0.3, { specular: 0xcccccc }); b.add(tube([[0, 0, 1.7], [0, 0, 1.45], [0, 0, 1.1], [0, 0, 0.8]], (i) => [0.05, 0.15, 0.22, 0.25][i], 8), wt);
    const f = new Flex(26, 7, (q) => (q < 0.62 ? 0.2 * (1 - 0.25 * q) * (Math.floor(q * 40) % 2 ? 1 : 0.9) : [0.04, 0.16 + 0.2 * Math.sin(Math.min(1, (q - 0.62) / 0.36) * PI)]), soft(), (q, s) => (q > 0.6 ? mix(c[0], c[2], 0.8) : (Math.floor(q * 60 + s * 9) % 5 === 0 ? mix(c[1], '#000000', 0.3) : s > 0.5 ? c[0] : mix(c[0], c[1], 0.45)))); b.root.add(f.mesh);
    b.add(hookGeo(1.45, 0.62, 0.045), steel(), [0, 0.0, 0.55]);
    return { b, tick(t, d) { const live = 0.25 + d.action * 0.75 + (d.falling ? 0.6 : 0), sp = Math.min(1, d.speed / 3); f.pose((q, o) => { const L = 5.6 * q, tail = Math.max(0, q - 0.55) / 0.45; o.set(Math.sin(t * 6 - q * 8) * 0.25 * q * live + Math.sin(t * 9 - tail * 7) * 0.55 * tail * (0.4 + live * 0.5), (d.falling ? 0.5 : 0.12) * q * q * 2 + Math.sin(t * 5 - q * 6) * 0.12 * q * live + Math.sin(tail * PI * 1.7) * 0.8 * (1 - sp * 0.6), 0.8 - L + tail * tail * 1.5 * (1 - sp * 0.5)); }); } };
  },
  jig(c) {
    const b = base([0, 0.42, 1.12]), hd = new THREE.SphereGeometry(1, 9, 7).scale(0.62, 0.36, 0.36).toNonIndexed(); b.add(hd, plain(mix(c[0], c[1], 0.3), 0.3, { specular: 0xaaaaaa }), [0, 0, 0.85]); b.add(tube([[0, 0.2, 0.92], [0, 0.4, 1.1]], 0.05, 5), steel()); b.add(ringGeo(0.09, 0.035), steel(), [0, 0.42, 1.08]); eyes(b.root, 0.52, 0.06, 1.0, 0.13);
    b.add(hookGeo(1.75, 0.95, 0.06), steel(), [0, 0.05, 0.6]); const guard = plain('#20242a', 0.4); for (let i = 0; i < 5; i++) b.add(tube([[0, 0.22, 0.75], [(i - 2) * 0.09, 1.05, -0.45]], 0.022, 3), guard);
    const sk = new Strands(54, { len: 1.75, spread: 0.5, w: 0.15, colors: [c[0], c[0], c[1], c[2]], origin: [0, 0, 0.55], r0: 0.2 }); b.root.add(sk.mesh);
    const claws = [-1, 1].map((s) => { const f = new Flex(11, 6, (q) => (q < 0.5 ? 0.12 : [0.09, 0.07 + 0.34 * Math.sin(((q - 0.5) / 0.5) * PI * 0.92) ** 0.8]), soft(), (q) => (q > 0.85 ? c[2] : q > 0.45 ? c[1] : mix(c[0], c[1], 0.5))); f.side = s; b.root.add(f.mesh); return f; });
    const body = new Flex(8, 7, (q) => 0.2 - 0.05 * q + (Math.floor(q * 8) % 2) * 0.03, soft(), () => mix(c[0], c[1], 0.45)); b.root.add(body.mesh); body.pose((q, o) => o.set(0, 0.03, 0.3 - q * 1.7));
    return { b, tick(t, d) { const lift = d.falling ? 0.9 : 0.35 + d.action * 0.5; b.root.rotation.x = -0.12 + Math.sin(t * 6) * 0.1 * d.action; sk.pose(t, d.falling ? 0.2 : 0.42 + 0.3 * (1 - Math.min(1, d.speed / 2)) , 0.25 + d.action * 0.4); for (const f of claws) f.pose((q, o) => o.set(f.side * (0.1 + q * (0.55 + 0.15 * Math.sin(t * 8)) + Math.sin(q * PI) * 0.15), 0.05 + q * q * lift * (1 + 0.3 * Math.sin(t * 10 + f.side)), -1.25 - q * 1.7)); } };
  },
  dropshot(c) {
    const b = base([0, 0.16, 0.95]), ln = plain('#f2ffe0', 0.7), g = new THREE.Group(); b.add(tube([[0, 0.16, 0.95], [0, 0.02, 0.9], [0, -2.2, 0.8]], 0.022, 4), ln);
    b.add(tube([[0, -2.1, 0.8], [0, -2.3, 0.8], [0, -2.6, 0.8], [0, -2.88, 0.8], [0, -3.0, 0.8]], (i) => [0.04, 0.12, 0.27, 0.3, 0.1][i], 8), plain('#8d97a5', 0.35, { specular: 0xffffff })); b.add(ringGeo(0.08, 0.025), gold(), [0, -2.1, 0.76]);
    g.position.set(0, 0, 0.8); b.root.add(g); const h = new THREE.Mesh(hookGeo(0.32, 0.5, 0.045), gold()); h.position.set(0, 0, 0.1); g.add(h);
    const f = new Flex(20, 7, (q) => (q < 0.55 ? 0.23 - 0.06 * q + (Math.floor(q * 40) % 2) * 0.03 : q < 0.82 ? 0.1 : 0.1 + 0.14 * Math.sin(((q - 0.82) / 0.18) * PI)), soft(), (q, s) => (q > 0.82 ? c[2] : s > 0.5 ? c[0] : mix(c[0], c[1], 0.6))); g.add(f.mesh);
    return { b, tick(t, d) { const k = 0.25 + d.action; f.pose((q, o) => o.set(Math.sin(t * 13 - q * 6) * 0.2 * q * k, 0.02 - 0.3 * q * q + Math.sin(t * 11 - q * 5) * 0.28 * q * k, 0.05 - q * 2.9)); b.root.rotation.x = Math.sin(t * 7) * 0.05 * d.action; } };
  },
  tube(c) {
    const b = base([0, 0.24, 0.55]); const f = new Flex(9, 8, (q) => [0.09, 0.19, 0.225, 0.235, 0.235, 0.23, 0.225, 0.22, 0.21, 0.2][Math.round(q * 9)], soft(), (q, s) => (Math.floor(q * 9 + s * 11) % 4 === 0 ? c[2] : q < 0.32 ? mix(c[1], c[0], 0.15) : c[0])); b.root.add(f.mesh); f.pose((q, o) => o.set(0, 0, 0.75 - q * 1.35));
    b.add(tube([[0, 0.12, 0.5], [0, 0.28, 0.52]], 0.035, 4), gold()); b.add(ringGeo(0.075, 0.028), gold(), [0, 0.27, 0.5]); b.add(hookGeo(0.75, 0.46, 0.036), gold(), [0, 0.1, 0.35]); eyes(b.root, 0.17, 0.05, 0.52, 0.085);
    const s = new Strands(16, { len: 0.95, spread: 0.35, w: 0.075, colors: [c[1], c[0], c[2]], origin: [0, 0, -0.58], r0: 0.17, taper: 0.4, jitter: 0.12 }); b.root.add(s.mesh);
    return { b, tick(t, d) { s.pose(t, d.falling ? 0.75 : 0.4 + 0.3 * Math.sin(t * 7) * d.action, 0.35 + d.action * 0.7); b.root.rotation.x = Math.sin(t * 9) * 0.14 * d.action; } };
  },
  beetle(c) {
    const b = base([0, 0.02, 0.72]), m = steel(); b.add(tube([V(0, -0.36, 0.34), V(0, -0.12, 0.56), V(0, 0, 0.7), V(0, 0.06, 0.66), V(0, 0.5, 0.0), V(0, 0.58, -0.2)], 0.024, 4), m);
    b.add(new THREE.SphereGeometry(0.15, 8, 6), plain(c[1], 0.35), [0, -0.38, 0.28]); eyes(b.root, 0.12, -0.35, 0.33, 0.06); b.add(hookGeo(0.55, 0.36, 0.028), gold(), [0, -0.38, 0.1]);
    const g = new Flex(8, 7, (q) => [0.13, 0.17, 0.18, 0.17, 0.165, 0.155, 0.14, 0.12, 0.09][Math.round(q * 8)], soft(), (q, s) => (s < 0.45 && s > 0.05 ? c[1] : c[0])); b.root.add(g.mesh); g.pose((q, o) => o.set(0, -0.38, 0.2 - q * 0.72));
    const tl = [-1, 1].map((s) => { const f = new Flex(5, 5, (q) => 0.07 * (1 - q * 0.6), soft(), () => c[2]); f.side = s; b.root.add(f.mesh); return f; });
    const q = new THREE.Group(), pv = new THREE.Group(), bl = new THREE.Mesh(bladeGeo(0.62, 0.25, 0.2), silver()); pv.rotation.x = 0.4; bl.position.y = 0.03; pv.add(bl); q.add(pv, new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 4), gold())); q.position.set(0, 0.58, -0.22); b.root.add(q); let spin = 1.1;
    return { b, tick(t, d, dt) { spin += dt * (3 + d.speed * 9); q.rotation.z = spin; for (const f of tl) f.pose((u, o) => o.set(f.side * (0.04 + u * 0.12) + Math.sin(t * 10 - u * 3) * 0.05 * u * (0.4 + d.action), -0.38 + 0.1 * u, -0.5 - u * 0.42)); b.root.rotation.z = Math.sin(t * 14) * 0.06; } };
  },
  cricket(c) {
    const tan = mix('#a8662c', c[0], 0.18), dk = mix('#4a2812', c[1], 0.15), b = base([0, 0.1, 0.62]), bd = plain(tan, 0.36), dm = plain(dk, 0.3);
    b.add(tube([[0, 0.02, 0.42], [0, 0.03, 0.34], [0, 0.03, 0.2]], (i) => [0.07, 0.13, 0.13][i], 7), dm); b.add(tube([[0, 0.03, 0.2], [0, 0.03, 0.12], [0, 0.02, -0.02]], (i) => [0.15, 0.17, 0.15][i], 7), bd);
    b.add(tube([[0, 0.01, 0.0], [0, 0, -0.14], [0, -0.01, -0.3], [0, -0.02, -0.44], [0, -0.02, -0.52]], (i) => [0.15, 0.16, 0.145, 0.1, 0.03][i], 7), plain(mix(tan, '#ffe0a0', 0.25), 0.36)); b.add(new THREE.BoxGeometry(0.2, 0.035, 0.5), dm, [0, 0.14, -0.2], [0.12, 0, 0]);
    eyes(b.root, 0.1, 0.07, 0.36, 0.045, eyeRed); b.add(hookGeo(0.62, 0.26, 0.022), gold(), [0, 0.02, 0.45]); b.add(tube([[0, 0.05, 0.42], [0, 0.1, 0.62], [0, 0.5, 0.75]], 0.012, 4), plain('#f2ffe0', 0.6)); b.add(new THREE.SphereGeometry(0.075, 7, 5), plain('#9aa4b0', 0.35), [0, 0.5, 0.75]); b.tie.position.set(0, 0.55, 0.76);
    for (const s of [-1, 1]) b.add(tube([[s * 0.05, 0.08, 0.42], [s * 0.18, 0.2, 0.62], [s * 0.34, 0.22, 0.78]], 0.011, 3), dm);
    const legs = []; for (const s of [-1, 1]) { [0.26, 0.12].forEach((z, i) => legs.push([b.add(tube([[0, 0, 0], [s * 0.16, 0.03, 0.03], [s * 0.26, -0.16, 0.05]], 0.02, 3), dm, [s * 0.1, -0.04, z]), s, i])); legs.push([b.add(merge([tube([[0, 0, 0], [s * 0.1, 0.1, -0.12], [s * 0.18, 0.26, -0.3]], (i) => [0.06, 0.06, 0.025][i], 5), tube([[s * 0.18, 0.26, -0.3], [s * 0.2, 0.02, -0.5], [s * 0.22, -0.12, -0.62]], 0.02, 4)]), bd, [s * 0.1, -0.02, 0.0]), s, 2]); }
    return { b, tick(t, d) { const k = 0.3 + d.action; legs.forEach(([l, s, i]) => { l.rotation.y = Math.sin(t * 13 + i * 2 + s) * 0.35 * k; l.rotation.x = Math.sin(t * 9 + i + s * 2) * 0.3 * k; }); b.root.rotation.set(Math.sin(t * 3) * 0.12 * k, Math.sin(t * 2) * 0.2, Math.sin(t * 4) * 0.12 * k); } };
  },
  minnow(c) {
    const b = base([0, 0.24, 0.42]), rows = [[1.05, 0.05, -0.05, 0.05], [0.95, 0.12, -0.12, 0.09], [0.6, 0.21, -0.21, 0.13], [0.15, 0.24, -0.25, 0.135], [-0.35, 0.17, -0.18, 0.09], [-0.75, 0.08, -0.08, 0.035]];
    const shiny = skin([mix(c[0], '#e6eef2', 0.4), mix(c[1], '#3c5a64', 0.3), '#ffffff'], (e) => { e.x.fillStyle = 'rgba(24,36,44,0.75)'; e.x.fillRect(e.X(0.22), e.Y(0.16), 200, 9); gillMark(e, 0.27, 'rgba(180,40,40,0.8)'); dot(e.x, e.X, e.Y, 0.94, 0.05, 9, '#141a20'); });
    const g = bodyGeo(rows, { yMax: 0.25, rings: 16 }), fg = new Geo(), Q = (a) => { const q = a.map(([y, z]) => fg.v(0, y, z, 0.7, 0.8)); fg.quad(...q); }; Q([[0.07, -0.72], [0.3, -1.12], [0.02, -0.98], [0, -0.72]]); Q([[-0.07, -0.72], [-0.3, -1.12], [-0.02, -0.98], [0, -0.72]]); Q([[0.22, 0.2], [0.4, 0.0], [0.34, -0.16], [0.18, -0.2]]); Q([[-0.2, -0.1], [-0.33, -0.28], [-0.28, -0.36], [-0.14, -0.36]]);
    const F = fg.build(), body = new THREE.Group(); b.root.add(body); const ms = [new THREE.Mesh(g, shiny), new THREE.Mesh(F, plain(mix(c[0], c[1], 0.35), 0.4))]; ms.forEach((m) => { m.frustumCulled = false; m.userData.base = m.geometry.attributes.position.array.slice(); body.add(m); }); eyes(body, 0.085, 0.05, 0.8, 0.075);
    b.add(hookGeo(0.4, 0.34, 0.026), gold(), [0, 0.24, 0.38], [0.15, 0, 0]); b.add(tube([[0, 0.24, 0.42], [0, 0.75, 0.6]], 0.012, 4), plain('#f2ffe0', 0.6)); b.add(new THREE.SphereGeometry(0.085, 7, 5), plain('#9aa4b0', 0.35), [0, 0.75, 0.6]); b.tie.position.set(0, 0.8, 0.62);
    return { b, tick(t, d) { const k = 0.5 + d.action * 0.8, w = t * (7 + d.action * 8); for (const m of ms) { const p = m.geometry.attributes.position, B = m.userData.base; for (let i = 0; i < p.count; i++) { const z = B[i * 3 + 2], e = (0.7 - z) / 1.8; p.array[i * 3] = B[i * 3] + Math.sin(w + z * 3.4) * 0.26 * k * e * Math.abs(e); } p.needsUpdate = true; } body.rotation.set(Math.sin(t * 1.7) * 0.12, Math.sin(w) * 0.08, Math.sin(t * 2.3) * 0.12); } };
  },
};

export function createLure(lureId, colorId) {
  const id = LURE[lureId] ? lureId : 'worm', hex = (COLOR[colorId] || COLOR.natural).hex, { b, tick } = BUILD[id](hex), scale = DISPLAY_SCALE[id];
  const object = new THREE.Group(); object.name = `lure:${id}`; b.root.scale.setScalar(scale / 12); object.add(b.root);
  let t = Math.random() * 5; const st = { action: 0, speed: 0, falling: false, onSurface: false };
  const api = {
    object, displayScale: scale, lineTie: b.tie, // attach the line to lineTie's world position
    update(dt, s = {}) { const k = 1 - Math.exp(-dt * 12); st.action += ((s.action ?? 0) - st.action) * k; st.speed += ((s.speed ?? 0) - st.speed) * k; st.falling = !!s.falling; st.onSurface = !!s.onSurface; t += dt; tick(t, st, dt); },
    dispose() { object.traverse((o) => { if (!o.isMesh) return; o.geometry.dispose(); if (o.material !== black && o.material !== eyeWhite && o.material !== eyeRed) { o.material.map?.dispose(); o.material.dispose(); } }); object.removeFromParent(); },
  };
  tick(t, st, 0); return api;
}

/** Red-over-white float with stem; origin at the waterline. About 2x life size. update(dt, down) optional: tilts as it goes under. */
export function createBobber() {
  const object = new THREE.Group(), tilt = new THREE.Group(), ball = (a, b, col) => new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 5, 0, 2 * PI, a, b), plain(col, 0.4, { specular: 0xffffff }));
  tilt.add(ball(0, PI / 2, '#f0201a'), ball(PI / 2, PI / 2, '#ffffff'), new THREE.Mesh(tube([[0, 0.12, 0], [0, 0.3, 0]], 0.022, 6), plain('#ffe14a', 0.5)), new THREE.Mesh(tube([[0, -0.12, 0], [0, -0.2, 0]], 0.02, 5), plain('#e03020', 0.4)), new THREE.Mesh(new THREE.CylinderGeometry(0.1365, 0.1365, 0.022, 12), plain('#16161c')));
  object.name = 'bobber'; object.add(tilt); const lineTie = new THREE.Object3D(); lineTie.position.y = 0.16; tilt.add(lineTie); let t = 0;
  return { object, lineTie, update(dt, down = 0) { t += dt; tilt.rotation.set(Math.sin(t * 1.7) * 0.1 + down * 0.5, 0, Math.sin(t * 1.3) * 0.1 + down * 0.3); }, dispose() { object.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); object.removeFromParent(); } };
}

const shots = new Map();
/** 3/4 product shot on transparency, nose to the left. */
export function lurePortrait(renderer, lureId, colorId, w, h, opts = {}) {
  const key = [lureId, colorId, w, h, JSON.stringify(opts)].join('|'); if (shots.has(key)) return shots.get(key);
  const l = createLure(lureId, colorId), { yaw = 0.42, pitch = 0.16 } = opts; for (let i = 0; i < 6; i++) l.update(0.061, { action: 0.25, speed: 1.2 });
  const flat = lureId === 'frog' || lureId === 'toad'; // frogs want to be seen from above
  if (flat) l.object.rotation.set(0.35, -PI / 2 + 0.7, 0, 'YXZ'); else l.object.rotation.y = -PI / 2 + yaw;
  const url = portrait(renderer, l.object, w, h, { pitch: flat ? 0.45 : pitch, ...opts }); l.dispose();
  shots.set(key, url); if (shots.size > 160) shots.delete(shots.keys().next().value); return url;
}
