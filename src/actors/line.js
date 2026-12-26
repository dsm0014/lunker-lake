// Fishing line: a screen-facing ribbon that never gets thinner than a pixel, sags when slack and lights up when loaded.
import * as THREE from 'three';

const N = 36;
export function createLine() {
  const g = new THREE.BufferGeometry(), pos = new Float32Array((N + 1) * 6), nxt = new Float32Array((N + 1) * 6), side = new Float32Array((N + 1) * 2), ix = [];
  for (let i = 0; i <= N; i++) { side[i * 2] = -1; side[i * 2 + 1] = 1; if (i < N) { const a = i * 2; ix.push(a, a + 1, a + 3, a, a + 3, a + 2); } }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aDir', new THREE.BufferAttribute(nxt, 3)); g.setAttribute('aSide', new THREE.BufferAttribute(side, 1)); g.setIndex(ix);
  const m = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uCol: { value: new THREE.Color(0xe8f4d8) }, uRes: { value: new THREE.Vector2(427, 240) }, uPx: { value: 1.3 }, uGlow: { value: 0 }, uA: { value: 1 } }]),
    vertexShader: `attribute vec3 aDir; attribute float aSide; uniform vec2 uRes; uniform float uPx;
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
void main(){ vec4 mvPosition = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mvPosition;
vec4 q = projectionMatrix * modelViewMatrix * vec4(position + aDir * .05, 1.); vec2 d = (q.xy / max(q.w, .01) - gl_Position.xy / max(gl_Position.w, .01)) * uRes; d = length(d) > 1e-6 ? normalize(d) : vec2(1., 0.);
gl_Position.xy += vec2(-d.y, d.x) / uRes * uPx * aSide * gl_Position.w;
#include <logdepthbuf_vertex>
#include <fog_vertex>
}`,
    fragmentShader: `uniform vec3 uCol; uniform float uGlow, uA;
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
void main(){
#include <logdepthbuf_fragment>
gl_FragColor = vec4(uCol * (1. + uGlow), uA);
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
}`,
    fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  const object = new THREE.Mesh(g, m), vp = new THREE.Vector4(), base = new THREE.Color(), hot = new THREE.Color(1, 0.93, 0.45), red = new THREE.Color(1, 0.28, 0.12);
  object.frustumCulled = false; object.renderOrder = 5; object.name = 'line';
  let px = 1;
  object.onBeforeRender = (r) => { r.getCurrentViewport(vp); m.uniforms.uRes.value.set(vp.z, vp.w); m.uniforms.uPx.value = Math.max(1.15, vp.w / 420) * px; m.uniformsNeedUpdate = true; };
  const p = new Float32Array((N + 1) * 3); let clock = 0;
  return {
    object,
    /** from/to in world space. slack belly never dips through the water surface while the straight line is above it. */
    update(from, to, { slack = 0, tension = 0, color = 0xe8f4d8, water = 0 } = {}) {
      clock += 0.37; const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, len = Math.hypot(dx, dy, dz), s = Math.min(1, Math.max(0, slack)), k = Math.min(1.2, Math.max(0, tension)), sag = len * (0.012 + 0.26 * s) * (1 - Math.min(1, k * 1.6)) + len * 0.002, hum = k > 0.55 ? (k - 0.55) * 0.05 : 0;
      for (let i = 0; i <= N; i++) { const t = i / N, u = t * t * (3 - 2 * t) * 0.3 + t * 0.7, b = Math.sin(u * Math.PI), y = from.y + dy * u; let q = y - 4 * u * (1 - u) * sag; if (y > water + 0.03) q = Math.max(q, water + 0.03); else if (from.y > water) q = Math.max(q, y - (water + 0.03 - y) * 0.35);
        const w = b * (s * len * 0.02 * Math.sin(u * 9 + clock * 0.02) + hum * Math.sin(clock * 5 + u * 12)); p[i * 3] = from.x + dx * u + (dz / (len || 1)) * w; p[i * 3 + 1] = q; p[i * 3 + 2] = from.z + dz * u - (dx / (len || 1)) * w; }
      for (let i = 0; i <= N; i++) { const a = Math.max(0, i - 1) * 3, c = Math.min(N, i + 1) * 3, l = Math.hypot(p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]) || 1; for (let e = 0; e < 2; e++) for (let j = 0; j < 3; j++) { pos[i * 6 + e * 3 + j] = p[i * 3 + j]; nxt[i * 6 + e * 3 + j] = (p[c + j] - p[a + j]) / l; } }
      g.attributes.position.needsUpdate = g.attributes.aDir.needsUpdate = true;
      base.set(color).lerp(hot, Math.min(1, k) * 0.75); if (k > 0.8) base.lerp(red, Math.min(1, (k - 0.8) * 4)); m.uniforms.uCol.value.copy(base); m.uniforms.uGlow.value = k * 0.6; m.uniforms.uA.value = 0.78 + 0.22 * Math.min(1, k * 2); px = 1 + k * 0.45;
    },
    dispose() { g.dispose(); m.dispose(); object.removeFromParent(); },
  };
}
