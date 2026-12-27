// Shared uniforms, palettes and the material patch that gives everything the same air and water.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/rng.js';
import { LAKE } from '../sim/lake.js';

const C = (h) => new THREE.Color(h), u = (value) => ({ value });

// hour keys: zenith, mid sky, horizon, sun, fog, fog toward the sun, ambient sky, ambient ground, cloud lit, cloud shade, [sun power, ambient power, mist, fogNear, fogFar]
const KEYS = [
  [5.6, '#1f2a74', '#8a3f94', '#ff8340', '#ffa850', '#7c5c94', '#ff8c4a', '#8078d0', '#4a3438', '#ff8a70', '#5a3a88', [1.7, 1.5, 0.9, 30, 1500]],
  [6.6, '#2a48b0', '#e0709a', '#ffb648', '#ffbe62', '#a88cb0', '#ffb45c', '#9aa0e4', '#644638', '#ffb890', '#8a5aa4', [2.9, 1.55, 0.8, 50, 1900]],
  [7.8, '#2f74d4', '#a8b8d8', '#ffd884', '#ffd488', '#c4bcc0', '#ffdc90', '#acc0ee', '#786046', '#ffeac4', '#b48cb0', [3.5, 1.6, 0.4, 80, 2000]],
  [9.2, '#2f86dc', '#86c6ee', '#ffe9ac', '#ffe8b0', '#d8dcc0', '#fff0bc', '#b8dcf4', '#8a7850', '#fff8e0', '#a6b4d0', [3.8, 1.7, 0.12, 110, 1900]],
  [12, '#1464d8', '#46a4f4', '#bdeaff', '#fff8e0', '#a8d8ee', '#d4eef4', '#b4e0ff', '#84845a', '#ffffff', '#9cbce4', [4.2, 1.75, 0, 160, 2300]],
  [15.5, '#2068d0', '#62aef0', '#ffe8bc', '#fff0c8', '#c6dcdc', '#fff0c4', '#bcdcf4', '#8c7c54', '#fffaec', '#a4b4d8', [3.9, 1.7, 0, 140, 2200]],
  [19, '#2c3a80', '#c86a80', '#ff9850', '#ffa050', '#c08080', '#ffa060', '#9a8ac8', '#6a4838', '#ffa07a', '#70508c', [2.0, 1.7, 0.2, 60, 1500]],
].map((k) => k.map((v) => (typeof v === 'string' ? C(v) : v)));
const GREY = ['#66789a', '#93a5b8', '#ced6cf', '#ffffff', '#a9b8bd', '#c2ccc8', '#b8c8d8', '#747a5e', '#c3ccd4', '#7888a0'].map(C);
const RAIN = ['#465a76', '#70869a', '#a2b2b4', '#e8f0ff', '#8296a0', '#96a8ac', '#a4b8cc', '#626a58', '#93a2b0', '#566880'].map(C);

// [toward surface, across, toward bottom, light tint, absorption at depth, above-water body, above-water shallow]
const WATER = {
  clear: ['#b4fff0', '#37b4b4', '#12607a', '#d8fff4', '#66c8d8', '#0f5a78', '#3aa892'],
  stain: ['#d8f4a4', '#76a458', '#365c38', '#ecffd4', '#90c47c', '#2c5a3c', '#86924a'],
  dark: ['#ffd488', '#a8662a', '#4a2a18', '#fff0c4', '#dc9a50', '#4a3420', '#94602c'],
};
for (const k in WATER) WATER[k] = WATER[k].map(C);

