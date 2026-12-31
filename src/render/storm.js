// A crossing storm: a wall of rolling dust comes over the horizon, passes over you, and
// you are inside it until the far side has gone by. Only the picture is made here. Where
// the storm is, and what it does to the dust, belongs to the simulation.
import * as T from 'three';
import { calm } from '../core/util.js';
import { LANDING } from '../data/landing.js';
import { STORM } from '../data/scenery.js';
import { regionAt } from '../world/grid.js';
import { createPuffs } from './clouds.js';

const { acos, cos, floor, max, min, PI, sin } = Math;
const smooth = (a, b, v) => {
  const t = max(0, min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const part = v => v - floor(v);
const FULL = acos(LANDING.stormDot);

// How far inside the storm someone is, in metres. Negative means it has not reached them.
// It spreads out from its middle at first, and draws back in at the end.
export function stormReach(world, colony, p) {
  const { weather } = colony;
  if (!weather?.axis) return -Infinity;
  const age = (colony.ticks - weather.start) / LANDING.hz;
  const grown = min(smooth(0, STORM.arrive, age), smooth(0, STORM.leave, LANDING.duration - age));
  const [a, b, c] = weather.axis;
  const away = acos(max(-1, min(1, p[0] * a + p[1] * b + p[2] * c)));
  return (FULL * grown - away) * world.radius;
}

export function createStorm(world, root) {
  const { radius } = world;
  const group = new T.Group();
  group.matrixAutoUpdate = false;
  group.visible = false;
  root.add(group);
  const wall = createPuffs(STORM.puffs, { opacity: 0.95, glow: 0.24, near: 11 });
  const gusts = createPuffs(STORM.gusts, { opacity: 0.42, glow: 0.3, near: 4 });
  const grit = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false }),
    STORM.grit,
  );
  grit.frustumCulled = false;
  grit.renderOrder = 4;
  group.add(wall.mesh, gusts.mesh, grit);
  const up = new T.Vector3(),
    inward = new T.Vector3(),
    along = new T.Vector3(),
    at = new T.Vector3();
  const piece = new T.Object3D();
  const shades = STORM.colors.map(hex => new T.Color(hex));
  const tint = new T.Color();

  // The front, from the ground up. Each puff rolls forward over the ones below it.
  function drawWall(reach, t) {
    wall.mesh.visible = reach > -STORM.sight && reach < STORM.thick;
    if (!wall.mesh.visible) return;
    const rows = STORM.rows;
    for (let i = 0; i < wall.count; i++) {
      const row = i % rows;
      const column = floor(i / rows);
      const n = part(i * 0.618034);
      const climb = part(n + t * (0.05 + 0.03 * n));
      const height = (row + climb) / rows;
      const across = (column / floor(wall.count / rows) - 0.5) * STORM.wide + (n - 0.5) * 26;
      const size = STORM.puff * (0.75 + 0.6 * part(i * 0.377)) * (1.15 - 0.4 * height);
      // Bulging at the bottom, and leaning over at the top like a wave.
      const lean = -9 * sin(PI * min(1, height * 1.3)) - 16 * height ** 3 + (n - 0.5) * 12;
      // The planet falls away to either side.
      const out = reach - lean;
      const drop = (across * across + out * out) / (2 * radius);
      const top = STORM.tall * (0.72 + 0.28 * sin(column * 0.9 + t * 0.07) * cos(column * 0.37));
      const edge = 1 - smooth(0.36, 0.5, Math.abs(across / STORM.wide));
      tint
        .copy(shades[0])
        .lerp(shades[1], min(1, height * 0.9 + n * 0.25))
        .lerp(shades[2], max(0, height - 0.6) * n);
      wall.set(
        i,
        [across, height * top - drop + size * 0.2, out],
        [size * 1.25, size, size],
        t * (0.25 + 0.2 * n) + i,
        tint,
        edge *
          (1 - 0.75 * smooth(0.7, 1, height)) *
          smooth(6, 48, Math.abs(reach)) *
          smooth(-STORM.sight, -STORM.sight * 0.8, reach),
      );
    }
    wall.done();
  }

  // Inside: streaks of grit, and thicker billows going by.
  function drawInside(depth, t) {
    grit.visible = gusts.mesh.visible = depth > 0.02;
    if (!grit.visible) return;
    const speed = STORM.wind;
    for (let i = 0; i < grit.count; i++) {
      const [a, b, c] = [part(i * 0.618034), part(i * 0.7548777), part(i * 0.5698403)];
      const x = (part(a + (t * speed * (0.8 + 0.5 * b)) / 36) - 0.5) * 36;
      const y = 0.1 + 6.5 * b * b + 0.25 * sin(t * 3 + i);
      const z = (c - 0.5) * 30 + 0.8 * sin(t * 1.7 + i * 2);
      piece.position.set(x, y, z);
      const size = 0.016 + 0.026 * c;
      piece.scale.set(calm ? size * 2 : 0.5 + 0.9 * a, size, size);
      piece.rotation.set(0, 0.1 * sin(i + t), 0.12 * sin(t * 2 + i));
      piece.updateMatrix();
      grit.setMatrixAt(i, piece.matrix);
      grit.setColorAt(i, tint.copy(shades[2]).lerp(shades[1], a * 0.8));
    }
    grit.material.opacity = 0.8 * depth;
    grit.instanceMatrix.needsUpdate = true;
    if (grit.instanceColor) grit.instanceColor.needsUpdate = true;
    for (let i = 0; i < gusts.count; i++) {
      const [a, b] = [part(i * 0.618034), part(i * 0.7548777)];
      const go = part(a + (t * speed * 0.55) / 70);
      const size = 2.2 + 4.5 * b;
      gusts.set(
        i,
        [(go - 0.5) * 70, size * 0.35 + 5 * a * a, (b - 0.5) * 60],
        [size * 1.9, size * 0.8, size],
        t * 0.5 + i,
        tint.copy(shades[0]).lerp(shades[1], a),
        depth * sin(PI * go),
      );
    }
    gusts.done();
  }

  return {
    // Returns how deep in the storm this contractor is, from 0 to 1.
    update({ colony, players: [player] }, orbit) {
      const reach = orbit ? -Infinity : stormReach(world, colony, player.p);
      const depth = smooth(-34, STORM.thick * 0.7, reach);
      group.visible = reach > -STORM.sight;
      if (!group.visible) return 0;
      const { axis } = colony.weather;
      up.fromArray(player.p);
      inward.fromArray(axis).addScaledVector(up, -up.dot(at.fromArray(axis)));
      if (inward.lengthSq() < 1e-6) inward.set(0, 1, 0).addScaledVector(up, -up.y);
      inward.normalize();
      // Z points out of the storm, so the wall's near side faces whoever is still outside.
      inward.negate();
      along.crossVectors(up, inward);
      const ground = radius + world.height[regionAt(world, ...player.p)];
      group.matrix.makeBasis(along, up, inward).setPosition(at.copy(up).multiplyScalar(ground));
      group.matrixWorldNeedsUpdate = true;
      const t = calm ? 40 : colony.time;
      drawWall(reach, t);
      drawInside(depth, t);
      return depth;
    },
    dispose() {
      group.removeFromParent();
      wall.dispose();
      gusts.dispose();
      grit.geometry.dispose();
      grit.material.dispose();
      grit.dispose();
    },
  };
}
