import * as T from 'three';
import { calm } from '../core/util.js';
import { ORBIT } from '../data/scenery.js';
import { hash } from '../world/biomes.js';
import { neighbours } from '../world/grid.js';
import { direction, unit } from '../world/surface.js';
import { baseCamp } from './base-camp.js';
import { BLUE, GLOW, RUST, WHITE, YEL, batchModel, cyl, mk, sph, tor } from './models.js';
import { cargoGeometry, factoryPaint } from './factory-art.js';
import { ruin, supplyDrop, surveyMarker, weatherStation } from './landmarks.js';
import { createRocks } from './rocks.js';
import { surfaceFrame } from './scenery.js';

// Outsized rocks and buildings on the orbit model. Each rock marks a real
// region-sized one, and every building stands at its true position.
const ROCK_SIZE = 4.7;
const MOST_SATELLITES = 24; // Drawn, however many there are.
const HALO = { away: 1.2, size: 0.022, seconds: 110 };

// A lit mast over a colony that has its power back.
function beacon(trim) {
  const g = new T.Group();
  mk(g, cyl(0.09, 0.14, 7.4, 8), WHITE, 0, 5.2);
  mk(g, sph(0.42), WHITE, 0, 9.1, 0, GLOW);
  mk(g, tor(4.6, 0.16), trim, 0, 0.7, 0, { emissive: trim, emissiveIntensity: 1.5 }).rotation.x = Math.PI / 2;
  return batchModel(g);
}

export function createOrbitScenery(world, root, relief) {
  const group = new T.Group();
  root.add(group);
  const { radius, seed } = world;
  const up = new T.Vector3();
  const frame = new T.Matrix4();
  const size = new T.Vector3();
  function stand(id, scale, sink = 0) {
    return standAt(direction(world, id), scale, sink);
  }
  function standAt(p, scale, sink) {
    surfaceFrame(frame, up.fromArray(p).normalize(), radius * (1 + relief(p) - sink));
    return frame.scale(size.setScalar(scale));
  }

  const homes = world.sites.map(site => direction(world, site.id));
  const kit = createRocks(group, world, ORBIT.rocks * 5);
  const large = world.featureIds.filter(id => world.features[id] === 2);
  const chance = ORBIT.rocks / large.length;
  const known = new Set();
  for (const first of large) {
    if (known.has(first)) continue;
    const formation = new Set([first]);
    for (const id of formation)
      for (const next of neighbours(world, id)) if (world.features[next] === 2) formation.add(next);
    for (const id of formation) known.add(id);
    if (hash(seed, first, 5, 0) > chance) continue;
    const p = direction(world, first);
    // Leave room around the colony sites.
    if (homes.some(h => h[0] * p[0] + h[1] * p[1] + h[2] * p[2] > Math.cos(ORBIT.clearance * 0.8))) continue;
    const share = ORBIT.rockMin + (ORBIT.rockMax - ORBIT.rockMin) * hash(seed, first, 6, 0) ** 3;
    // The rest of the formation, spread out as far as the rocks themselves are blown up.
    const spread = Math.max(1, (share * radius * ORBIT.spread) / ROCK_SIZE);
    for (const id of formation) {
      const at = unit(direction(world, id).map((v, i) => p[i] + (v - p[i]) * spread));
      const size = share * (id === first ? 1 : 0.55 + 0.4 * hash(seed, id, 6, 0));
      kit.dress(id, standAt(at, (size * radius) / ROCK_SIZE, size * 0.12));
    }
  }
  kit.finish();

  const buried = [];
  function place(model, id, scale, depth = 0) {
    model.matrixAutoUpdate = false;
    model.matrix.copy(stand(id, scale * radius, depth));
    // A lamp in the hall means nothing from space, and one that cast shadows would draw the
    // whole planet six more times.
    const lamps = [];
    model.traverse(part => {
      if (part.isLight) lamps.push(part);
      else part.castShadow = part.receiveShadow = true;
    });
    for (const lamp of lamps) lamp.removeFromParent();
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
    const mast = place(beacon(trim), site.id, ORBIT.monuments);
    mast.visible = false;
    buried.push({
      domes,
      mast,
      site: around,
      id: site.id,
      tops: domes.map(d => new T.Vector3().setFromMatrixPosition(d.matrix)),
    });
  }

  // Halo satellites share three tilted rings around the planet.
  let halo;
  const paint = factoryPaint();
  const place3 = new T.Vector3(),
    spin = new T.Quaternion(),
    tilt = new T.Quaternion(),
    pose = new T.Matrix4(),
    zAxis = new T.Vector3(0, 0, 1),
    yAxis = new T.Vector3(0, 1, 0);
  function circle(count, time) {
    count = Math.min(count, MOST_SATELLITES);
    if (!count && !halo) return;
    if (!halo) {
      halo = new T.InstancedMesh(cargoGeometry('satellite'), paint, MOST_SATELLITES);
      halo.frustumCulled = false;
      halo.castShadow = false;
      group.add(halo);
    }
    halo.count = count;
    for (let i = 0; i < count; i++) {
      const ring = i % 3;
      const inRing = Math.ceil((count - ring) / 3);
      const angle = 2 * Math.PI * (Math.floor(i / 3) / inRing + time / HALO.seconds + ring * 0.21);
      tilt.setFromAxisAngle(zAxis, 0.35 + ring * 1.05);
      spin.setFromAxisAngle(yAxis, angle);
      spin.premultiply(tilt);
      place3.set(HALO.away * radius, 0, 0).applyQuaternion(spin);
      halo.setMatrixAt(i, pose.compose(place3, spin, size.setScalar(HALO.size * radius)));
    }
    halo.instanceMatrix.needsUpdate = true;
  }

  function update(orbit, { colony } = {}, restored = []) {
    if (orbit && colony) circle(colony.satellites ?? 0, calm ? 0 : performance.now() / 1000);
    if (orbit) for (const { mast, site } of buried) mast.visible = restored.includes(site);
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
