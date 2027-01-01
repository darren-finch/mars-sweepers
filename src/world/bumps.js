// The small shape of the ground: hollows, ridges and pits a few metres across, which are
// finer than a region. They are only ever cut down into the ground, so nothing built on it
// is poked through from below. They fade out around everything that needs flat ground.
// Pictures and collisions both ask here. Nothing is stored: it all follows from the seed.
import { BUMPS } from '../data/scenery.js';
import { noise } from './biomes.js';
import { rockSize } from './drifts.js';
import { neighbours } from './grid.js';
import { rockSolid } from './rocks.js';
import { landscape } from './solids.js';

const { hypot, min } = Math;
const smooth = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

// Round places that can reach into a region and must stay level: x, y and z point at the
// middle, and `r` is metres. Kept, because the picture asks for thousands of points a region.
const level = new WeakMap();
const KEEP = 4000;
const REGION = 9; // From the middle of a region to its furthest corner, and a bit.
function levelNear(world, id) {
  let known = level.get(world);
  if (!known) level.set(world, (known = new Map()));
  let list = known.get(id);
  if (list) return list;
  if (known.size > KEEP) known.clear();
  list = [];
  const { centres: c, radius, seed, features } = world;
  const add = (x, y, z, r) => {
    const away = hypot(x - c[3 * id], y - c[3 * id + 1], z - c[3 * id + 2]) * radius;
    if (away < r + REGION + BUMPS.ease) list.push({ x, y, z, r });
  };
  for (const other of [id, ...neighbours(world, id)]) {
    const kind = features[other];
    if (!kind) continue;
    const r = rockSolid(world, other)?.reach ?? rockSize(seed, other, false);
    add(c[3 * other], c[3 * other + 1], c[3 * other + 2], r + 0.2);
  }
  for (const { up, reach } of landscape(world).get(id) ?? []) add(...up, reach);
  for (const { id: at } of world.sites) add(c[3 * at], c[3 * at + 1], c[3 * at + 2], BUMPS.site);
  known.set(id, list);
  return list;
}

// How far below the flat of its region the ground lies here, in metres. p is a direction.
export function dip(world, id, p) {
  const { radius, seed } = world;
  if (!world.sites || !world.features) return 0; // Still being made.
  const [x, y, z] = p;
  // Metres from something that needs level ground.
  let clear = z > 0 ? hypot(x, y) * radius - BUMPS.yard : BUMPS.ease;
  if (clear <= 0) return 0;
  for (const spot of levelNear(world, id))
    clear = min(clear, hypot(x - spot.x, y - spot.y, z - spot.z) * radius - spot.r);
  const share = smooth(clear / BUMPS.ease);
  if (!share) return 0;
  const at = (salt, metres) => {
    const k = radius / metres;
    return noise(seed ^ salt, x * k, y * k, z * k);
  };
  // Wide hollows, then narrow ridges between scoops, then grit. The ridges are rounded
  // just enough for the mesh to follow them.
  const hollow = smooth(0.5 - 0.95 * at(501, BUMPS.wide));
  const scoop = min(1, 1.9 * hypot(at(502, BUMPS.scoop), 0.09) - 0.17);
  const grit = 0.5 - 0.5 * at(503, BUMPS.grit);
  return share * (BUMPS.wideDepth * hollow + BUMPS.scoopDepth * scoop + BUMPS.gritDepth * grit);
}
