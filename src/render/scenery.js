import * as T from 'three';
import { LANDING } from '../data/landing.js';
import { NIGHT_VISION, ORBIT, SCENERY, STORM } from '../data/scenery.js';
import { buriedBy, ruinIds } from '../world/props.js';
import { baseCamp } from './base-camp.js';
import { ruin, supplyDrop, surveyMarker, weatherStation } from './landmarks.js';
import { createLitter } from './litter.js';
import { createRocks } from './rocks.js';
import { toolModel, viewScale } from './hand-tools.js';
import { polishHands, wearing } from './suits.js';
import { batchModel, BLUE, RUST, YEL } from './models.js';
import { dimReflections } from './look.js';
import { DUSK } from './emote-dev-camera.js';
import { cam, halo, hemi, lamp, scene, skyU, sun } from './renderer.js';

const { PI, cos, sin } = Math;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const north = new T.Vector3(0, 1, 0);
const meridian = new T.Vector3(0, 0, 1);
const xAxis = new T.Vector3();
const zAxis = new T.Vector3();

// Local Y is up, local Z points north. At a pole the prime meridian fixes the bearing.
export function surfaceFrame(matrix, up, radius) {
  xAxis.crossVectors(up, Math.abs(up.y) > 0.99999 ? meridian : north).normalize();
  zAxis.crossVectors(xAxis, up);
  matrix.makeBasis(xAxis, up, zAxis);
  matrix.setPosition(up.x * radius, up.y * radius, up.z * radius);
}

function landmarks(world, group) {
  const list = [];
  const frame = new T.Matrix4();
  const up = new T.Vector3();
  function place(model, id, buried = false, site = 0) {
    up.fromArray(world.centres, id * 3).normalize();
    if (model.name === 'Landfall') up.copy(meridian);
    surfaceFrame(frame, up, world.radius + world.height[id]);
    model.matrixAutoUpdate = false;
    model.matrix.copy(frame);
    group.add(model);
    list.push({ model, id, buried, site });
  }
  const [start, west, east, vault, crash] = world.sites;
  place(batchModel(baseCamp(world)), start.id);
  place(supplyDrop(), crash.id);
  const marker = surveyMarker();
  for (let id = 0; id < 12; id++) {
    const y = world.centres[id * 3 + 1];
    if (y > 0.99999) place(weatherStation(), id);
    else if (y > -0.99999) place(marker.clone(), id);
  }
  for (const [site, trim] of [
    [west, RUST],
    [east, YEL],
    [vault, BLUE],
  ]) {
    const room = ruin(trim, true);
    room.name = site.name;
    place(room, site.id, true, world.sites.indexOf(site));
    // Sample outlying buildings from the actual footprint, not a flat tangent plane.
    const annex = ruin(trim, false);
    for (const id of ruinIds(site)) if (id !== site.id) place(annex.clone(), id, true);
  }
  // `restored` holds the bases where a working hall stands instead. See bases.js.
  return (playerUp, restored) => {
    for (const { model, id, buried, site } of list) {
      up.fromArray(world.centres, id * 3);
      model.visible =
        !(site && restored.includes(site)) &&
        up.distanceToSquared(playerUp) * world.radius ** 2 < SCENERY.landmarkRange ** 2;
      if (!buried || !model.visible) continue;
      const depth = buriedBy(world, id);
      model.visible = depth < Infinity;
      if (!model.visible) continue;
      model.matrix.setPosition(up.multiplyScalar(world.radius + world.height[id] - depth));
      model.matrixWorldNeedsUpdate = true;
    }
  };
}

// A compact per-sector index keeps the hot path independent of the total number
// of regions. Bounds in unit coordinates stay valid across the poles and date line.
function featureIndex(world) {
  const { featureOffsets: offsets, featureIds: ids, centres } = world;
  if (!offsets || !ids) {
    // A minimal world snapshot can omit the worker's optional spatial index.
    return (up, visit) => {
      for (let id = 0; id < world.count; id++) if (world.features[id]) visit(id);
    };
  }
  const n = offsets.length - 1;
  const lo = new Float32Array(3 * n).fill(1);
  const hi = new Float32Array(3 * n).fill(-1);
  for (const i of ids) {
    const s = world.sector[i];
    for (let j = 0; j < 3; j++) {
      const v = centres[3 * i + j];
      lo[3 * s + j] = Math.min(lo[3 * s + j], v);
      hi[3 * s + j] = Math.max(hi[3 * s + j], v);
    }
  }
  const bounds = new T.Box3();
  return (up, visit) => {
    for (let s = 0; s < n; s++) {
      bounds.min.fromArray(lo, s * 3);
      bounds.max.fromArray(hi, s * 3);
      if (bounds.distanceToPoint(up) * world.radius > SCENERY.largeRange) continue;
      for (let i = offsets[s]; i < offsets[s + 1]; i++) visit(ids[i]);
    }
  };
}

