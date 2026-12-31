import { RUIN_DEPTHS } from '../data/scenery.js';

// Outlying colony buildings sit on every few regions of the footprint.
export function ruinIds(site) {
  const ids = [site.id];
  const spacing = Math.max(1, Math.floor(site.regions.length / 6));
  for (let i = spacing; i < site.regions.length; i += spacing) {
    const id = site.regions[i];
    if (id !== site.id) ids.push(id);
  }
  return ids;
}

// Metres a ruin still lies under the ground: first its roof shows, then its walls, and
// only a finished region shows all of it. Infinity while the dust hides it completely.
export function buriedBy(world, id) {
  const left = world.remaining[id];
  if (!left) return 0;
  if (left === 65535) return Infinity;
  return left > 32767 ? RUIN_DEPTHS[0] : RUIN_DEPTHS[1];
}

// Landmarks that block walking. Buried ruins only become solid once they start to show.
export function landmarks(world) {
  const list = [];
  for (let id = 0; id < 12; id++) {
    const y = world.centres[id * 3 + 1];
    if (y > 0.99999) list.push({ id, kind: 'station', buried: false });
    else if (y > -0.99999) list.push({ id, kind: 'marker', buried: false });
  }
  list.push({ id: world.sites[4].id, kind: 'drop', buried: false });
  for (const site of world.sites.slice(1, 4)) {
    for (const id of ruinIds(site)) list.push({ id, kind: id === site.id ? 'ruin' : 'annex', buried: true });
  }
  return list;
}