export function createShared(conditions, noise, lake) {
  const U = {
    uTime: u(0), uNoise: u(noise), uLake: u(lake.texture), uLakeBox: u(lake.box), uUnder: u(0), uWind: u(0.4), uWindDir: u(new THREE.Vector2(1, 0)),
    uZen: u(C(0)), uMid: u(C(0)), uHor: u(C(0)), uSunCol: u(C(0)), uSunFog: u(C(0)), uAir: u(C(0)), uCloudLit: u(C(0)), uCloudShade: u(C(0)), uCloud: u(0), uRain: u(0), uSunVis: u(1), uSunDir: u(new THREE.Vector3(0, 1, 0)),
    uMist: u(0), uWUp: u(C(0)), uWMid: u(C(0)), uWDn: u(C(0)), uWTint: u(C(0)), uWAbs: u(C(0)), uBody: u(C(0)), uShal: u(C(0)), uCaus: u(1), uVis: u(20), uTreeCol: u(C(0)), uClay: u(C(0)), uSteps: u(8),
    uBoat: u(new THREE.Vector4(0, 0, 0, 1)), uLight: u(1), uFogRange: u(new THREE.Vector2(100, 2000)),
  };
  const slots = [U.uZen, U.uMid, U.uHor, U.uSunCol, U.uAir, U.uSunFog, null, null, U.uCloudLit, U.uCloudShade];
  const amb = C(0), ambG = C(0), tmp = C(0), look = LAKE.look, tree = C(look.tree), treeDim = C(look.treeDim), clay = C(look.clay);
  const waters = { ...WATER }; for (const k in look.water) waters[k] = look.water[k].map(C);
  const state = { U, amb, ambG, sunPow: 3, ambPow: 1.5, near: 100, far: 2000, waterVis: 20, waterLight: 1 };

  state.refresh = () => {
    const h = conditions.hour, sky = conditions.sky, light = conditions.light;
    let i = 0; while (i < KEYS.length - 2 && h > KEYS[i + 1][0]) i++;
    const a = KEYS[i], b = KEYS[i + 1], t = clamp((h - a[0]) / (b[0] - a[0]), 0, 1);
    const grey = smoothstep(0.55, 0.95, sky.cloud) * lerp(0.72, 0.92, smoothstep(6, 9, h));
    for (let k = 0; k < 10; k++) {
      const dst = slots[k] ? slots[k].value : k === 6 ? amb : ambG;
      dst.copy(a[k + 1]).lerp(b[k + 1], t).lerp(tmp.copy(GREY[k]).lerp(RAIN[k], sky.rain), grey);
    }
    const P = a[11], Q = b[11], L = (n) => lerp(P[n], Q[n], t);
    state.sunPow = L(0) * lerp(1, 0.22, grey); state.ambPow = L(1) * lerp(1, 1.25, grey);
    U.uMist.value = Math.max(L(2) * lerp(1, 0.6, grey), sky.rain * 0.35);
    state.near = lerp(L(3), 40, sky.rain); state.far = lerp(L(4), 1150, sky.rain);
    U.uFogRange.value.set(state.near, state.far);
    U.uCloud.value = sky.cloud; U.uRain.value = sky.rain; U.uSunVis.value = 1 - grey;
    // Early-summer Alabama sun: up in the north-east, swings south, high at noon.
    const f = clamp((h - 5.7) / 13.4, -0.02, 1), el = Math.sin(f * Math.PI) * 1.2 + 0.035, az = lerp(0.86, 5.4, f);
    U.uSunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
    // Water
    const W = waters[conditions.clarity], wl = lerp(0.74, 1.05, smoothstep(0.05, 0.75, light)); state.waterLight = wl; U.uLight.value = wl;
    const dawn = (1 - smoothstep(6.2, 9, h)) * (1 - grey) * 0.3;
    U.uWUp.value.copy(W[0]).lerp(U.uHor.value, dawn).multiplyScalar(wl * 1.05); U.uWMid.value.copy(W[1]).lerp(U.uHor.value, dawn * 0.35).multiplyScalar(wl * 0.95); U.uWDn.value.copy(W[2]).multiplyScalar(wl);
    U.uWTint.value.copy(W[3]); U.uWAbs.value.copy(W[4]);
    U.uBody.value.copy(W[5]).lerp(U.uZen.value, 0.18).multiplyScalar(lerp(0.75, 1.1, wl)); U.uShal.value.copy(W[6]).multiplyScalar(lerp(0.7, 1.05, wl));
    U.uCaus.value = lerp(0.6, 1, 1 - grey) * lerp(0.75, 1, smoothstep(0.05, 0.6, light));
    state.waterVis = Math.max(conditions.visibility, 15); U.uVis.value = state.waterVis;
    U.uTreeCol.value.copy(tree).lerp(treeDim, grey).multiplyScalar(lerp(0.75, 1.25, smoothstep(6, 9, h)));
    U.uClay.value.copy(clay).multiplyScalar(lerp(0.7, 1.0, smoothstep(6, 9, h)));
    U.uWind.value = clamp(conditions.wind / 16, 0, 1.2); U.uWindDir.value.set(Math.sin(conditions.windDir), Math.cos(conditions.windDir));
  };
  return state;
}