function biomeFeatures(world, group) {
  const visitNearby = featureIndex(world);
  const last = new T.Vector3();
  const up = new T.Vector3();
  const frame = new T.Matrix4();
  const vents = [];
  const kit = createRocks(group, world, 2048);
  const puffs = kit.batch(new T.IcosahedronGeometry(1, 1), 1);
  puffs.castShadow = puffs.receiveShadow = false;
  puffs.material.transparent = true;
  puffs.material.depthWrite = false;
  puffs.material.opacity = 0.14;

  function visit(id) {
    const large = world.features[id] === 2;
    up.fromArray(world.centres, 3 * id).normalize();
    const range = large ? SCENERY.largeRange : SCENERY.smallRange;
    if (last.distanceToSquared(up) * world.radius ** 2 > range ** 2) return;
    surfaceFrame(frame, up, world.radius + world.height[id]);
    if (kit.dress(id, frame)) vents.push(frame.clone());
  }
  return (playerUp, time) => {
    if (last.distanceToSquared(playerUp) * world.radius ** 2 > SCENERY.rebuildDistance ** 2) {
      last.copy(playerUp);
      vents.length = 0;
      kit.clear();
      visitNearby(last, visit);
      kit.finish();
    }
    if (!vents.length || reducedMotion.matches) {
      puffs.visible = false;
      return;
    }
    puffs.count = 0;
    for (let i = 0; i < vents.length; i++) {
      for (let j = 0; j < 5; j++) {
        const t = (time * 0.43 + i * 0.37 + j * 0.065) % 1;
        const r = 0.42 * sin(PI * t);
        kit.put(vents[i], puffs, 0xe2f6ff, t * t, 0.4 + t * 2.2, 0.08 * sin(j), r, r, r);
      }
    }
    kit.upload(puffs);
  };
}

