// Things that come down from orbit and things that go up: the strike's marker and
// beam, and a rocket leaving the works.
import * as T from 'three';
import { calm } from '../core/util.js';
import { ROCKET } from '../data/colonies.js';
import { BIOMES } from '../data/planet.js';
import { regionAt } from '../world/grid.js';
import { cellGround, cellPoint } from '../world/lattice.js';
import { bake, factoryPaint } from './factory-art.js';
import { CRAFT, rocketCraft } from './machine-parts.js';
import { surfaceFrame } from './scenery.js';

const BEAM = { seconds: 2.4, high: 1500, wide: 7, reach: 30 };
const PUFFS = 90;

const light = (color, opacity) =>
  new T.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    fog: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    toneMapped: false,
  });

export function createSkyWorks(world, root) {
  const group = new T.Group();
  root.add(group);
  const up = new T.Vector3(),
    side = new T.Vector3(),
    front = new T.Vector3(),
    at = new T.Vector3(),
    size = new T.Vector3(),
    matrix = new T.Matrix4(),
    turn = new T.Quaternion(),
    color = new T.Color();
  let previous = performance.now();
  let marker, beam, rocket, puffs;
  const smoke = [];
  let strike = null,
    launch = null;

  // Where the strike would land: a ring as wide as the blast, under a thin column that
  // still shows when the ground itself is over the horizon.
  function aimAt(p) {
    if (!p) {
      if (marker) marker.visible = false;
      return;
    }
    if (!marker) {
      marker = new T.Group();
      const ring = new T.Mesh(new T.RingGeometry(BEAM.reach - 1.4, BEAM.reach, 72), light(0xff6a3c, 0.85));
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 1.4;
      const column = new T.Mesh(new T.CylinderGeometry(0.35, 0.35, 420, 12, 1, true), light(0xff6a3c, 0.5));
      column.position.y = 210;
      marker.add(ring, column);
      marker.matrixAutoUpdate = false;
      group.add(marker);
    }
    marker.visible = true;
    surfaceFrame(marker.matrix, up.fromArray(p), world.radius + world.height[regionAt(world, ...p)]);
    marker.matrixWorldNeedsUpdate = true;
  }

  function puff(p, v, tint, seconds, scale) {
    if (smoke.length >= PUFFS) smoke.shift();
    smoke.push({ p, v, tint, seconds, scale, age: 0, spin: Math.random() * 6 });
  }

  function strikeAt(p) {
    if (!beam) {
      beam = new T.Group();
      for (const [r, tint, opacity] of [
        [BEAM.wide, 0xffa25c, 0.35],
        [BEAM.wide * 0.4, 0xfff0d8, 0.95],
      ]) {
        const mesh = new T.Mesh(new T.CylinderGeometry(r, r, BEAM.high, 24, 1, true), light(tint, opacity));
        mesh.position.y = BEAM.high / 2;
        mesh.userData.opacity = opacity;
        beam.add(mesh);
      }
      beam.matrixAutoUpdate = false;
      group.add(beam);
    }
    const region = regionAt(world, ...p);
    up.fromArray(p);
    surfaceFrame(beam.matrix, up, world.radius + world.height[region] - 2);
    beam.matrixWorldNeedsUpdate = true;
    strike = { age: 0 };
    if (calm) return;
    side.setFromMatrixColumn(beam.matrix, 0);
    front.setFromMatrixColumn(beam.matrix, 2);
    const dust = (BIOMES[world.biome[region]] ?? BIOMES[1]).color;
    for (let i = 0; i < 60; i++) {
      const angle = Math.random() * Math.PI * 2;
      const out = side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(front, Math.sin(angle));
      puff(
        up
          .clone()
          .multiplyScalar(world.radius + world.height[region] + 1)
          .addScaledVector(out, 3),
        out.multiplyScalar(8 + Math.random() * 13).addScaledVector(up, 3 + Math.random() * 9),
        dust,
        2.2 + Math.random() * 2,
        2 + Math.random() * 3,
      );
    }
  }

  function liftoff(cell) {
    if (!rocket) {
      const model = new T.Group();
      rocketCraft(model);
      rocket = new T.Group();
      const ship = new T.Mesh(bake(model), factoryPaint());
      const flame = new T.Mesh(new T.ConeGeometry(0.42, 3.4, 16, 1, true), light(0xffb45a, 0.9));
      flame.rotation.x = Math.PI;
      flame.position.y = -1.5;
      const heart = new T.Mesh(new T.ConeGeometry(0.2, 2, 12, 1, true), light(0xffffff, 0.95));
      heart.rotation.x = Math.PI;
      heart.position.y = -0.85;
      rocket.add(ship, flame, heart);
      rocket.userData.flames = [flame, heart];
      rocket.matrixAutoUpdate = false;
      group.add(rocket);
    }
    launch = { age: 0, up: new T.Vector3(...cellPoint(world, cell)), ground: cellGround(world, cell) };
  }

  function climb(seconds) {
    if (!launch) return;
    launch.age += seconds;
    const { age, ground } = launch;
    const t = Math.min(1, age / ROCKET.liftoffSeconds);
    rocket.visible = t < 1;
    if (t >= 1) {
      launch = null;
      return;
    }
    // It thinks about it for two seconds, then goes.
    const go = Math.max(0, age - 2);
    const height = CRAFT.at[1] + 1.1 * go * go + 0.55 * go ** 3;
    up.copy(launch.up);
    surfaceFrame(rocket.matrix, up, world.radius + ground + height);
    rocket.matrix.scale(size.setScalar(CRAFT.scale));
    rocket.matrixWorldNeedsUpdate = true;
    const [flame, heart] = rocket.userData.flames;
    const flicker = calm ? 1 : 0.86 + 0.28 * Math.random();
    const burn = Math.min(1, age / 1.4);
    flame.scale.set(burn, burn * flicker, burn);
    heart.scale.set(burn, burn * flicker, burn);
    if (calm) return;
    const angle = Math.random() * Math.PI * 2;
    side.setFromMatrixColumn(rocket.matrix, 0).normalize();
    front.setFromMatrixColumn(rocket.matrix, 2).normalize();
    const out = side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(front, Math.sin(angle));
    const low = go < 2.4;
    puff(
      up
        .clone()
        .multiplyScalar(world.radius + ground + (low ? 1.2 : height - 5))
        .addScaledVector(out, 0.8),
      out.multiplyScalar(low ? 6 + Math.random() * 5 : 1).addScaledVector(up, low ? 0.8 : -2),
      0xe6e0da,
      2.4 + Math.random() * 1.6,
      0.9 + Math.random() * 1.3,
    );
  }

  function drift(seconds) {
    if (!smoke.length) {
      if (puffs) puffs.visible = false;
      return;
    }
    if (!puffs) {
      puffs = new T.InstancedMesh(
        new T.IcosahedronGeometry(1, 1),
        new T.MeshStandardMaterial({
          roughness: 1,
          flatShading: true,
          transparent: true,
          opacity: 0.62,
          depthWrite: false,
        }),
        PUFFS,
      );
      puffs.frustumCulled = false;
      group.add(puffs);
    }
    for (let i = smoke.length - 1; i >= 0; i--) {
      const one = smoke[i];
      one.age += seconds;
      if (one.age >= one.seconds) smoke.splice(i, 1);
      else one.p.addScaledVector(one.v.multiplyScalar(Math.exp(-seconds * 1.1)), seconds);
    }
    smoke.forEach((one, i) => {
      const t = one.age / one.seconds;
      const scale = one.scale * (0.35 + 1.4 * t) * Math.min(1, (1 - t) * 2.2);
      turn.setFromAxisAngle(at.set(0.6, 0.5, 0.62), one.spin + t);
      puffs.setMatrixAt(i, matrix.compose(one.p, turn, size.setScalar(Math.max(0.001, scale))));
      puffs.setColorAt(i, color.setHex(one.tint));
    });
    puffs.count = smoke.length;
    puffs.visible = smoke.length > 0;
    puffs.instanceMatrix.needsUpdate = true;
    if (puffs.instanceColor) puffs.instanceColor.needsUpdate = true;
  }

  return {
    strike: strikeAt,
    liftoff,
    update(target) {
      const now = performance.now();
      const seconds = Math.min(0.05, (now - previous) / 1000);
      previous = now;
      aimAt(target);
      if (strike) {
        strike.age += seconds;
        const t = strike.age / BEAM.seconds;
        if (t >= 1) strike = null;
        const wide = t < 0.12 ? t / 0.12 : 1 - (t - 0.12) * 0.75;
        for (const mesh of beam.children) {
          mesh.scale.set(wide, 1, wide);
          mesh.material.opacity = mesh.userData.opacity * Math.max(0, 1 - t ** 3);
        }
      }
      if (beam) beam.visible = !!strike;
      climb(seconds);
      drift(seconds);
    },
    dispose() {
      group.removeFromParent();
      group.traverse(part => {
        part.geometry?.dispose();
        part.material?.dispose();
      });
    },
  };
}
