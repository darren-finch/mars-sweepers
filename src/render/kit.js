// Placing shared parts in a model, and the paint they and the machines are drawn with.
// The parts themselves are in parts.js.
import * as T from 'three';
import { surface } from './look.js';
import { FIGURES, partGeometry } from './parts.js';

// Vertex colours, plus lamps that shine by themselves. One material serves every
// machine and every shared part.
export const paintedMaterial = (dust = 0.45) =>
  surface(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.58, metalness: 0.04 }), {
    dust,
    painted: true,
  });

let paint;
export const kitPaint = () => (paint ??= paintedMaterial(0));

export function kit(group, name, x = 0, y = 0, z = 0, scale = 1, turn = 0) {
  const mesh = new T.Mesh(partGeometry(name), kitPaint());
  mesh.position.set(x, y, z);
  if (typeof scale === 'number') mesh.scale.setScalar(scale);
  else mesh.scale.set(...scale);
  mesh.rotation.y = turn;
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

// A jointed model. `joints` holds every piece by name, ready to be turned.
export function kitFigure(name) {
  const figure = new T.Group();
  figure.joints = {};
  for (const [piece, parent, height] of FIGURES[name]) {
    const joint = new T.Group();
    joint.position.y = height;
    kit(joint, `${name}/${piece}`);
    (figure.joints[parent] ?? figure).add(joint);
    figure.joints[piece] = joint;
  }
  return figure;
}
