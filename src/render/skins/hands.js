// Moving skins on the hands the player sees in first person. Those hands are built with
// each tool, not with the contractor, so the moving textures are laid on them here. A
// sleeve is measured as if it hung from the elbow of a contractor who stands still, and so
// it shows the same picture as the sleeve seen from outside.
import * as T from 'three';
import { Form } from '../form.js';
import { handPaint, handZones, paintAt, setClock, TEXTURES } from './textures.js';

const { PI, cos, min, sin } = Math;
const TAU = 2 * PI;
const WRIST = -0.215; // Metres from the elbow of a contractor, in cast.js.
const ELBOW = [0.29, 0.99, 0]; // The left one, from the ground between the feet.
const SIZE = 1.1; // A sleeve on a tool is this much thinner than one on a contractor.
const WRISTS = new T.Vector3(); // Where every hand starts.
const TIPS = new T.Vector3(0, 0.19, 0);
const DOWN = new T.Vector3(0, -1, 0);
const LAMPS = 8;

const line = new T.Line3();
const near = new T.Vector3();

// From the axes of a hand to those of a contractor's own elbow. First the forearm is turned
// straight down the hand, then the hand is turned to hang at the side.
function toLimb({ back, side }) {
  const s = side === 'left' ? 1 : -1;
  const turn = new T.Quaternion().setFromUnitVectors(back, DOWN);
  return new T.Matrix4()
    .makeTranslation(0, WRIST, 0)
    .multiply(
      new T.Matrix4().makeBasis(new T.Vector3(0, 0, s), new T.Vector3(0, -1, 0), new T.Vector3(s, 0, 0)),
    )
    .multiply(new T.Matrix4().makeRotationFromQuaternion(turn))
    .scale(new T.Vector3(SIZE, SIZE, SIZE));
}

// What hand() in cast.js noted about one arm, ready to measure its corners.
function armOf(arm, world) {
  const from = new T.Matrix4().multiplyMatrices(world, arm.matrix).invert();
  const reach = (tip, p) => line.set(WRISTS, tip).closestPointToPoint(p, true, near).distanceTo(p);
  return {
    s: arm.side === 'left' ? 1 : -1,
    limb: toLimb(arm).multiply(from),
    // How far a corner is from the middle of this arm, in its own size.
    away(corner) {
      const p = corner.clone().applyMatrix4(from);
      return min(reach(TIPS, p), reach(arm.back, p));
    },
  };
}

// Lights round the cuff, in the middle of the eighths that the texture lights in turn. They
// are only painted here, so they need no drawing of their own.
function cuffLights(arm, color) {
  const f = new Form({ matrix: arm.matrix.clone().multiply(toLimb(arm).invert()) });
  for (let i = 0; i < LAMPS; i++) {
    const a = (TAU * i) / LAMPS;
    f.blob(color, [sin(a) * 0.069, WRIST + 0.088, cos(a) * 0.069], [0.0085, 0.013, 0.0085], 0, 0, 1);
  }
  return f.done();
}

// Lays the moving texture of `look` on every hand in a model. Call it before the model is
// batched. Nothing happens to a skin that keeps still.
export function movingHands(model, look) {
  if (!look.texture) return model;
  const zones = handZones(look.texture);
  if (!zones.length) return model; // Some skins only move below the neck or on the hat.
  const { lights } = TEXTURES[look.texture];
  const material = handPaint(look.texture, look.finish);
  model.updateMatrixWorld(true);
  const hands = [];
  model.traverse(part => part.userData.hand && hands.push(part));
  for (const hand of hands) {
    const arms = [];
    hand.traverse(part => {
      for (const arm of part.userData.arms ?? []) arms.push({ part, arm });
    });
    if (!arms.length) continue;
    if (lights)
      for (const { part, arm } of arms) {
        const lamps = cuffLights(arm, lights);
        part.add(lamps);
        lamps.updateWorldMatrix(true, true);
      }
    const measured = arms.map(({ part, arm }) => armOf(arm, part.matrixWorld));
    hand.traverse(mesh => {
      if (mesh.isMesh && mesh.material.vertexColors) lay(mesh, measured, zones, material);
    });
  }
  return model;
}

// Call for every picture, with the clock the crew's skins use.
export function moveHands(look, time) {
  if (look.texture) setClock(look.texture, time);
}

function lay(mesh, arms, zones, material) {
  const { position, normal, color } = mesh.geometry.attributes;
  const [body, limb, face] = Array.from({ length: 3 }, () => new Float32Array(position.count * 3));
  const drawn = new Float32Array(position.count);
  const corners = [0, 1, 2].map(() => new T.Vector3());
  const at = new T.Vector3();
  const middle = new T.Vector3();
  // Three corners at a time, so that no facet is shared between two arms.
  for (let i = 0; i < position.count; i += 3) {
    middle.set(0, 0, 0);
    corners.forEach((corner, k) => {
      corner.fromBufferAttribute(position, i + k).applyMatrix4(mesh.matrixWorld);
      middle.addScaledVector(corner, 1 / 3);
    });
    const arm = arms.reduce((best, next) => (next.away(middle) < best.away(middle) ? next : best));
    corners.forEach((corner, k) => {
      const n = i + k;
      at.copy(corner)
        .applyMatrix4(arm.limb)
        .toArray(limb, n * 3);
      at.x += arm.s * ELBOW[0];
      at.y += ELBOW[1];
      at.toArray(body, n * 3);
      at.fromBufferAttribute(normal, n).transformDirection(mesh.matrixWorld);
      at.transformDirection(arm.limb);
      // Body parts are drawn with Z up, and the textures count on it.
      face.set([at.x, -at.z, at.y], n * 3);
      drawn[n] = paintAt(color, n, zones);
    });
  }
  const set = (name, array, size) => mesh.geometry.setAttribute(name, new T.BufferAttribute(array, size));
  set('bodyAt', body, 3);
  set('limbAt', limb, 3);
  set('faceAt', face, 3);
  set('zoneAt', drawn, 1);
  mesh.material = material;
}
