// Loose stones, plates, shards and cracks: small things that make bare ground look like
// ground. Nothing here stops anyone or holds any dust, so the simulation never hears of it.
import * as T from 'three';
import { LITTER, SCENERY } from '../data/scenery.js';
import { hash } from '../world/biomes.js';
import { coverOf } from '../world/cover.js';
import { FLAGS } from '../world/generate.js';
import { neighbours, regionAt } from '../world/grid.js';
import {
  cols,
  corners,
  centre,
  bareHeight,
  direction,
  maskIndex,
  rows,
  tilePoint,
  tiles,
  unit,
} from '../world/surface.js';
import { surface } from './look.js';
import { shapeGeometry } from './rocks.js';
import { surfaceFrame } from './scenery.js';

// A thin zigzag, one metre long, that tapers at both ends.
function crackGeometry() {
  const line = [
    [-0.5, 0.02],
    [-0.31, -0.05],
    [-0.12, 0.045],
    [0.07, -0.03],
    [0.26, 0.06],
    [0.5, 0],
  ];
  const wide = [0, 0.02, 0.028, 0.024, 0.014, 0];
  const corner = (i, side) => [line[i][0], 0.5, line[i][1] + side * wide[i]];
  const position = [];
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b, c, d] = [corner(i, -1), corner(i, 1), corner(i + 1, 1), corner(i + 1, -1)];
    position.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function createLitter(world, group) {
  const { seed, radius } = world;
  const names = new Set(LITTER.kinds.flat().map(([shape]) => shape));
  const meshes = {};
  for (const name of names) {
    const crack = name === 'crack';
    const material = surface(
      new T.MeshStandardMaterial({ roughness: 0.9, flatShading: true, envMapIntensity: 0.3 }),
    );
    const mesh = new T.InstancedMesh(
      crack ? crackGeometry() : shapeGeometry(name),
      material,
      LITTER.capacity,
    );
    mesh.receiveShadow = true;
    mesh.castShadow = !crack;
    mesh.count = 0;
    group.add(mesh);
    meshes[name] = mesh;
  }
  const up = new T.Vector3(),
    frame = new T.Matrix4(),
    item = new T.Object3D(),
    tint = new T.Color();
  const last = new T.Vector3();
  let lastBuilt;

  function scatter(id) {
    if (world.flags[id] & (FLAGS.building | FLAGS.ruin)) return;
    const kinds = LITTER.kinds[world.biome[id]];
    const roll = n => hash(seed ^ 0x51ed, id, n, 31);
    const [least, most] = LITTER.each;
    const count = least + Math.floor(roll(0) * (most - least + 1));
    const spots = [];
    const quads = [];
    tiles(centre(world, id), corners(world, id), (o, a, b, c, t) => quads.push([o, a, b, c, t]));
    for (let k = 0; k < count; k++) {
      const [o, a, b, c, t] = quads[Math.floor(roll(9 * k + 1) * 6)];
      const [u, v] = [roll(9 * k + 2), roll(9 * k + 3)];
      const cell = maskIndex(t, Math.floor(u * cols), Math.floor(v * rows));
      if (!coverOf(world, id)?.covered[cell]) spots.push([k, unit(tilePoint(o, a, b, c, u, v))]);
    }
    for (const [k, p] of spots) {
      if (p[2] > Math.cos(LITTER.clear / radius)) continue;
      const [shape, color, w, h] = kinds[Math.floor(roll(9 * k + 4) * kinds.length)];
      const mesh = meshes[shape];
      if (mesh.count >= LITTER.capacity) continue;
      const size = 0.65 + 0.7 * roll(9 * k + 5);
      const crack = shape === 'crack';
      const tall = crack ? h : h * Math.min(1.1, size);
      surfaceFrame(frame, up.fromArray(p), radius + bareHeight(world, id, p));
      // Splinters are measured from their foot, everything else from its middle.
      item.position.set(0, shape === 'blade' ? -0.03 : crack ? 0 : tall * 0.42, 0);
      item.rotation.set(0, roll(9 * k + 6) * 2 * Math.PI, crack ? 0 : (roll(9 * k + 7) - 0.5) * 0.5, 'YXZ');
      const round = shape === 'pebble' ? 0.5 : shape === 'crack' || shape === 'block' ? 1 : 0.6;
      item.scale.set(
        w * size * round,
        shape === 'pebble' ? tall * 0.55 : tall,
        w * size * round * (0.75 + 0.3 * roll(9 * k + 8)),
      );
      item.updateMatrix();
      mesh.setMatrixAt(mesh.count, frame.multiply(item.matrix));
      mesh.setColorAt(mesh.count++, tint.setHex(color).multiplyScalar(0.85 + 0.3 * roll(9 * k + 9)));
    }
  }

  // Scatter again after a short walk, or when something has been built.
  return (at, built) => {
    if (built === lastBuilt && last.distanceToSquared(at) * radius ** 2 < SCENERY.rebuildDistance ** 2)
      return;
    last.copy(at);
    lastBuilt = built;
    for (const mesh of Object.values(meshes)) mesh.count = 0;
    const start = regionAt(world, ...at.toArray());
    const seen = new Set([start]);
    for (const id of seen) {
      scatter(id);
      for (const next of neighbours(world, id)) {
        const p = direction(world, next);
        if (Math.hypot(p[0] - at.x, p[1] - at.y, p[2] - at.z) * radius < LITTER.range) seen.add(next);
      }
    }
    for (const mesh of Object.values(meshes)) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  };
}