export const GLSL_UNI = /* glsl */`
uniform float uTime,uUnder,uWind,uCloud,uRain,uSunVis,uMist,uCaus,uVis,uLight; uniform sampler2D uNoise,uLake; uniform vec4 uLakeBox; uniform vec2 uWindDir;
uniform vec3 uZen,uMid,uHor,uSunCol,uSunFog,uAir,uCloudLit,uCloudShade,uSunDir,uWUp,uWMid,uWDn,uWTint,uWAbs;
vec4 lakeAt(vec2 p){ return texture2D(uLake,(p-uLakeBox.xy)*uLakeBox.zw); }
vec3 waterFog(vec3 d){ vec3 c=mix(uWMid,uWUp,smoothstep(.02,.95,d.y)); return mix(c,uWDn,smoothstep(.0,.75,-d.y)); }
vec3 airFog(vec3 d){ return mix(uAir,uSunFog,pow(max(dot(d,uSunDir),0.),3.)*.85); }
float caustic(vec2 p,float t){ return min(texture2D(uNoise,p+vec2(t*.031,t*.017)).a,texture2D(uNoise,p*1.21+vec2(-t*.023,t*.027)+.37).a); }
`;
export const GLSL_SKY = /* glsl */`
vec3 skyGrad(vec3 d){ float y=max(d.y,0.); y=mix(y,(floor(y*20.)+.5)/20.,.5);
  vec3 c=mix(uHor,uMid,smoothstep(.0,.2,y)); c=mix(c,uZen,smoothstep(.13,.52,y));
  float s=max(dot(d,uSunDir),0.); return c+uSunCol*(pow(s,5.)*.16+pow(s,40.)*.32)*uSunVis; }
vec3 skyClouds(vec3 d,vec3 c){ float y=max(d.y,0.); vec2 uv=d.xz/(y+.13)*1.35; vec2 w=uWindDir*uTime*.0012;
  float n=texture2D(uNoise,uv*vec2(.085,.12)+w).b*.68+texture2D(uNoise,uv*.31+w*1.7).b*.32;
  float n2=texture2D(uNoise,(uv+uSunDir.xz*.22)*vec2(.085,.12)+w).b*.68+texture2D(uNoise,(uv+uSunDir.xz*.12)*.31+w*1.7).b*.32;
  float th=mix(.74,.2,uCloud), a=smoothstep(th,th+.03,n)*smoothstep(.015,.09,y);
  float lit=clamp((n-n2)*3.2+.55-(n-th)*.9,0.,1.); lit=floor(lit*3.+.5)/3.;
  c=mix(c,mix(uCloudShade,uCloudLit,lit),a*.93);
  float az=atan(d.x,d.z); // long bars low on the horizon
  float b=textureLod(uNoise,vec2(az*.47746+uTime*.0004,y*5.2+.2),0.).b; b=smoothstep(.62,.66,b)*smoothstep(.03,.06,y)*(1.-smoothstep(.2,.32,y));
  return mix(c,mix(uCloudShade,uCloudLit,step(.5,fract(y*13.))),b*(.75-.4*uCloud)); }
`;

