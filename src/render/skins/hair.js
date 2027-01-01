// Hair with weight. Each strand is a chain of points held at one end. It lags behind when
// the head moves, catches the air it moves through, hangs by Mars gravity, and lies on the
// helmet and the shoulders. Nothing here is played back: it all follows the head.
//
// Points are kept in the axes of the head. When the head moves, their past is moved the
// other way, which is what makes them lag behind it.
import * as T from 'three';
import { LANDING } from '../../data/landing.js';
import { clearOfHelmet } from './shapes.js';

const { abs, ceil, exp, hypot, max, min, sin } = Math;
export const POINTS = 14; // Along each strand.
const MIDDLE = 0.18; // The middle of the helmet, above the neck.
const HAIR = {
  step: 1 / 130, // Seconds. Short, so that a fast turn can't throw a strand through the head.
  passes: 5, // How often each step puts the lengths right.
  root: 800, // How hard the comb's work holds, at the root and at the tip.
  tip: 16,
  inner: 1.6, // How fast a swing dies down by itself.
  drag: 3.4, // How hard air pulls.
  rub: 9, // How hard hair that touches the head stays where it is.
  gale: 14, // Metres a second. Faster air than this pulls no harder.
  breeze: 1.1, // Metres a second, when nobody moves.
  even: 0.035, // Seconds. Evens out the small hops of a body that moves less often than it is drawn.
  shoulders: -0.01, // No hair goes lower than this.
};
// Points this many apart are never closer than this share of the hair between them.
const BEND = [
  [2, 0.96],
  [5, 0.8],
];
const LEAP = 4; // Metres. Further than this in one picture is travel by some other means.
const LAG = 0.25; // Seconds. After a longer wait the hair is simply carried along.

const ease = t => t * t * (3 - 2 * t);
const between = (a, b, v) => ease(max(0, min(1, (v - a) / (b - a))));
export const unit = v => {
  const long = hypot(...v);
  return v.map(k => k / long);
};

// Where the head is, and which way is up there. On the planet both are measured from its
// middle, because the scene itself moves with the camera. Returns how much livelier turns
// should feel than they are, which something on the way up can ask for.
const whole = new T.Matrix4();
function standing(object, p, q, up) {
  object.updateMatrix();
  whole.copy(object.matrix);
  let at = object.parent;
  let lively = 0;
  for (; at && !at.userData.ground; at = at.parent) {
    at.updateMatrix();
    lively += at.userData.lively ?? 0;
    whole.premultiply(at.matrix);
  }
  p.setFromMatrixPosition(whole);
  q.setFromRotationMatrix(whole);
  if (at) up.copy(p).normalize();
  else up.set(0, 1, 0);
  return lively;
}