function lighting(world, root) {
  const [dayH, dayZ, duskH, duskZ, nightH, nightZ, dust, space, warm, blue] = [
    0xd9a581, 0x9d6545, 0xb07a64, 0x57424c, 0x2c2230, 0x0d0b16, 0xa3603c, 0x0a060c, 0xffc48f, 0x5fb0ff,
  ].map(c => new T.Color(c));
  const temp = new T.Color();
  const shadowOrigin = new T.Vector3();
  let lastShadow = -Infinity;
  let shadowMode;
  const toEye = new T.Vector3();
  const side = new T.Vector3();
  halo.scale.setScalar(world.radius / 64);
  sun.shadow.autoUpdate = false;
  // `seeing` is how far night vision is on, `high` how far up the camera is, and `dusk` how far
  // the sun has gone down for an emote, to shine from `lowSun`.
  return (up, time, orbit, storm, seeing = 0, high = 0, dusk = 0, lowSun = null) => {
    const angle = (time / LANDING.sol) * PI * 2 + LANDING.initialSunAngle;
    const sd = skyU.sd.value;
    if (orbit) {
      // Light the side being looked at from the upper left, so relief and rocks
      // always throw shadows and the player never opens the map onto a dark disc.
      toEye.copy(root.position).negate().normalize();
      side.crossVectors(cam.up, toEye).normalize();
      const [across, above, toward] = ORBIT.sun;
      sd.copy(toEye).multiplyScalar(toward).addScaledVector(side, across);
      sd.addScaledVector(toEye.cross(side), above).normalize();
    } else sd.set(sin(angle), 0.3, cos(angle)).normalize();
    const elevation = up.dot(sd);
    const day = orbit ? 1 : T.MathUtils.smoothstep(elevation, -0.12, 0.34);
    const night = orbit ? 0 : T.MathUtils.smoothstep(-elevation, 0.05, 0.32);
    const haze = orbit ? 0 : storm;
    temp.copy(dust).multiplyScalar((1 - 0.65 * night) * (1 - 0.42 * haze));
    skyU.dm.value = haze;
    skyU.roll.value = time * 0.35;
    skyU.hz.value
      .copy(duskH)
      .lerp(dayH, day)
      .lerp(nightH, night)
      .lerp(temp, haze * 0.92);
    skyU.zn.value
      .copy(duskZ)
      .lerp(dayZ, day)
      .lerp(nightZ, night)
      .lerp(temp, haze * 0.9);
    if (orbit) {
      skyU.hz.value.copy(space);
      skyU.zn.value.copy(space);
    }
    skyU.gl.value
      .copy(blue)
      .lerp(warm, day)
      .multiplyScalar((1 - night) * (1 - haze * 0.8) * (orbit ? 0.3 : 1));
    skyU.up.value.copy(up);
    skyU.sp.value = orbit ? 1 : 0;
    skyU.st.value = orbit ? 1 : night * (1 - haze);
    scene.fog.color.copy(skyU.hz.value);
    scene.fog.density = orbit ? 0 : 0.0042 + haze * STORM.haze;
    // From high up there is a lot of air in the way.
    if (high) scene.fog.density *= Math.min(1, SCENERY.clearAbove / high);
    halo.visible = orbit;
    halo.position.copy(root.position);
    sun.color.set(0xa9cfff).lerp(temp.set(0xffe0bd), day);
    if (!dusk || orbit) dimReflections(orbit ? 0.8 : 0.16 + 0.84 * day);
    sun.intensity = orbit
      ? ORBIT.sunlight
      : (1 - night) * (1.5 + 2.7 * day) * (1 - haze * 0.75) + night * 0.35;
    hemi.position.copy(up);
    hemi.intensity = orbit ? ORBIT.skylight : 0.95 + 0.75 * day;
    hemi.color.set(0x9fb6e8).lerp(temp.set(0xffdcc0), day);
    lamp.intensity = orbit ? 0 : 26 * Math.max(night, haze * 0.4, 1 - day);
    // Night vision lifts the dark and leaves daylight alone. A little green, and the
    // kinds of dust can still be told apart.
    const lift = orbit ? 0 : seeing * Math.max(night, 1 - day);
    if (lift > 0.001) {
      hemi.color.lerp(temp.set(NIGHT_VISION.light), lift);
      hemi.intensity += (NIGHT_VISION.strength - hemi.intensity) * lift;
      sun.color.lerp(temp.set(NIGHT_VISION.light), lift * 0.6);
      sun.intensity += NIGHT_VISION.relief * lift;
      lamp.intensity *= 1 - 0.8 * lift;
      temp.set(NIGHT_VISION.air);
      skyU.hz.value.lerp(temp, 0.75 * lift);
      skyU.zn.value.lerp(temp, 0.3 * lift);
      scene.fog.color.copy(skyU.hz.value);
      scene.fog.density *= 1 - 0.35 * lift;
    }

    if (dusk > 0.001 && !orbit) {
      skyU.hz.value.lerp(temp.setRGB(...DUSK.sky), dusk);
      sd.lerp(lowSun, dusk).normalize();
      skyU.zn.value.lerp(temp.setRGB(...DUSK.zenith), dusk);
      skyU.gl.value.multiplyScalar(1 - dusk);
      skyU.st.value = Math.max(skyU.st.value, dusk * 0.6 * (1 - haze));
      scene.fog.color.copy(skyU.hz.value);
      scene.fog.density += Math.max(0, DUSK.haze - scene.fog.density) * dusk;
      sun.color.lerp(temp.set(DUSK.sun[0]), dusk);
      sun.intensity += (DUSK.sun[1] - sun.intensity) * dusk;
      hemi.color.lerp(temp.set(DUSK.air[0]), dusk);
      hemi.intensity += (DUSK.air[1] - hemi.intensity) * dusk;
      dimReflections(T.MathUtils.lerp(0.16 + 0.84 * day, DUSK.shine, dusk));
    }

    // Snap the local shadow volume to planet coordinates so it doesn't swim as
    // the contractor walks. A moving origin still needs a new light matrix.
    if (shadowMode !== orbit) {
      shadowMode = orbit;
      lastShadow = -Infinity;
      const reach = orbit ? world.radius * 1.12 : 34;
      const { camera } = sun.shadow;
      Object.assign(camera, { left: -reach, bottom: -reach, right: reach, top: reach });
      camera.near = orbit ? world.radius * 0.5 : 0.5;
      camera.far = orbit ? world.radius * 3.2 : 170;
      camera.updateProjectionMatrix();
      sun.shadow.normalBias = orbit ? world.radius * 0.0022 : 0.05;
    }
    if (orbit) sun.target.position.copy(root.position);
    else
      sun.target.position
        .copy(root.position)
        .multiplyScalar(-0.5)
        .round()
        .multiplyScalar(2)
        .add(root.position);
    sun.position.copy(sun.target.position).addScaledVector(sd, orbit ? world.radius * 1.9 : 85);
    sun.shadow.needsUpdate =
      !sun.shadow.map ||
      !shadowOrigin.equals(root.position) ||
      (dusk > 0.001 && dusk < 0.999) ||
      Math.abs(time - lastShadow) >= SCENERY.shadowInterval;
    if (sun.shadow.needsUpdate) {
      shadowOrigin.copy(root.position);
      lastShadow = time;
    }
  };
}

