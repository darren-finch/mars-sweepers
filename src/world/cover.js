// Ground that can never hold dust, because something solid stands on it: rocks,
// Landfall's deck and yard, and the landmarks. The brush, the robots, the height of the
// ground and the picture all ask here, so nobody has to sweep under anything.
import { LANDFALL_POD } from '../data/colonies.js';
import { LANDING } from '../data/landing.js';
import { DEPOT, PADS, padAt, PROPS, ROCKS, STATIONS } from '../data/scenery.js';
import { depotDocks } from './depot.js';
import { neighbours, regionAt } from './grid.js';
import { gapTo } from './hull.js';
import { cellPoint } from './lattice.js';
import { rockSolid } from './rocks.js';
import { landscape } from './solids.js';
import { direction, dot, maskPoints, unit } from './surface.js';

const cells = LANDING.maskSize ** 2;
const KEEP = 2048; // Regions remembered. There are far more than that.
const ACROSS = 8; // Metres from the middle of a region to its furthest corner, and a bit.
const LOW = 2; // Anything lower than this leaves no room for dust, or for sweeping it.

// Solid places other than rocks, by the regions they reach. Radii in metres.
const solids = new WeakMap();
function solidsOf(world) {
  let known = solids.get(world);
  if (known) return known;
  known = new Map();
  function stand(p, radius) {
    const id = regionAt(world, ...p);
    for (const region of [id, ...neighbours(world, id)]) {
      if (!known.has(region)) known.set(region, []);
      known.get(region).push({ p, radius });
    }
  }
  const { radius, sites } = world;
  // The depot's own axes: z is north and x is west.
  const yard = (x, z, r) => stand(unit([-x / radius, z / radius, 1]), r);
  // The deck is wider than a region, so it also reaches the ones beyond.
  for (let i = 0; i < 6; i++)
    yard(6 * Math.sin((i * Math.PI) / 3), 6 * Math.cos((i * Math.PI) / 3), DEPOT.deck - 5.2);
  yard(0, 0, DEPOT.deck);
  const lab = STATIONS.find(s => s.id === 'lab');
  yard(lab.x, lab.z, 3.15);
  for (let n = 0; n < 4; n++) yard(PADS.x, padAt(n), PADS.radius + 0.1);
  for (const [x, z, r] of DEPOT.yard) yard(x, z, r);
  yard(LANDFALL_POD.x, LANDFALL_POD.z, 1.5);
  for (const cell of depotDocks(world).cabinets.keys()) stand(cellPoint(world, cell), 0.8);
  for (let id = 0; id < 12; id++) {
    const y = world.centres[id * 3 + 1];
    if (y > 0.99999) stand(direction(world, id), PROPS.station);
    else if (y > -0.99999) stand(direction(world, id), PROPS.marker + 0.6);
  }
  stand(direction(world, sites[4].id), 3);
  solids.set(world, known);
  return known;
}

// The footprints of everything solid near a region: rocks, and what stands in the yard.
// Each is a place on the ground, its axes, and an outline in metres.
function footprints(world, id) {
  const list = [];
  for (const solid of landscape(world).get(id) ?? []) {
    if (solid.buried || solid.dome) continue;
    for (const piece of solid.pieces)
      if (piece.lo < LOW) list.push({ solid, ring: piece.foot, x: piece.x, z: piece.z, reach: piece.reach });
  }
  for (const other of [id, ...neighbours(world, id)]) {
    // Only a large rock can lean over the edge of its own region.
    if (other !== id && world.features[other] !== 2) continue;
    const solid = rockSolid(world, other);
    for (const ring of solid?.feet ?? []) list.push({ solid, ring, ...middleOf(ring) });
  }
  return list;
}
function middleOf(ring) {
  let [x, z, reach] = [0, 0, 0];
  for (let i = 0; i < ring.length; i += 2) {
    x += (2 * ring[i]) / ring.length;
    z += (2 * ring[i + 1]) / ring.length;
  }
  for (let i = 0; i < ring.length; i += 2) reach = Math.max(reach, Math.hypot(ring[i] - x, ring[i + 1] - z));
  return { x, z, reach };
}