// `object` is what carries the hair: the axes of the head.
export function createHair(object) {
  const strands = [];
  const was = { p: new T.Vector3(), q: new T.Quaternion() };
  const is = { p: new T.Vector3(), q: new T.Quaternion() };
  // Where the head really is, and the same evened out once. `is` is evened out twice.
  const [real, eased] = [0, 1].map(() => ({ p: new T.Vector3(), q: new T.Quaternion() }));
  const [from, to] = [0, 1].map(() => ({ p: new T.Vector3(), q: new T.Quaternion() }));
  const [up, wind, pull, side] = Array.from({ length: 4 }, () => new T.Vector3());
  const back = new T.Quaternion();
  const shift = new T.Matrix4();
  let before = null;

  // One step of `h` seconds. `shift` takes a place from the last step's axes to this one's.
  function step(h, time) {
    const m = shift.elements;
    const still = 1 - exp(-HAIR.inner * h);
    const rub = 1 - exp(-HAIR.rub * h);
    for (const { now, past, rest, long, along, hold, lift, light, phase } of strands) {
      for (let i = 1; i < POINTS; i++) {
        const [a, b] = [now[i], past[i]];
        const [x, y, z] = a;
        // Where it is and was, seen from where the head is now.
        const ax = m[0] * x + m[4] * y + m[8] * z + m[12];
        const ay = m[1] * x + m[5] * y + m[9] * z + m[13];
        const az = m[2] * x + m[6] * y + m[10] * z + m[14];
        const bx = m[0] * b[0] + m[4] * b[1] + m[8] * b[2] + m[12];
        const by = m[1] * b[0] + m[5] * b[1] + m[9] * b[2] + m[13];
        const bz = m[2] * b[0] + m[6] * b[1] + m[10] * b[2] + m[14];
        let [vx, vy, vz] = [(ax - bx) / h, (ay - by) / h, (az - bz) / h];

        // Air, and the eddies in it. Hair lying on the head is sheltered from most of it.
        let [wx, wy, wz] = [wind.x - vx, wind.y - vy, wind.z - vz];
        const fast = hypot(wx, wy, wz);
        const open = 0.25 + 0.75 * between(0.01, 0.07, hypot(x, y, z - MIDDLE) - 0.2);
        const eddy = 0.3 * min(fast, HAIR.gale);
        const beat = time * (7 + 1.3 * min(fast, HAIR.gale)) - i * 0.62 + phase * 6.3;
        const cap = min(1, HAIR.gale / (fast || 1));
        wx = wx * cap + eddy * sin(beat * 0.71 + phase * 20);
        wy = wy * cap + eddy * 0.4 * sin(beat * 0.53);
        wz = wz * cap + eddy * sin(beat);
        const caught = (1 - exp(-HAIR.drag * light * h)) * open;
        // The combed shape is how it hangs with the head upright, so only a lean adds weight.
        vx += wx * caught + (pull.x - hold[i] * (x - rest[i][0])) * h;
        vy += wy * caught + (pull.y - hold[i] * (y - rest[i][1])) * h;
        vz += wz * caught + (pull.z - hold[i] * (z - rest[i][2])) * h;

        b[0] = ax;
        b[1] = ay;
        b[2] = az;
        const nx = ax + vx * h;
        const ny = ay + vy * h;
        const nz = az + vz * h;
        a[0] = nx + (x - nx) * still;
        a[1] = ny + (y - ny) * still;
        a[2] = nz + (z - nz) * still;
        const [ox, oy, oz] = a;
        touch(a, lift);
        if (a[0] !== ox || a[1] !== oy || a[2] !== oz) {
          a[0] += (x - a[0]) * rub;
          a[1] += (y - a[1]) * rub;
          a[2] += (z - a[2]) * rub;
        }
      }
      for (let pass = 0; pass < HAIR.passes; pass++) {
        for (let i = 1; i < POINTS; i++) reach(now[i - 1], now[i], long[i], i === 1 ? 0 : 0.5, 1);
        // It bends, but it does not fold.
        for (const [span, least] of BEND)
          for (let i = span; i < POINTS; i++)
            reach(
              now[i - span],
              now[i],
              least * (along[i] - along[i - span]),
              i === span ? 0 : 0.5,
              0.6,
              true,
            );
      }
      for (let i = 1; i < POINTS; i++) {
        touch(now[i], lift);
        // Whatever the passes left is taken out here, without giving it any speed.
        const [x, y, z] = now[i];
        reach(now[i - 1], now[i], long[i], 0, 1);
        touch(now[i], lift);
        past[i][0] += (now[i][0] - x) * 0.9;
        past[i][1] += (now[i][1] - y) * 0.9;
        past[i][2] += (now[i][2] - z) * 0.9;
      }
    }
  }

  return {
    // A strand that lies along `rest`, `lift` above the head. Returns its frames: where each
    // point is, which way is across it, and which way is out.
    strand(rest, { lift, light = 1, phase = 0 }) {
      const strand = {
        rest,
        lift,
        light,
        phase,
        now: rest.map(at => [...at]),
        past: rest.map(at => [...at]),
        long: rest.map((at, i) => (i ? hypot(...at.map((v, k) => v - rest[i - 1][k])) : 0)),
        hold: rest.map((_, i) => {
          const t = (i - 1) / (POINTS - 2);
          return HAIR.root * (HAIR.tip / HAIR.root) ** min(1, max(0, t) * 1.5);
        }),
      };
      let sum = 0;
      strand.along = strand.long.map(v => (sum += v));
      strand.frames = strand.now.map(at => ({ at, across: [1, 0, 0], out: [0, 0, 1] }));
      strands.push(strand);
      lay(strand.frames);
      return strand.frames;
    },
    // Call for every picture, once the body is posed. `clock` is in seconds.
    // `lift` blows it upwards, as a share of gravity.
    move(clock, lift = 0) {
      const lively = standing(object, real.p, real.q, up);
      const gap = before === null ? Infinity : clock - before;
      before = clock;
      if (gap > 0 && gap < LAG && real.p.distanceTo(is.p) < LEAP) {
        const share = 1 - exp(-gap / HAIR.even);
        follow(eased, real, share);
        follow(is, eased, share);
        const steps = ceil(gap / HAIR.step);
        // The breeze keeps its direction while the contractor turns. It comes and goes.
        side.set(0.36, 0.1, 0.93).cross(up).normalize();
        const gust = HAIR.breeze * (0.55 + 0.45 * sin(clock * 0.9) * sin(clock * 0.37 + 1));
        // A gentle turn gains the most. A fast one needs no help.
        const spin = was.q.angleTo(is.q) / gap;
        const gain = lively && spin > 1e-3 ? 1 + (lively * Math.tanh(spin / 1.5)) / spin : 1;
        from.p.copy(was.p);
        from.q.copy(was.q);
        for (let i = 1; i <= steps; i++) {
          to.p.lerpVectors(was.p, is.p, i / steps);
          to.q.slerpQuaternions(was.q, is.q, i / steps);
          back.copy(to.q).invert();
          pull.copy(from.p).sub(to.p).applyQuaternion(back);
          from.q.premultiply(back);
          if (gain > 1) {
            // The same turn, but `gain` times as far.
            const half = Math.acos(min(1, abs(from.q.w)));
            const grown = half > 1e-7 ? sin(half * gain) / sin(half) : gain;
            const way = from.q.w < 0 ? -grown : grown;
            from.q.set(from.q.x * way, from.q.y * way, from.q.z * way, Math.cos(half * gain));
          }
          shift.makeRotationFromQuaternion(from.q).setPosition(pull);
          wind.copy(side).multiplyScalar(gust).applyQuaternion(back);
          pull.copy(up).multiplyScalar(-LANDING.gravity).applyQuaternion(back);
          pull.z += LANDING.gravity * (1 + lift);
          step(gap / steps, clock - gap + (gap * i) / steps);
          from.p.copy(to.p);
          from.q.copy(to.q);
        }
        for (const { frames } of strands) lay(frames);
      } else if (gap !== 0) {
        follow(eased, real, 1);
        follow(is, real, 1);
        for (const { now, past } of strands)
          past.forEach((at, i) => at.forEach((_, k) => (at[k] = now[i][k])));
      }
      was.p.copy(is.p);
      was.q.copy(is.q);
    },
  };
}

