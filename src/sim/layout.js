// Pure queries shared by the hammer's preview and the authoritative worker.
import { BUILDINGS, buildCost } from '../data/factory.js';
import { FLAGS } from '../world/generate.js';
import { neighbours, regionAt } from '../world/grid.js';
import { cross, direction, dot, mix, unit } from '../world/surface.js';

export function unlocked(colony, kind) {
  const rule = BUILDINGS[kind];
  return (
    !!rule &&
    kind !== 'hub' &&
    kind !== 'rocket' &&
    rule.tier <= colony.level + 1 &&
    (!rule.advancement || colony.advancements.includes(rule.advancement))
  );
}

export function costOf(kind, mk, length = 1) {
  const cost = {};
  for (const [key, n] of Object.entries(buildCost(kind, mk))) cost[key] = n * length;
  return cost;
}

export function upgradeCost(obj) {
  if (obj.path) return costOf('belt', obj.mk + 1, obj.path.length - 1);
  const cost = costOf(obj.kind, obj.mk + 1);
  for (const [item, n] of Object.entries(costOf(obj.kind, obj.mk))) {
    cost[item] -= n;
    if (!cost[item]) delete cost[item];
  }
  return cost;
}

export const affordable = (hub, cost) => Object.entries(cost).every(([item, n]) => (hub[item] || 0) >= n);

export function footprint(world, region, size, rotation) {
  if (size === 1) return [region];
  const ring = neighbours(world, region);
  const cells = [region];
  for (let i = 0; i < Math.min(size - 1, ring.length); i++) cells.push(ring[(rotation + i) % ring.length]);
  return cells;
}

const solid = FLAGS.large | FLAGS.ruin;
export const joins = (belt, id) => belt.from === id || belt.to === id;

// A building being moved doesn't block itself, and its own belts get new routes.
export function placement({ world, colony }, kind, region, rotation = 0, moving = null) {
  if (!Number.isInteger(region) || region < 0 || region >= world.count) throw new Error('Choose a region.');
  const cells = footprint(world, region, BUILDINGS[kind].size, rotation);
  const colors = cells.map(id => {
    if (world.flags[id] & solid) return 'red';
    if (colony.buildings.some(b => b.id !== moving && b.cells.includes(id))) return 'red';
    if (kind !== 'bridge' && colony.belts.some(b => !joins(b, moving) && b.path.includes(id))) return 'red';
    return world.remaining[id] ? 'yellow' : 'green';
  });
  return { kind, cells, colors, region, rotation };
}

// A bridge permits separate routes through the same cell; it never mixes their buffers.
// A sparse A* frontier avoids allocating planet-sized search tables on pointer movement.
export function route({ world, colony }, from, to) {
  const source = colony.buildings.find(b => b.id === from);
  const dest = colony.buildings.find(b => b.id === to);
  if (!source || !dest || from === to) return null;
  const occupied = new Set();
  for (const belt of colony.belts) for (const cell of belt.path) occupied.add(cell);
  for (const b of colony.buildings) {
    for (const id of b.cells) {
      if (b.kind === 'bridge' || b === source || b === dest) occupied.delete(id);
      else occupied.add(id);
    }
  }
  const start = source.region,
    end = dest.region;
  const traversable = id => !occupied.has(id) && !(world.flags[id] & solid);
  if (!neighbours(world, end).some(traversable)) return null;
  const frontier = new Set([start]);
  const distance = new Map([[start, 0]]),
    score = new Map([[start, 0]]),
    previous = new Map();
  const goal = direction(world, end);
  const ring = [];
  let spacing = 0;
  const origin = direction(world, start);
  for (const id of neighbours(world, start, ring))
    spacing += Math.hypot(...mix(origin, direction(world, id), 1, -1));
  spacing /= ring.length;
  while (frontier.size) {
    let best = Infinity,
      current;
    for (const id of frontier) {
      const f = score.get(id);
      if (f < best) {
        best = f;
        current = id;
      }
    }
    if (current === end) {
      const path = [];
      for (let i = end; i !== undefined; i = previous.get(i)) path.push(i);
      return path.reverse();
    }
    frontier.delete(current);
    const d = distance.get(current) + 1;
    for (const id of neighbours(world, current, ring)) {
      if (!traversable(id) || (distance.get(id) ?? Infinity) <= d) continue;
      previous.set(id, current);
      distance.set(id, d);
      score.set(id, d + Math.hypot(...mix(goal, direction(world, id), 1, -1)) / spacing);
      frontier.add(id);
    }
  }
  return null;
}

// Project layouts in a local frame aligned to the first edge. The same offsets can
// then be snapped onto a new patch, including on the other side of a face seam.
export function frameAt(world, region, rotation = 0) {
  const up = direction(world, region);
  const ring = neighbours(world, region);
  const y = unit(cross(up, direction(world, ring[rotation % ring.length])));
  const x = cross(y, up);
  return {
    offset(id) {
      const p = direction(world, id);
      return [dot(p, x), dot(p, y), dot(p, up)];
    },
    at([u, v, w]) {
      return regionAt(world, ...mix(mix(x, y, u, v), up, 1, w));
    },
  };
}
