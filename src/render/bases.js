// What stands at the three outlying bases once someone has turned the lights on:
// the control room, the way to Landfall's pod, and the recorders by the domes.
import * as T from 'three';
import { calm } from '../core/util.js';
import { LANDFALL_POD } from '../data/colonies.js';
import { SCENERY } from '../data/scenery.js';
import { recorders } from '../sim/memos.js';
import { baseFrame } from '../world/bases.js';
import { bareHeight, direction } from '../world/surface.js';
import { baseHall, outdoorPod, recorder } from './base-hall.js';
import { surfaceFrame } from './scenery.js';

const RECORDER_RANGE = 150;

export function createBases(world, root) {
  const group = new T.Group();
  root.add(group);
  // One lamp for whichever room is nearest. Adding lights later would make every
  // material compile again, so it is here from the start.
  const lamp = new T.PointLight(0xffe2c0, 0, 14, 1.2);
  group.add(lamp);
  const halls = new Map();
  const up = new T.Vector3(),
    at = new T.Vector3(),
    west = new T.Vector3(),
    ahead = new T.Vector3(),
    frame = new T.Matrix4();
  let landfallPod,
    tapes = null,
    built = null,
    online = [];

  function put(model, matrix) {
    model.matrixAutoUpdate = false;
    model.matrix.copy(matrix);
    model.matrixWorldNeedsUpdate = true;
    group.add(model);
    return model;
  }

  function hallAt(site) {
    if (halls.has(site)) return halls.get(site);
    const base = baseFrame(world, site);
    const { id } = world.sites[site];
    up.fromArray(base.up);
    frame.makeBasis(west.fromArray(base.west), up, ahead.fromArray(base.north));
    frame.setPosition(at.copy(up).multiplyScalar(world.radius + world.height[id]));
    const hall = put(baseHall(site), frame);
    halls.set(site, { model: hall, up: up.clone(), spot: at.clone().addScaledVector(up, 3.9) });
    return halls.get(site);
  }

  function pod() {
    const { x, z } = LANDFALL_POD;
    const model = outdoorPod();
    const r = world.radius;
    up.set(-x / r, z / r, 1).normalize();
    surfaceFrame(frame, up, r + 0.02);
    // Its open side looks back at the hall.
    frame.multiply(new T.Matrix4().makeRotationY(Math.atan2(-x, -z)));
    return put(model, frame);
  }

  function updateTapes({ colony }, player) {
    tapes ??= recorders(world).map(tape => ({ ...tape, model: null }));
    for (const tape of tapes) {
      const heard = colony.logs?.includes(tape.id);
      up.fromArray(tape.p);
      const show =
        !heard &&
        !world.remaining[tape.region] &&
        up.distanceTo(at.fromArray(player.p)) * world.radius < RECORDER_RANGE;
      if (tape.model) tape.model.visible = show;
      if (!show) continue;
      if (!tape.model) {
        surfaceFrame(frame, up, world.radius + bareHeight(world, tape.region, tape.p));
        tape.model = put(recorder(), frame);
      }
      if (calm) continue;
      // It hums along to itself until someone listens.
      const beat = 1 + 0.05 * Math.sin(performance.now() / 160 + tape.id);
      surfaceFrame(frame, up, world.radius + bareHeight(world, tape.region, tape.p));
      tape.model.matrix.copy(frame).scale(at.set(beat, 1 / beat, beat));
      tape.model.matrixWorldNeedsUpdate = true;
    }
  }

  return {
    // The buried domes ask which control rooms have been replaced by a hall.
    get online() {
      return online;
    },
    update(state, orbit, observer) {
      const { colony } = state;
      if (built !== colony.buildings) {
        built = colony.buildings;
        online = built.filter(b => b.kind === 'hub' && b.site).map(b => b.site);
        const stops = online.length || built.some(b => b.kind === 'pad' && !b.planned);
        if (stops) landfallPod ??= pod();
        if (landfallPod) landfallPod.visible = !!stops;
      }
      group.visible = !orbit;
      if (orbit) return;
      const player = { p: observer.p };
      const here = new T.Vector3().fromArray(player.p);
      let nearest = Infinity;
      for (const site of [1, 2, 3]) {
        const away = here.distanceTo(up.fromArray(direction(world, world.sites[site].id))) * world.radius;
        const show = online.includes(site) && away < SCENERY.landmarkRange;
        if (halls.has(site)) halls.get(site).model.visible = show;
        if (!show) continue;
        const hall = hallAt(site);
        if (away < nearest) {
          nearest = away;
          lamp.position.copy(hall.spot);
        }
      }
      lamp.intensity = nearest < 60 ? 30 : 0;
      updateTapes(state, player);
    },
    dispose() {
      group.removeFromParent();
      const resources = new Set();
      group.traverse(part => {
        if (!part.isMesh) return;
        resources.add(part.geometry);
        if (part.material.map) resources.add(part.material.map).add(part.material);
      });
      for (const resource of resources) resource.dispose();
    },
  };
}
