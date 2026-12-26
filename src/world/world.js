// createWorld({ scene, conditions }) -> see docs/ARCHITECTURE.md
import * as THREE from 'three';
import { SPAWN } from '../sim/lake.js';
import { makeNoiseTexture } from './util.js';
import { createShared, patchMaterial } from './shared.js';
import { bakeLake, buildTerrain } from './terrain.js';
import { buildSky, buildWater } from './water.js';
import { placeTrees, buildFlora } from './flora.js';
import { buildStructures } from './structures.js';
import { buildLife } from './life.js';
import { buildFx } from './fx.js';
import { buildBoat } from './boat.js';

export function createWorld({ scene, conditions }) {
  const group = new THREE.Group(); group.name = 'world'; scene.add(group);
  const trees = placeTrees(), lake = bakeLake([...trees.pine, ...trees.pineFar, ...trees.oak, ...trees.cypress]), S = createShared(conditions, makeNoiseTexture(), lake), U = S.U;
  const hemi = new THREE.HemisphereLight(0xffffff, 0x808080, 1), sun = new THREE.DirectionalLight(0xffffff, 3); group.add(hemi, sun, sun.target);
  const fog = new THREE.Fog(0xffffff, 100, 2000); scene.fog = fog;

  const sky = buildSky(U); group.add(sky);
  buildTerrain(patchMaterial(new THREE.MeshLambertMaterial({ vertexColors: true }), U, { ground: true }), group);
  const flora = buildFlora(U, trees, group), structs = buildStructures(U, group), life = buildLife(U, structs.perches, group), water = buildWater(U); group.add(water.mesh);
  const fx = buildFx(U); group.add(fx.group);
  const boat = buildBoat(U); group.add(boat.object); boat.setState(SPAWN.x, SPAWN.z, SPAWN.heading, 0, 0, 0);

  let under = null, hour = -1, kSky = null, kCl = '', kW = -1, clock = 0; const camP = new THREE.Vector3(), foc = { x: 0, z: 0 }, args = { camera: null, underwater: false, focus: foc, boat: boat.state };
  const relight = () => {
    if (under) {
      const w = S.waterLight; hemi.color.copy(U.uWUp.value).lerp(sun.color.setRGB(1, 1, 1), 0.45); hemi.groundColor.copy(U.uWMid.value).lerp(sun.color, 0.25); hemi.intensity = 2.25 * w; sun.color.copy(U.uWTint.value); sun.intensity = 1.9 * w; sun.position.set(0.35, 1, 0.24);
      fog.color.copy(U.uWMid.value); fog.near = S.waterVis * 0.4; fog.far = S.waterVis * 2.25;
    } else { hemi.color.copy(S.amb); hemi.groundColor.copy(S.ambG); hemi.intensity = S.ambPow; sun.color.copy(U.uSunCol.value); sun.intensity = S.sunPow; const d = U.uSunDir.value; sun.position.set(d.x, Math.max(d.y, 0.3), d.z); fog.color.copy(U.uAir.value); fog.near = S.near; fog.far = S.far; }
    U.uUnder.value = under ? 1 : 0;
  };
  const setHour = (h) => { if (typeof h === 'number') conditions.hour = h; hour = conditions.hour; kSky = conditions.sky; kCl = conditions.clarity; kW = conditions.wind; S.refresh(); relight(); };
  const setUnder = (v) => {
    under = v; water.mesh.material = v ? water.below : water.above; for (const o of flora.list) o.visible = !v; for (const o of life.meshes) o.visible = !v;
    for (const o of fx.aboveOnly) o.visible = !v; for (const o of fx.underOnly) o.visible = v; relight();
  };
  setHour(); setUnder(false);

  return {
    group, boat, setHour,
    splash: fx.splash, ripple: fx.ripple,
    update(dt, { camera, underwater = false, focus = null, time }) {
      clock = time ?? clock + dt; U.uTime.value = clock; fx.setTime(clock);
      if (Math.abs(conditions.hour - hour) > 0.004 || kSky !== conditions.sky || kCl !== conditions.clarity || kW !== conditions.wind) setHour();
      if (underwater !== under) setUnder(underwater);
      camera.getWorldPosition(camP); foc.x = focus ? focus.x : camP.x; foc.z = focus ? focus.z : camP.z;
      boat.update(dt, clock, U.uWind.value); U.uBoat.value.set(boat.state.x, boat.state.z, Math.sin(boat.state.h), Math.cos(boat.state.h));
      structs.update(camP, underwater, foc); if (!underwater) life.update(clock, foc);
      fx.rain.visible = !underwater && conditions.sky.rain > 0; fx.mist.visible = !underwater && U.uMist.value > 0.04;
      args.camera = camera; args.underwater = underwater; fx.update(dt, args);
    },
    /** 'low' halves the forest, shortens the reflection march and thins particles */
    quality(level) { const low = level === 'low'; U.uSteps.value = low ? 4 : 8; for (const m of flora.list) m.count = low ? Math.ceil(m.userData.full * 0.6) : m.userData.full; fx.low(low); },
    // extras
    /** compile every above/below shader up front so the first plunge does not hitch */
    warm(renderer, camera) { const m = water.mesh.material; for (const w of [water.below, water.above]) { water.mesh.material = w; renderer.compile(scene, camera); } water.mesh.material = m; },
    anchors: { stage: structs.stage, spawn: SPAWN }, patchMaterial: (m, o) => patchMaterial(m, U, o), uniforms: U, sunDir: U.uSunDir.value,
  };
}
