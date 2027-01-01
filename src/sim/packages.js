// Goods left on the ground. Anyone can pick a package up, and nothing in one is ever lost.
import { BUILDINGS } from '../data/factory.js';
import { HANDLING } from '../data/inventory.js';
import { cellPoint, walk } from '../world/lattice.js';

export function leave(state, p, contents) {
  const { colony } = state;
  colony.packages ??= [];
  colony.nextPackage ??= 1;
  colony.packages.push({ id: colony.nextPackage++, p, contents });
  state.packagesChanged = true;
}

// Beside a building, clear of its ports. What it drops later goes in the same package.
export function dropBeside(state, b, contents) {
  const { world, colony } = state;
  const away = Math.ceil(BUILDINGS[b.kind].size / 2) + 1;
  const spot = walk(world, b.cell, ((b.rotation ?? 0) + 1) % 6, away) ?? { cell: b.cell };
  const p = cellPoint(world, spot.cell);
  const near = HANDLING.parcelRange / 4 / world.radius;
  const old = colony.packages?.find(({ p: q }) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < near);
  if (!old) return leave(state, p, contents);
  for (const [item, n] of Object.entries(contents)) old.contents[item] = (old.contents[item] || 0) + n;
  state.packagesChanged = true;
}
