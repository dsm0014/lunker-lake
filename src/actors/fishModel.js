// Parametric fish. One geometry + texture per species, one cheap material clone (own uniforms, shared program) per fish.
import * as THREE from 'three';
import { SPECIES_BY_ID } from '../sim/species.js';
import { clamp } from '../core/rng.js';
import { FISH_SPECS } from './fishSpecs.js';
import { paintFish, uvFish, uvCell, mouthLine, gillEdge } from './fishPaint.js';
import { Geo, curve } from './geo.js';
import { portrait } from './portrait.js';

const RINGS = [0, 0.005, 0.012, 0.03, 0.055, 0.08, 0.105, 0.13, 0.155, 0.185, 0.22, 0.26, 0.30, 0.35, 0.40, 0.45, 0.50, 0.55, 0.60, 0.65, 0.70, 0.75, 0.80, 0.85], K = 6;
const cache = new Map();
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function finRays(sp, prof) {
  const out = [];
  for (const f of sp.fins) {
    const h = curve(f.h.map((v, i) => [i / (f.h.length - 1), v])), rays = [], n = f.n;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), s = f.s0 + (f.s1 - f.s0) * t, y0 = prof(s)[f.up > 0 ? 0 : 1], H = h(t)[0];
      const rk = f.rake0 ? f.rake0 + (f.rake - f.rake0) * t : f.rake, pt = (hh) => [s + rk * hh, prof(Math.min(0.85, s + rk * hh * 0.5))[f.up > 0 ? 0 : 1] + f.up * hh];
      if (f.spiny && i) { const p = rays[rays.length - 1], hm = (H + p.H) * 0.5 * 0.74, sm = s - (f.s1 - f.s0) / (n - 1) / 2; // scalloped membrane between spines
        rays.push({ b: [sm, prof(sm)[f.up > 0 ? 0 : 1] - f.up * 0.012], t: [sm + f.rake * hm, prof(sm)[f.up > 0 ? 0 : 1] + f.up * hm], H: hm, web: true }); }
      rays.push({ b: [s, y0 - f.up * 0.012], t: pt(H), H });
    }
    out.push({ up: f.up, spiny: f.spiny, rays });
  }
  const t = sp.tail, rays = [], n = 15, end = prof(0.84);
  for (let i = 0; i < n; i++) {
    const q = -1 + (2 * i) / (n - 1), a = Math.abs(q), y = q > 0 ? end[0] : -end[1];
    const k = t.skew ? (q > 0 ? 1 + t.skew * 0.25 * q : 1 - t.skew * 0.3 * a) : 1, back = t.skew && q < 0 ? t.skew * 0.12 * a : 0; // sharks and sturgeon: long upper lobe
    rays.push({ b: [0.83, q * y * 0.94], t: [1 - t.fork * (1 - a ** 1.6) - 0.03 * Math.max(0, (a - 0.72) / 0.28) ** 2 - back, q * t.span * (1.06 - 0.06 * a * a) * k], H: 0.17 });
  }
  out.push({ up: 0, tail: true, rays });
  return out;
}

