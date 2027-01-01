// The big moments of sweeping: a patch caving in, a Vacuum bomb from the throw to the
// blast, and the wave of a Sonic pulse. All the dust in them shares one draw call.
import * as T from 'three';
import { calm } from '../core/util.js';
import { BLAST } from '../data/effects.js';
import { KIT } from '../data/kit.js';
import { LANDING } from '../data/landing.js';
import { WORKS } from '../data/motion.js';
import { BIOMES } from '../data/planet.js';
import { regionAt } from '../world/grid.js';
import { heightAt } from '../world/surface.js';
import { held } from './equipment.js';

const { random, sqrt, PI, sin, cos, min, max } = Math;
const glow = color =>
  new T.MeshBasicMaterial({
    color,
    transparent: true,
    depthWrite: false,
    fog: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    toneMapped: false,
  });

export function createBlasts(world, root) {
  const mesh = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshStandardMaterial({ roughness: 0.95 }),
    BLAST.pool,
  );
  mesh.frustumCulled = false;
  mesh.visible = false;
  root.add(mesh);
  const puffs = [],
    rings = [],
    bombs = [];
  const up = new T.Vector3(),
    side = new T.Vector3(),
    front = new T.Vector3(),
    at = new T.Vector3(),
    size = new T.Vector3();
  const matrix = new T.Matrix4(),
    turn = new T.Quaternion(),
    axis = new T.Vector3(1, 2, 3).normalize(),
    tint = new T.Color();
  let previous = performance.now();

  const groundAt = p => world.radius + heightAt(world, regionAt(world, ...p), p);
  const dustAt = p => (BIOMES[world.biome[regionAt(world, ...p)]] ?? BIOMES[1]).color;
  function frame(p) {
    up.fromArray(p).normalize();
    side.set(0, Math.abs(up.y) > 0.9 ? 0 : 1, Math.abs(up.y) > 0.9 ? 1 : 0);
    side.cross(up).normalize();
    front.crossVectors(up, side);
  }
  const around = (angle, metres) =>
    side
      .clone()
      .multiplyScalar(cos(angle) * metres)
      .addScaledVector(front, sin(angle) * metres);
  function puff(particle) {
    if (puffs.length >= BLAST.pool) puffs.shift();
    puffs.push({ age: 0, wait: 0, spin: random() * 6, drag: 0, fall: 1, ...particle });
  }
  // A ring of light lying on the ground. It grows or shrinks from one size to another.
  function ring({ p, from, to, seconds, color, angle = 2 * PI, towards }) {
    frame(p);
    const shape = new T.Mesh(new T.RingGeometry(0.9, 1, 64, 1, -angle / 2, angle), glow(color));
    shape.position.copy(up).multiplyScalar(groundAt(p) + 0.12);
    const x = towards ? towards.clone() : side.clone();
    const z = up.clone();
    shape.quaternion.setFromRotationMatrix(
      matrix.makeBasis(x, new T.Vector3().crossVectors(z, x).normalize(), z),
    );
    shape.scale.setScalar(from);
    shape.frustumCulled = false;
    root.add(shape);
    rings.push({ shape, from, to, seconds, age: 0 });
  }

  // The patch slumps, throws up a low cloud, and then streams to whoever brought it down.
  function cave({ p, tier }, sink) {
    const color = (BIOMES[tier] ?? BIOMES[1]).color;
    ring({ p, from: 7.5, to: 1, seconds: 0.5, color });
    if (calm) return;
    frame(p);
    const ground = groundAt(p);
    for (let i = 0; i < BLAST.cave; i++) {
      const out = around(random() * 2 * PI, 7 * sqrt(random()));
      const from = up
        .clone()
        .multiplyScalar(ground + 0.1 + random() * 0.35)
        .add(out);
      const streams = sink && i % 3;
      const seconds = streams ? 0.55 + random() * 0.45 : 0.9 + random() * 0.8;
      const v = streams
        ? sink
            .clone()
            .sub(from)
            .divideScalar(seconds)
            .addScaledVector(up, (LANDING.gravity * seconds) / 2)
        : out
            .clone()
            .multiplyScalar(0.22)
            .addScaledVector(up, 1.2 + random() * 2);
      puff({
        p: from,
        v,
        up: up.clone(),
        color,
        size: streams ? 0.02 + random() * 0.05 : 0.05 + 0.14 * random() ** 2,
        seconds,
        wait: streams ? 0.12 + random() * 0.45 : random() * 0.14,
        drag: streams ? 0 : 1.4,
      });
    }
  }

  // `hand` says where the glove is by the time it lets go, for whoever can be asked.
  function throwBomb({ from, p }, hand) {
    if (calm) return;
    // The same bomb that was in the hand, without its pin.
    const model = held(21, false);
    model.works.fuse(0);
    model.visible = false;
    root.add(model);
    frame(from);
    const start = up.clone().multiplyScalar(groundAt(from) + LANDING.eye * 0.8);
    frame(p);
    const end = up.clone().multiplyScalar(groundAt(p));
    start.add(end.clone().sub(start).setLength(0.7));
    bombs.push({ model, start, end, up: up.clone(), age: 0, hand });
  }

  // Everything around it is pulled in and straight up, and a ring of light closes on it.
  function blast({ p, rings: reach }) {
    const wide = BLAST.region * (reach + 0.5);
    for (const bomb of bombs.splice(0, 1)) drop(bomb.model);
    ring({ p, from: wide, to: 0.5, seconds: 0.45, color: 0x7cc8ff });
    if (calm) return;
    frame(p);
    const ground = groundAt(p);
    const color = dustAt(p);
    for (let i = 0; i < BLAST.bomb; i++) {
      const far = min(wide, BLAST.seen) * sqrt(0.04 + 0.96 * random());
      const out = around(random() * 2 * PI, far);
      const seconds = 0.35 + 0.3 * random() + 0.012 * far;
      puff({
        p: up
          .clone()
          .multiplyScalar(ground + 0.15 + random() * 0.5)
          .add(out),
        v: out
          .clone()
          .divideScalar(-seconds)
          .addScaledVector(up, 1 + random() * 1.5),
        up: up.clone(),
        color,
        size: 0.03 + 0.13 * random() ** 2,
        seconds,
        wait: random() * 0.12,
        fall: 0.3,
        // Once it is in the middle it leaves as a column, for the hopper.
        then: { v: up.clone().multiplyScalar(16 + random() * 12), seconds: 0.5 + random() * 0.3 },
      });
    }
  }

  // A front of dust and light running out over the ground in a cone.
  function pulse({ p, forward, reach }) {
    frame(p);
    const ahead = new T.Vector3().fromArray(forward);
    ahead.addScaledVector(up, -ahead.dot(up)).normalize();
    const half = PI / 6;
    for (let i = 0; i < 3; i++)
      ring({
        p,
        from: 0.6,
        to: reach * (1 - 0.18 * i),
        seconds: 0.42 + 0.1 * i,
        color: 0x7cc8ff,
        angle: 2 * half,
        towards: ahead,
      });
    if (calm) return;
    const across = new T.Vector3().crossVectors(ahead, up);
    const ground = groundAt(p);
    const color = dustAt(p);
    for (let i = 0; i < BLAST.pulse; i++) {
      const angle = (random() * 2 - 1) * half;
      const way = ahead.clone().multiplyScalar(cos(angle)).addScaledVector(across, sin(angle));
      const far = reach * sqrt(random());
      puff({
        p: up
          .clone()
          .multiplyScalar(ground + 0.1)
          .addScaledVector(way, far),
        v: way.multiplyScalar(5 + random() * 6).addScaledVector(up, 1.5 + random() * 3),
        up: up.clone(),
        color,
        size: 0.05 + random() * 0.13,
        seconds: 0.5 + random() * 0.5,
        wait: (0.42 * far) / reach,
        drag: 2,
      });
    }
  }

  function drop(model) {
    model.removeFromParent();
    model.traverse(part => {
      part.geometry?.dispose();
      if (part.material?.isMeshBasicMaterial) part.material.dispose();
    });
  }

  function updateBombs(seconds) {
    for (let i = bombs.length - 1; i >= 0; i--) {
      const bomb = bombs[i];
      bomb.age += seconds;
      // It leaves the hand once the pin is out.
      const { gone } = WORKS.bomb;
      const t = min(1, max(0, bomb.age - gone) / (KIT.bombFuse * BLAST.flight - gone));
      const { model } = bomb;
      if (t > 0 && !model.visible) bomb.start.copy(bomb.hand?.(at) ?? bomb.start);
      model.visible = t > 0;
      model.position.lerpVectors(bomb.start, bomb.end, t);
      model.position.addScaledVector(bomb.up, BLAST.lob * 4 * t * (1 - t));
      turn.setFromAxisAngle(side.set(1, 0, 0), (1 - t) * 7);
      model.quaternion.setFromUnitVectors(front.set(0, 1, 0), bomb.up).multiply(turn);
      // Once it is down the ports flash, faster and faster.
      const lit = max(0, bomb.age / KIT.bombFuse - BLAST.flight) / (1 - BLAST.flight);
      model.works.fuse(lit);
      if (bomb.age < KIT.bombFuse + 1) continue;
      bombs.splice(i, 1);
      drop(model);
    }
  }

  function update() {
    const now = performance.now();
    const seconds = min(0.05, (now - previous) / 1000);
    previous = now;
    updateBombs(seconds);
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.age += seconds;
      const t = min(1, r.age / r.seconds);
      r.shape.scale.setScalar(r.from + (r.to - r.from) * (calm ? 0 : 1 - (1 - t) ** 2));
      r.shape.material.opacity = 0.85 * (1 - t ** 2);
      if (t < 1) continue;
      rings.splice(i, 1);
      drop(r.shape);
    }
    let n = 0;
    for (let i = puffs.length - 1; i >= 0; i--) {
      const puff = puffs[i];
      if (puff.wait > 0) {
        puff.wait -= seconds;
        continue;
      }
      puff.age += seconds;
      if (puff.age >= puff.seconds && puff.then) {
        Object.assign(puff, puff.then, { age: 0, then: null, fall: 0 });
      } else if (puff.age >= puff.seconds) {
        puffs.splice(i, 1);
        continue;
      }
      puff.v.addScaledVector(puff.up, -LANDING.gravity * puff.fall * seconds);
      puff.v.multiplyScalar(Math.exp(-puff.drag * seconds));
      puff.p.addScaledVector(puff.v, seconds);
      turn.setFromAxisAngle(axis, puff.spin + puff.age * 5);
      const fade = puff.then ? 1 : 1 - (puff.age / puff.seconds) ** 3;
      mesh.setMatrixAt(n, matrix.compose(at.copy(puff.p), turn, size.setScalar(puff.size * fade)));
      mesh.setColorAt(n++, tint.setHex(puff.color));
    }
    mesh.count = n;
    mesh.visible = n > 0;
    if (!n) return;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
  }

  return {
    cave,
    throwBomb,
    blast,
    pulse,
    update,
    dispose() {
      for (const { shape } of rings) drop(shape);
      for (const { model } of bombs) drop(model);
      drop(mesh);
      mesh.material.dispose();
      mesh.dispose();
    },
  };
}
