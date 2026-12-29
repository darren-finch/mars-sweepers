// Storms, dust devils, sun, sky and lamp.
import { PI, T, cos, floor, fmt, lerp, max, random, round, sin, ss } from '../core/util.js';
import { DAY } from '../data/index.js';
import { lvl } from '../sim/state.js';
import { H, V, Y, bd, dist, flat, frame, fromLoc, off, place, rdir, toward, up, wpos } from './terrain.js';
import { drop } from './regions.js';
import { cam, halo, hemi, lamp, scene, sky, skyU, sun } from '../render/renderer.js';
import { poof, pu, puff } from '../render/particles.js';
import { tune } from '../ui/sound.js';
import { toast } from '../ui/messages.js';
import { D, inp, tq } from '../sim/player.js';
import { shared } from '../core/shared.js';

let devT = 110;
shared.stormK = 0;
shared.devil = null;
const devM = new T.Group();
for (let i = 0; i < 9; i++) {
  const m = new T.Mesh(
    new T.CylinderGeometry(0.5 + i * 0.32, 0.3 + i * 0.3, 1.15, 18, 1, true),
    new T.MeshBasicMaterial({
      color: 0xd98a5c,
      transparent: true,
      opacity: 0.2,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  );
  m.position.y = i * 1.05 + 0.5;
  devM.add(m);
}
devM.visible = false;
scene.add(devM);
function weather(dt) {
  if (shared.G.hexes < shared.HL) shared.G.storm -= dt;
  if (shared.G.storm < 10 && !weather.w) {
    weather.w = 1;
    toast('Dust storm coming', 'Half-swept hexes will fill up again. Finished ones are safe.');
    tune([300, 240]);
  }
  const on = shared.G.storm < 0;
  if (shared.G.storm < -32) {
    shared.G.storm = 420 + random() * 240;
    weather.w = 0;
    toast('Storm over', 'Back to it.');
  }
  shared.stormK = lerp(shared.stormK, on ? 1 : 0, 1 - Math.exp(-dt * 0.7));
  if (on) {
    if (random() < dt * 9) {
      const { e, n } = frame(shared.P.p),
        a = random() * 6.28;
      drop(
        random() < 0.6 ? off(shared.P.p, shared.mix3(e, cos(a), n, sin(a), e, 0), random() * 55) : rdir(),
        4.6,
        110 * 0.7 ** lvl('fence'),
      );
    }
    if (!shared.P.in) {
      const { u, e, n } = frame(shared.P.p),
        w = wpos(shared.P.p, shared.P.y);
      for (let i = 0; i < 4; i++)
        puff(
          shared.mix3(e, (random() - 0.5) * 26 - 6, n, (random() - 0.5) * 26, u, random() * 6).add(w),
          shared.mix3(e, 13, n, 4, u, random() - 0.5),
          0.8,
          0.9,
        );
    }
  }
  if (!shared.devil) {
    devT -= dt;
    if (devT < 0 && shared.swept() < 0.98) {
      const a = random() * 6.28,
        { e, n } = frame(shared.P.p);
      let p = off(shared.P.p, shared.mix3(e, cos(a), n, sin(a), e, 0), 24);
      if (bd(p) < 20) p = fromLoc(22, 0);
      shared.devil = { p, f: toward(p, shared.P.p), l: 55, hp: 1.6 };
      devM.visible = true;
      toast('Dust devil spotted', 'Chase it down and sweep it for a bonus.');
    }
  } else {
    const d = shared.devil,
      u = up(d.p);
    d.f.applyAxisAngle(u, (random() - 0.5) * dt * 4);
    if (bd(d.p) < 17) d.f.copy(toward(d.p, Y, u)).negate();
    d.p = off(d.p, d.f, 3.6 * dt);
    flat(d.f, up(d.p));
    d.l -= dt;
    drop(d.p, 1.4, 240 * dt);
    place(devM, d.p, H(d.p), d.f);
    devM.children.forEach((m, i) => {
      m.position.x = sin(shared.G.time * 3 + i * 0.6) * 0.12 * i;
      m.position.z = cos(shared.G.time * 2.6 + i * 0.6) * 0.12 * i;
      m.rotation.y -= dt * 7;
    });
    if (random() < 0.6) poof(d.p, 1, 0.8, 3);
    if (dist(d.p, shared.P.p) < (shared.P.car >= 0 ? 6 : 5) && (inp.sweep || inp.tog || shared.P.car >= 0))
      d.hp -= dt;
    if (d.hp < 0 || d.l < 0) {
      if (d.hp < 0) {
        const b = floor(40 + shared.G.bonus * 0.004);
        shared.earn(b);
        poof(d.p, 60, 1.4, 6);
        toast('Dust devil bagged', 'Bonus of ' + fmt(b));
        tune([392, 523, 659, 784]);
      }
      shared.devil = null;
      devM.visible = false;
      devT = 120 + random() * 100;
    }
  }
}
const C = (...a) => a.map(c => new T.Color(c)),
  [dayH, dayZ, dusH, dusZ, nitH, nitZ, stH, spc] = C(
    0xe0a47c,
    0xa8623f,
    0x9a6f68,
    0x40303f,
    0x2a1c2a,
    0x0b0812,
    0x9a4a26,
    0x0a060c,
  ),
  warm = new T.Color(0xffc48f),
  blue = new T.Color(0x5fb0ff),
  t1 = new T.Color(),
  sd = V(),
  hu = V();
function heavens(space) {
  const a = ((shared.G.time + (shared.G.sky || 0)) / DAY) * 2 * PI + 0.75;
  sd.set(cos(a), sin(a), -0.4).normalize();
  if (space && shared.playing)
    sd.copy(shared.OV.d)
      .addScaledVector(shared.OV.u, 0.55)
      .addScaledVector(D.crossVectors(shared.OV.u, shared.OV.d), -0.6)
      .normalize();
  const u = space ? hu.copy(cam.position).normalize() : up(shared.P.p, hu),
    el = u.dot(sd),
    day = space ? 1 : ss(-0.12, 0.34, el),
    nit = space ? 0 : ss(-0.05, -0.32, el),
    K = space ? 0 : shared.stormK;
  t1.copy(stH).multiplyScalar(1 - 0.65 * nit);
  skyU.hz.value
    .copy(dusH)
    .lerp(dayH, day)
    .lerp(nitH, nit)
    .lerp(t1, K * 0.92);
  skyU.zn.value
    .copy(dusZ)
    .lerp(dayZ, day)
    .lerp(nitZ, nit)
    .lerp(t1, K * 0.9);
  if (space) {
    skyU.hz.value.copy(spc);
    skyU.zn.value.copy(spc);
  }
  skyU.gl.value
    .copy(blue)
    .lerp(warm, day)
    .multiplyScalar((1 - nit) * (1 - K * 0.8) * (space ? 0.3 : 1));
  skyU.sd.value.copy(sd);
  skyU.up.value.copy(u);
  skyU.sp.value = space ? 1 : 0;
  skyU.st.value = space ? 1 : nit * (1 - K);
  scene.fog.color.copy(skyU.hz.value);
  scene.fog.density = space ? 0 : 0.0042 + K * (shared.P.in ? 0.012 : 0.05);
  sun.color.set(0xa9cfff).lerp(t1.set(0xffead0), day);
  sun.intensity = space ? 3.6 : (1 - nit) * (1.3 + 2.4 * day) * (1 - K * 0.75) + nit * 0.35;
  halo.visible = !!space;
  halo.material.uniforms.sd.value.copy(sd);
  if (nit > 0.98)
    sd.copy(u)
      .multiplyScalar(1.3)
      .add(D.set(-0.5, 0.25, -0.6))
      .normalize();
  const w = space ? tq.copy(shared.OV.d).multiplyScalar(shared.PR) : wpos(shared.P.p, shared.P.y, tq),
    q = 2;
  sun.target.position.set(round(w.x / q) * q, round(w.y / q) * q, round(w.z / q) * q);
  sun.position.copy(sun.target.position).addScaledVector(sd, 85);
  hemi.position.copy(u);
  hemi.intensity = space ? 0.45 : 1.35 * day + 0.75 * (1 - day);
  hemi.color.set(0x9fb6e8).lerp(t1.set(0xffdcc0), day);
  lamp.intensity = space
    ? 0
    : shared.P.lamp && shared.P.car < 0
      ? lerp(0, 26, max(nit, shared.stormK * 0.4, 1 - day))
      : shared.P.car >= 0
        ? nit * 60
        : 0;
  sky.position.copy(cam.position);
  pu.c.value.setRGB(0.85, 0.42, 0.2).multiplyScalar(lerp(1, 0.3, nit));
}

export { devM, heavens, weather };