function follow(one, other, share) {
  one.p.lerp(other.p, share);
  one.q.slerp(other.q, share);
}

// Out of the head, and off the shoulders.
function touch(at, lift) {
  if (at[2] < HAIR.shoulders) at[2] = HAIR.shoulders;
  const far = at[0] ** 2 + at[1] ** 2 + (at[2] - MIDDLE) ** 2;
  if (far < 0.06) clearOfHelmet(at, lift); // Nothing of the helmet is further out than this.
}

// Moves two points until they are `long` apart. `share` is how much of it `a` does.
function reach(a, b, long, share, firm, onlyLonger = false) {
  const [x, y, z] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const far = hypot(x, y, z) || 1e-6;
  if (onlyLonger && far >= long) return;
  const fix = (firm * (far - long)) / far;
  const [near, other] = [fix * share, fix * (1 - share)];
  a[0] += x * near;
  a[1] += y * near;
  a[2] += z * near;
  b[0] -= x * other;
  b[1] -= y * other;
  b[2] -= z * other;
}

// Turns every frame flat against the head, or smoothly on from the one before in the air.
function lay(frames) {
  let last = null;
  frames.forEach((frame, i) => {
    const { at } = frame;
    const [a, b] = [frames[max(0, i - 1)].at, frames[min(POINTS - 1, i + 1)].at];
    const way = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    const away = [at[0], at[1], at[2] - MIDDLE];
    const far = hypot(...away);
    const flat = last ? 0.25 + 12 * (1 - between(0.23, 0.27, far)) : 1;
    const out = away.map((v, k) => (v / far) * flat + (last ? last[k] : 0));
    const lean = out[0] * way[0] + out[1] * way[1] + out[2] * way[2];
    for (let k = 0; k < 3; k++) out[k] -= way[k] * lean;
    const long = hypot(...out);
    if (long > 1e-4) for (let k = 0; k < 3; k++) frame.out[k] = out[k] / long;
    const [x, y, z] = (last = frame.out);
    frame.across[0] = way[1] * z - way[2] * y;
    frame.across[1] = way[2] * x - way[0] * z;
    frame.across[2] = way[0] * y - way[1] * x;
  });
}
