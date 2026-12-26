// Herons, turtles, an osprey: small motions that make the lake feel inhabited.
import * as THREE from 'three';
import { SPOTS, depthAt, shoreDist, towardDeep } from '../sim/lake.js';
import { makeRng } from '../core/rng.js';
import { Mesher, instanced } from './util.js';
import { patchMaterial } from './shared.js';

export function buildLife(U, perches, group) {
  const mat = patchMaterial(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), U), r = makeRng(909), list = [];
  const H = new Mesher(81), G = '#8aa0bc'; H.jitter = 0.05;
  for (const x of [-0.16, 0.16]) H.at().tube([x, 0, 0], [x, 2, -0.1], 0.05, 0.05, 3, '#c89a4a', { cap: false });
  H.at(0, 2.5, -0.15, 0, -0.35).blob(0.42, 0.5, 1.05, G, { lump: 0.08 }); H.at().tube([0, 2.35, -0.7], [0, 1.8, -1.7], 0.3, 0.02, 4, '#5a6c8c'); H.tube([0, 2.75, 0.6], [0, 3.3, 0.9], 0.2, 0.13, 5, '#b4c4d8'); H.tube([0, 3.3, 0.9], [0, 3.9, 0.55], 0.13, 0.11, 5, '#c4d0e0'); H.tube([0, 3.9, 0.55], [0, 4.35, 0.8], 0.12, 0.14, 5, '#f0f4f8'); H.tube([0, 4.35, 0.8], [0, 4.2, 1.85], 0.12, 0, 4, '#ffb838'); H.at(0, 4.46, 0.7).box(0.2, 0.1, 0.7, '#1c2434');
  const spots = [['island', 0.3], ['island', 3.6], ['lilypad', 1], ['stumps', 2], ['rocky', 4], ['dockrow', 5], ['grass', 1.3]], hl = [];
  for (const [id, a0] of spots) { const s = SPOTS.find((q) => q.id === id); let best = null; for (let i = 0; i < 400 && !best; i++) { const a = a0 + (r() - 0.5) * 1.5, q = r() * s.r * 1.6, x = s.x + Math.sin(a) * q, z = s.z + Math.cos(a) * q, d = shoreDist(x, z); if (d > 0.5 && d < 2.5) best = [x, z]; } if (best) { const t = towardDeep(best[0], best[1]); hl.push({ x: best[0], y: -depthAt(best[0], best[1]), z: best[1], ry: Math.atan2(t.x, t.z) + (r() - 0.5), s: 1.25 }); } }
  list.push(...instanced(H.build(), mat, hl, { cell: 600 }));
  const T = new Mesher(82); T.at(0, 0.12, 0).blob(0.42, 0.3, 0.55, '#4a5a30', { lump: 0.06, flat: true }); T.at(0, 0.24, 0.62, 0, -0.5).blob(0.13, 0.13, 0.26, '#8aa03c', { lump: 0 }); for (const x of [-1, 1]) for (const z of [-0.3, 0.32]) T.at(x * 0.4, 0.05, z).blob(0.18, 0.07, 0.12, '#c8a83c', { lump: 0 });
  const tl = []; for (const p of perches) if (p.log) for (let i = 0; i < 3; i++) { const f = 0.42 + i * 0.12, y = p.base[1] + (p.mid[1] - p.base[1]) * f; if (y < -0.1 || r() < 0.2) continue; tl.push({ x: p.base[0] + (p.mid[0] - p.base[0]) * f, y: y + 0.98, z: p.base[2] + (p.mid[2] - p.base[2]) * f, ry: Math.atan2(p.dx, p.dz) + (r() < 0.5 ? 0.3 : 2.8), s: 1.15 }); }
  list.push(...instanced(T.build(), mat, tl));
  // osprey: wings flap in place by scaling y of a V, cheap and readable
  const O = new Mesher(83); O.jitter = 0.03; O.at().blob(0.34, 0.3, 1.0, '#f4f0e4', { lump: 0.04 }); O.at(0, 0.1, 1.0).blob(0.24, 0.22, 0.34, '#ffffff', { lump: 0 }); O.at(0, 0.14, 0.9).box(0.5, 0.1, 0.6, '#4a3424'); O.at().tri([-0.5, 0, -1.9], [0, 0, -0.7], [0.5, 0, -1.9], '#7a5a40');
  const wing = new Mesher(84); wing.jitter = 0.03; wing.at(); wing.quad([0.2, 0, 0.6], [2.1, 0.5, 0.75], [2.1, 0.5, -0.35], [0.2, 0, -0.6], '#5a4030'); wing.quad([2.1, 0.5, 0.75], [4.4, 0.2, -0.1], [4.1, 0.2, -0.75], [2.1, 0.5, -0.35], '#3a2a20'); wing.quad([0.3, -0.02, 0.2], [2.1, 0.47, 0.35], [2.1, 0.47, -0.2], [0.3, -0.02, -0.45], '#efe6d4');
  const wg = wing.build(), bird = new THREE.Group(), wl = new THREE.Mesh(wg, mat), wr = new THREE.Mesh(wg, mat); wr.scale.x = -1; bird.add(new THREE.Mesh(O.build(), mat), wl, wr); bird.scale.setScalar(1.5);
  for (const o of [...list, bird]) group.add(o);
  return {
    meshes: [...list, bird], herons: hl, bird,
    update(t, focus) { const a = t * 0.16, R = 85, cx = focus.x * 0.6 + 20, cz = focus.z * 0.6 - 40; bird.position.set(cx + Math.sin(a) * R, 52 + Math.sin(t * 0.21) * 9, cz + Math.cos(a) * R); bird.rotation.set(0, a + 1.5708, 0); bird.rotation.z = -0.38; const fl = Math.sin(t * 0.5) > 0.35 ? Math.sin(t * 9) * 0.45 : 0.06; wl.rotation.z = fl; wr.rotation.z = -fl; },
  };
}
