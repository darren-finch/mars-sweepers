import { FACTORY_AUDIO as MIX, VOICES } from '../data/audio.js';
import { blocked } from '../render/belt-stream.js';
import { siteOf } from '../world/lattice.js';

// A junction can receive and dispatch in the same tick, leaving its buffer
// empty. Listen for loads at its ports in the existing nearby belt reports.
function traffic(active, belts, moving) {
  const stalled = new Set();
  for (let i = 0; i < active.length; i += 3) {
    if (active[i + 2] & blocked) stalled.add(active[i]);
  }
  for (let i = 0; i < active.length; i += 3) {
    const belt = belts.get(active[i]);
    if (!belt || stalled.has(belt.id)) continue;
    const segment = active[i + 1];
    if (segment === 0) moving.add(belt.from);
    if (segment === belt.path.length - 1) moving.add(belt.to);
  }
}

export function createFactoryMix() {
  let layout, buildings, belts, lastSites, lastCargo, mix;
  let lastColony, history;
  return ({ world, colony, players, sites }) => {
    const { activeBelts, time } = colony;
    if (layout !== colony.buildings) {
      layout = colony.buildings;
      buildings = new Map(layout.map(b => [b.id, b]));
      belts = new Map(colony.belts.map(b => [b.id, b]));
    } else if (lastSites === sites && lastCargo === activeBelts) return mix;
    lastSites = sites;
    lastCargo = activeBelts;
    // A command can replace every building object. Keep nearby activity by
    // stable id, but never carry a reading across planet loads.
    const previous = lastColony === colony ? history : null;
    lastColony = colony;
    history = new Map();
    const moving = new Set();
    if (activeBelts?.length) traffic(activeBelts, belts, moving);
    const [x, y, z] = players[0].p;
    mix = [];
    for (const site of sites) {
      const b = buildings.get(site.id);
      if (!b || b.planned || !VOICES[b.kind]) continue;
      if (b.kind === 'trap') {
        if (site.reason || world.biome[b.region] > b.mk) continue;
      } else if (MIX.hum[b.kind]) {
        if (site.made === 0 || site.charge === 0) continue;
      } else if (site.working !== undefined) {
        if (!site.working) continue;
      } else {
        // Deposits by hand change stock without any belt activity. Static
        // contents, including full storage on load, should stay silent.
        const status = previous?.get(b.id) ?? { until: -Infinity };
        let stock = 0;
        for (const item in site.output) stock += site.output[item];
        if (moving.has(b.id) || (status.stock !== undefined && stock !== status.stock))
          status.until = time + MIX.hold;
        status.stock = stock;
        history.set(b.id, status);
        if (time >= status.until) continue;
      }
      const p = siteOf(world, b);
      const distance = Math.hypot(p[0] - x, p[1] - y, p[2] - z) * world.radius;
      if (distance < MIX.range) {
        mix.push({ id: b.id, kind: b.kind, level: (MIX.hum[b.kind] ?? 1) * (1 - distance / MIX.range) ** 2 });
      }
    }
    mix.sort((a, b) => b.level - a.level);
    if (mix.length > MIX.limit) mix.length = MIX.limit;
    return mix;
  };
}