const covers = new WeakMap();
// Which of a region's brush cells are covered, and how many are left open. Null when
// every cell is open, which is true of most regions. `rocks` are the ones to blame, with
// how far each one spreads from its middle.
export function coverOf(world, id) {
  if (!world.features || !world.sites) return null;
  let known = covers.get(world);
  if (!known) covers.set(world, (known = new Map()));
  let cover = known.get(id);
  if (cover !== undefined) return cover;
  cover = findCover(world, id);
  if (known.size >= KEEP) known.delete(known.keys().next().value);
  known.set(id, cover);
  return cover;
}
export function forgetCover(world) {
  covers.delete(world);
  banks.delete(world);
}

function findCover(world, id) {
  const { radius } = world;
  const o = direction(world, id);
  const near = footprints(world, id).filter(({ solid, x, z, reach }) => {
    const middle = solid.up.map((v, i) => v + (solid.x[i] * x + solid.z[i] * z) / radius);
    return Math.hypot(...middle.map((v, i) => v - o[i])) * radius < reach + ACROSS;
  });
  const discs = (solidsOf(world).get(id) ?? []).map(({ p, radius: r }) => ({
    o: p.map(v => v * radius),
    r2: r ** 2,
  }));
  if (!near.length && !discs.length) return null;
  const points = maskPoints(world, id);
  const covered = new Uint8Array(cells);
  const rocks = new Map();
  let open = cells;
  function under(p) {
    if (discs.some(spot => distanceSq(p, spot.o) < spot.r2)) return true;
    for (const { solid, ring, x, z, reach } of near) {
      const [a, b] = [dot(p, solid.x), dot(p, solid.z)];
      if (Math.hypot(a - x, b - z) > reach + ROCKS.bare || gapTo(ring, a, b).d > ROCKS.bare) continue;
      if (solid.rock) rocks.set(solid, Math.max(rocks.get(solid) ?? 0, Math.hypot(a, b)));
      return true;
    }
    return false;
  }
  for (let i = 0; i < cells; i++) {
    const p = [points[3 * i], points[3 * i + 1], points[3 * i + 2]];
    const flat = radius / Math.hypot(...p);
    if (!under(p.map(v => v * flat))) continue;
    covered[i] = 1;
    open--;
  }
  return open < cells ? { covered, open, rocks } : null;
}
const distanceSq = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

const TURNS = 96;
const banks = new WeakMap();
// The dust a rock hides still has to look like dust. Each covered cell copies the nearest
// open cell straight out from the rock, so the bank reaches the stone until someone sweeps
// in front of it. Only the picture uses this: nobody ever has to sweep there.
export function bankOf(world, id) {
  const cover = coverOf(world, id);
  if (!cover?.rocks.size) return null;
  let known = banks.get(world);
  if (!known) banks.set(world, (known = new WeakMap()));
  if (known.has(cover)) return known.get(cover);
  const points = maskPoints(world, id);
  const bank = [];
  const done = new Uint8Array(cells);
  for (const [{ x, z }, reach] of cover.rocks) {
    // The rock's own axes, so its middle may lie in the region next door.
    const place = i => {
      const p = points.subarray(3 * i, 3 * i + 3);
      return [dot(p, x), dot(p, z)];
    };
    const turn = ([a, b]) =>
      Math.min(TURNS - 1, Math.floor(((Math.atan2(b, a) + Math.PI) / (2 * Math.PI)) * TURNS));
    const rim = new Int32Array(TURNS).fill(-1);
    const away = new Float64Array(TURNS).fill(Infinity);
    for (let i = 0; i < cells; i++) {
      if (cover.covered[i]) continue;
      const at = place(i);
      const far = Math.hypot(...at);
      const k = turn(at);
      if (far < away[k]) [away[k], rim[k]] = [far, i];
    }
    for (let k = 0; k < 2 * TURNS; k++) if (rim[k % TURNS] < 0) rim[k % TURNS] = rim[(k + TURNS - 1) % TURNS];
    if (rim[0] < 0) continue;
    for (let i = 0; i < cells; i++) {
      if (!cover.covered[i] || done[i]) continue;
      const at = place(i);
      if (Math.hypot(...at) > reach + 1e-6) continue;
      done[i] = 1;
      bank.push(i, rim[turn(at)]);
    }
  }
  const pairs = bank.length ? Uint16Array.from(bank) : null;
  known.set(cover, pairs);
  return pairs;
}

export const openCells = (world, id) => coverOf(world, id)?.open ?? cells;