function build(id) {
  const sp = FISH_SPECS[id], prof = curve(sp.body), fins = finRays(sp, prof), tex = paintFish(id, sp, fins);
  const g = new Geo({ aDef: 2, aFin: 4 }), H = sp.mouth.hinge, Z = (s) => 0.5 - s;
  const hw = (s, y) => { const [t, b, w] = prof(s), c = (t + b) / 2, k = Math.min(1, Math.abs(y - c) / ((t - b) / 2)); return w * (1 - k ** sp.p) ** (1 / sp.p); };
  const jawW = (s) => 1 - smooth(H[0] - 0.02, H[0] + 0.045, s);
  const jut = (s) => sp.mouth.jut * 0.12 * (1 - s / H[0]); // lower jaw sticks out past the upper
  // ---- skin: upper shell (lip line -> back) and lower shell (lip line -> belly) per side
  const shell = (up) => { let prev = null; const lipRows = [];
    for (const s of RINGS) {
      const [t, b, w] = prof(s), c = (t + b) / 2, half = (t - b) / 2, ym = clamp(mouthLine(sp, s), b + 0.004, t - 0.004), row = [];
      const a0 = Math.asin(clamp((ym - c) / half, -1, 1)), a1 = up ? Math.PI / 2 : -Math.PI / 2;
      for (let q = -K; q <= K; q++) { // right side .. midline .. left side
        const f = 1 - Math.abs(q) / K, a = a0 + (a1 - a0) * f, y = c + half * Math.sin(a), side = Math.sign(q) || 1;
        const x = q === 0 ? 0 : side * w * Math.max(0, 1 - Math.abs(Math.sin(a)) ** sp.p) ** (1 / sp.p);
        const seam = Math.abs(q) === K, jaw = seam && s >= H[0] ? 0 : (up ? -sp.mouth.gape[1] / sp.mouth.gape[0] : 1) * jawW(s);
        row.push(g.v(x, y, Z(s) + (up || s > H[0] ? 0 : jut(s)), ...uvFish(s, y + (up ? 0.001 : -0.001)), { aDef: [jaw, 0] }));
      }
      if (prev) g.band(prev, row); else lipRows.nose = row;
      lipRows.push({ s, row }); prev = row;
    }
    const nose = lipRows.nose; for (let k = 0; k < K; k++) g.quad(nose[k], nose[k + 1], nose[2 * K - k - 1] ?? nose[K], nose[2 * K - k]); // blunt lip cap
    return lipRows; };
  const U = shell(true), L = shell(false);
  // ---- mouth lining: palate, floor, throat, cheek web
  for (const up of [true, false]) { let prev = null; const rings = RINGS.filter((s) => s < H[0] - 0.004).concat([H[0], H[0] + 0.03, H[0] + 0.05]);
    rings.forEach((s, ri) => {
      const [t, b, w] = prof(s), ym = clamp(mouthLine(sp, Math.min(s, H[0])), b + 0.004, t - 0.004), row = [], close = s > H[0] + 0.04 ? 0.05 : 1, half = hw(s, ym) * 0.93, d = Math.min(1, s / (H[0] + 0.05));
      const jaw = s >= H[0] ? 0 : (up ? -sp.mouth.gape[1] / sp.mouth.gape[0] : 1) * jawW(s);
      for (let q = -4; q <= 4; q++) { const f = 1 - (q / 4) ** 2, y = ym + (up ? (t - ym) * 0.62 : (b - ym) * 0.62) * f * close * Math.min(1, ri / 2);
        row.push(g.v((q / 4) * half * close, y, Z(s) + (up || s > H[0] ? 0 : jut(s)), ...uvCell('mouth', clamp(d * 1.05, 0, 1), 0.5 + q / 9), { aDef: [jaw, 0] })); }
      if (prev) g.band(prev, row); prev = row; }); }
  { const wr = RINGS.filter((s) => s > H[0] * 0.42 && s < H[0]).concat([H[0]]).reverse(); // skin between the jaws
    for (const side of [-1, 1]) { let p = null;
      wr.forEach((s, i) => { const [t, b] = prof(s), ym = clamp(mouthLine(sp, s), b + 0.004, t - 0.004), x = side * hw(s, ym) * 0.97, jw = s >= H[0] ? 0 : jawW(s), r = -sp.mouth.gape[1] / sp.mouth.gape[0], u = i / (wr.length - 1), back = 0.5 * (H[0] - s) * u;
        const row = [g.v(x, ym, Z(s), ...uvCell('web', u, 1), { aDef: [r * jw, 0] }), g.v(x * 0.96, ym, Z(s) - back, ...uvCell('web', u, 0.5), { aDef: [(1 + r) * 0.5 * jw, 0] }), g.v(x, ym, Z(s) + jut(s), ...uvCell('web', u, 0), { aDef: [jw, 0] })];
        if (p) g.band(p, row); p = row; }); } }
  // ---- gill covers over a red gill bed
  const G = sp.gill, s0 = G.s - 0.10;
  for (const side of [-1, 1]) for (const layer of ['bed', 'in', 'out']) { let prev = null; const out = layer === 'out', bed = layer === 'bed'; // same grid for every layer so they never poke through
    for (let j = 0; j <= 10; j++) { const y = G.bot + (G.top - G.bot) * (j / 10), e = gillEdge(sp, y), row = [], lift = side * (0.4 + 0.6 * Math.sin((j / 10) * Math.PI));
      for (let i = out ? 0 : 2; i <= 6; i++) { const t = (i / 6) * (out ? 1 : 0.985), s = s0 + (e - s0) * t, x = side * (Math.max(hw(s, y), 0.012) + (out ? 0.0008 + 0.0055 * t : bed ? 0.0008 * t : 0.0028 * t));
        row.push(g.v(x, y, Z(s), ...(out ? uvFish(s, y) : uvCell('gill', (i - 2) / 4, j / 10)), { aDef: [0, bed ? 0 : lift * t ** 1.6] })); }
      if (prev) g.band(prev, row); prev = row; } }
  // ---- eyes: shallow domes
  for (const side of [-1, 1]) { const { s, y, r } = sp.eye, e = 0.01, x = hw(s, y), n = new THREE.Vector3(side, -side * side * (hw(s, y + e) - hw(s, y - e)) / (2 * e), (hw(s + e, y) - hw(s - e, y)) / (2 * e)).normalize();
    n.x = side * Math.abs(n.x); n.lerp(new THREE.Vector3(side, 0, 0), 0.45).normalize();
    const zA = new THREE.Vector3(0, 0, 1).addScaledVector(n, -n.z).normalize(), yA = new THREE.Vector3().crossVectors(zA, n).multiplyScalar(side), c = new THREE.Vector3(side * x, y, Z(s)).addScaledVector(n, -r * 0.12); let prev = null;
    for (const [rr, h] of [[1.08, -0.1], [0.86, 0.26], [0.5, 0.42], [0.001, 0.46]]) { const row = [];
      for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.28318, cz = Math.cos(a) * rr, cy = Math.sin(a) * rr, q = c.clone().addScaledVector(zA, cz * r).addScaledVector(yA, cy * r).addScaledVector(n, h * r);
        row.push(g.v(q.x, q.y, q.z, ...uvCell('eye', 0.5 - cz * 0.46, 0.5 + cy * 0.46), { aDef: [0, 0] })); }
      if (prev) g.band(prev, row, true); prev = row; } }
  // ---- median fins and tail
  for (const f of fins) { let prev = null;
    f.rays.forEach((q, i) => { const row = []; for (let k = 0; k <= 3; k++) { const t = k / 3, s = q.b[0] + (q.t[0] - q.b[0]) * t, y = q.b[1] + (q.t[1] - q.b[1]) * t;
        row.push(g.v(0, y, Z(s), ...uvFish(s, y), { aFin: [f.tail ? t * 0.1 : q.H * t, f.up, 0, i * 0.35] })); }
      if (prev) g.band(prev, row); prev = row; }); }
  // ---- paired fins
  for (const side of [-1, 1]) for (const kind of ['pec', 'pel']) { const f = sp[kind], y0 = kind === 'pec' ? f.y : prof(f.s)[1] * 0.93, x0 = kind === 'pec' ? hw(f.s, y0) * 0.97 : 0.02; let prev = null; const n = 9;
    for (let i = 0; i < n; i++) { const q = -1 + (2 * i) / (n - 1), ang = q * f.fan - (kind === 'pec' ? 0.12 : 0.42), len = f.len * (1 - 0.34 * Math.abs(q) ** 1.8 - (q < 0 ? 0.12 * -q : 0)), row = [];
      for (let k = 0; k <= 3; k++) { const t = k / 3, d = len * t, out = kind === 'pec' ? 0.42 : 0.22, by = q * f.len * 0.09;
        row.push(g.v(side * (x0 + d * out), y0 + by + Math.sin(ang) * d, Z(f.s) - Math.cos(ang) * d * 0.92, ...uvCell(kind, t, (q + 1) / 2), { aFin: [d, 0, side * (kind === 'pec' ? 1 : 0.35), i * 0.12] })); }
      if (prev) g.band(prev, row); prev = row; } }
  // ---- whiskers: thin ribbons, crossed so they read from any side
  for (const [s, y, len, droop] of sp.barbels || []) for (const side of [-1, 1]) for (const flat of [0, 1]) { let prev = null; const x0 = hw(s, clamp(y, prof(s)[1] + 0.004, prof(s)[0] - 0.004)) * 0.96, uv = uvFish(0.3, prof(0.3)[0] * 0.9);
    for (let k = 0; k <= 5; k++) { const t = k / 5, w = 0.0042 * (1 - t * 0.8), x = side * (x0 + len * 0.5 * Math.sin(t * 1.5)), yy = y - droop * len * t * (0.6 + 0.4 * t), z = Z(s) - len * 0.8 * t * t + len * 0.12 * t, e = { aFin: [len * t, 0, side, k * 0.08] };
      const row = [g.v(x - (flat ? w : 0), yy - (flat ? 0 : w), z, ...uv, e), g.v(x + (flat ? w : 0), yy + (flat ? 0 : w), z, ...uv, e)]; if (prev) g.band(prev, row); prev = row; } }
  // ---- scutes: a ridge of bony points down the back and flanks
  if (sp.scutes) for (let i = 0; i < 13; i++) { const s = 0.25 + i * 0.034, [t, b] = prof(s), up = 0.015 * (1 - i * 0.03);
    { const a = g.v(0, t - 0.003, Z(s - 0.014), ...uvFish(s, t * 0.5)), c = g.v(0, t - 0.003, Z(s + 0.016), ...uvFish(s, t * 0.5)), p = g.v(0, t + up, Z(s + 0.008), ...uvFish(s, b * 0.6)), l = g.v(0.009, t - 0.004, Z(s), ...uvFish(s, 0)), r = g.v(-0.009, t - 0.004, Z(s), ...uvFish(s, 0)); g.tri(a, l, p); g.tri(l, c, p); g.tri(a, p, r); g.tri(r, p, c); }
    for (const side of [-1, 1]) { const y = 0.006, x = side * hw(s, y), a = g.v(x, y, Z(s - 0.013), ...uvFish(s, b * 0.6)), c = g.v(x, y, Z(s + 0.013), ...uvFish(s, b * 0.6)), u = g.v(x * 0.98, y + 0.01, Z(s), ...uvFish(s, 0)), d = g.v(x * 0.98, y - 0.01, Z(s), ...uvFish(s, 0)), p = g.v(x + side * 0.006, y, Z(s + 0.006), ...uvFish(s, b * 0.8)); g.tri(a, u, p); g.tri(u, c, p); g.tri(c, d, p); g.tri(d, a, p); } }
  const geometry = g.build(); geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0.68);
  const master = new THREE.MeshPhongMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.3, specular: id === 'whitebass' ? 0x5c666c : 0x30362c, shininess: 30, flatShading: true, side: THREE.DoubleSide });
  return { geometry, master, sp, typical: SPECIES_BY_ID[id].typical, hinge: new THREE.Vector2(H[1], Z(H[0])), tip: sp.mouth.tip };
}

