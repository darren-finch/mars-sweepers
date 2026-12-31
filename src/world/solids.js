// Everything solid that is not a rock, in its own axes, ready for the collision code.
// The shapes were measured from the models by tools/shapes.js. A solid is
//   { up, x, z, height, pieces, reach, size, curved, dome, buried }
// where `up`, `x` and `z` are its axes, `height` is metres over the planet's radius,
// `size` is how far its metres stretch on the build grid, and `curved` means it follows
// the ground instead of standing on one flat plate.
import { LANDFALL_POD } from '../data/colonies.js';
import { DOMES } from '../data/domes.js';
import { VEHICLES } from '../data/kit.js';
import { SOLIDS } from '../data/shapes.js';
import { baseFrame } from './bases.js';
import { neighbours, regionAt } from './grid.js';
import { pieceFrom } from './hull.js';
import { cellGround, cellPoint, cellRing, facing, spacing } from './lattice.js';
import { buriedBy, landmarks } from './props.js';
import { frameOf } from './rocks.js';
import { cross, direction, dot, unit, walkingHeight } from './surface.js';

const { cos, hypot, max, PI, sin } = Math;

/* ---------- Shapes ---------- */

const shapes = new Map();
function shape(key, make) {
  if (!shapes.has(key)) {
    const pieces = make();
    const reach = pieces.reduce((far, p) => max(far, hypot(p.x, p.z) + p.reach), 0);
    shapes.set(key, { pieces, reach });
  }
  return shapes.get(key);
}
const measured = key =>
  shape(key, () =>
    (SOLIDS[key] ?? []).map(row => {
      const n = row.split(' ').map(Number);
      return pieceFrom(
        Array.from({ length: n.length / 3 }, (_, i) => n.slice(3 * i, 3 * i + 3).map(v => v / 100)),
      );
    }),
  );
// The newest look a building had by this grade.
function buildingShape(kind, mk) {
  for (let grade = mk; grade > 0; grade--)
    if (SOLIDS[`${kind}:${grade}`]) return measured(`${kind}:${grade}`);
  return measured(kind);
}
// Vehicles turn as they are parked, so theirs is a plain round shape.
const vehicleShape = kind =>
  shape(`vehicle ${kind}`, () => {
    const { size, roof } = VEHICLES[kind];
    const corners = Array.from({ length: 12 }, (_, i) => (i * PI) / 6);
    const r = size * 0.85;
    return [pieceFrom(corners.flatMap(a => [0, roof].map(y => [sin(a) * r, y, cos(a) * r])))];
  });

function turned({ up, x, z }, angle) {
  const [c, s] = [cos(angle), sin(angle)];
  return { up, x: x.map((v, i) => v * c - z[i] * s), z: z.map((v, i) => v * c + x[i] * s) };
}

/* ---------- What always stands ---------- */

const yardPoint = ({ radius }, x, z) => unit([-x / radius, z / radius, 1]);

// By region, for every region a solid can reach.
const fixed = new WeakMap();
export function landscape(world) {
  let known = fixed.get(world);
  if (known) return known;
  fixed.set(world, (known = new Map()));
  function stand(solid) {
    const start = regionAt(world, ...solid.up);
    const seen = new Set([start]);
    const queue = [start];
    for (const id of queue) {
      if (!known.has(id)) known.set(id, []);
      known.get(id).push(solid);
      for (const next of neighbours(world, id)) {
        if (seen.has(next)) continue;
        seen.add(next);
        const away = hypot(...direction(world, next).map((v, i) => v - solid.up[i])) * world.radius;
        if (away < solid.reach + 9) queue.push(next);
      }
    }
  }
  const depot = { ...frameOf([0, 0, 1]), height: world.height[world.sites[0].id] };
  stand({ ...depot, ...measured('hall0') });
  stand({ ...depot, pieces: [], reach: DOMES.landfall.rings[0][0], dome: DOMES.landfall });
  stand({ ...depot, ...measured('yard'), curved: true });
  for (const { id, kind, buried } of landmarks(world))
    stand({ ...frameOf(direction(world, id)), height: world.height[id], ...measured(kind), id, buried });
  return known;
}

