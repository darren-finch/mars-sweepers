// The contractor in an open seat. They lean into turns, sink back when it pulls away, and
// are thrown about by the ground.
import * as T from 'three';
import { calm } from '../core/util.js';
import { SEAT } from '../data/motion.js';
import { contractorFigure } from './cast.js';
import { grasp } from './pose.js';
import { clamp, Spring } from './springs.js';

const HEIGHT = 0.52;
const BACK = -0.02;
const SIDES = [
  ['L', 1],
  ['R', -1],
];

// `helm` is how high the steering wheel is in the vehicle, and how far back.
export function createDriver([high, far]) {
  const figure = contractorFigure();
  // The kit faces +Z and vehicles face -Z.
  figure.rotation.y = Math.PI;
  const [lean, back, bump, look] = Array.from({ length: 4 }, () => new Spring(SEAT.spring));
  const palm = new T.Vector3();
  const away = new T.Quaternion();
  const { torso, hips } = figure.joints;
  let speed = 0,
    before = 0,
    bounce = 0;

  function sit() {
    const turn = (joint, x, y = 0, z = 0) => figure.joints[joint].rotation.set(x, y, z);
    figure.position.set(0, HEIGHT + bump.at * 0.5, BACK);
    turn('torso', 0.1 - back.at + bump.at * 1.6, lean.at * 0.3, -lean.at);
    turn('head', -0.06 + back.at * 0.7 - bump.at * 2.4, look.at, lean.at * 0.6);
    for (const [side, s] of SIDES) {
      turn('thigh' + side, -1.42 - bump.at, 0, s * 0.12);
      turn('shin' + side, 1.15 + bump.at);
      // The hands stay on the rim however the rest of them is thrown about.
      const { radius, tilt, below, steer } = SEAT.rim;
      const round = below - s * look.at * steer;
      const near = radius * Math.sin(round);
      palm.set(
        s * radius * Math.cos(round),
        high - near * Math.cos(tilt) - figure.position.y,
        BACK - far - near * Math.sin(tilt),
      );
      palm.sub(hips.position).sub(torso.position).applyQuaternion(away.copy(torso.quaternion).invert());
      grasp(figure.joints, [side, s], palm);
    }
  }
  sit();
  return {
    figure,
    // `moved` is in metres and `turned` in radians, to the left, since the last picture.
    drive(moved, turned, time) {
      const now = performance.now() / 1000;
      const dt = now - before;
      before = now;
      if (!calm && dt > 0 && dt < 0.5) {
        const going = moved / dt;
        const gain = clamp((going - speed) / dt, -12, 12);
        speed += (going - speed) * (1 - Math.exp(-dt * 10));
        const rate = clamp(turned / dt, -2.5, 2.5);
        lean.to(rate * SEAT.lean, dt);
        look.to(rate * 0.28, dt);
        back.to(gain * SEAT.surge, dt);
        // A knock about every metre and a half, harder the faster it goes.
        bounce += Math.abs(moved);
        if (bounce > 1.5) {
          bounce = Math.random() * 0.8;
          bump.push((Math.random() - 0.35) * SEAT.bump * Math.min(16, Math.abs(speed)) * 2);
        }
        bump.to(0, dt);
        sit();
      }
      // Last, because hair follows the body.
      if (!calm) figure.tick?.(time, now);
    },
  };
}
