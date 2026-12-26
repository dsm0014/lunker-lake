// Small mesh-building kit shared by the actor models. Everything is flat shaded and double sided, so winding never matters.
import * as THREE from 'three';

export class Geo {
  constructor(extra = {}) { // extra: { attributeName: itemSize }
    this.p = []; this.t = []; this.i = []; this.sizes = extra; this.x = {};
    for (const k in extra) this.x[k] = [];
  }
  get n() { return this.p.length / 3; }
  v(x, y, z, u = 0, w = 0, extra) {
    this.p.push(x, y, z); this.t.push(u, w);
    for (const k in this.sizes) { const a = extra && extra[k]; for (let c = 0; c < this.sizes[k]; c++) this.x[k].push(a ? a[c] : 0); }
    return this.p.length / 3 - 1;
  }
  tri(a, b, c) { this.i.push(a, b, c); }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  /** stitch two equal-length index rows */
  band(r0, r1, closed = false) {
    const n = r0.length;
    for (let k = 0; k < (closed ? n : n - 1); k++) { const j = (k + 1) % n; this.quad(r0[k], r0[j], r1[j], r1[k]); }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2));
    for (const k in this.sizes) g.setAttribute(k, new THREE.Float32BufferAttribute(this.x[k], this.sizes[k]));
    g.setIndex(this.i);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

/** Monotone cubic through rows [x, a, b, c...]; returns fn(x) -> [a, b, c...]. No overshoot, so silhouettes stay clean. */
export function curve(rows) {
  const n = rows.length, k = rows[0].length - 1, m = [];
  for (let c = 1; c <= k; c++) {
    const d = [], s = new Array(n);
    for (let i = 0; i < n - 1; i++) d.push((rows[i + 1][c] - rows[i][c]) / (rows[i + 1][0] - rows[i][0]));
    s[0] = d[0]; s[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) s[i] = d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
    m.push(s);
  }
  return (x) => {
    x = Math.min(rows[n - 1][0], Math.max(rows[0][0], x));
    let i = 0; while (i < n - 2 && x > rows[i + 1][0]) i++;
    const A = rows[i], B = rows[i + 1], h = B[0] - A[0], t = (x - A[0]) / h, t2 = t * t, t3 = t2 * t, out = [];
    for (let c = 1; c <= k; c++) out.push((2 * t3 - 3 * t2 + 1) * A[c] + (t3 - 2 * t2 + t) * h * m[c - 1][i] + (-2 * t3 + 3 * t2) * B[c] + (t3 - t2) * h * m[c - 1][i + 1]);
    return out;
  };
}

const T = new THREE.Vector3(), S = new THREE.Vector3(), U = new THREE.Vector3(), REF = new THREE.Vector3();
/** Writes a swept tube into `pos` (Float32Array). pts: Vector3[], rad(i) -> radius or [rx, ry]. ref = side-axis hint. */
export function sweep(pos, pts, rad, sides, ref = REF.set(1, 0, 0)) {
  let o = 0; const n = pts.length;
  for (let i = 0; i < n; i++) {
    T.subVectors(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]);
    if (T.lengthSq() < 1e-12) T.set(0, 0, 1);
    T.normalize();
    S.copy(ref).addScaledVector(T, -ref.dot(T));
    if (S.lengthSq() < 1e-4) { S.set(T.y, -T.x, 0); if (S.lengthSq() < 1e-4) S.set(0, T.z, -T.y); }
    S.normalize(); U.crossVectors(T, S);
    const r = rad(i), rx = r.length ? r[0] : r, ry = r.length ? r[1] : r;
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2 + Math.PI / sides, c = Math.cos(a) * rx, s = Math.sin(a) * ry, p = pts[i];
      pos[o++] = p.x + S.x * c + U.x * s; pos[o++] = p.y + S.y * c + U.y * s; pos[o++] = p.z + S.z * c + U.z * s;
    }
  }
  return pos;
}
export function sweepIndex(rings, sides, base = 0, out = []) {
  for (let i = 0; i < rings - 1; i++) for (let k = 0; k < sides; k++) {
    const a = base + i * sides + k, b = base + i * sides + ((k + 1) % sides); out.push(a, b, b + sides, a, b + sides, a + sides);
  }
  for (const r of [0, rings - 1]) for (let k = 1; k < sides - 1; k++) out.push(base + r * sides, base + r * sides + k, base + r * sides + k + 1);
  return out;
}
/** static tube through points ([x,y,z] or Vector3) */
export function tube(points, rad, sides = 5, ref) {
  const pts = points.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p))), g = new THREE.BufferGeometry();
  const pos = sweep(new Float32Array(pts.length * sides * 3), pts, typeof rad === 'function' ? rad : () => rad, sides, ref);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(sweepIndex(pts.length, sides)); g.computeVertexNormals();
  return g;
}
/** position-only merge (geometries sharing a plain-colour material) */
export function merge(list) {
  const p = [], ix = [];
  for (const g of list) {
    const b = p.length / 3, a = g.attributes.position.array;
    for (let i = 0; i < a.length; i++) p.push(a[i]);
    if (g.index) for (const i of g.index.array) ix.push(b + i); else for (let i = 0; i < a.length / 3; i++) ix.push(b + i);
    g.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
  return g;
}
export function xf(g, { p = [0, 0, 0], r = [0, 0, 0], s = 1 } = {}) {
  const sc = Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s);
  return g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), sc));
}
export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
export function canvasTexture(c) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export function mix(a, b, t) { const A = hexRgb(a), B = hexRgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
export function rgba(h, a) { return `rgba(${hexRgb(h).join(',')},${a})`; }
