// Ground that can never hold dust, because something solid stands on it: large rocks,
// Landfall's deck and yard, and the landmarks. The brush, the robots, the height of the
// ground and the picture all ask here, so nobody has to sweep under anything.
import { LANDFALL_POD } from '../data/colonies.js';
import { LANDING } from '../data/landing.js';
import { LANDSCAPE } from '../data/planet.js';
import { DEPOT, PADS, padAt, PROPS, STATIONS } from '../data/scenery.js';
import { depotDocks } from './depot.js';
import { neighbours, regionAt } from './grid.js';
import { cellPoint } from './lattice.js';
import { direction, maskPoints, unit } from './surface.js';

const cells = LANDING.maskSize ** 2;
const KEEP = 512; // Regions remembered. There are far more large rocks than that.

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

const covers = new WeakMap();
// Which of a region's brush cells are covered, and how many are left open. Null when
// every cell is open, which is true of nearly every region.
export function coverOf(world, id) {
  if (!world.features || !world.sites) return null;
  const rock = world.features[id] === 2;
  const props = solidsOf(world).get(id);
  if (!rock && !props) return null;
  let known = covers.get(world);
  if (!known) covers.set(world, (known = new Map()));
  if (known.has(id)) return known.get(id);
  const points = maskPoints(world, id);
  const covered = new Uint8Array(cells);
  let open = cells;
  const spots = (props ?? []).map(({ p, radius }) => ({ o: p.map(v => v * world.radius), r2: radius ** 2 }));
  if (rock) spots.push({ o: direction(world, id).map(v => v * world.radius), r2: LANDSCAPE.largeCover ** 2 });
  for (let i = 0; i < cells; i++) {
    const [x, y, z] = [points[3 * i], points[3 * i + 1], points[3 * i + 2]];
    const flat = world.radius / Math.hypot(x, y, z);
    for (const { o, r2 } of spots) {
      if ((x * flat - o[0]) ** 2 + (y * flat - o[1]) ** 2 + (z * flat - o[2]) ** 2 >= r2) continue;
      covered[i] = 1;
      open--;
      break;
    }
  }
  const cover = open < cells ? { covered, open } : null;
  if (known.size >= KEEP) known.delete(known.keys().next().value);
  known.set(id, cover);
  return cover;
}

export const openCells = (world, id) => coverOf(world, id)?.open ?? cells;