/* ---------- What has been built ---------- */

export function baseParts(world, site) {
  const { up, west, north } = baseFrame(world, site);
  const frame = { up, x: west, z: north, height: world.height[world.sites[site].id] };
  return [
    { ...frame, ...measured(`hall${site}`) },
    { ...frame, pieces: [], reach: DOMES.base.rings[0][0], dome: DOMES.base },
  ];
}

// The same axes as `stand` in src/render/factory.js.
function onGrid(world, cell, heading, height, found) {
  const up = cellPoint(world, cell);
  const front = facing(world, cell, heading);
  return {
    up,
    x: cross(up, front),
    z: front,
    height: cellGround(world, cell) + height,
    size: spacing(world, cell),
    ...found,
  };
}

export const cabinetSolid = (world, cell, { cell: mouth }) =>
  onGrid(world, cell, cellRing(world, cell).indexOf(mouth), 0, measured('cabinet'));

// Buildings hardly ever change, so each keeps its shape until it is moved or upgraded.
const built = new WeakMap();
export function buildingSolid(world, b) {
  const key = `${b.cell}:${b.rotation}:${b.deck}:${b.mk}`;
  const old = built.get(b);
  if (old?.key === key && old.world === world) return old.solid;
  const solid =
    b.kind === 'earth'
      ? facingHall(world, cellPoint(world, b.cell), world.height[b.region], measured('earth'))
      : onGrid(world, b.cell, b.rotation ?? 0, (b.deck ?? 1) - 1, buildingShape(b.kind, b.mk ?? 1));
  built.set(b, { key, world, solid });
  return solid;
}

// Things that turn their open side to the hall.
function facingHall(world, up, height, found) {
  const [x, z] = [-up[0] / up[2], up[1] / up[2]];
  return { ...turned(frameOf(up), Math.atan2(-x, -z)), height, ...found };
}
export const landfallPod = world =>
  facingHall(world, yardPoint(world, LANDFALL_POD.x, LANDFALL_POD.z), 0.02, measured('pod'));

export const vehicleSolid = (world, { p, kind }) => ({
  ...frameOf(unit(p)),
  height: walkingHeight(world, p),
  ...vehicleShape(kind),
});

/* ---------- Where a place lies in a solid ---------- */

// Ruins rise out of the ground as the dust over them goes. Null while still hidden.
export const heightOf = (world, solid) =>
  solid.buried ? solid.height - buriedBy(world, solid.id) : solid.height;

// A place `up` metres over the planet's radius, in the solid's own metres.
export function inside(world, solid, p, altitude, out) {
  const { up, x, z, size = 1, curved } = solid;
  const top = world.radius + altitude;
  const flat = curved ? world.radius / dot(p, up) : top;
  out.x = (flat * dot(p, x)) / size;
  out.z = (flat * dot(p, z)) / size;
  out.y = (curved ? top : top * dot(p, up)) - world.radius - heightOf(world, solid);
  return out;
}

// The height of a dome over its own floor. Every side is flat, like the picture.
export function domeAt({ sides, turn, rings, glass }, x, z) {
  const step = (2 * PI) / sides;
  const angle = Math.atan2(x, z) - turn;
  const across = angle - (Math.floor(angle / step) + 0.5) * step;
  const r = (hypot(x, z) * cos(across)) / cos(step / 2);
  if (r > rings[0][0]) return null;
  const all = r < glass[0][0] ? glass : rings;
  for (let i = 1; i < all.length; i++) {
    const [[r0, y0], [r1, y1]] = [all[i - 1], all[i]];
    if (r >= r1) return y0 + ((r0 - r) / (r0 - r1)) * (y1 - y0);
  }
  return all.at(-1)[1];
}