function heldTools(group, suit) {
  const tools = [0, 1, 2, 3].map(i => {
    const made = wearing(suit, () => polishHands(toolModel(i)));
    const model = Object.assign(batchModel(made), { grip: made.grip });
    model.traverse(part => {
      part.castShadow = false;
      part.receiveShadow = false;
    });
    group.add(model);
    return model;
  });
  const hand = new T.Vector3();
  const reach = new T.Vector3();
  const forward = new T.Vector3(0, 0, 1);
  return (player, handling, sweeping) => {
    const index = player.tool;
    const tool = index == null ? null : tools[index];
    for (const model of tools) model.visible = model === tool;
    // The equipment rig owns higher tiers, the hammer and vehicle views.
    if (!tool) return;
    const width = Math.min(1, cam.aspect);
    // Pose in helmet coordinates: the glove stays at the grip, even looking
    // straight down, and the broom is foreshortened to clear the ground.
    const { grip } = tool;
    const scale = viewScale(index, grip);
    const now = handling.hold(index, sweeping);
    hand.set(0.24 * width + now.x, -0.24 + now.y, -0.5 + now.z);
    reach.set((0.22 + now.tx) * width, 0.09 - 0.21 * now.work + now.ty, 1).normalize();
    tool.quaternion.setFromUnitVectors(forward, reach);
    tool.rotateZ(now.roll);
    tool.scale.setScalar(scale);
    tool.position.copy(hand).addScaledVector(reach, -grip * scale);
  };
}

export function createScenery(world, root) {
  const surface = new T.Group();
  const held = new T.Group();
  root.add(surface);
  cam.add(held);
  const up = new T.Vector3();
  const light = lighting(world, root);
  const sites = landmarks(world, surface);
  const features = biomeFeatures(world, surface);
  const litter = createLitter(world, surface);
  let tools = heldTools(held);
  return {
    dress(suit) {
      for (const model of [...held.children]) {
        model.removeFromParent();
        model.traverse(part => part.geometry?.dispose());
      }
      tools = heldTools(held, suit);
    },
    update(
      player,
      time,
      orbit,
      storm,
      sweeping,
      handling,
      { skyOffset = 0, restored = [], built, seeing, high, dusk, lowSun } = {},
    ) {
      up.fromArray(player.p).normalize();
      light(up, time + skyOffset, orbit, storm, seeing, high, dusk, lowSun);
      surface.visible = held.visible = !orbit;
      if (orbit) return;
      sites(up, restored);
      features(up, time);
      litter(up, built);
      tools(player, handling, sweeping);
    },
    dispose() {
      const resources = new Set();
      for (const group of [surface, held]) {
        group.removeFromParent();
        group.traverse(part => {
          if (!part.isMesh) return;
          if (part.isInstancedMesh) resources.add(part);
          resources.add(part.geometry);
          resources.add(part.material);
          if (part.material.map) resources.add(part.material.map);
        });
      }
      for (const resource of resources) resource.dispose();
      halo.visible = false;
      sun.shadow.autoUpdate = true;
    },
  };
}
