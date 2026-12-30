// The colonists: asleep in their pods, and walking out of the door at the end.
import * as T from 'three';
import { hasKit, kitFigure } from './kit.js';
import { BLUE, box, cyl, mk, RUST, sph, YEL } from './models.js';

const KINDS = ['settlerA', 'settlerB', 'settlerC', 'settlerD'];
const SCALE = 2.15; // The kit makes them knee high.
const STRIDE = 3.4; // Radians of leg swing for each metre walked.

function plain(n) {
  const g = new T.Group();
  mk(g, cyl(0.2, 0.26, 0.75, 12), [BLUE, RUST, YEL, 0x6fb4e8][n % 4], 0, 0.95);
  mk(g, sph(0.19), 0xe9b08f, 0, 1.52);
  for (const x of [-0.12, 0.12]) mk(g, box(0.14, 0.6, 0.16), 0x33272e, x, 0.3);
  return g;
}

// Stands on its own origin, facing +Z. `joints` is null without the kit.
export function colonist(n) {
  const g = new T.Group();
  if (!hasKit()) {
    g.add(plain(n));
    return Object.assign(g, { joints: null });
  }
  const figure = kitFigure(KINDS[n % KINDS.length]);
  // The kit leaves its models off to one side of their own origin, facing -Z.
  figure.position.set(2 * SCALE, 0, 1.5 * SCALE);
  figure.rotation.y = Math.PI;
  figure.scale.setScalar(SCALE);
  g.add(figure);
  g.joints = figure.joints;
  return g;
}

// `moving` fades the walk into standing still.
export function walk(figure, metres, moving, time = 0) {
  const { joints } = figure;
  if (!joints) return;
  const swing = Math.sin(metres * STRIDE) * 0.62 * moving;
  joints.legLeft.rotation.x = swing;
  joints.legRight.rotation.x = -swing;
  joints.armLeft.rotation.x = -swing * 0.8;
  joints.armRight.rotation.x = swing * 0.8;
  // Standing still, they look around.
  joints.head.rotation.y = (1 - moving) * 0.55 * Math.sin(time * 0.7);
  joints.head.rotation.x = (1 - moving) * 0.16;
}

export function wave(figure, time) {
  if (figure.joints) figure.joints.armRight.rotation.set(0, 0, 2.5 + 0.35 * Math.sin(time * 7));
}
