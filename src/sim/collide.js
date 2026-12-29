import { LANDING } from '../data/landing.js';
import { PROPS } from '../data/scenery.js';
import { neighbours, regionAt } from '../world/grid.js';
import { landmarks } from '../world/props.js';
import { direction, dot, unit } from '../world/surface.js';

const gap = (a, b, radius) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * radius;

function solids(world, p) {
  const found = [];
  const id = regionAt(world, ...p);
  for (const other of [id, ...neighbours(world, id)]) {
    if (world.flags[other] & 1)
      found.push({ centre: direction(world, other), radius: PROPS.machine });
    if (world.features[other] === 2)
      found.push({ centre: direction(world, other), radius: PROPS.large[world.biome[other]] });
  }
  for (const prop of world.solids ?? (world.solids = landmarks(world))) {
    if (prop.buried && world.remaining[prop.id] === 65535) continue;
    const centre = direction(world, prop.id);
    if (gap(p, centre, world.radius) < prop.radius + 8) found.push({ centre, radius: prop.radius });
  }
  return found;
}

function pushOut(next, from, centre, limit, radius) {
  if (gap(next, centre, radius) >= limit) return next;
  let dx = next[0] - centre[0],
    dy = next[1] - centre[1],
    dz = next[2] - centre[2];
  if (dx * dx + dy * dy + dz * dz < 1e-16) {
    dx = from[0] - centre[0];
    dy = from[1] - centre[1];
    dz = from[2] - centre[2];
  }
  let n = [dx, dy, dz];
  if (Math.hypot(...n) < 1e-8) n = Math.abs(centre[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  n = unit(n);
  const radial = dot(n, centre);
  let tangent = [n[0] - centre[0] * radial, n[1] - centre[1] * radial, n[2] - centre[2] * radial];
  if (Math.hypot(...tangent) < 1e-8) tangent = Math.abs(centre[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  tangent = unit(tangent);
  const angle = limit / radius;
  return [
    centre[0] * Math.cos(angle) + tangent[0] * Math.sin(angle),
    centre[1] * Math.cos(angle) + tangent[1] * Math.sin(angle),
    centre[2] * Math.cos(angle) + tangent[2] * Math.sin(angle),
  ];
}

// Keep the player outside large rocks and landmarks. Terrain height never blocks.
export function block(world, from, next) {
  let p = next;
  const reach = LANDING.body;
  for (let pass = 0; pass < 3; pass++) {
    let moved = false;
    for (const { centre, radius } of solids(world, p)) {
      const out = pushOut(p, from, centre, radius + reach, world.radius);
      if (out !== p) {
        p = out;
        moved = true;
      }
    }
    if (!moved) break;
  }
  return p;
}

export function blocked(world, p) {
  const out = block(world, p, p);
  return gap(out, p, world.radius) > 1e-4;
}
