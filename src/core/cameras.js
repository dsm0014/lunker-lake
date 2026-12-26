import * as THREE from 'three';
import { groundY, shoreDist } from '../sim/lake.js';
import { clamp } from './rng.js';
const V = () => new THREE.Vector3();
/** Spring camera with named shots. Each shot writes a wanted eye + target; the rig eases or cuts. */
export function createCameraRig(camera) {
  const eye = V(), tgt = V(), wantE = V(), wantT = V(); let shake = 0, fov = 55, wantFov = 55, side = 1, t = 0;
  const rig = {
    shot: '', shakeOn: true,
    cut() { eye.copy(wantE); tgt.copy(wantT); fov = wantFov; },
    kick(a) { shake = Math.max(shake, a); },
    pickSide(l, b) { // stand on whichever side of the line has more water
      const dx = b.x - l.x, dz = b.z - l.z, n = Math.hypot(dx, dz) || 1, px = -dz / n, pz = dx / n;
      side = shoreDist(l.x + px * 14, l.z + pz * 14) >= shoreDist(l.x - px * 14, l.z - pz * 14) ? 1 : -1;
    },
    title(time) { const a = time * 0.05 + 2.2; wantE.set(-40 + Math.sin(a) * 150, 20 + Math.sin(time * 0.2) * 3, 120 + Math.cos(a) * 95); wantT.set(20, 7, 20); wantFov = 52; },
    drive(b) {
      const s = Math.sin(b.heading), c = Math.cos(b.heading), k = clamp(b.speed / 58, 0, 1), d = 27 + 7 * k;
      wantE.set(b.x - s * d, 12.5 - 1.5 * k, b.z - c * d); wantT.set(b.x + s * 24, 2.5, b.z + c * 24); wantFov = 54 + 14 * k;
      wantE.y = Math.max(wantE.y, groundY(wantE.x, wantE.z) + 5);
    },
    aim(p, heading) {
      const s = Math.sin(heading), c = Math.cos(heading), rx = -c, rz = s; // screen-right when looking along heading
      wantE.set(p.x - s * 8.5 + rx * 3.2, p.y + 7.6, p.z - c * 8.5 + rz * 3.2); wantT.set(p.x + s * 40, 0, p.z + c * 40); wantFov = 58;
    },
    flight(l, b) { const dx = l.x - b.x, dz = l.z - b.z, n = Math.hypot(dx, dz) || 1; wantE.set(l.x - (dx / n) * 15, Math.max(5, l.y + 3.5), l.z - (dz / n) * 15); wantT.set(l.x + (dx / n) * 5, Math.max(0, l.y - 1), l.z + (dz / n) * 5); wantFov = 60; },
    work(l, b, size, look) {
      const dx = b.x - l.x, dz = b.z - l.z, n = Math.hypot(dx, dz) || 1, ux = dx / n, uz = dz / n, d = clamp(6.4 + size * 0.55, 6.6, 9.5);
      wantE.set(l.x + -uz * side * d + ux * 2.4, l.y + 1.1, l.z + ux * side * d + uz * 2.4);
      const g = groundY(wantE.x, wantE.z); wantE.y = Math.min(Math.max(wantE.y, g + 1.1), -0.75);
      if (g > -1.6) wantE.y = Math.max(0.9, g + 1.4); // too skinny to dive: peek over the surface instead
      wantT.set(l.x + (look ? (look.x - l.x) * 0.28 : 0), l.y + (look ? (look.y - l.y) * 0.28 : 0) - 0.15, l.z + (look ? (look.z - l.z) * 0.28 : 0)); wantFov = 56;
    },
    workAbove(l, b) { const dx = b.x - l.x, dz = b.z - l.z, n = Math.hypot(dx, dz) || 1; wantE.set(l.x + (dx / n) * 13 - (dz / n) * side * 6, 4.6, l.z + (dz / n) * 13 + (dx / n) * side * 6); wantT.set(l.x, 0, l.z); wantFov = 48; },
    fight(f, b) {
      const dx = f.x - b.x, dz = f.z - b.z, n = Math.hypot(dx, dz) || 1, ux = dx / n, uz = dz / n, d = Math.min(9.5 + f.len * 0.12, Math.max(5, n - 3));
      wantE.set(f.x - ux * d, f.y + 1.2, f.z - uz * d); const g = groundY(wantE.x, wantE.z);
      wantE.y = f.airborne || g > -1.8 ? Math.max(2.2, f.y * 0.6 + 1.4) : Math.min(-0.8, Math.max(wantE.y, g + 1.1));
      wantT.set(f.x, f.y, f.z); wantFov = 58;
    },
    fightBoat(p, f) { const dx = f.x - p.x, dz = f.z - p.z, n = Math.hypot(dx, dz) || 1, s = dx / n, c = dz / n; wantE.set(p.x - s * 8 - c * 4, p.y + 7, p.z - c * 8 + s * 4); wantT.set(p.x + s * Math.min(n, 26), 0.5, p.z + c * Math.min(n, 26)); wantFov = 56; },
    hoist(p, heading, time) { const a = heading + 0.35 + Math.sin(time * 0.7) * 0.12; wantE.set(p.x + Math.sin(a) * 7.2, p.y + 4.8, p.z + Math.cos(a) * 7.2); wantT.set(p.x, p.y + 4.4, p.z); wantFov = 50; },
    update(dt, stiffness = 4.5) {
      t += dt; const k = 1 - Math.exp(-stiffness * dt);
      const wasUnder = eye.y < 0, wantUnder = wantE.y < 0;
      eye.lerp(wantE, k); tgt.lerp(wantT, Math.min(1, k * 1.35)); fov += (wantFov - fov) * k;
      // never linger exactly on the waterline: punch through it
      if (Math.abs(eye.y) < 0.35) eye.y = wantUnder ? -0.36 : 0.36; else if (wasUnder !== wantUnder && Math.abs(wantE.y - eye.y) > 8) eye.y = wantE.y;
      camera.position.copy(eye); shake = Math.max(0, shake - dt * 1.8);
      if (rig.shakeOn && shake > 0) { camera.position.x += Math.sin(t * 71) * shake * 0.35; camera.position.y += Math.sin(t * 93) * shake * 0.12 * (eye.y > 1 || eye.y < -1 ? 1 : 0); }
      camera.fov = fov * (camera.aspect < 1 ? 1.22 : 1); camera.updateProjectionMatrix(); camera.lookAt(tgt);
    },
    get eye() { return eye; },
  };
  return rig;
}
