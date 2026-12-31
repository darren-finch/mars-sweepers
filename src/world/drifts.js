// How deep the dust lies when nobody has touched it. It rolls a little on open ground
// and banks up around every rock. Only the height changes: a region still holds the
// same number of kilograms, and the brush never notices.
import { LANDING } from '../data/landing.js';
import { DRIFTS, PROPS } from '../data/scenery.js';
import { noise } from './biomes.js';
import { neighbours } from './grid.js';

const LARGE = 4.5;
// The size of the rock in a region, in metres. The picture uses the same number.
export function rockSize(seed, id, large) {
  if (large) return LARGE;
  let h = Math.imul(id + 3, 0x9e3779b1) ^ seed;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return 0.45 + (0.9 * ((h ^ (h >>> 13)) >>> 0)) / 4294967296;
}

// How far a medium rock keeps people and dust away from its middle, in metres, or 0 for
// a stone small enough to step over.
export function mediumRock({ seed, features }, id) {
  if (features[id] !== 1) return 0;
  const r = rockSize(seed, id, false);
  return r < PROPS.mediumLeast ? 0 : r * PROPS.medium;
}

// The rocks that can reach a region with their banks.
const nearby = new WeakMap();
function rocksNear(world, id) {
  let known = nearby.get(world);
  if (!known) nearby.set(world, (known = new Map()));
  let list = known.get(id);
  if (list) return list;
  if (known.size > 4000) known.clear();
  list = [];
  for (const other of [id, ...neighbours(world, id)]) {
    const kind = world.features?.[other];
    if (!kind) continue;
    const large = kind === 2;
    const r = rockSize(world.seed, other, large);
    const c = world.centres;
    list.push({
      x: c[3 * other],
      y: c[3 * other + 1],
      z: c[3 * other + 2],
      edge: r * (large ? 0.92 : 0.7),
      width: large ? DRIFTS.largeWidth : r * 0.7 + 0.35,
      rise: large ? DRIFTS.largeRise : 0.08 + r * DRIFTS.smallRise,
    });
  }
  known.set(id, list);
  return list;
}

// Metres of dust over the bare ground, for an untouched layer. p is a direction.
export function dustDepth(world, id, p) {
  const { radius, seed } = world;
  const [x, y, z] = p;
  const k = radius / DRIFTS.ripple,
    w = radius / DRIFTS.swell;
  const roll =
    DRIFTS.ripples * noise(seed ^ 77, x * k, y * k, z * k) +
    DRIFTS.swells * noise(seed ^ 78, x * w, y * w, z * w);
  let depth = LANDING.depth * Math.max(DRIFTS.least, 1 + roll);
  for (const rock of rocksNear(world, id)) {
    const d = Math.hypot(x - rock.x, y - rock.y, z - rock.z) * radius;
    const t = Math.max(0, d - rock.edge) / rock.width;
    if (t < 2.6) depth += rock.rise * Math.exp(-t * t);
  }
  return depth;
}
