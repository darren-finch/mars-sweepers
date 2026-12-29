// Finding the way across the region graph. Short trips search regions directly. Long
// ones first pick a chain of sectors, then join up the legs between them.
import { PLANETS } from '../data/planet.js';
import { FLAGS } from '../world/generate.js';
import { neighbours } from '../world/grid.js';

const FAR = 45; // Regions. Beyond this a trip is planned by sector.
const STEP = 11; // Metres. Slightly under a region's width, so estimates never overshoot.
const ROUGH = 4, // Going round a large rock or a ruin is worth a few extra regions.
  BUILT = 3;

// Search marks for the whole planet, reused by every search. A mark counts only when
// its stamp matches, so nothing is ever cleared.
const scratch = new WeakMap();
function marks(world) {
  let s = scratch.get(world);
  if (!s) {
    s = {
      run: 0,
      stamp: new Uint32Array(world.count),
      from: new Int32Array(world.count),
      cost: new Float32Array(world.count),
      queue: new Int32Array(world.count),
      ring: [],
    };
    scratch.set(world, s);
  }
  s.run++;
  return s;
}

export function metresBetween({ centres, radius }, a, b) {
  const i = 3 * a,
    j = 3 * b;
  return (
    Math.hypot(centres[i] - centres[j], centres[i + 1] - centres[j + 1], centres[i + 2] - centres[j + 2]) *
    radius
  );
}

function trace(from, id) {
  const path = [];
  for (; id >= 0; id = from[id]) path.push(id);
  return path.reverse();
}

// The closest region that suits, counting outwards from a start. `inside` fences the
// search in. Returns the way there, or null.
export function nearest(world, start, suits, { inside = null, limit = 6000 } = {}) {
  const { run, stamp, from, queue, ring } = marks(world);
  let head = 0,
    tail = 0;
  queue[tail++] = start;
  stamp[start] = run;
  from[start] = -1;
  while (head < tail && head < limit) {
    const id = queue[head++];
    if (suits(id)) return trace(from, id);
    neighbours(world, id, ring);
    for (const next of ring) {
      if (stamp[next] === run) continue;
      stamp[next] = run;
      if (inside && !inside(next)) continue;
      from[next] = id;
      queue[tail++] = next;
    }
  }
  return null;
}

function weight({ features, flags }, id) {
  if (features[id] === 2 || flags[id] & FLAGS.ruin) return ROUGH;
  return flags[id] & FLAGS.building ? BUILT : 1;
}

function createHeap() {
  const ids = [],
    keys = [];
  return {
    get size() {
      return ids.length;
    },
    push(id, key) {
      let i = ids.length;
      while (i) {
        const up = (i - 1) >> 1;
        if (keys[up] <= key) break;
        ids[i] = ids[up];
        keys[i] = keys[up];
        i = up;
      }
      ids[i] = id;
      keys[i] = key;
    },
    pop() {
      const top = ids[0];
      const id = ids.pop(),
        key = keys.pop();
      const n = ids.length;
      if (n) {
        let i = 0;
        for (;;) {
          let next = 2 * i + 1;
          if (next >= n) break;
          if (next + 1 < n && keys[next + 1] < keys[next]) next++;
          if (keys[next] >= key) break;
          ids[i] = ids[next];
          keys[i] = keys[next];
          i = next;
        }
        ids[i] = id;
        keys[i] = key;
      }
      return top;
    },
  };
}

// A* over regions. Nothing is ever fully shut, so there is always a way.
function direct(world, start, goal) {
  const { run, stamp, from, cost, ring } = marks(world);
  const open = createHeap();
  stamp[start] = run;
  from[start] = -1;
  cost[start] = 0;
  open.push(start, 0);
  while (open.size) {
    const id = open.pop();
    if (id === goal) return trace(from, id);
    const so = cost[id];
    neighbours(world, id, ring);
    for (const next of ring) {
      const g = so + (next === goal ? 1 : weight(world, next));
      if (stamp[next] === run && cost[next] <= g) continue;
      stamp[next] = run;
      cost[next] = g;
      from[next] = id;
      open.push(next, g + metresBetween(world, next, goal) / STEP);
    }
  }
  return null;
}

// One region in the middle of each sector, and which sectors touch.
const maps = new WeakMap();
function sectorMap(world) {
  let map = maps.get(world);
  if (map) return map;
  const { count, sector, centres } = world;
  const size = PLANETS[world.size].sectors;
  const sums = new Float64Array(3 * size);
  const touching = Array.from({ length: size }, () => new Set());
  const ring = [];
  for (let id = 0; id < count; id++) {
    const s = sector[id];
    for (let k = 0; k < 3; k++) sums[3 * s + k] += centres[3 * id + k];
    neighbours(world, id, ring);
    for (const next of ring) if (sector[next] !== s) touching[s].add(sector[next]);
  }
  const middle = new Int32Array(size).fill(-1);
  const best = new Float64Array(size).fill(-Infinity);
  for (let id = 0; id < count; id++) {
    const s = 3 * sector[id];
    const dot =
      centres[3 * id] * sums[s] + centres[3 * id + 1] * sums[s + 1] + centres[3 * id + 2] * sums[s + 2];
    if (dot <= best[sector[id]]) continue;
    best[sector[id]] = dot;
    middle[sector[id]] = id;
  }
  map = { middle, touching: touching.map(set => [...set]), legs: new Map(), version: null };
  maps.set(world, map);
  return map;
}

function sectorChain(world, { middle, touching }, start, goal) {
  const from = new Map([[start, -1]]);
  const cost = new Map([[start, 0]]);
  const open = createHeap();
  open.push(start, 0);
  while (open.size) {
    const s = open.pop();
    if (s === goal) return trace({ __proto__: null, ...Object.fromEntries(from) }, s);
    for (const next of touching[s]) {
      const g = cost.get(s) + metresBetween(world, middle[s], middle[next]);
      if (cost.get(next) <= g) continue;
      cost.set(next, g);
      from.set(next, s);
      open.push(next, g + metresBetween(world, middle[next], middle[goal]));
    }
  }
  return [];
}

// The regions to cross from one place to another, both ends included. `version`
// changes when buildings do, which is when remembered legs may be out of date.
export function route(world, start, goal, version = 0) {
  if (start === goal) return [start];
  if (metresBetween(world, start, goal) < FAR * STEP) return direct(world, start, goal);
  const map = sectorMap(world);
  if (map.version !== version) {
    map.version = version;
    map.legs.clear();
  }
  const chain = sectorChain(world, map, world.sector[start], world.sector[goal]).slice(1, -1);
  const path = [start];
  let last = null;
  for (const s of chain) {
    let leg;
    if (last === null) leg = direct(world, start, map.middle[s]);
    else {
      const key = last * 65536 + s;
      leg = map.legs.get(key);
      if (!leg) map.legs.set(key, (leg = direct(world, map.middle[last], map.middle[s])));
    }
    for (let i = 1; i < leg.length; i++) path.push(leg[i]);
    last = s;
  }
  const tail = direct(world, path.at(-1), goal);
  for (let i = 1; i < tail.length; i++) path.push(tail[i]);
  return path;
}
