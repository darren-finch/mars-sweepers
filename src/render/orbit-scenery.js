import * as T from 'three';
import { ORBIT } from '../data/scenery.js';
import { hash } from '../world/biomes.js';
import { direction } from '../world/surface.js';
import { baseCamp } from './base-camp.js';
import { BLUE, RUST, YEL, batchModel } from './models.js';
import { featureKit, ruin, supplyDrop, surfaceFrame, surveyMarker, weatherStation } from './scenery.js';

// Outsized rocks and buildings on the orbit model. Each rock marks a real
// region-sized one, and every building stands at its true position.
const ROCK_SIZE = 4.7;

export function createOrbitScenery(world, root, relief) {
  const group = new T.Group();
  root.add(group);
  const { radius, seed } = world;
  const up = new T.Vector3();
  const frame = new T.Matrix4();
  const size = new T.Vector3();
  function stand(id, scale, sink = 0) {
    up.fromArray(world.centres, 3 * id).normalize();
    surfaceFrame(frame, up, radius * (1 + relief(direction(world, id)) - sink));
    return frame.scale(size.setScalar(scale));
  }

  const homes = world.sites.map(site => direction(world, site.id));
  const kit = featureKit(group, seed, ORBIT.rocks * 5);
  const large = world.featureIds.filter(id => world.features[id] === 2);
  const chance = ORBIT.rocks / large.length;
  for (const id of large) {
    if (hash(seed, id, 5, 0) > chance) continue;
    const p = direction(world, id);
    // Leave room around the colony sites.
    if (homes.some(h => h[0] * p[0] + h[1] * p[1] + h[2] * p[2] > Math.cos(ORBIT.clearance * 0.8))) continue;
    const share = ORBIT.rockMin + (ORBIT.rockMax - ORBIT.rockMin) * hash(seed, id, 6, 0) ** 3;
    kit.dress(id, world.biome[id], true, stand(id, (share * radius) / ROCK_SIZE, share * 0.12));
  }
  kit.finish();

  const buried = [];
  function place(model, id, scale, depth = 0) {
    model.matrixAutoUpdate = false;
    model.matrix.copy(stand(id, scale * radius, depth));
    model.traverse(part => {
      part.castShadow = part.receiveShadow = true;
    });
    group.add(model);
    return model;
  }
  const [start, west, east, vault, crash] = world.sites;
  place(batchModel(baseCamp(world)), start.id, ORBIT.sites);
  place(supplyDrop(), crash.id, ORBIT.monuments);
  const marker = surveyMarker();
  for (let id = 0; id < 12; id++) {
    const y = world.centres[id * 3 + 1];
    if (y > 0.99999) place(weatherStation(), id, ORBIT.monuments * 0.8);
    else if (y > -0.99999) place(marker.clone(), id, ORBIT.monuments);
  }
  for (const [site, trim] of [
    [west, RUST],
    [east, YEL],
    [vault, BLUE],
  ]) {
    const domes = [place(ruin(trim, true), site.id, ORBIT.monuments)];
    // Smaller domes around the control room, spread past the true footprint to stay readable.
    const annex = ruin(trim, false);
    const reach = 0.06 * radius;
    const around = world.sites.indexOf(site);
    for (let i = 0; i < 5; i++) {
      const a = (i * 2 * Math.PI) / 5 + around;
      const offset = new T.Vector3(Math.sin(a) * reach, 0, Math.cos(a) * reach);
      surfaceFrame(frame, up.fromArray(world.centres, 3 * site.id).normalize(), radius);
      const p = offset.applyMatrix4(frame).normalize();
      const model = annex.clone();
      model.matrixAutoUpdate = false;
      surfaceFrame(model.matrix, p, radius * (1 + relief(p.toArray())));
      model.matrix.scale(size.setScalar(radius * ORBIT.monuments * 0.55));
      group.add(model);
      domes.push(model);
    }
    buried.push({
      domes,
      id: site.id,
      tops: domes.map(d => new T.Vector3().setFromMatrixPosition(d.matrix)),
    });
  }

  function update(orbit) {
    if (orbit && !group.visible) {
      // Colonies still under dust show only their roofs.
      for (const { domes, id, tops } of buried)
        domes.forEach((dome, i) => {
          const sink = world.remaining[id] ? (i ? 0.012 : 0.022) : 0;
          dome.matrix.setPosition(up.copy(tops[i]).multiplyScalar(1 - sink));
          dome.matrixWorldNeedsUpdate = true;
        });
    }
    group.visible = orbit;
  }
  group.visible = false;
  return {
    update,
    dispose() {
      group.removeFromParent();
      const resources = new Set();
      group.traverse(part => {
        if (!part.isMesh) return;
        if (part.isInstancedMesh) resources.add(part);
        resources.add(part.geometry);
        resources.add(part.material);
        if (part.material.map) resources.add(part.material.map);
      });
      for (const resource of resources) resource.dispose();
    },
  };
}