const VERT_HEAD = /* glsl */`
attribute vec2 aDef; attribute vec4 aFin;
uniform vec4 uSwim; // phase, amplitude, turn, clock
uniform vec4 uPose; // jaw radians, gill flare, fin spread, girth
uniform vec2 uHinge;
`;
const VERT = /* glsl */`
vec3 transformed = position;
{ float a = aDef.x * uPose.x, c = cos(a), n = sin(a); vec2 d = transformed.yz - uHinge;
  if (aDef.x != 0.0) transformed.yz = uHinge + vec2(c * d.x - n * d.y, n * d.x + c * d.y); }
transformed.x += aDef.y * uPose.y * 0.05; transformed.z += abs(aDef.y) * uPose.y * 0.016;
float h = aFin.x, ck = uSwim.w;
if (aFin.z != 0.0) { float w = ck * 3.2 + aFin.w * 2.0 + (aFin.z > 0.0 ? 0.0 : 1.4);
  transformed.x += aFin.z * h * (0.28 + 0.34 * sin(w)) * (0.4 + uPose.z * 0.6); transformed.y += h * 0.3 * cos(w); transformed.z += h * 0.14 * sin(w); }
else if (h > 0.0) { transformed.x += h * (0.16 * sin(ck * 4.0 - aFin.w * 2.2) * uPose.z + 0.55 * uSwim.z * h);
  transformed.y -= aFin.y * h * (1.0 - uPose.z) * 0.6; transformed.z -= abs(aFin.y) * h * (1.0 - uPose.z) * 0.55; }
float s = 0.5 - transformed.z;
float g = 1.0 + uPose.w * smoothstep(0.03, 0.36, s) * (1.0 - smoothstep(0.55, 0.84, s));
transformed.xy *= vec2(g * (1.0 + uPose.w * 0.25), transformed.y < 0.0 ? 1.0 + (g - 1.0) * 1.25 : 1.0 + (g - 1.0) * 0.75);
float e = 0.10 + s * (-0.30 + 1.20 * s);
float bend = s - 0.3;
transformed.x += uSwim.y * e * sin(uSwim.x + transformed.z * 7.2) + uSwim.z * 0.34 * bend * abs(bend) * 1.6;
transformed.x -= uSwim.z * 0.05 * smoothstep(0.35, 0.0, s);
`;
const FRAG = /* glsl */`
#include <emissivemap_fragment>
{ float rim = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.6);
  totalEmissiveRadiance += (diffuseColor.rgb * 0.7 + vec3(0.10, 0.16, 0.15)) * rim * 0.55;
  totalEmissiveRadiance += diffuseColor.rgb * 0.34 * max(0.0, -dot(normalize(normal), (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)); } // bounce light keeps the pale belly pale
`;

