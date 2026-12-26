import * as THREE from 'three';
// The Genesis could show 512 colors: 3 bits each of red, green and blue. This pass renders the lake at
// roughly 240 lines and dithers it down to that exact 9-bit cube, then scales up with hard pixels.
const FRAG = `
precision highp float;
uniform sampler2D tex; uniform vec2 res; uniform float retro; uniform float wipe; uniform float flash;
varying vec2 vUv;
float bayer(vec2 p){ vec2 a=floor(mod(p,4.0)); float x=a.x,y=a.y;
  float m=mod(x,2.0)+mod(y,2.0)*2.0; float b=floor(x/2.0)+floor(y/2.0)*2.0;
  float lo = m<0.5?0.0:(m<1.5?2.0:(m<2.5?3.0:1.0)); float hi = b<0.5?0.0:(b<1.5?2.0:(b<2.5?3.0:1.0));
  return (lo*4.0+hi+0.5)/16.0-0.5; }
vec3 srgb(vec3 c){ return mix(c*12.92, 1.055*pow(max(c,vec3(0.0)),vec3(1.0/2.4))-0.055, step(0.0031308,c)); }
void main(){
  vec3 c = srgb(clamp(texture2D(tex, vUv).rgb,0.0,1.0));
  float l = dot(c, vec3(0.3,0.59,0.11));
  vec2 px = floor(vUv*res);
  if (retro > 0.5) {
    c = mix(vec3(l), c, 1.18);
    c = clamp((c-0.5)*1.06+0.51, 0.0, 1.0);
    c = floor(c*7.0 + 0.5 + bayer(px)*0.82)/7.0;
  }
  c = mix(c, vec3(1.0), flash);
  vec2 cell = floor(px/ (res.y/14.0)); float w = step(wipe*1.6, fract(sin(dot(cell,vec2(12.98,78.2)))*43758.5)*0.6+vUv.y);
  c *= wipe>0.0 ? w : 1.0;
  gl_FragColor = vec4(c,1.0);
}`;
export function createRetro(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the pass does its own sRGB encode
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter });
  const uniforms = { tex: { value: rt.texture }, res: { value: new THREE.Vector2() }, retro: { value: 1 }, wipe: { value: 0 }, flash: { value: 0 } };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms, fragmentShader: FRAG, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }', depthTest: false, depthWrite: false }));
  quad.frustumCulled = false;
  const qs = new THREE.Scene(); qs.add(quad); const qc = new THREE.Camera();
  const self = {
    renderer, uniforms, retro: true, aspect: 1,
    resize() {
      const w = innerWidth, h = innerHeight; self.aspect = w / h;
      let rw, rh, cw, ch;
      if (self.retro) {
        // integer pixel scale, short side near 240 to 300 lines
        const dpr = Math.min(devicePixelRatio || 1, 3), W = Math.round(w * dpr), H = Math.round(h * dpr);
        const k = Math.max(1, Math.round(Math.min(W, H) / 270)); rw = Math.ceil(W / k); rh = Math.ceil(H / k); cw = rw * k; ch = rh * k;
      } else { const q = Math.min(devicePixelRatio || 1, 1.6); rw = cw = Math.round(w * q); rh = ch = Math.round(h * q); }
      renderer.setPixelRatio(1); renderer.setSize(cw, ch, false); rt.setSize(rw, rh);
      const f = self.retro ? THREE.NearestFilter : THREE.LinearFilter; rt.texture.magFilter = rt.texture.minFilter = f;
      uniforms.res.value.set(rw, rh); uniforms.retro.value = self.retro ? 1 : 0;
    },
    render(scene, camera) {
      renderer.setRenderTarget(rt); renderer.render(scene, camera);
      renderer.setRenderTarget(null); renderer.render(qs, qc);
    },
  };
  return self;
}
