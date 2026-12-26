// Rings, droplets, wake, rain, mist, motes, shafts. Everything is pooled and animated on the GPU.
import * as THREE from 'three';
import { GLSL_UNI } from './shared.js';
import { depthAt } from '../sim/lake.js';
import { makeRng } from '../core/rng.js';

const OUT = `
 #include <tonemapping_fragment>
 #include <colorspace_fragment>`;
const corners = new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]);
function quads(n, attrs) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(corners, 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n;
  for (const k in attrs) { const a = new THREE.InstancedBufferAttribute(attrs[k][0], attrs[k][1]); if (attrs[k][2]) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
  return g;
}
const mesh = (g, m, order) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = order; return o; };

export function buildFx(U) {
  const rng = makeRng(404), group = new THREE.Group(), aboveOnly = [], underOnly = []; let now = 0;
  // ---- expanding ring ripples
  const NR = 40, ringA = new Float32Array(NR * 4).fill(-99), ringG = quads(NR, { iA: [ringA, 4, 1] }); let ringI = 0;
  const rings = mesh(ringG, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 iA; varying vec2 vQ; varying float vT,vS; uniform float uTime; void main(){ float age=uTime-iA.z, life=1.5+iA.w*.7; vT=age/life; vS=iA.w; vQ=position.xy; float r=(vT<0.||vT>1.)?0.:iA.w*(.5+3.4*sqrt(vT)); gl_Position=projectionMatrix*viewMatrix*vec4(iA.x+position.x*r,.07,iA.y-position.y*r,1.); }`,
    fragmentShader: `precision highp float; varying vec2 vQ; varying float vT,vS; ${GLSL_UNI} void main(){ float r=length(vQ); float k=1.-vT; float w=.05+.06*k; float a=smoothstep(w,w*.5,abs(r-.86))+.75*smoothstep(w*.7,w*.3,abs(r-.56))*step(vT,.75)+.6*smoothstep(w*.6,w*.3,abs(r-.28))*step(vT,.45); float foam=smoothstep(.5,.2,vT)*step(r,.42)*step(.42,texture2D(uNoise,vQ*.35+vS).b)*step(.9,vS); float sh=step(.0,vQ.y+vQ.x*.3); a=max(a*k*(.4+.4*sh),foam*.8); if(a<.04||r>1.) discard; gl_FragColor=vec4(mix(mix(uMid,uHor,.6),vec3(1.),.45)*(.75+.25*uLight),a); ${OUT} }`,
  }), 2); aboveOnly.push(rings); group.add(rings);
  const ripple = (x, z, size = 1) => { const k = ringI * 4; ringA[k] = x; ringA[k + 1] = z; ringA[k + 2] = now; ringA[k + 3] = Math.min(6, 0.45 + size * 1.1); ringI = (ringI + 1) % NR; ringG.attributes.iA.needsUpdate = true; };

  // ---- ballistic droplets (and bubbles when gravity is negative)
  const ND = 420, dP = new Float32Array(ND * 4), dV = new Float32Array(ND * 4), dC = new Float32Array(ND * 2), dropG = quads(ND, { iP: [dP, 4, 1], iV: [dV, 4, 1], iC: [dC, 2, 1] }); let dI = 0, dirty = false; dP.fill(-99);
  const drops = mesh(dropG, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 iP,iV; attribute vec2 iC; varying vec2 vQ; varying float vK; uniform float uTime; void main(){ float t=uTime-iP.w; bool bub=iC.x<0.; vec3 p=iP.xyz+iV.xyz*t; if(bub) p.x+=sin(t*7.+iP.z*9.)*.08; else p.y-=.5*iC.x*t*t; float s=iV.w; float life=iC.y; if(t<0.||t>life||(!bub&&p.y<-.05)||(bub&&p.y>-.05)) s=0.; else s*=bub?1.:(1.-.6*t/life);
      vec4 m=viewMatrix*vec4(p,1.); float mn=-m.z*.0032; if(s>0.) s=max(s,mn); m.xy+=position.xy*s; vQ=position.xy; vK=bub?1.:0.; gl_Position=projectionMatrix*m; }`,
    fragmentShader: `precision highp float; varying vec2 vQ; varying float vK; ${GLSL_UNI} void main(){ float r=abs(vQ.x)+abs(vQ.y); if(r>1.15) discard; vec3 c=mix(mix(uHor,vec3(1.),.65),mix(uMid,vec3(1.),.25),step(.1,-vQ.y+vQ.x*.4)); if(vK>.5) c=mix(uWUp,vec3(1.),step(.15,vQ.y-vQ.x*.5)*.7); gl_FragColor=vec4(c*(.75+.25*uLight),vK>.5?.75:.95); ${OUT} }`,
  }), 4); group.add(drops);
  const drop = (x, y, z, vx, vy, vz, s, g, life) => { const k = dI * 4; dP[k] = x; dP[k + 1] = y; dP[k + 2] = z; dP[k + 3] = now; dV[k] = vx; dV[k + 1] = vy; dV[k + 2] = vz; dV[k + 3] = s; dC[dI * 2] = g; dC[dI * 2 + 1] = life; dI = (dI + 1) % ND; dirty = true; };
  const splash = (x, z, size = 1) => {
    const s = Math.max(0.15, Math.min(4, size)), n = Math.min(70, Math.round(8 + s * 18));
    ripple(x, z, s * 1.25); if (s > 0.6) ripple(x, z, s * 0.7);
    for (let i = 0; i < n; i++) { const a = rng() * 6.283, crown = i < n * 0.6, v = (crown ? 2.2 + rng() * 2 : rng() * 1.3) * (0.7 + s * 0.6), up = (crown ? 5 + rng() * 5 : 9 + rng() * 6) * Math.sqrt(0.35 + s * 0.65); drop(x + Math.sin(a) * 0.12 * s, 0.05, z + Math.cos(a) * 0.12 * s, Math.sin(a) * v, up, Math.cos(a) * v, (0.05 + rng() * 0.09) * (0.6 + s * 0.5), 32, 2); }
    for (let i = 0; i < 5 + s * 5; i++) { const a = rng() * 6.283, q = rng() * 0.5 * s, y = -0.2 - rng() * 1.6 * s; drop(x + Math.sin(a) * q, y, z + Math.cos(a) * q, 0, 0.9 + rng() * 1.1, 0, 0.02 + rng() * 0.045, -1, 3); }
  };

  // ---- wake ribbon: centre foam plus two spreading arms
  const NW = 56, hist = new Float32Array(NW * 6), rows = 6, wp = new Float32Array(NW * rows * 3), wq = new Float32Array(NW * rows * 3), wi = []; let head = 0, count = 0, lx = 1e9, lz = 1e9;
  for (let i = 0; i < NW - 1; i++) for (let s = 0; s < 3; s++) { const a = i * rows + s * 2; wi.push(a, a + 1, a + rows, a + 1, a + rows + 1, a + rows); }
  const wakeG = new THREE.BufferGeometry(); wakeG.setAttribute('position', new THREE.BufferAttribute(wp, 3).setUsage(THREE.DynamicDrawUsage)); wakeG.setAttribute('aQ', new THREE.BufferAttribute(wq, 3).setUsage(THREE.DynamicDrawUsage)); wakeG.setIndex(wi);
  const wake = mesh(wakeG, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aQ; varying vec3 vQ; varying vec3 vW; void main(){ vQ=aQ; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader: `precision highp float; varying vec3 vQ,vW; ${GLSL_UNI} void main(){ float e=1.-abs(vQ.x*2.-1.); float n=texture2D(uNoise,vW.xz*.075).b*.55+texture2D(uNoise,vW.xz*.23+uTime*.02).b*.45; float k=vQ.y; float arm=step(.5,vQ.z);
      float a=smoothstep(.0,.08,n-(1.-k*(.55+.55*smoothstep(0.,.55,e)))); float lt=step(.12,n-(1.-k*(.4+.5*e))); vec3 c=mix(mix(uMid,uHor,.45),vec3(1.),.35+.5*lt); if(a*e<.02) discard; gl_FragColor=vec4(c*(.72+.28*uLight),a*mix(.92,.8,arm)); ${OUT} }`,
  }), 1); aboveOnly.push(wake); group.add(wake);
  let sprayT = 0;
  const wakeUpdate = (dt, b) => {
    const sp = Math.abs(b.speed), sx = Math.sin(b.h), cz = Math.cos(b.h), x = b.x - sx * 9.2, z = b.z - cz * 9.2;
    if (Math.hypot(x - lx, z - lz) > 60) count = 0;
    if (Math.hypot(x - lx, z - lz) > Math.max(2.2, sp * 0.055) || !count) { head = (head + 1) % NW; count = Math.min(NW, count + 1); const k = head * 6; hist[k] = x; hist[k + 1] = z; hist[k + 2] = cz; hist[k + 3] = -sx; hist[k + 4] = now; hist[k + 5] = sp; lx = x; lz = z; }
    for (let i = 0; i < NW; i++) {
      const k = ((head - Math.min(i, count - 1) + NW) % NW) * 6; let X = hist[k], Z = hist[k + 1]; if (i === 0) { X = x; Z = z; }
      const rx = hist[k + 2], rz = hist[k + 3], age = i === 0 ? 0 : now - hist[k + 4], s = hist[k + 5], pow = Math.min(1, s / 26), kC = Math.max(0, 1 - age / (1.2 + 2.6 * pow)) * Math.min(1, s / 9), kA = Math.max(0, 1 - age / 4.6) * Math.min(1, Math.max(0, s - 3) / 18);
      const kc = kC * 0.86, wc = 1.1 + 1.5 * pow + age * 0.9, off = 2.4 + age * Math.min(9, s * 0.2 + 1.4), wa = 0.5 + age * 0.8 + pow * 0.6, e = i * rows, last = i >= count - 1 ? 0 : 1;
      const put = (n, o, u, life, arm) => { const q = (e + n) * 3; wp[q] = X + rx * o; wp[q + 1] = 0.09 - i * 0.0004; wp[q + 2] = Z + rz * o; wq[q] = u; wq[q + 1] = life * last; wq[q + 2] = arm; };
      put(0, -wc, 0, kc, 0); put(1, wc, 1, kc, 0); put(2, off - wa, 0, kA, 1); put(3, off + wa, 1, kA, 1); put(4, -off - wa, 0, kA, 1); put(5, -off + wa, 1, kA, 1);
    }
    wakeG.attributes.position.needsUpdate = true; wakeG.attributes.aQ.needsUpdate = true;
    if (sp > 10) { sprayT += dt * Math.min(110, sp * 2.6); const pl = Math.min(1, sp / 45);
      while (sprayT > 1) { sprayT--; const side = rng() < 0.5 ? -1 : 1, back = rng() < 0.35; const o = back ? (rng() - 0.5) * 2 : side * (3.1 + rng() * 0.5), f = back ? -9.6 : 3.2 - pl * 5 - rng() * 2, px = b.x + sx * f + cz * o, pz = b.z + cz * f - sx * o, out = back ? (rng() - 0.5) * 3 : side * (5 + rng() * 8 * pl), up = back ? 5 + rng() * 9 * pl : 2.5 + rng() * 5 * pl, fw = sp * (back ? 0.25 : 0.55);
        drop(px, 0.1, pz, sx * fw + cz * out, up, cz * fw - sx * out, 0.12 + rng() * 0.2, 30, 1.2); } } else sprayT = 0;
  };

  // ---- rain streaks wrapped around the camera
  const NRN = 520, ra = new Float32Array(NRN * 4); for (let i = 0; i < ra.length; i++) ra[i] = rng();
  const rain = mesh(quads(NRN, { iS: [ra, 4] }), new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 iS; varying float vA; varying vec2 vQ; uniform float uTime,uWind; uniform vec2 uWindDir; void main(){ vec3 B=vec3(70.,34.,70.); vec3 v=vec3(uWindDir.x*uWind*14.,-46.-iS.w*10.,uWindDir.y*uWind*14.); vec3 p=iS.xyz*B+v*uTime; p=mod(p-cameraPosition,B)-B*.5+cameraPosition; vec3 a=p-v*.028*position.y; vec4 m=viewMatrix*vec4(a,1.); m.x+=position.x*(.006+.0016*-m.z); vA=smoothstep(1.5,5.,-m.z)*(1.-smoothstep(24.,36.,-m.z)*.6)*step(0.,a.y); vQ=position.xy; gl_Position=projectionMatrix*m; }`,
    fragmentShader: `precision highp float; varying float vA; varying vec2 vQ; ${GLSL_UNI} void main(){ gl_FragColor=vec4(mix(uHor,vec3(1.),.35),vA*.42*(.4+.6*smoothstep(1.,-1.,vQ.y))); ${OUT} }`,
  }), 6); group.add(rain);

  // ---- drifting mist banks
  const NM = 26, ma = new Float32Array(NM * 4); for (let i = 0; i < NM; i++) { ma[i * 4] = rng(); ma[i * 4 + 1] = rng(); ma[i * 4 + 2] = rng(); ma[i * 4 + 3] = rng(); }
  const mist = mesh(quads(NM, { iS: [ma, 4] }), new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 iS; varying vec2 vQ; varying float vA,vS; varying vec3 vW; uniform float uTime; uniform vec2 uWindDir; void main(){ vec2 B=vec2(620.); vec2 c=iS.xy*B+uWindDir*uTime*(1.2+iS.z*2.); c=mod(c-cameraPosition.xz,B)-B*.5+cameraPosition.xz; vec2 d=c-cameraPosition.xz; float L=length(d); vec2 r=vec2(-d.y,d.x)/max(L,1.); float w=38.+iS.z*46.,h=4.+iS.w*6.; vW=vec3(c.x+r.x*position.x*w,(position.y*.5+.42)*h,c.y+r.y*position.x*w); vQ=position.xy; vS=iS.w*7.; vA=smoothstep(35.,90.,L)*(1.-smoothstep(230.,305.,L)); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: `precision highp float; varying vec2 vQ; varying float vA,vS; varying vec3 vW; ${GLSL_UNI} void main(){ vec2 e=1.-vQ*vQ; float n=texture2D(uNoise,vec2(vQ.x*.4+vS,vQ.y*.16+vS*.3)+uTime*.004).b; float a=e.x*smoothstep(1.,.1,abs(vQ.y+.25))*smoothstep(.25,.85,n)*vA*uMist*.5; if(a<.01) discard; gl_FragColor=vec4(airFog(normalize(vW-cameraPosition))*1.06,a); ${OUT} }`,
  }), 5); group.add(mist);

  // ---- underwater: motes, light shafts
  const NMO = 150, mo = new Float32Array(NMO * 4); for (let i = 0; i < mo.length; i++) mo[i] = rng();
  const motes = mesh(quads(NMO, { iS: [mo, 4] }), new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 iS; varying vec2 vQ; varying float vA; uniform float uTime,uVis; void main(){ vec3 B=vec3(26.,14.,26.); vec3 p=iS.xyz*B+vec3(uTime*.12,sin(uTime*.3+iS.w*20.)*.5-uTime*.05,uTime*.07); p=mod(p-cameraPosition,B)-B*.5+cameraPosition; vec4 m=viewMatrix*vec4(p,1.); float s=.012+.022*iS.w; s=max(s,-m.z*.0022); m.xy+=position.xy*s; vQ=position.xy; vA=smoothstep(.8,2.5,-m.z)*(1.-smoothstep(6.,13.,-m.z))*step(p.y,-.1)*(.4+.6*iS.w); gl_Position=projectionMatrix*m; }`,
    fragmentShader: `precision highp float; varying vec2 vQ; varying float vA; ${GLSL_UNI} void main(){ if(abs(vQ.x)+abs(vQ.y)>1.2) discard; gl_FragColor=vec4(mix(uWUp,vec3(1.),.25),vA*.55); ${OUT} }`,
  }), 6); underOnly.push(motes); group.add(motes);
  const NS = 14, sa = new Float32Array(NS * 4); for (let i = 0; i < sa.length; i++) sa[i] = rng();
  const shafts = mesh(quads(NS, { iS: [sa, 4] }), new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 iS; varying vec2 vQ; varying vec3 vP; varying float vA,vD; uniform float uTime,uVis; void main(){ vec2 B=vec2(44.); vec2 c=mod(iS.xy*B-cameraPosition.xz,B)-B*.5+cameraPosition.xz; vec2 d=c-cameraPosition.xz; float L=length(d); vec2 r=vec2(-d.y,d.x)/max(L,1.); float w=(.5+1.5*iS.z), dn=(1.-position.y)*.5, H=20.; w*=1.+dn*.7; vec3 p=vec3(c.x+r.x*position.x*w+dn*H*.38,-.05-dn*H,c.y+r.y*position.x*w+dn*H*.24); vP=p; vQ=vec2(position.x,dn); vD=iS.w; vA=smoothstep(4.,10.,L)*(1.-smoothstep(15.,22.,L))*(.45+.55*sin(uTime*(.35+iS.w*.4)+iS.z*30.)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `precision highp float; varying vec2 vQ; varying vec3 vP; varying float vA,vD; ${GLSL_UNI} void main(){ float e=1.-vQ.x*vQ.x; float a=e*e*pow(1.-vQ.y,1.2)*max(vA,0.)*smoothstep(0.,4.5,vP.y-lakeAt(vP.xz).r)*smoothstep(0.,.06,vQ.y); a*=.65+.35*sin(vQ.x*9.+vD*40.); gl_FragColor=vec4(uWUp*a*.26*uCaus,1.); ${OUT} }`,
  }), 5); underOnly.push(shafts); group.add(shafts);

  // ---- silver shad schools
  const NF = 66, fa = new Float32Array(NF * 4), schools = [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()], ph = [0.4, 2.7, 4.6];
  for (let i = 0; i < NF; i++) { fa[i * 4] = (rng() - 0.5) * 5; fa[i * 4 + 1] = (rng() - 0.5) * 2; fa[i * 4 + 2] = (rng() - 0.5) * 3; fa[i * 4 + 3] = (i % 3) + rng() * 0.9; }
  const sg = new THREE.InstancedBufferGeometry(); // z forward, tiny deep-bodied diamond
  const N = [0, 0, 0.2], T = [0, 0.085, 0.03], Bm = [0, -0.095, 0.03], S = [0.035, 0, 0.03], P = [-0.035, 0, 0.03], K = [0, 0, -0.16], F1 = [0, 0.075, -0.25], F2 = [0, -0.075, -0.25];
  sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([N, T, S, N, S, Bm, S, T, K, Bm, S, K, T, N, P, P, N, Bm, T, P, K, P, Bm, K, K, F1, F2].flat()), 3)); sg.setAttribute('iF', new THREE.InstancedBufferAttribute(fa, 4)); sg.instanceCount = NF;
  const shad = mesh(sg, new THREE.ShaderMaterial({
    uniforms: { ...U, uS: { value: schools } }, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 iF; uniform vec4 uS[3]; uniform float uTime; varying vec3 vW; varying float vY,vF; void main(){ int k=int(iF.w); float f=fract(iF.w); vec4 s=k==0?uS[0]:k==1?uS[1]:uS[2]; vec3 q=position; q.x+=sin(uTime*13.+f*20.+q.z*9.)*.05*smoothstep(.1,-.25,q.z); q*=(.8+f*.5)*smoothstep(3.,7.,distance(s.xyz+iF.xyz,cameraPosition)); vec3 o=iF.xyz+vec3(sin(uTime*.9+f*30.)*.4,sin(uTime*.7+f*17.)*.25,cos(uTime*.8+f*11.)*.4); float h=s.w+sin(uTime*.6+f*9.)*.18; float c=cos(h),n=sin(h); q+=o; vec3 p=vec3(q.x*c+q.z*n,q.y,-q.x*n+q.z*c)+s.xyz; vW=p; vY=position.y; vF=f+uTime*.45; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `precision highp float; varying vec3 vW; varying float vY,vF; ${GLSL_UNI} void main(){ vec3 c=mix(vec3(.62,.70,.72),vec3(.12,.24,.27),step(.03,vY)); c=mix(c,vec3(1.),step(vY,-.02)*.6); c+=step(.86,fract(vF))*step(vY,.03)*.7; c*=mix(uWTint,uWAbs,clamp(-vW.y/30.,0.,.6))*uLight; vec3 d=vW-cameraPosition; float l=length(d); gl_FragColor=vec4(mix(c,waterFog(d/l),smoothstep(uVis*.3,uVis*2.,l)),1.); ${OUT} }`,
  }), 0); underOnly.push(shad); group.add(shad);

  let jumpT = 4; const fwd = new THREE.Vector3();
  return {
    group, rings, splash, ripple, aboveOnly, underOnly, rain, mist, motes, drops,
    low(v) { rain.geometry.instanceCount = v ? 260 : NRN; mist.geometry.instanceCount = v ? 14 : NM; motes.geometry.instanceCount = v ? 80 : NMO; shafts.geometry.instanceCount = v ? 7 : NS; },
    setTime(t) { now = t; },
    update(dt, { camera, underwater, focus, boat }) {
      wakeUpdate(dt, boat);
      if (underwater) for (let i = 0; i < 3; i++) { ph[i] += dt * (0.07 + i * 0.018); const r = 9 + i * 5, a = ph[i], x = focus.x + Math.sin(a) * r, z = focus.z + Math.cos(a) * r, d = depthAt(x, z); schools[i].set(x, -Math.max(0.9, Math.min(d - 0.8, d * (0.3 + 0.16 * i))), z, a + 1.5708); if (d < 2.2) schools[i].y = 50; }
      else if ((jumpT -= dt) < 0) { // a panicked shad ball skips across the surface somewhere in view
        jumpT = 3.5 + rng() * 7; camera.getWorldDirection(fwd); const D = 45 + rng() * 90, a = Math.atan2(fwd.x, fwd.z) + (rng() - 0.5) * 0.9, x = camera.position.x + Math.sin(a) * D, z = camera.position.z + Math.cos(a) * D;
        if (depthAt(x, z) > 1.5) { const h = rng() * 6.28; for (let i = 0; i < 9; i++) { const X = x + (rng() - 0.5) * 7, Z = z + (rng() - 0.5) * 7; drop(X, 0, Z, Math.sin(h) * 5, 6 + rng() * 5, Math.cos(h) * 5, 0.16, 32, 1); if (i < 4) ripple(X, Z, 0.5); } }
      }
      if (dirty) { dropG.attributes.iP.needsUpdate = dropG.attributes.iV.needsUpdate = dropG.attributes.iC.needsUpdate = true; dirty = false; }
    },
  };
}
