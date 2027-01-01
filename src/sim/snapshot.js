// What one contractor's screen needs to know about the world. The browser worker
// and the co-op server both use this, so the interface never sees a difference.
import { isFixed } from '../data/factory.js';
import { HANDLING } from '../data/inventory.js';
import { LANDING } from '../data/landing.js';
import { beltReporter } from '../render/belt-stream.js';
import { regionAt } from '../world/grid.js';
import { siteOf } from '../world/lattice.js';
import { dot } from '../world/surface.js';
import { aim } from './commands.js';
import { beltView, siteView, statsView } from './flow.js';
import { achievementsView, featuredView } from './achievements.js';
import { goalView } from './goals.js';
import { inventoryView } from './inventory.js';
import { powerView } from './power.js';
import { equipment } from './kit.js';
import { progressView } from './progression.js';
import { fleetView, robotDots, robotReporter } from './robots.js';

const pick = (source, keys) => Object.fromEntries(keys.map(key => [key, source[key]]));
const BUILDING_KEYS = [
  'id',
  'kind',
  'mk',
  'cell',
  'region',
  'regions',
  'rotation',
  'deck',
  'cells',
  'recipe',
  'filter',
  'filterIn',
  'filterOut',
  'mode',
  'lane',
  'label',
  'link',
  'site',
  'planned',
  'cost',
];
const BELT_KEYS = [
  'id',
  'kind',
  'from',
  'to',
  'mk',
  'filter',
  'path',
  'decks',
  'port',
  'slot',
  'planned',
  'cost',
];

// Contents change constantly, so only nearby buildings and the one being watched
// are reported. Belts are not buildings, so an open belt panel asks for its own.
function nearbySites({ world, colony }, player, watch) {
  const sites = colony.buildings
    .filter(b => !isFixed(b.kind) && !b.planned)
    .filter(b => {
      if (b.id === watch) return true;
      const p = siteOf(world, b);
      const metres = Math.hypot(p[0] - player.p[0], p[1] - player.p[1], p[2] - player.p[2]);
      return metres * world.radius <= HANDLING.reportRange;
    })
    .map(b => siteView(colony, b));
  const watched = colony.belts.find(belt => belt.id === watch && !belt.planned);
  if (watched) sites.push(beltView(watched));
  return sites;
}

// One observer per screen. It remembers what that screen was last told.
// full: send the layout again. now: don't wait for the slower progress report.
export function createObserver() {
  let lastReport, lastLayout, lastDots;
  const reportBelts = beltReporter();
  const reportRobots = robotReporter();

  return function observe(state, player, { full = false, now = false, watch } = {}) {
    const { world, colony } = state;
    const carrier = colony.vehicles.find(v => v.id === player.vehicle) ?? player;
    const kit = equipment(colony, player);
    const snapshot = {
      inventory: inventoryView(state, player),
      colony: {
        time: colony.time,
        skyOffset: colony.skyOffset,
        ticks: colony.ticks,
        weather: colony.weather,
        localWeather: colony.localWeather,
        finds: colony.finds,
        logs: colony.logs,
        basesFound: colony.basesFound,
        satellites: colony.satellites,
        promoted: colony.promoted,
        paint: colony.paint,
        finished: colony.finished,
        yard: colony.yard,
        level: colony.level,
        research: colony.research,
        solarBonus: colony.solarBonus,
        vehicles: colony.vehicles,
        layoutVersion: colony.layoutVersion,
        creative: !!colony.creative,
        testing: !!colony.testing,
        without: colony.without,
      },
      target: regionAt(world, ...aim(world, player)),
      storm: !!colony.weather?.axis && dot(player.p, colony.weather.axis) > LANDING.stormDot,
      full: kit.tank > 0 && carrier.tank > kit.tank - 0.001,
      kit,
    };
    const active = reportBelts(state, player);
    if (active) snapshot.activeBelts = active;
    const robots = reportRobots(state, player, watch?.robots);
    if (robots) snapshot.robots = robots;

    // Keep belts' individual buffers and production history out of most reports.
    // Send static geometry on edits and lightweight activity between edits.
    const edited = full || lastLayout !== colony.layoutVersion;
    if (!edited && !now && colony.ticks - lastReport < LANDING.hz / 4) return snapshot;
    lastReport = colony.ticks;
    lastLayout = colony.layoutVersion;
    snapshot.progress = {
      ...progressView(state, player),
      goal: goalView(state, player),
      closest: featuredView(state, player),
    };
    // The whole list is only worth sending while someone is reading it.
    if (watch === 'achievements') snapshot.achievements = achievementsView(state, player);
    snapshot.stats = { ...statsView(state), power: powerView(state) };
    snapshot.sites = nearbySites(state, player, watch);
    snapshot.fleet = fleetView(state);
    // Dots on the orbit map only need to be roughly right.
    if (edited || colony.ticks - lastDots >= 5 * LANDING.hz) {
      lastDots = colony.ticks;
      snapshot.robotDots = robotDots(state);
    }
    snapshot.colony.hub = colony.hub;
    snapshot.colony.advancements = colony.advancements;
    snapshot.colony.memos = colony.memos;
    snapshot.colony.tally = colony.tally;
    snapshot.colony.earned = colony.earned;
    if (edited) {
      snapshot.colony.regrown = colony.regrown;
      snapshot.colony.buildings = colony.buildings.map(b => pick(b, BUILDING_KEYS));
      snapshot.colony.belts = colony.belts.map(b => pick(b, BELT_KEYS));
    }
    return snapshot;
  };
}
