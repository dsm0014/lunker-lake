// Offscreen product-shot renderer: transparent background, 2x supersampled, leaves the caller's renderer state untouched.
import * as THREE from 'three';
import { canvas } from './geo.js';

let studio = null;
function getStudio() {
  if (studio) return studio;
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 100), rig = new THREE.Group();
  const add = (c, i, x, y, z) => { const l = new THREE.DirectionalLight(c, i); l.position.set(x, y, z); rig.add(l); };
  add(0xfff2dc, 2.5, -2, 5, 5); add(0x9cc8ff, 1.0, 4, 1, 3); add(0xffffff, 1.4, 0, 3, -5); scene.add(rig, new THREE.HemisphereLight(0xeaf6ff, 0x8a8a70, 1.5));
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ // un-premultiply + linear -> sRGB
    uniforms: { t: { value: null } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: 'varying vec2 q; void main(){ q = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: 'uniform sampler2D t; varying vec2 q; void main(){ vec4 c = texture2D(t, q); vec3 k = c.a > 0. ? clamp(c.rgb / c.a, 0., 1.) : vec3(0.); gl_FragColor = vec4(mix(k * 12.92, 1.055 * pow(k, vec3(1. / 2.4)) - 0.055, step(0.0031308, k)), c.a); }' }));
  quad.frustumCulled = false; const post = new THREE.Scene(); post.add(quad);
  return (studio = { scene, cam, quad, post });
}

export function portrait(renderer, object, w, h, { pitch = 0.1, yaw = 0, margin = 0.05 } = {}) {
  const { scene, cam, quad, post } = getStudio(), dir = new THREE.Vector3(0, Math.sin(pitch), Math.cos(pitch));
  w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
  const hold = new THREE.Group(); hold.add(object); scene.add(hold); hold.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object, true), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
  const hh = (sz.y * Math.cos(pitch) + sz.z * Math.sin(Math.abs(pitch))) / 2, hw = sz.x / 2, k = Math.max(hh / h, hw / w) * (1 + margin * 2) * 1.02;
  cam.left = -k * w; cam.right = k * w; cam.top = k * h; cam.bottom = -k * h; cam.position.copy(c).addScaledVector(dir, 20); cam.lookAt(c); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const r = renderer, st = { rt: r.getRenderTarget(), face: r.getActiveCubeFace(), mip: r.getActiveMipmapLevel(), col: r.getClearColor(new THREE.Color()), a: r.getClearAlpha(), ac: r.autoClear, tm: r.toneMapping, xr: r.xr.enabled, sm: r.shadowMap.enabled, lc: r.localClippingEnabled };
  const A = new THREE.WebGLRenderTarget(w * 2, h * 2, { type: THREE.HalfFloatType, generateMipmaps: false, samples: 0 }), B = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false });
  const px = new Uint8Array(w * h * 4);
  try {
    r.xr.enabled = false; r.shadowMap.enabled = false; r.autoClear = true; r.toneMapping = THREE.NoToneMapping; r.setClearColor(0x000000, 0);
    r.setRenderTarget(A); r.render(scene, cam);
    quad.material.uniforms.t.value = A.texture; r.setRenderTarget(B); r.render(post, cam);
    r.readRenderTargetPixels(B, 0, 0, w, h, px);
  } finally {
    r.setRenderTarget(st.rt, st.face, st.mip); r.setClearColor(st.col, st.a); r.autoClear = st.ac; r.toneMapping = st.tm; r.xr.enabled = st.xr; r.shadowMap.enabled = st.sm;
    A.dispose(); B.dispose(); scene.remove(hold); hold.remove(object); quad.material.uniforms.t.value = null;
  }
  const cv = canvas(w, h), ctx = cv.getContext('2d'), im = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
  ctx.putImageData(im, 0, 0);
  return cv.toDataURL('image/png');
}
