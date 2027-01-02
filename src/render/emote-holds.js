// How a hand holds the things in an emote. A place on a hand is [thumb, fingers, palm] in metres
// from the middle of the palm: towards the thumb, along the fingers, and out of the palm. What
// is held hangs from the hand, so it can never slip through the fingers.
import * as T from 'three';

const PALM = 0.085; // From the wrist to the middle of the palm.
const GLOVE = 1.196; // How thick a suit glove is, in emotes.js.
const v3 = (...a) => new T.Vector3(...a);

// The wrist's own axes: fingers point along -Y, the thumb along +Z, and the palm faces inwards.
const inWrist = (side, [thumb, fingers, palm]) => [side === 'R' ? palm : -palm, -fingers, thumb];
const onWrist = (side, [thumb, fingers, palm]) => inWrist(side, [thumb, PALM + fingers, palm]);

// Turns a thing so that its own x, y and z run along three directions of the hand.
const turned = (side, x, y, z) =>
  new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().makeBasis(...[x, y, z].map(way => v3(...inWrist(side, way)))),
  );

// A pen goes between the tips of the thumb and first finger, and rests behind the thumb.
const PINCH = [0.033, 0.112, 0.076].map((v, i) => v * GLOVE - (i === 1 ? PALM : 0));
const PEN = v3(0.14, -0.433, -0.89).normalize().toArray();
const onPen = far => PINCH.map((v, i) => v + PEN[i] * far);
export const NIB = onPen(-0.035);

// A fist through the handle of a mug, which stands out in front of the fingers.
const HANDLE = { r: 0.009, far: 0.1, high: 0.0175 };
export const MUG = [-HANDLE.high, 0.08 * GLOVE - PALM, 0.018 * GLOVE + HANDLE.r + HANDLE.far];
const hold = (side, place, turn) => ({ side, position: onWrist(side, place), turn });
export const HELD = {
  mug: hold('R', MUG, turned('R', [0, 0, -1], [1, 0, 0], [0, -1, 0])),
  // By one edge, with the thumb on the side that is read.
  letter: hold('R', [0.04, 0.165, 0.0235], turned('R', [0, -1, 0], [1, 0, 0], [0, 0, 1])),
  // Flat on the palm, with the thumb over the top.
  stack: hold('L', [0, 0.078, 0.043], turned('L', [1, 0, 0], [0, 0, 1], [0, 1, 0])),
  pen: {
    side: 'R',
    position: onWrist('R', onPen(0.043)),
    turn: new T.Quaternion().setFromUnitVectors(v3(0, 1, 0), v3(...inWrist('R', PEN))),
  },
};

// The shape of a hand around each. See SHAPES in emotes.js.
export const HOLDING = {
  mug: { wrap: { r: HANDLE.r / GLOVE, lean: 0 } },
  edge: { curl: [16, 14, 8], thumb: [0.046, 0.06, -0.037] },
  // Flat behind something stiff.
  board: { curl: [1, 1, 1], thumb: [0.05, 0.045, -0.046] },
  stack: { curl: [14, 18, 12], thumb: [0.046, 0.062, -0.066] },
  pen: {
    curl: [
      [40, 50, 30],
      [52, 60, 35],
      [64, 72, 45],
      [72, 78, 50],
    ],
    thumb: [0.034, 0.05, -0.068],
  },
};

// Where the palm has to be for one place on the hand to touch `point`, with the fingers along
// `aim` and the palm facing `palm`. Gives everything a move has to say about that hand.
export function handAt(side, point, aim, palm, [thumb, fingers, out]) {
  const a = v3(...aim).normalize();
  const p = v3(...palm);
  p.addScaledVector(a, -p.dot(a)).normalize();
  const across = side === 'R' ? a.clone().cross(p) : p.clone().cross(a);
  const middle = v3(...point)
    .addScaledVector(a, -fingers)
    .addScaledVector(p, -out)
    .addScaledVector(across, -thumb);
  return { [`${side}w`]: middle.toArray(), [`aim${side}`]: a.toArray(), [`palm${side}`]: p.toArray() };
}

// A place on something that stands at `position`, turned by `turn`, and its own directions.
export function onProp({ position, turn }) {
  const q = new T.Quaternion().setFromEuler(new T.Euler(...turn));
  return {
    spot: (...at) =>
      v3(...at)
        .applyQuaternion(q)
        .add(v3(...position))
        .toArray(),
    way: (...at) =>
      v3(...at)
        .applyQuaternion(q)
        .toArray(),
  };
}