export function createFish(speciesId, lenInches) {
  if (!cache.has(speciesId)) cache.set(speciesId, build(speciesId));
  const { geometry, master, typical, hinge, tip, sp } = cache.get(speciesId);
  const L = lenInches / 12, ratio = lenInches / typical, girth = clamp((ratio - 1) * 0.42, -0.1, 0.34);
  const u = { uSwim: { value: new THREE.Vector4(0, 0.05, 0, Math.random() * 9) }, uPose: { value: new THREE.Vector4(0, 0, 0.8, girth) }, uHinge: { value: hinge } };
  const material = master.clone();
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_HEAD).replace('#include <begin_vertex>', VERT);
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', FRAG);
  };
  material.customProgramCacheKey = () => 'lunker-fish';
  const object = new THREE.Group(), body = new THREE.Group(), mesh = new THREE.Mesh(geometry, material);
  object.name = `fish:${speciesId}`; body.scale.setScalar(L); body.add(mesh); object.add(body);
  const lip = new THREE.Object3D(); lip.position.set(0, tip, 0.49); body.add(lip); // where a hook or a thumb goes
  let gill = 0, spread = 0.8, amp = 0.05, turnS = 0;
  return {
    object, mesh, material, lip, length: L, height: (sp.body[5][1] - sp.body[5][2]) * L,
    update(dt, { swim, speed = 0, mouth = 0, roll = 0, turn = 0, flare } = {}) {
      const k = 1 - Math.exp(-dt * 7), eff = clamp(speed / (3 + L * 3), 0, 1), s = u.uSwim.value, p = u.uPose.value;
      amp += (0.045 + 0.105 * eff - amp) * k; turnS += (clamp(turn, -1, 1) - turnS) * k; spread += ((1 - eff * 0.75) * (mouth > 0.4 ? 1.1 : 1) - spread) * k;
      s.w += dt * (1 + eff); if (swim === undefined) s.x += dt * (4 + eff * 14); else s.x = swim;
      const want = flare ?? clamp(mouth * 1.15 - 0.1, 0, 1) + 0.10 * (0.5 + 0.5 * Math.sin(s.w * 2.6)); gill += (want - gill) * (1 - Math.exp(-dt * 14));
      s.y = amp; s.z = turnS; p.x = clamp(mouth, 0, 1.1) * sp.mouth.gape[0]; p.y = gill; p.z = clamp(spread, 0, 1);
      body.rotation.z = roll;
    },
    dispose() { material.dispose(); object.removeFromParent(); },
  };
}

const shots = new Map();
/** Side-on hero render on transparency. opts: { mouth 0..1, yaw, pitch, flip (nose right), dpr } */
export function fishPortrait(renderer, speciesId, len, w, h, opts = {}) {
  const key = [speciesId, len, w, h, JSON.stringify(opts)].join('|'); if (shots.has(key)) return shots.get(key);
  const f = createFish(speciesId, len), { mouth = 0.12, yaw = 0.2, pitch = 0.05, flip = false } = opts;
  for (let i = 0; i < 8; i++) f.update(0.5, { swim: 0.8, speed: 0.2, mouth, turn: 0.12 });
  f.object.rotation.set(0, (flip ? 1 : -1) * (Math.PI / 2 - yaw), 0);
  const url = portrait(renderer, f.object, w, h, { pitch, ...opts });
  f.dispose(); shots.set(key, url); if (shots.size > 80) shots.delete(shots.keys().next().value);
  return url;
}
