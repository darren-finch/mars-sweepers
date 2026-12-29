// Where a robot is at any moment, worked out from the job it was given. The worker
// and the renderer share this, so a job is only ever sent once and nobody has to be
// told where a robot is ten times a second.
import { ROBOTS } from '../data/robots.js';
import { LANDING } from '../data/landing.js';
import { centre, cols, corners, maskIndex, rows, tilePoint, tiles, unit } from '../world/surface.js';

const cells = LANDING.maskSize ** 2;
const REGION = 6.9; // Metres from the middle of a region to a corner.
const { cos, sin, PI, floor, min, max, round } = Math;

const patterns = new Map();
function pattern(kind) {
  const { lane } = ROBOTS[kind];
  let found = patterns.get(lane);
  if (found) return found;
  const width = lane / REGION;
  const keys = new Float64Array(cells),
    across = new Float32Array(cells),
    middle = new Float32Array(cells);
  const hexagon = Array.from({ length: 6 }, (_, i) => [cos((i * PI) / 3), sin((i * PI) / 3), 0]);
  tiles([0, 0, 0], hexagon, (o, a, b, c, t) => {
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        const [u, v] = tilePoint(o, a, b, c, (x + 0.5) / cols, (y + 0.5) / rows);
        const strip = floor((v + 0.8661) / width);
        const i = maskIndex(t, x, y);
        keys[i] = strip * 4 + (strip % 2 ? 1 - u : 1 + u);
        across[i] = u;
        middle[i] = min(0.8, (strip + 0.5) * width - 0.866);
      }
  });
  const order = Uint16Array.from({ length: cells }, (_, i) => i).sort((a, b) => keys[a] - keys[b]);

  // The robot itself drives down the middle of each strip. Averaging over a short
  // stretch rounds off the turns.
  const reach = round((lane * cells) / 340);
  const knots = floor((cells - 1) / STEP) + 2;
  const line = new Float32Array(2 * knots);
  for (let n = 0; n < knots; n++) {
    const from = max(0, n * STEP - reach),
      to = min(cells - 1, n * STEP + reach);
    for (let k = from; k <= to; k++) {
      line[2 * n] += across[order[k]] / (to - from + 1);
      line[2 * n + 1] += middle[order[k]] / (to - from + 1);
    }
  }
  patterns.set(lane, (found = { order, line }));
  return found;
}
const STEP = 16;

// The order a robot covers a region's brush cells: up one strip and down the next.
// Every region has the same cells, so one list for each strip width serves them all.
export const sweepOrder = kind => pattern(kind).order;

// Two directions across each region, matching the hexagon above.
const frames = new WeakMap();
function frameOf(world, job) {
  let frame = frames.get(job);
  if (!frame) {
    const o = centre(world, job.region);
    const rim = corners(world, job.region);
    const middle = rim[1].map((v, k) => (v + rim[2][k]) / 2);
    frame = [o, rim[0].map((v, k) => v - o[k]), middle.map((v, k) => (v - o[k]) / sin(PI / 3))];
    frames.set(job, frame);
  }
  return frame;
}

function sweeping(world, { kind, job }, t) {
  const { line } = pattern(kind);
  const n = (job.k0 + (job.k1 - job.k0) * t) / STEP;
  const i = min(line.length / 2 - 2, floor(n));
  const f = min(1, n - i);
  const u = line[2 * i] * (1 - f) + line[2 * i + 2] * f,
    v = line[2 * i + 1] * (1 - f) + line[2 * i + 3] * f;
  const [o, x, y] = frameOf(world, job);
  return unit([o[0] + u * x[0] + v * y[0], o[1] + u * x[1] + v * y[1], o[2] + u * x[2] + v * y[2]]);
}

function between({ centres }, a, b, t) {
  const p = [0, 0, 0];
  for (let k = 0; k < 3; k++) p[k] = centres[3 * a + k] * (1 - t) + centres[3 * b + k] * t;
  return unit(p);
}

export const progressOf = (job, tick) =>
  job.end > job.start ? min(1, max(0, (tick - job.start) / (job.end - job.start))) : 1;

// A direction on the planet. Robots cut corners by aiming for the edge between two
// regions instead of each middle.
export function robotSpot(world, robot, tick) {
  const { job, at } = robot;
  const t = progressOf(job, tick);
  if (job.type === 'sweep') return sweeping(world, robot, t);
  if (job.type !== 'drive' || job.path.length < 2) return between(world, at, at, 0);
  const { path } = job;
  const last = path.length - 1;
  if (ROBOTS[robot.kind].hover) return between(world, path[0], path[last], t);
  const along = t * last;
  const i = min(last - 1, floor(along));
  const f = along - i;
  // Straight through the middle at both ends, and from edge to edge in between.
  if ((i === 0 && f < 0.5) || (i === last - 1 && f >= 0.5)) return between(world, path[i], path[i + 1], f);
  const k = f < 0.5 ? i : i + 1;
  const g = f < 0.5 ? f + 0.5 : f - 0.5;
  const a = between(world, path[k - 1], path[k], 0.5),
    b = between(world, path[k], path[k + 1], 0.5);
  return unit(a.map((v, n) => v * (1 - g) + b[n] * g));
}
