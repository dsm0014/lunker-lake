// Sky dome and the lake surface, seen from both sides.
import * as THREE from 'three';
import { GLSL_UNI, GLSL_SKY } from './shared.js';
import { AREA } from './terrain.js';

const FULL_V = /* glsl */`varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }`;

export function buildSky(U) {
  const mat = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false, vertexShader: FULL_V,
    fragmentShader: /* glsl */`precision highp float; varying vec3 vD; uniform vec3 uTreeCol; ${GLSL_UNI} ${GLSL_SKY}
      float ridge(float az,float f,float s){ return textureLod(uNoise,vec2(az*f,s),0.).b; }
      void main(){ vec3 d=normalize(vD), c;
        if(uUnder>.5){ c=waterFog(d); }
        else {
          c=skyClouds(d,skyGrad(d));
          float s=dot(d,uSunDir); // big flat cartridge sun
          vec3 sc=mix(uSunCol,vec3(1.),.55);
          c=mix(c,sc,uSunVis*(smoothstep(.99835,.9985,s)+.4*smoothstep(.9963,.9966,s)));
          float az=atan(d.x,d.z)/6.28318, y=d.y; // three folded ridgelines, haze stacked between them
          float r1=.052+.050*ridge(az,2.,.13)+.006*ridge(az,31.,.7), r2=.030+.040*ridge(az,3.,.45)+.009*ridge(az,47.,.2), r3=.012+.030*ridge(az,5.,.81)+.012*ridge(az,71.,.5);
          vec3 fogc=airFog(d); vec3 far=mix(fogc,uZen,.42), mid=mix(uTreeCol,fogc,.62), nr=mix(uTreeCol,fogc,.34);
          c=mix(c,mix(far,fogc,smoothstep(.06,.0,y)*.6),step(y,r1)); c=mix(c,mix(mid,fogc,smoothstep(.04,.0,y)*.55),step(y,r2)); c=mix(c,mix(nr,fogc,smoothstep(.025,-.01,y)*.6),step(y,r3));
        }
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), mat); m.frustumCulled = false; m.renderOrder = -1000; m.matrixAutoUpdate = false;
  return m;
}

const WV = /* glsl */`varying vec3 vW; void main(){ vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;

export function buildWater(U) {
  const geo = new THREE.PlaneGeometry(AREA.x1 - AREA.x0, AREA.z1 - AREA.z0, 12, 10); geo.rotateX(-Math.PI / 2);
  const above = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: true, fog: false, vertexShader: WV,
    fragmentShader: /* glsl */`precision highp float; varying vec3 vW; uniform vec3 uBody,uShal,uTreeCol,uClay; uniform vec4 uBoat; uniform float uSteps; uniform vec2 uFogRange; ${GLSL_UNI} ${GLSL_SKY}
      vec4 rip(vec2 p,float s){ vec2 w=uWindDir*uTime; return texture2D(uNoise,(p+w*1.5)*s,-1.)*.6+texture2D(uNoise,(p.yx*1.13-w.yx*.9)*s*1.63,-1.).grba*.4; }
      float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      void main(){
        vec3 V=vW-cameraPosition; float dist=length(V); V/=dist; vec2 p=vW.xz; vec4 L=lakeAt(p); float depth=max(-L.r,0.), sd=L.g;
        float lod=log2(max(dist,14.)/14.)*.8, l0=floor(lod); // ripples keep a chunky on-screen size at any distance
        float s0=.082*exp2(-l0); vec4 rp=mix(rip(p,s0),rip(p,s0*.5),smoothstep(.2,.8,lod-l0));
        vec2 g=(rp.rg-.5)*2.; float gust=texture2D(uNoise,p*.0031+uWindDir*uTime*.006).b;
        float amp=(.045+.30*uWind)*mix(.55,1.35,gust)*mix(1.,.62,smoothstep(60.,500.,dist));
        if(uRain>.0 && dist<130.){ for(int k=0;k<2;k++){ vec2 q=p*(k==0?.55:.83)+float(k)*7.3; float t=uTime*1.7+hash(floor(q))*6.; vec2 o=vec2(hash(floor(q)+floor(t)),hash(floor(q)+floor(t)+9.))*.5+.25; vec2 r=fract(q)-o; float R=length(r), a=fract(t);
            float ring=smoothstep(.09,.0,abs(R-a*.42))*(1.-a); g+=normalize(r+1e-4)*ring*3.2*(1.-smoothstep(60.,130.,dist)); } }
        vec3 n=normalize(vec3(-g.x*amp,1.,-g.y*amp)); vec3 R=reflect(V,n); R.y=abs(R.y)+.012; R=normalize(R);
        // --- reflection: banded sky, then march to the bank and mirror the treeline
        vec3 refl=skyClouds(R,skyGrad(R));
        vec2 dir=normalize(V.xz+n.xz*.25); float slope=max(R.y,.004)/max(length(R.xz),.05); float t=max(sd,3.);
        if(slope*sd<95.){ float ok=0.; for(int i=0;i<9;i++){ if(float(i)>uSteps) break; float s=lakeAt(p+dir*t).g; if(s<1.5){ ok=1.; break; } t+=max(s,7.); }
          float best=-99., tb=t, by=0.; for(int j=0;j<4;j++){ float tt=t+2.+float(j*j)*7.+float(j)*4.; vec4 q=lakeAt(p+dir*tt); float hd=(q.b-slope*tt); if(q.g<0.&&hd>best){ best=hd; tb=tt; by=slope*tt; } }
          if(ok<.5&&best<0.){ best=44.-slope*t; tb=t; by=slope*t; }
          if(best>0.){ vec2 hp=p+dir*tb; float nn=texture2D(uNoise,hp*.02+vec2(0.,by*.03)).b; vec3 tc=uTreeCol*(.55+.75*floor(nn*4.)/4.); float bank=1.5+3.5*texture2D(uNoise,hp*.006).b; tc=mix(tc,uClay,step(by,bank)*.85);
            vec3 fd=normalize(vec3(dir.x,slope,dir.y)); float ff=smoothstep(uFogRange.x,uFogRange.y,tb+dist)*.92; float mm=uMist*exp(-by*.075)*smoothstep(40.,420.,tb+dist)*.8; tc=mix(tc,airFog(fd),clamp(ff+mm*(1.-ff),0.,.96));
            refl=mix(refl,tc,smoothstep(0.,2.5,best)*.92); } }
        // --- body
        float cosv=max(dot(-V,n),0.); float fr=mix(.10,.93,pow(1.-cosv,3.2));
        float shal=exp(-depth/(uVis*.16)); vec3 body=mix(uBody,uShal,shal*.85);
        float band=rp.b; body*=.80+.34*step(.45,band)+.26*step(.66,band);
        body*=1.-.55*L.a;
        vec2 bd=p-uBoat.xy; vec2 bl=vec2(bd.x*uBoat.w-bd.y*uBoat.z,bd.x*uBoat.z+bd.y*uBoat.w); float bs=1.-smoothstep(.55,1.35,length(bl/vec2(5.2,11.5))+g.x*.12);
        fr*=1.-.55*bs; body*=1.-.6*bs;
        vec3 c=mix(body,refl,fr);
        // flat light dashes riding the ripple crests: the 16-bit water look
        float dash=smoothstep(.70,.74,rp.b+gust*.10-.02)*(.35+.5*uWind+.2*uRain); c=mix(c,mix(uHor,uMid,.35),dash*mix(.22,.38,smoothstep(20.,70.,dist))*(1.-bs));
        // --- glitter path
        vec3 H=normalize(uSunDir-V); float sp=pow(max(dot(normalize(vec3(-g.x*(amp+.10),1.,-g.y*(amp+.10))),H),0.),240.); float sp2=pow(max(dot(normalize(vec3(-g.x*(amp+.22),1.,-g.y*(amp+.22))),H),0.),900.);
        c+=uSunCol*uSunVis*(smoothstep(.30,.42,sp)*.75+smoothstep(.2,.3,sp2)*1.1);
        // --- shoreline: wet lap line and broken foam
        float lap=sd+1.1*sin(uTime*.9+p.x*.09+p.y*.07)+(rp.b-.5)*3.; float foam=smoothstep(1.9,1.4,lap)*smoothstep(.32,.5,rp.b+.12*uWind); foam+=smoothstep(.6,.0,abs(lap-4.6))*step(.6,rp.b)*(.25+.6*uWind);
        c=mix(c,mix(vec3(.95,.96,.92),uHor,.35)*(.75+.25*uLight),clamp(foam,0.,1.)*.75);
        float a=mix(.42,.985,1.-exp(-depth/(uVis*.17))); a=max(a,fr*.9); a=max(a,clamp(foam,0.,1.)*.9); a=max(a,smoothstep(120.,400.,dist)*.97);
        float f=smoothstep(uFogRange.x,uFogRange.y,dist)*.9, m=uMist*smoothstep(40.,420.,dist)*.55; c=mix(c,airFog(vec3(V.x,0.,V.z)),clamp(f+m*(1.-f),0.,.95));
        gl_FragColor=vec4(c,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const below = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, fog: false, vertexShader: WV,
    fragmentShader: /* glsl */`precision highp float; varying vec3 vW; uniform vec4 uBoat; ${GLSL_UNI}
      void main(){
        vec3 V=vW-cameraPosition; float dist=length(V); V/=dist; vec2 p=vW.xz; vec4 L=lakeAt(p); vec2 w=uWindDir*uTime;
        vec4 a=texture2D(uNoise,(p+w*1.4)*.045), b=texture2D(uNoise,(p.yx*1.3-w*.9)*.09); vec2 g=(a.rg*.6+b.gr*.4-.5)*2.;
        float amp=.16+.3*uWind; vec3 n=normalize(vec3(g.x*amp,1.,g.y*amp)); float cv=dot(V,n);
        float win=smoothstep(.56,.68,cv); // Snell's window
        vec3 sky=mix(uWUp,vec3(1.)*uLight,.42+.3*step(.5,a.b)); vec3 Rr=normalize(vec3(V.x*1.33+g.x*.5,.55,V.z*1.33+g.y*.5)); sky+=uSunCol*uSunVis*pow(max(dot(Rr,normalize(uSunDir+vec3(0.,.25,0.))),0.),24.)*1.3;
        float net=smoothstep(.14,.6,caustic(p*.06,uTime)); float shim=smoothstep(.56,.62,a.b*.5+b.b*.5+g.x*.12);
        vec3 tir=mix(uWMid,uWUp,.34+.36*shim); tir=mix(tir,uWUp*1.18,net*.8*(.4+.6*uCaus)); 
        vec3 c=mix(tir,sky,win); c*=1.-.62*L.a;
        vec2 bd=p-uBoat.xy; vec2 bl=vec2(bd.x*uBoat.w-bd.y*uBoat.z,bd.x*uBoat.z+bd.y*uBoat.w); c*=1.-.6*(1.-smoothstep(.8,1.15,length(bl/vec2(4.2,10.5))));
        c=mix(c,waterFog(V),smoothstep(uVis*.35,uVis*2.3,dist)*.92);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, above); mesh.renderOrder = -10; mesh.matrixAutoUpdate = false;
  return { mesh, above, below };
}
