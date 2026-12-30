import { DEPOT } from '../data/scenery.js';
import { baseDocks } from './bases.js';
import { cellOf, walk } from './lattice.js';

const layouts = new WeakMap();

// Both the physical cabinets and belt ends are grid cells. Transport the
// heading at every step: Landfall sits on a seam of the planet mesh.
export function dockPair(world, face, [ahead, aside]) {
  const origin = cellOf(world, world.sites[0].id);
  const base = walk(world, origin, face, ahead);
  const turn = aside < 0 ? 5 : 1;
  return [0, 1].map(i => {
    const spot = walk(world, base.cell, (base.heading + turn) % 6, Math.abs(aside) + i);
    const outward = (spot.heading - turn + 6) % 6;
    const inward = (outward + 3) % 6;
    const cabinet = walk(world, spot.cell, inward).cell;
    return { cabinet, dock: { cell: spot.cell, deck: 1, slot: 0, outward, inward } };
  });
}

export function depotDocks(world) {
  const offsets = world.depotOffsets ?? DEPOT.docks;
  const cached = layouts.get(world);
  if (cached?.offsets === offsets) return cached;
  const inputs = [],
    outputs = [],
    cabinets = new Map(),
    mouths = new Set();
  for (const [face, offset] of offsets.entries()) {
    for (const [i, { cabinet, dock }] of dockPair(world, face, offset).entries()) {
      (i ? outputs : inputs).push(dock);
      mouths.add(dock.cell);
      cabinets.set(cabinet, dock);
    }
  }
  const layout = { inputs, outputs, cabinets, mouths, offsets };
  layouts.set(world, layout);
  return layout;
}

// The belt ports of any hub: Landfall's six pairs, or the three at another base.
export const hubDocks = (world, hub) => (hub.site ? baseDocks(world, hub.site) : depotDocks(world));