/** Patch a lit three material: shared fog in air and water, caustics, absorption, optional sway / ground grain. */
export function patchMaterial(mat, U, { sway = 0, swayTop = 1, ground = false, flake = false, plant = false } = {}) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vWP; varying float vNy; ${flake ? 'varying vec3 vLP;' : ''} uniform float uTime,uWind,uUnder;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      ${flake ? 'vLP=position;' : ''}
      ${sway ? `{ vec2 ph=vec2(0.); float ss=1.;
        #ifdef USE_INSTANCING
          ph=instanceMatrix[3].xz; ss=length(instanceMatrix[1].xyz);
        #endif
        float k=clamp(position.y/${swayTop.toFixed(2)},0.,1.4); k*=k; float g=${sway.toFixed(3)}*mix(.35+uWind,1.,uUnder);
        transformed.x+=k*g*sin(uTime*1.3+ph.x*.31+ph.y*.17+position.y*.8); transformed.z+=k*g*.8*sin(uTime*1.07+ph.y*.29+position.y*.6); }` : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 wp=vec4(transformed,1.); vec3 wn=objectNormal;
      #ifdef USE_INSTANCING
        wp=instanceMatrix*wp; wn=mat3(instanceMatrix)*wn;
      #endif
      vWP=(modelMatrix*wp).xyz; vNy=normalize(mat3(modelMatrix)*wn).y; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP; varying float vNy; ${flake ? 'varying vec3 vLP;' : ''} ${GLSL_UNI}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      ${ground ? `{ float a=texture2D(uNoise,vWP.xz*.021).b, b=texture2D(uNoise,vWP.xz*.11).b, c=texture2D(uNoise,vWP.zx*.43).b;
        float near=1.-smoothstep(25.,120.,distance(vWP,cameraPosition));
        float q=a*.35+b*.4+c*.25*near+.125*(1.-near); q=floor(q*6.)/6.; diffuseColor.rgb*=.72+.62*q;
        if(vWP.y>0.) diffuseColor.rgb*=mix(.58,1.,smoothstep(.05,.45,vWP.y)); }` : ''}`)
      .replace('#include <opaque_fragment>', `
      ${flake ? `{ vec3 c=floor(vLP*17.); float h=fract(sin(dot(c,vec3(12.9,78.2,37.7)))*43758.5); vec3 vv=normalize(vWP-cameraPosition);
        float tw=fract(h*7.+dot(vv,vec3(3.1,5.3,2.7))*2.2+h*uTime*.02); float sp=step(.84,h)*smoothstep(.62,1.,tw);
        outgoingLight=outgoingLight*(.86+.3*h)+(diffuseColor.rgb*2.2+.22)*sp*(.35+.65*uSunVis);
        float fr=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),3.); outgoingLight+=mix(uMid,uHor,.5)*fr*.4; }` : ''}
      if(uUnder>.5){ float dp=max(-vWP.y,0.); vec4 lk=lakeAt(vWP.xz); float up=${plant ? '.75' : 'smoothstep(-.25,.7,vNy)'};
        vec2 cp=(vWP.xz+vWP.y*vec2(.35,.22))*.075; float ca=caustic(cp,uTime); ca=smoothstep(.1,.62,ca);
        outgoingLight*=mix(uWTint,uWAbs,clamp(dp/26.,0.,.8))*(1.-.38*lk.a);
        outgoingLight*=1.+ca*up*1.6*uCaus*exp(-dp*.045)*(1.-.9*lk.a);
        outgoingLight+=diffuseColor.rgb*uWUp*.12; }
      #include <opaque_fragment>
      { vec3 vd=vWP-cameraPosition; float dl=length(vd); vd/=dl;
        if(uUnder>.5) gl_FragColor.rgb=mix(gl_FragColor.rgb,waterFog(vd),smoothstep(fogNear,fogFar,dl));
        else { float f=smoothstep(fogNear,fogFar,dl)*.92; float m=uMist*exp(-max(vWP.y,0.)*.075)*smoothstep(40.,420.,dl)*.8; gl_FragColor.rgb=mix(gl_FragColor.rgb,airFog(vd),clamp(f+m*(1.-f),0.,.96)); } }`)
      .replace('#include <fog_fragment>', '');
  };
  mat.customProgramCacheKey = () => `w${sway}|${swayTop}|${ground}|${flake}|${plant}`;
  return mat;
}
