// Geometry kit: every world mesh is flat-colored triangles baked into one non-indexed buffer.
import * as THREE from 'three';
import { makeRng } from '../core/rng.js';

const cache = new Map();
/** hex -> [r,g,b] in linear working space (cached) */
export function lin(hex) {
  if (Array.isArray(hex)) return hex;
  let c = cache.get(hex);
  if (!c) { const k = new THREE.Color(hex); c = [k.r, k.g, k.b]; cache.set(hex, c); }
  return c;
}
export const mixc = (a, b, t) => { a = lin(a); b = lin(b); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
export const mulc = (a, k) => { a = lin(a); return [a[0] * k, a[1] * k, a[2] * k]; };

const ICO = (() => {
  const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position, out = [];
  for (let i = 0; i < p.count; i++) out.push([p.getX(i), p.getY(i), p.getZ(i)]);
  return out;
})();
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();

export class Mesher {
  constructor(seed = 7) { this.p = []; this.n = []; this.c = []; this.m = new THREE.Matrix4(); this.rng = makeRng(seed); this.jitter = 0.06; this.stack = []; }
  get tris() { return this.p.length / 9; }
  /** set the current transform: position, euler (YXZ), scale */
  at(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) {
    _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ'));
    this.m.compose(_p.set(x, y, z), _q, Array.isArray(s) ? _s.set(s[0], s[1], s[2]) : _s.set(s, s, s));
    if (this.stack.length) this.m.premultiply(this.stack[this.stack.length - 1]);
    return this;
  }
  /** make the current transform the parent of following at() calls */
  push() { this.stack.push(this.m.clone()); return this; }
  pop() { this.stack.pop(); this.m.copy(this.stack.length ? this.stack[this.stack.length - 1] : _m.identity()); return this; }
  tri(a, b, c, col, shade = 1) {
    const e = this.m.elements, v = [];
    for (const q of [a, b, c]) v.push(
      e[0] * q[0] + e[4] * q[1] + e[8] * q[2] + e[12],
      e[1] * q[0] + e[5] * q[1] + e[9] * q[2] + e[13],
      e[2] * q[0] + e[6] * q[1] + e[10] * q[2] + e[14]);
    const ux = v[3] - v[0], uy = v[4] - v[1], uz = v[5] - v[2], wx = v[6] - v[0], wy = v[7] - v[1], wz = v[8] - v[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const l = Math.hypot(nx, ny, nz); if (l < 1e-9) return this;
    nx /= l; ny /= l; nz /= l;
    const k = shade * (1 + (this.rng() - 0.5) * 2 * this.jitter), C = lin(col);
    for (let i = 0; i < 9; i++) this.p.push(v[i]);
    for (let i = 0; i < 3; i++) { this.n.push(nx, ny, nz); this.c.push(C[0] * k, C[1] * k, C[2] * k); }
    return this;
  }
  quad(a, b, c, d, col, shade = 1) { const j = this.jitter; this.tri(a, b, c, col, shade); this.jitter = j * 0.4; this.tri(a, c, d, col, shade); this.jitter = j; return this; }
  /** box centred on x/z, sitting on y=0; taper scales the top */
  box(w, h, d, col, { taper = 1, taperZ = taper, top = null, bottom = false, slide = 0 } = {}) {
    const x = w / 2, z = d / 2, X = x * taper, Z = z * taperZ, s = slide;
    const a = [-x, 0, z], b = [x, 0, z], c = [x, 0, -z], e = [-x, 0, -z], A = [-X, h, Z + s], B = [X, h, Z + s], C = [X, h, -Z + s], E = [-X, h, -Z + s];
    this.quad(a, b, B, A, col); this.quad(b, c, C, B, col, 0.92); this.quad(c, e, E, C, col); this.quad(e, a, A, E, col, 0.92);
    this.quad(A, B, C, E, top ?? col, 1.06);
    if (bottom) this.quad(e, c, b, a, col, 0.6);
    return this;
  }
  /** tapered prism between two points */
  tube(a, b, r0, r1, seg, col, { cap = true, capCol = null, dark = 1 } = {}) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1; d[0] /= l; d[1] /= l; d[2] /= l;
    const up = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let u = [up[1] * d[2] - up[2] * d[1], up[2] * d[0] - up[0] * d[2], up[0] * d[1] - up[1] * d[0]]; const ul = Math.hypot(...u); u = u.map((q) => q / ul);
    const w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
    const ring = (o, r) => { const out = []; for (let i = 0; i < seg; i++) { const t = (i / seg) * 6.28318, c = Math.cos(t) * r, s = Math.sin(t) * r; out.push([o[0] + u[0] * c + w[0] * s, o[1] + u[1] * c + w[1] * s, o[2] + u[2] * c + w[2] * s]); } return out; };
    const A = ring(a, r0), B = r1 > 0.001 ? ring(b, r1) : null;
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg;
      if (B) this.quad(A[i], A[j], B[j], B[i], col, dark); else this.tri(A[i], A[j], b, col, dark);
      if (cap && B) this.tri(b, B[i], B[j], capCol ?? col, 1.15);
    }
    return this;
  }
  /** lumpy icosahedron with baked top light */
  blob(rx, ry, rz, col, { lump = 0.18, lo = 0.62, hi = 1.12, flat = false } = {}) {
    const j = new Map(), r = this.rng;
    const vert = (v) => { const k = v.map((q) => q.toFixed(2)).join(); let s = j.get(k); if (!s) { s = 1 + (r() - 0.5) * 2 * lump; j.set(k, s); } return [v[0] * rx * s, (flat && v[1] < 0 ? v[1] * 0.35 : v[1]) * ry * s, v[2] * rz * s]; };
    for (let i = 0; i < 60; i += 3) { const ny = (ICO[i][1] + ICO[i + 1][1] + ICO[i + 2][1]) / 2.4; this.tri(vert(ICO[i]), vert(ICO[i + 1]), vert(ICO[i + 2]), col, lo + (hi - lo) * (ny * 0.5 + 0.5)); }
    return this;
  }
  /** closed cone tier, base at y=0 */
  cone(r, h, seg, col, { lump = 0.15, sag = 0, lo = 0.72 } = {}) {
    const R = this.rng, ring = [], o = R() * 6.28;
    for (let i = 0; i < seg; i++) { const t = o + (i / seg) * 6.28318, q = r * (1 + (R() - 0.5) * 2 * lump); ring.push([Math.sin(t) * q, -sag * R(), Math.cos(t) * q]); }
    for (let i = 0; i < seg; i++) { const n = ring[(i + 1) % seg]; this.tri(ring[i], n, [0, h, 0], col); this.tri(n, ring[i], [0, h * 0.18, 0], col, lo * 0.75); }
    return this;
  }
  disc(r, seg, col, { y = 0, notch = 0 } = {}) {
    const st = notch, en = 6.28318 - notch;
    for (let i = 0; i < seg; i++) { const a = st + ((en - st) * i) / seg, b = st + ((en - st) * (i + 1)) / seg; this.tri([0, y, 0], [Math.sin(a) * r, y, Math.cos(a) * r], [Math.sin(b) * r, y, Math.cos(b) * r], col); }
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.c), 3));
    this.p = this.n = this.c = null;
    return g;
  }
}

