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
function frameAt(world, region) {
  const o = centre(world, region);
  const rim = corners(world, region);
  const middle = rim[1].map((v, k) => (v + rim[2][k]) / 2);
  return [o, rim[0].map((v, k) => v - o[k]), middle.map((v, k) => (v - o[k]) / sin(PI / 3))];
}
const frames = new WeakMap();
function frameOf(world, job) {
  let frame = frames.get(job);
  if (!frame) frames.set(job, (frame = frameAt(world, job.region)));
  return frame;
}

// Metres of driving for each brush cell along the strips.
const AREA = (3 * Math.sqrt(3) * REGION ** 2) / 2;
export const metresPerCell = kind => AREA / cells / ROBOTS[kind].lane;

// Where a robot stands with k cells of the pattern behind it.
export const stripSpot = (world, kind, region, k) => along(kind, k, frameAt(world, region));

function along(kind, k, [o, x, y]) {
  const { line } = pattern(kind);
  const n = k / STEP;
  const i = min(line.length / 2 - 2, floor(n));
  const f = min(1, n - i);
  const u = line[2 * i] * (1 - f) + line[2 * i + 2] * f,
    v = line[2 * i + 1] * (1 - f) + line[2 * i + 3] * f;
  return unit([o[0] + u * x[0] + v * y[0], o[1] + u * x[1] + v * y[1], o[2] + u * x[2] + v * y[2]]);
}

const mixed = (a, b, t) => unit(a.map((v, n) => v * (1 - t) + b[n] * t));

// A sweep is a list of patches: strips from k0 to k1, between t0 and t1 ticks into the job.
// In between, the robot drives straight to the next dusty patch.
function sweeping(world, { kind, job }, tick) {
  const frame = frameOf(world, job);
  if (!job.patches) return along(kind, job.k0 + (job.k1 - job.k0) * progressOf(job, tick), frame);
  const t = max(0, tick - job.start);
  let before = job.from,
    since = 0;
  for (const [k0, k1, t0, t1] of job.patches) {
    if (t < t0) return mixed(before, along(kind, k0, frame), (t - since) / (t0 - since));
    if (t < t1) return along(kind, k0 + ((k1 - k0) * (t - t0)) / (t1 - t0), frame);
    before = along(kind, k1, frame);
    since = t1;
  }
  return before;
}

// How many cells of the pattern a sweep has passed by now.
export function cellsDone(job, tick) {
  if (tick >= job.end) return job.k1;
  if (!job.patches) return floor(job.k0 + (job.k1 - job.k0) * progressOf(job, tick));
  const t = tick - job.start;
  let k = job.k0;
  for (const [k0, k1, t0, t1] of job.patches) {
    if (t < t0) break;
    k = t >= t1 ? k1 : floor(k0 + ((k1 - k0) * (t - t0)) / (t1 - t0));
  }
  return k;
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
  if (job.type === 'sweep') return sweeping(world, robot, tick);
  if (job.type !== 'drive') return job.p ?? between(world, at, at, 0);
  const { path } = job;
  const t = progressOf(job, tick);
  const last = path.length - 1;
  // Every drive starts where the robot stood and ends where its next job begins.
  const point = i => (i === 0 && job.from) || (i === last && job.to) || between(world, path[i], path[i], 0);
  if (!last || ROBOTS[robot.kind].hover) return mixed(point(0), job.to ?? point(last), t);
  const way = t * last;
  const i = min(last - 1, floor(way));
  const f = way - i;
  // Straight at both ends, and from edge to edge in between.
  if ((i === 0 && f < 0.5) || (i === last - 1 && f >= 0.5)) return mixed(point(i), point(i + 1), f);
  const k = f < 0.5 ? i : i + 1;
  const g = f < 0.5 ? f + 0.5 : f - 0.5;
  return mixed(mixed(point(k - 1), point(k), 0.5), mixed(point(k), point(k + 1), 0.5), g);
}
