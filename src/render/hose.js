// The ribbed hose from a backpack vac to the pack, for a whole contractor. Both of its ends
// move, so its corners are laid along a new curve for every picture.
import * as T from 'three';
import { batchModel, DARK, mk, STEEL } from './models.js';
import { drum, loop } from './tool-shapes.js';

const STEPS = 28; // Places along the curve where its direction is worked out.
const RIBS = 24;
const R = 0.031;
const RUBBER = 0x4a4448;

const at = new T.Vector3();
const way = new T.Vector3();
const over = new T.Quaternion();
const turns = Array.from({ length: STEPS + 1 }, () => new T.Quaternion());
const spots = turns.map(() => new T.Vector3());
const ways = turns.map(() => new T.Vector3());
const turn = new T.Quaternion();
const frame = new T.Matrix4();
const curve = new T.CatmullRomCurve3([], false, 'centripetal');

// The corners of a straight hose, in rings that bend together.
function rowsOf(straight, facing) {
  const rows = new Map();
  for (let i = 0; i < straight.length; i += 3) {
    const along = Math.max(0, Math.min(0.9999, straight[i + 2])) * STEPS;
    const name = along.toFixed(3);
    const k = Math.floor(along);
    if (!rows.has(name)) rows.set(name, { k, part: along - k, corners: [] });
    const n = Array.from(facing.subarray(i, i + 3));
    rows.get(name).corners.push({ i, x: straight[i], y: straight[i + 1], n });
  }
  return [...rows.values()];
}

// A metre of hose along +z. `lay(points)` bends it to run through them, whatever the length.
export function createHose() {
  const model = new T.Group();
  const pipe = new T.CylinderGeometry(R, R, 1, 10, STEPS, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  mk(model, pipe, DARK);
  for (let i = 1; i < RIBS; i++) mk(model, loop(R + 0.001, 0.0055, 12), RUBBER, 0, 0, i / RIBS);
  for (const z of [0, 0.95]) mk(model, drum(0.043, 0.043, 0.05, { sides: 14 }), STEEL, 0, 0, z);
  batchModel(model);
  const meshes = [];
  model.traverse(part => part.isMesh && meshes.push(part));
  const parts = meshes.map(mesh => {
    const { position, normal } = mesh.geometry.attributes;
    // It is somewhere else for every picture, so its old outline says nothing.
    mesh.frustumCulled = false;
    return { position, normal, rows: rowsOf(position.array, normal.array) };
  });

  function lay(points) {
    curve.points = points;
    for (let i = 0; i <= STEPS; i++) {
      curve.getPoint(i / STEPS, spots[i]);
      curve.getTangent(i / STEPS, ways[i]);
      // Each piece turns only as far as the curve does, so the hose never twists.
      if (i) turns[i].copy(turns[i - 1]).premultiply(over.setFromUnitVectors(ways[i - 1], ways[i]));
      else turns[0].setFromUnitVectors(way.set(0, 0, 1), ways[0]);
    }
    // Done by hand, because there are thousands of corners and this is for every picture.
    for (const { position, normal, rows } of parts) {
      for (const { k, part, corners } of rows) {
        turn.copy(turns[k]).slerp(turns[k + 1], part);
        at.lerpVectors(spots[k], spots[k + 1], part);
        const [xx, xy, xz, , yx, yy, yz, , zx, zy, zz] = frame.makeRotationFromQuaternion(turn).elements;
        for (const { i, x, y, n } of corners) {
          position.array[i] = at.x + xx * x + yx * y;
          position.array[i + 1] = at.y + xy * x + yy * y;
          position.array[i + 2] = at.z + xz * x + yz * y;
          normal.array[i] = xx * n[0] + yx * n[1] + zx * n[2];
          normal.array[i + 1] = xy * n[0] + yy * n[1] + zy * n[2];
          normal.array[i + 2] = xz * n[0] + yz * n[1] + zz * n[2];
        }
      }
      position.needsUpdate = normal.needsUpdate = true;
    }
  }
  return { model, lay };
}
