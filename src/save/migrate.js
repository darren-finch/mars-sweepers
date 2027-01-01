import { drawOf, POWER } from '../data/power.js';
import { KIT, RAW_DUST, VEHICLES } from '../data/kit.js';
import { LANDING } from '../data/landing.js';
import { DEPOT } from '../data/scenery.js';
import { clearPlans, digFootings } from '../sim/construction.js';
import { costOf, route, STILTS } from '../sim/layout.js';
import { initRobots } from '../sim/robots.js';
import { depotDocks, dockPair } from '../world/depot.js';
import { coverOf } from '../world/cover.js';
import { keepBare } from '../world/generate.js';
import { regionAt } from '../world/grid.js';
import { cellPoint, regionOf } from '../world/lattice.js';
import { rocksWithin } from '../world/rocks.js';

// Version 9 rebuilt every region and put buildings on a 1 m grid. Nothing from
// before it can be converted, so older saves are deleted when the game opens.
// Later versions must convert from here instead.
export const SAVE_VERSION = 20;
const OLDEST = 9;

export const isRetired = ({ version }) => !(version >= OLDEST);

export function checkVersion(record) {
  if (isRetired(record) || record.version > SAVE_VERSION)
    throw new Error(`Unsupported save version: ${record.version}`);
  return record;
}

// A version 9 player could build on the new dock sites. Move the affected
// pair, not the player's machine, and keep that choice even after demolition.
function fitDeposits({ world, colony }) {
  if (!colony.buildings?.length) return;
  const occupied = new Set(colony.buildings.flatMap(b => b.cells));
  const offsets = DEPOT.docks.slice();
  function free(cell) {
    if (occupied.has(cell)) return false;
    const p = cellPoint(world, cell);
    const x = -p[0] * world.radius,
      z = p[1] * world.radius;
    return Math.hypot(x, z) > DEPOT.indoors && DEPOT.solids.every(s => Math.hypot(x - s.x, z - s.z) > s.r);
  }
  for (const [face, [ahead, aside]] of DEPOT.docks.entries()) {
    // Stay in this face's sector of the already-clean Landfall plaza.
    search: for (let row = ahead; row <= DEPOT.lastDockRow; row++) {
      for (const side of new Set([aside, ...DEPOT.alternateSides])) {
        const pair = dockPair(world, face, [row, side]);
        if (!pair.every(({ cabinet, dock }) => free(cabinet) && free(dock.cell))) continue;
        for (const { cabinet, dock } of pair) {
          occupied.add(cabinet);
          occupied.add(dock.cell);
        }
        if (row !== ahead || side !== aside) offsets[face] = [row, side];
        break search;
      }
    }
  }
  if (offsets.some((pair, i) => pair !== DEPOT.docks[i])) colony.depotOffsets = offsets;
}

// Remove affected paths together before searching, so an obsolete route
// through the hall cannot block another belt's new endpoint.
function moveHubBelts(state) {
  const { colony, world } = state;
  if (!colony.belts?.length) return;
  const { cabinets, mouths } = depotDocks(world);
  const reserved = cell => {
    const p = cellPoint(world, cell);
    return (
      cabinets.has(cell) ||
      mouths.has(cell) ||
      (p[2] > 0 && Math.hypot(p[0], p[1]) * world.radius < DEPOT.indoors)
    );
  };
  const displaced = colony.belts.filter(b => b.from === 1 || b.to === 1 || b.path.some(reserved));
  const ids = new Set(displaced.map(b => b.id));
  colony.belts = colony.belts.filter(b => !ids.has(b.id));
  const refund = {};
  function collect(goods) {
    for (const [item, amount] of Object.entries(goods)) refund[item] = (refund[item] ?? 0) + amount;
  }
  for (const b of displaced) {
    const line = route(state, {
      from: b.from,
      to: b.to,
      port: b.port ?? null,
      start: b.decks[0],
      end: b.to === 1 ? 1 : b.decks.at(-1),
    });
    if (!line.path) {
      if (!b.planned) {
        collect(b.cost);
        b.segments.forEach(collect);
      }
      continue;
    }
    // Keep what was paid. A free reroute must not mint materials on demolition.
    const n = line.path.length;
    if (b.planned) b.cost = costOf('belt', b.mk, n);
    else {
      const parts = Array.from({ length: n }, () => ({}));
      b.segments.forEach((goods, i) => {
        const part = parts[Math.floor((i * n) / b.segments.length)];
        for (const [key, amount] of Object.entries(goods)) part[key] = (part[key] ?? 0) + amount;
      });
      b.segments = parts;
    }
    Object.assign(b, line);
    colony.belts.push(b);
  }
  if (Object.keys(refund).length) {
    colony.packages ??= [];
    colony.nextPackage ??= 1;
    colony.packages.push({ id: colony.nextPackage++, p: [...state.players[0].p], contents: refund });
  }
  colony.layoutVersion++;
}

// Machines ran for free before version 12. A colony that already has some is given the
// plans, and enough parts at the hub to connect and power every one of them.
function givePower({ colony }) {
  const needy = (colony.buildings ?? []).filter(b => !b.planned && drawOf(b.kind, b.mk));
  if (!needy.length) return;
  if (!colony.advancements.includes('solar')) colony.advancements.push('solar');
  const kw = needy.reduce((n, b) => n + drawOf(b.kind, b.mk), 0);
  const panels = Math.ceil((3 * kw) / POWER.panel[2]);
  const pylons = needy.length + 4;
  const batteries = Math.ceil(kw / 40);
  const parts = {
    panel2: 2 * panels,
    iron: 12 * (panels + pylons),
    wire: 4 * pylons + 16 * batteries,
    plate: 10 * batteries,
  };
  for (const [item, n] of Object.entries(parts)) colony.hub[item] = (colony.hub[item] || 0) + n;
}