/** Collect {x,y,z,ry,sx,sy,sz,rx,tint} records, bucket them into sectors, emit culled InstancedMeshes. */
export function instanced(geo, mat, list, { cell = 0, tint = false } = {}) {
  const buckets = new Map();
  for (const o of list) { const k = cell ? `${Math.floor(o.x / cell)},${Math.floor(o.z / cell)}` : '0'; (buckets.get(k) ?? buckets.set(k, []).get(k)).push(o); }
  const out = [], col = new THREE.Color();
  for (const b of buckets.values()) {
    const m = new THREE.InstancedMesh(geo, mat, b.length);
    b.forEach((o, i) => {
      _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')); const s = o.s ?? 1;
      m.setMatrixAt(i, _m.compose(_p.set(o.x, o.y, o.z), _q, _s.set(s * (o.sx ?? 1), s * (o.sy ?? 1), s * (o.sz ?? o.sx ?? 1))));
      if (tint) { const t = o.tint ?? [1, 1, 1]; m.setColorAt(i, col.setRGB(t[0], t[1], t[2])); }
    });
    m.userData.full = b.length;
    m.computeBoundingSphere(); m.matrixAutoUpdate = false;
    out.push(m);
  }
  return out;
}

/** 128x128 tile: RG = wave slope, B = fbm 0..1, A = caustic web */
export function makeNoiseTexture() {
  const N = 128, r = makeRng(77), h = new Float32Array(N * N), wave = new Float32Array(N * N), data = new Uint8Array(N * N * 4);
  const octave = (out, cells, amp) => {
    const g = new Float32Array(cells * cells); for (let i = 0; i < g.length; i++) g[i] = r();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const fx = (x / N) * cells, fy = (y / N) * cells, ix = Math.floor(fx), iy = Math.floor(fy); let tx = fx - ix, ty = fy - iy; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
      const a = g[iy * cells + ix], b = g[iy * cells + ((ix + 1) % cells)], c = g[((iy + 1) % cells) * cells + ix], d = g[((iy + 1) % cells) * cells + ((ix + 1) % cells)];
      out[y * N + x] += amp * (a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty);
    }
  };
  octave(h, 4, 1); octave(h, 8, 0.6); octave(h, 16, 0.32); octave(h, 32, 0.16);
  octave(wave, 8, 1); octave(wave, 16, 0.55); octave(wave, 32, 0.22);
  const sorted = Float32Array.from(h).sort(), lo = sorted[Math.floor(N * N * 0.01)], hi = sorted[Math.floor(N * N * 0.99)];
  const C = 6, pts = []; for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) pts.push([(i + 0.1 + 0.8 * r()) / C, (j + 0.1 + 0.8 * r()) / C]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, w = (a, b) => wave[((b + N) % N) * N + ((a + N) % N)];
    data[i * 4] = Math.max(0, Math.min(255, 128 + (w(x + 1, y) - w(x - 1, y)) * 700));
    data[i * 4 + 1] = Math.max(0, Math.min(255, 128 + (w(x, y + 1) - w(x, y - 1)) * 700));
    data[i * 4 + 2] = Math.max(0, Math.min(255, ((h[i] - lo) / (hi - lo)) * 255));
    let f1 = 9, f2 = 9;
    for (const q of pts) { let dx = Math.abs(q[0] - x / N), dy = Math.abs(q[1] - y / N); dx = Math.min(dx, 1 - dx); dy = Math.min(dy, 1 - dy); const d = Math.hypot(dx, dy) * C; if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d; }
    const e = Math.max(0, 1 - (f2 - f1) / 0.42); data[i * 4 + 3] = 255 * Math.pow(e, 1.6);
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
