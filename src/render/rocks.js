// Draws the rocks listed in src/world/rocks.js, one instanced mesh for each shape. The
// ground and the orbit view both use this, so they match.
import * as T from 'three';
import { hullTriangles } from '../world/hull.js';
import { rockParts, SHAPES } from '../world/rocks.js';
import { surface } from './look.js';

// Roughness, metalness and anything else a shape's stone needs.
const STONE = {
  boulder0: [0.95],
  boulder1: [0.95],
  boulder2: [0.95],
  plate0: [0.94],
  plate1: [0.94],
  iron: [0.34, 0.84],
  pebble: [0.9],
  column: [0.72, 0.08],
  block: [0.34],
  blade: [0.1, 0.2, { transparent: true, opacity: 0.86 }],
};

export function shapeGeometry(name) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(hullTriangles(SHAPES[name]).flat(), 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function createRocks(group, world, capacity) {
  let frame;
  const part = new T.Object3D();
  const matrix = new T.Matrix4();
  const tint = new T.Color();
  const batches = [];
  const batch = (geometry, roughness, metalness = 0, extra = {}) => {
    const material = surface(
      new T.MeshStandardMaterial({
        roughness,
        metalness,
        flatShading: true,
        envMapIntensity: metalness || roughness < 0.4 ? 0.8 : 0.25,
        ...extra,
      }),
    );
    const mesh = new T.InstancedMesh(geometry, material, capacity);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.count = 0;
    group.add(mesh);
    batches.push(mesh);
    return mesh;
  };
  const stones = Object.fromEntries(
    Object.entries(STONE).map(([name, look]) => [name, batch(shapeGeometry(name), ...look)]),
  );

  function put(mesh, color, x, y, z, w, h, d, yaw = 0, tilt = 0, shade = 1) {
    if (mesh.count >= capacity) return;
    part.position.set(x, y, z);
    part.rotation.set(0, yaw, tilt, 'YXZ');
    part.scale.set(w, h, d);
    part.updateMatrix();
    matrix.multiplyMatrices(frame, part.matrix);
    mesh.setMatrixAt(mesh.count, matrix);
    mesh.setColorAt(mesh.count++, tint.setHex(color).multiplyScalar(shade));
  }

  // The frame stands on bare ground. Returns true for a gas vent.
  function dress(id, matrixOnGround) {
    frame = matrixOnGround;
    const { parts, vent } = rockParts(world, id);
    for (const { shape, color, x, y, z, w, h, d, yaw, tilt, shade } of parts)
      put(stones[shape], color, x, y, z, w, h, d, yaw, tilt, shade);
    return vent;
  }

  function upload(mesh) {
    mesh.visible = mesh.count > 0;
    if (!mesh.visible) return;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }
  return {
    batch,
    stones,
    put(matrixOnGround, ...rest) {
      frame = matrixOnGround;
      put(...rest);
    },
    dress,
    upload,
    clear() {
      for (const mesh of batches) mesh.count = 0;
    },
    finish() {
      for (const mesh of batches) upload(mesh);
    },
  };
}
