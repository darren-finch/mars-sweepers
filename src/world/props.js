import { PROPS } from '../data/scenery.js';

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

// Landmarks that block walking. Buried ruins only become solid once they start to show.
export function landmarks(world) {
  const list = [];
  for (let id = 0; id < 12; id++) {
    const y = world.centres[id * 3 + 1];
    if (y > 0.99999) list.push({ id, radius: PROPS.station, buried: false });
    else if (y > -0.99999) list.push({ id, radius: PROPS.marker, buried: false });
  }
  list.push({ id: world.sites[4].id, radius: PROPS.drop, buried: false });
  for (const site of world.sites.slice(1, 4)) {
    for (const id of ruinIds(site)) list.push({ id, radius: PROPS.ruin, buried: true });
  }
  return list;
}