// Version 13 opened the other bases. Loading finds any that were already dug out, and
// keeps Mother Mops, towers and launchers for colonies that had them first. Production
// only kept its last ten minutes, so lifetime totals start from what is in stock.
function openBases({ colony }) {
  for (const [item, row] of Object.entries(colony.production?.items ?? {}))
    row.total ??= colony.hub[item] || 0;
}

// Version 16 is the BCI story, and dust that never lies under anything solid. Everyone
// who was already on Mars has arrived, so nobody is sent back to Earth to start again.
function startPosting(state) {
  const { world, colony, players } = state;
  for (const player of players) player.seen = { ...player.seen, opening: true };
  // Founding Day is gone. A finished planet can still build the rocket and fly home.
  delete colony.founded;
  if (!world.features) return;
  // Nothing built before now may be left standing on dust.
  state.footings = (colony.buildings ?? []).filter(
    b => !b.planned && b.kind !== 'hub' && !STILTS.includes(b.kind),
  );
  state.changed ??= new Set();
  state.samples ??= new Map();
  digFootings(state);
}

// Take the dust out from under whatever has become solid since the world was saved, and
// send it to the hub. Version 17 did that to medium rocks, version 18 to every rock. Only
// ground somebody has worked on keeps brush marks, so nothing is paid for the rest.
function clearCovered({ world, colony }) {
  for (const [id, mask] of world.masks) {
    const cover = coverOf(world, id);
    const open = cover?.open ?? mask.length;
    let units = 0,
      under = 0;
    for (let i = 0; i < mask.length; i++) {
      if (cover?.covered[i]) {
        under += mask[i];
        mask[i] = 0;
      }
      units += mask[i];
    }
    const kg = (under * LANDING.kg) / (mask.length * 255);
    const item = RAW_DUST[world.biome[id]];
    if (kg) colony.hub[item] = (colony.hub[item] || 0) + kg;
    // The last speck stays, so that whoever sweeps it is still paid for the region.
    if (world.remaining[id] && open)
      world.remaining[id] = Math.max(1, Math.round((units * 65535) / (open * 255)));
  }
}

// Version 18 has higher hills, and large rocks that stand in groups. No new rock may come
// up through something the colony has built, or trap a parked vehicle.
function moveRocks(state) {
  const { world, colony } = state;
  const bare = new Set();
  function keepClear(cell, building) {
    const region = regionOf(world, cell);
    if (building && world.features[region] === 2) bare.add(region);
    for (const id of rocksWithin(world, region, cellPoint(world, cell), 0.6)) bare.add(id);
  }
  for (const b of colony.buildings ?? []) for (const cell of b.cells ?? []) keepClear(cell, true);
  for (const belt of colony.belts ?? []) for (const cell of belt.path ?? []) keepClear(cell, false);
  if (bare.size) keepBare(world, bare);
  for (const v of colony.vehicles ?? [])
    if (v.p && v.driver == null) {
      const region = regionAt(world, ...v.p);
      if (rocksWithin(world, region, v.p, VEHICLES[v.kind].size).length) delete v.p;
    }
  clearCovered(state);
}

// Version 19 swaps the Recall module for the Grapple line, which takes its place in the
// suit and in the shop. A creative world owns every module, so it gets the new ones too.
// Version 20 swaps Domino for the Cheese wire and Overtime for Return to sender.
function swapModules({ colony, players }, trades) {
  const swap = list => [...new Set((list ?? []).map(key => trades[key] ?? key))];
  const all = colony.creative ? KIT.modules : [];
  colony.advancements = [...new Set([...swap(colony.advancements), ...all])];
  for (const player of players ?? []) {
    player.abilities = [...new Set([...swap(player.abilities), ...all])];
    player.modules = swap(player.modules);
    if (player.readyAt) for (const key of Object.keys(trades)) delete player.readyAt[key];
  }
}

export function upgrade(state) {
  if (state.version === 9) fitDeposits(state);
  if (state.colony.depotOffsets) state.world.depotOffsets = state.colony.depotOffsets;
  if (state.version === 9) moveHubBelts(state);
  // Version 11 added robots. A world without any starts with an empty fleet.
  if (state.version < 11) initRobots(state);
  if (state.version < 12) givePower(state);
  if (state.version < 13) openBases(state);
  // Version 14 added achievements. Opening the world pays an older colony for the ones
  // it has already earned, which needs the finished planet and not just the save.
  // Version 15 drops unpaid plans. A building now goes down only when the hub can pay.
  if (state.version < 15) clearPlans(state);
  if (state.version < 18 && state.world.features) moveRocks(state);
  if (state.version < 16) startPosting(state);
  if (state.version < 19) swapModules(state, { recall: 'grapple' });
  if (state.version < 20) {
    swapModules(state, { domino: 'wire', overtime: 'sender' });
    for (const player of state.players ?? [])
      for (const key of ['overtime', 'rush', 'rest']) delete player[key];
  }
  state.version = SAVE_VERSION;
  return state;
}
