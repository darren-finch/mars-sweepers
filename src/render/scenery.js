import * as T from 'three';
import { LANDING } from '../data/landing.js';
import { PLANETS } from '../data/planet.js';
import { ORBIT, SCENERY } from '../data/scenery.js';
import { regionAt } from '../world/grid.js';
import { ruinIds } from '../world/props.js';
import { heightAt } from '../world/surface.js';
import { baseCamp } from './base-camp.js';
import { toolModel } from './hand-tools.js';
import { wearing } from './suits.js';
import { hasKit, kit, kitGeometry } from './kit.js';
import {
  BLUE,
  DARK,
  GLOW,
  RUST,
  STEEL,
  WHITE,
  YEL,
  batchModel,
  box,
  cyl,
  mk,
  sph,
  tor,
} from './models.js';
import { dimReflections } from './look.js';
import { cam, halo, hemi, lamp, rockGeo, scene, skyU, sun } from './renderer.js';

const { PI, cos, sin } = Math;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const north = new T.Vector3(0, 1, 0);
const meridian = new T.Vector3(0, 0, 1);
const xAxis = new T.Vector3();
const zAxis = new T.Vector3();

// The flat deck sits above the curved ground. Feet and loose cargo share it.
export function walkingHeight(world, p, id = regionAt(world, ...p)) {
  const { radius } = world;
  if (p[2] > 0.99 && Math.hypot(p[0], p[1]) * radius < 10.6) return (radius + 0.06) / p[2] - radius;
  return heightAt(world, id, p);
}

// Local Y is up, local Z points north. At a pole the prime meridian fixes the bearing.
export function surfaceFrame(matrix, up, radius) {
  xAxis.crossVectors(up, Math.abs(up.y) > 0.99999 ? meridian : north).normalize();
  zAxis.crossVectors(xAxis, up);
  matrix.makeBasis(xAxis, up, zAxis);
  matrix.setPosition(up.x * radius, up.y * radius, up.z * radius);
}

export function surveyMarker() {
  const g = new T.Group();
  mk(g, cyl(1.12, 1.5, 0.7, 5), STEEL, 0, 0, 0);
  mk(g, cyl(0.36, 0.85, 2.4, 5), WHITE, 0, 1.45, 0);
  mk(g, cyl(0.47, 0.51, 0.2, 5), BLUE, 0, 2.25, 0);
  mk(g, tor(0.66, 0.09), BLUE, 0, 3.23, 0);
  mk(g, sph(0.21), WHITE, 0, 3.23, 0, GLOW);
  mk(g, cyl(0.035, 0.035, 1.2, 8), STEEL, 0, 3.2, 0);
  return batchModel(g);
}

export function weatherStation() {
  const g = new T.Group();
  mk(g, cyl(2.6, 3, 1.2, 16), 0xb3dcef, 0, 0, 0);
  mk(g, cyl(0.15, 0.32, 8, 16), WHITE, 0, 4, 0);
  for (const h of [1, 3, 5, 7]) mk(g, cyl(0.34, 0.34, 0.28, 16), RUST, 0, h);
  mk(g, box(2.8, 1.55, 2.1), WHITE, 0, 1.4, 1.2);
  mk(g, box(3, 0.23, 2.3), BLUE, 0, 2.18, 1.2);
  mk(g, box(3.1, 0.14, 2.4), 0xdaf4ff, 0, 2.34, 1.2);
  mk(g, box(1.1, 0.66, 0.1), DARK, 0, 1.48, 2.3);
  for (const x of [-0.24, 0.24]) mk(g, box(0.35, 0.08, 0.14), BLUE, x, 1.48, 2.32, GLOW);
  for (let i = 0; i < 3; i++) {
    const a = (i * 2 * PI) / 3;
    mk(g, box(0.08, 0.08, 1.4), STEEL, 0.7 * sin(a), 8, 0.7 * cos(a)).rotation.y = a;
    const cup = mk(g, sph(0.37, 0, 2 * PI, 0, PI / 2), YEL, 1.4 * sin(a), 8, 1.4 * cos(a));
    cup.rotation.set(0, a, PI / 2, 'YXZ');
  }
  return batchModel(g);
}

export function supplyDrop() {
  const g = new T.Group();
  const capsule = new T.Group();
  capsule.rotation.z = -0.9;
  capsule.position.y = 1.1;
  g.add(capsule);
  mk(capsule, cyl(1.6, 1.65, 4, 24), WHITE);
  mk(capsule, sph(1.6, 0, 2 * PI, 0, PI / 2), RUST, 0, 2, 0);
  for (const y of [-1.8, 0, 1.8]) mk(capsule, cyl(1.7, 1.7, 0.23, 24), DARK, 0, y);
  mk(capsule, box(1.6, 1.84, 0.22), STEEL, 0, 0.45, 1.56);
  mk(capsule, box(1.4, 1.64, 0.22), DARK, 0, 0.45, 1.6);
  if (hasKit()) {
    // Cargo and torn-off stages, scattered where they rolled.
    const parts = [
      ['boxLarge', -3, 0, 3.1, 1.35, 0.4, 0.08],
      ['boxLarge', 0.4, 0, 3.6, 1.35, -0.5, -0.1],
      ['boxSmall', -2.8, 0.7, 3, 1.1, 1, 0],
      ['boxLong', 2.6, 0, 3.3, 1.3, 0.9, 0.14],
      ['barrels', 3.7, 0, 1.4, 2.2, 0.8, 0],
      ['barrel', 2.1, 0.12, 2.3, 2.4, 0, 1.5],
      ['rocketFins', -3.6, -0.35, -1.4, 1.7, 0.6, 0.5],
      ['rocketFuel', 3.2, -0.3, -2.4, 1.9, 0.3, 0.9],
      ['cone', -1.2, 0, 4.4, 1.8, 0, 0],
    ];
    for (const [part, x, y, z, scale, turn, tilt] of parts)
      kit(g, part, x, y, z, scale, turn).rotation.z = tilt;
    return batchModel(g);
  }
  for (const x of [-3, 0.5, 2.5]) {
    const crate = new T.Group();
    g.add(crate);
    crate.position.set(x, 0.57, 3.2 + sin(x));
    crate.rotation.set(0.1, x, 0.12 * x);
    mk(crate, box(1.45, 1.12, 1.15), YEL);
    for (const dx of [-0.47, 0.47]) mk(crate, box(0.14, 1.16, 1.19), DARK, dx);
  }
  return batchModel(g);
}

// The colony's pressure domes are hexagons, like the survey regions they stand on.
// The kit makes them 3.27 m across; this brings them out to the solid footprint.
const DOME = 2.6;
const COLONY = { [RUST]: 'Rust', [YEL]: 'Yellow', [BLUE]: 'Blue' };

function dome(trim, control) {
  const g = new T.Group();
  const name = COLONY[trim];
  const main = control
    ? trim === YEL
      ? 'domeYellow'
      : `domeTall${name}`
    : trim === YEL
      ? 'domeGlassYellow'
      : `dome${name}`;
  kit(g, main, 0, -0.3, 0, DOME);
  mk(g, cyl(4.05, 4.2, 0.5, 6), DARK, 0, -0.12).rotation.y = PI / 6;
  // Corner ribs, and a pair of windows in every wall but the airlock's.
  const sill = trim === YEL ? 1.3 : 1.95;
  for (let k = 0; k < 6; k++) {
    const side = new T.Group();
    side.rotation.y = (k * PI) / 3;
    g.add(side);
    mk(side, box(0.34, 2.5, 0.34), STEEL, 2.1, 1.02, 3.62).rotation.y = PI / 6;
    mk(side, box(0.44, 0.3, 0.44), trim, 2.1, 0.12, 3.62).rotation.y = PI / 6;
    if (!k) continue;
    for (const x of [-0.95, 0.95]) {
      mk(side, box(1.3, 0.78, 0.2), WHITE, x, sill, 3.66);
      mk(side, box(1.06, 0.54, 0.1), 0x183949, x, sill, 3.74, { roughness: 0.2 });
      mk(side, box(0.96, 0.05, 0.04), BLUE, x, sill - 0.18, 3.8, GLOW);
    }
    if (k % 2) mk(side, box(0.7, 0.36, 0.24), STEEL, 0, 0.42, 3.72);
  }
  // An airlock on the front, and vents on the walls.
  kit(g, `corridorEnd${name}`, 0, -0.3, 3.95, [2.5, 2.5, 1.7], PI);
  mk(g, box(1.5, 1.95, 0.14), DARK, 0, 0.75, 4.36);
  mk(g, box(0.1, 1.9, 0.16), STEEL, 0, 0.75, 4.4);
  const top = (control && trim !== YEL ? 1.8 : 1.5) * DOME - 0.3;
  if (control) {
    mk(g, box(1.5, 0.1, 0.1), WHITE, 0, 1.86, 4.42, GLOW);
    kit(g, 'dishLarge', 0.9, top - 0.1, -0.4, 2.5, 0.7);
    kit(g, 'wireless', -1.1, top - 0.1, 0.5, 1.7, 0.4);
  } else {
    kit(g, 'pipeBend', -1, top - 0.35, -0.6, 0.42, 1);
    mk(g, cyl(0.42, 0.5, 0.34, 12), STEEL, 0.7, top, 0.5);
  }
  return batchModel(g);
}

export function ruin(trim, control) {
  if (hasKit()) return dome(trim, control);
  const g = new T.Group();
  mk(g, cyl(3.6, 3.8, 3.8, 24), 0xd4bda5, 0, 1.5);
  mk(g, cyl(3.73, 3.78, 0.78, 24), 0x254458, 0, 2.45);
  mk(g, cyl(3.95, 3.85, 0.32, 24), trim, 0, 3.38);
  mk(g, sph(3.93, 0, 2 * PI, 0, PI / 2), WHITE, 0, 3.5).scale.y = 0.32;
  for (let k = 0; k < 12; k++) {
    const a = (k * PI) / 6;
    mk(g, box(0.22, 3.7, 0.42), STEEL, sin(a) * 3.68, 1.46, cos(a) * 3.68).rotation.y = a;
  }
  mk(g, box(2.6, 3.2, 0.8), trim, 0, 1.4, 3.65);
  mk(g, box(2.16, 2.8, 0.14), DARK, 0, 1.26, 4.08);
  if (control) {
    mk(g, box(1.7, 0.1, 0.08), WHITE, 0, 2.89, 4.1, GLOW);
    mk(g, cyl(1, 1.4, 0.4, 16), trim, 0, 4.7);
    mk(g, sph(0.92, 0, 2 * PI, 0, PI / 2), 0x18303f, 0, 4.9);
  }
  return batchModel(g);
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
      const cleared = 1 - world.remaining[id] / 65535;
      model.visible = cleared > 0;
      if (!model.visible) continue;
      // Expose roof, then walls; only a finished centre shows the whole control room.
      const depth = cleared === 1 ? 0 : cleared < 0.5 ? 4.2 : 2.5;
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

// The rocks, columns and crystals of each biome. The ground and the orbit view
// both build them from here, so they match.
export function featureKit(group, seed, capacity) {
  let frame;
  const part = new T.Object3D();
  const matrix = new T.Matrix4();
  const tint = new T.Color();
  const batches = [];
  const batch = (geo, roughness, metalness = 0) => {
    const mat = new T.MeshStandardMaterial({ roughness, metalness, flatShading: true });
    const mesh = new T.InstancedMesh(geo, mat, capacity);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.count = 0;
    group.add(mesh);
    batches.push(mesh);
    return mesh;
  };
  const boulders = [batch(rockGeo(0), 0.95), batch(rockGeo(1), 0.94), batch(rockGeo(2), 0.9)];
  // Layered outcrops from the kit stand among the boulders. Only their shape is
  // used: the tint comes from the biome, as for every other rock.
  const outcrops = hasKit()
    ? ['rockTall', 'rockWide', 'meteor'].map(name => {
        const geometry = kitGeometry(name);
        for (const key of ['color', 'glow']) geometry.deleteAttribute(key);
        return batch(geometry, 0.94);
      })
    : [];
  const rust = batch(rockGeo(1), 0.32, 0.44);
  const pebble = batch(new T.IcosahedronGeometry(1, 0), 0.85);
  const block = batch(box(1, 1, 1), 0.92);
  const column = batch(cyl(0.98, 1, 1, 6), 0.79);
  const shard = batch(cyl(0.08, 1, 1, 5), 0.12, 0.26);
  const tube = batch(new T.CylinderGeometry(0.68, 1, 1, 10, 1, true), 0.18, 0.32);
  tube.material.side = T.DoubleSide;
  const sheet = batch(cyl(0.96, 1, 1, 9), 0.25);

  let state;
  const random = () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
  function put(mesh, color, x, y, z, w, h, d, yaw = 0, tilt = 0) {
    if (mesh.count >= capacity) return;
    part.position.set(x, y, z);
    part.rotation.set(0, yaw, tilt, 'YXZ');
    part.scale.set(w, h, d);
    part.updateMatrix();
    matrix.multiplyMatrices(frame, part.matrix);
    mesh.setMatrixAt(mesh.count, matrix);
    mesh.setColorAt(mesh.count++, tint.setHex(color));
  }

  // The frame stands on bare ground. Small rocks reach down through the dust layer,
  // so sweeping around one never leaves it floating. Returns true for a gas vent.
  function dress(id, kind, large, matrixOnGround) {
    frame = matrixOnGround;
    state = Math.imul(id + 1, 0x9e3779b1) ^ seed;
    const lift = large ? 0 : LANDING.depth;
    const angle = random() * PI * 2;
    const r = large ? 4.7 : 0.45 + 0.9 * random();
    if (kind <= 2) {
      const red = kind === 1;
      const dune = red && random() < 0.33;
      const mesh = red ? boulders[dune ? 0 : Math.floor(random() * 3)] : rust;
      // Its own draw from the seed, so the rest of the scenery stays where it was.
      const pick = (Math.imul(id + 7, 0x85ebca6b) ^ seed) >>> 0;
      const outcrop = red && !dune && pick % 5 < 2 && outcrops[pick % outcrops.length];
      if (outcrop)
        put(
          outcrop,
          pick % 3 ? 0xa3553a : 0x8d4a35,
          0,
          lift * 0.3 - 0.06 * r,
          0,
          2.05 * r,
          (1.7 + (pick % 7) * 0.12) * r + lift,
          2.1 * r,
          angle,
        );
      else
        put(
          mesh,
          dune ? 0xd47a4c : red ? 0x914931 : 0x984937,
          0,
          lift * 0.6,
          0,
          r,
          r * (dune ? 0.35 : 1.05) + lift * 0.5,
          r * (dune ? (large ? 0.92 : 0.58) : 0.95),
          angle,
        );
      for (let j = 0; j < 5; j++) {
        const a = angle + j * 1.25;
        const s = r * (0.15 + 0.16 * random());
        put(pebble, red ? 0x7a3f2e : 0x572e29, cos(a) * r, 0, sin(a) * r, s, s, s, a);
      }
      if (large && (!red || dune)) {
        for (let j = 0; j < 4; j++) {
          const z = r * (0.66 + 0.11 * j);
          put(pebble, red ? 0xe18a57 : 0x5d3530, 0, 0, z, r * (0.8 + random()), 0.08, 0.08);
        }
      }
    } else if (kind === 3) {
      if (!large && random() < 0.5) {
        put(block, 0x443c43, 0, lift, 0, r * 1.6, r * 1.1, r, angle, 0.21);
      } else {
        for (let j = 0; j < 7; j++) {
          const a = (j * PI) / 3;
          const offset = j ? 0.73 * r : 0;
          const h = r * (0.52 + random() + (j ? 0 : 0.4));
          put(
            column,
            j % 2 ? 0x48414b : 0x554d55,
            cos(a) * offset,
            h * 0.42 + lift / 2,
            sin(a) * offset,
            0.42 * r,
            h + lift,
            0.42 * r,
          );
        }
      }
    } else {
      const ice = kind === 5;
      if (ice) {
        put(sheet, 0xb5d8e8, 0, lift - 0.06, 0, r * 1.14, 0.34, r, angle);
        for (let i = 0; i < 3; i++) {
          put(
            block,
            0x549ac4,
            (i - 1) * r * 0.54,
            lift + 0.11,
            0,
            r * 0.62,
            0.014,
            0.04,
            i % 2 ? 0.38 : -0.38,
          );
        }
        if (!large && random() < 0.35) {
          put(column, 0x5789a4, 0, lift + 0.08, 0, 0.37, 0.26, 0.37);
          return true;
        }
      } else if (!large && random() < 0.28) {
        put(tube, 0x493948, 0, r * 0.44 + lift / 2, 0, r * 0.28, r * 1.14, r * 0.28, angle, 0.25);
        return;
      }
      for (let j = 0; j < 6; j++) {
        const a = angle + j * 1.26;
        const h = r * (j ? 0.85 + random() : 2.2);
        const d = j ? r * 0.57 : 0;
        const c = ice ? (j % 2 ? 0xafdcf1 : 0xe3faff) : j % 3 ? 0x302635 : 0x9ccad3;
        put(
          shard,
          c,
          cos(a) * d,
          h * 0.4 + lift / 2,
          sin(a) * d,
          r * 0.43,
          h + lift,
          r * 0.32,
          -a,
          j ? -0.27 : 0.08,
        );
      }
    }
  }

  function upload(mesh) {
    mesh.visible = mesh.count > 0;
    if (!mesh.visible) return;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }
  return {
    batch,
    put(matrixOnGround, ...rest) {
      frame = matrixOnGround;
      put(...rest);
    },
    dress,
    upload,
    clear() {
      for (const mesh of batches) mesh.count = 0;
    },
    finish() {
      for (const mesh of batches) upload(mesh);
    },
  };
}

function biomeFeatures(world, group) {
  const visitNearby = featureIndex(world);
  const last = new T.Vector3();
  const up = new T.Vector3();
  const frame = new T.Matrix4();
  const vents = [];
  const kit = featureKit(group, world.seed ?? PLANETS[world.size].seed, 2048);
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
    if (kit.dress(id, world.biome[id], large, frame)) vents.push(frame.clone());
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
  return (up, time, orbit, storm, dawn) => {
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
    } else if (dawn) sd.copy(dawn);
    else sd.set(sin(angle), 0.3, cos(angle)).normalize();
    const elevation = up.dot(sd);
    const day = orbit ? 1 : T.MathUtils.smoothstep(elevation, -0.12, 0.34);
    const night = orbit ? 0 : T.MathUtils.smoothstep(-elevation, 0.05, 0.32);
    const haze = !orbit && storm ? 1 : 0;
    temp.copy(dust).multiplyScalar(1 - 0.65 * night);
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
    scene.fog.density = orbit ? 0 : 0.0042 + haze * 0.05;
    halo.visible = orbit;
    halo.position.copy(root.position);
    sun.color.set(0xa9cfff).lerp(temp.set(0xffe0bd), day);
    dimReflections(orbit ? 0.8 : 0.16 + 0.84 * day);
    sun.intensity = orbit
      ? ORBIT.sunlight
      : (1 - night) * (1.5 + 2.7 * day) * (1 - haze * 0.75) + night * 0.35;
    hemi.position.copy(up);
    hemi.intensity = orbit ? ORBIT.skylight : 0.95 + 0.75 * day;
    hemi.color.set(0x9fb6e8).lerp(temp.set(0xffdcc0), day);
    lamp.intensity = orbit ? 0 : 26 * Math.max(night, haze * 0.4, 1 - day);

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
      Math.abs(time - lastShadow) >= SCENERY.shadowInterval;
    if (sun.shadow.needsUpdate) {
      shadowOrigin.copy(root.position);
      lastShadow = time;
    }
  };
}

function heldTools(group, suit) {
  const tools = [0, 1, 2, 3].map(i => {
    const made = wearing(suit, () => toolModel(i));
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
  return (player, time, sweeping, moving) => {
    const index = player.tool;
    const tool = index == null ? null : tools[index];
    for (const model of tools) model.visible = model === tool;
    // The equipment rig owns higher tiers, the hammer and vehicle views.
    if (!tool) return;
    const long = index >= 2;
    const swing = sweeping && !reducedMotion.matches ? sin(time * 15) : 0;
    const bob = moving && !reducedMotion.matches ? sin(time * 10) * 0.012 : 0;
    const width = Math.min(1, cam.aspect);
    // Pose in helmet coordinates: the glove stays at the grip, even looking
    // straight down, and the broom is foreshortened to clear the ground.
    const scale = long ? 0.5 : 1;
    const { grip } = tool;
    hand.set(0.25 * width, -0.26 + bob, -0.43);
    reach.set((0.22 - swing * 0.18) * width, sweeping ? -0.12 : 0.09, 1).normalize();
    tool.quaternion.setFromUnitVectors(forward, reach);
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
  let tools = heldTools(held);
  return {
    dress(suit) {
      for (const model of [...held.children]) {
        model.removeFromParent();
        model.traverse(part => part.geometry?.dispose());
      }
      tools = heldTools(held, suit);
    },
    update(player, time, orbit, storm, sweeping, moving, { skyOffset = 0, restored = [], dawn = null } = {}) {
      up.fromArray(player.p).normalize();
      light(up, time + skyOffset, orbit, storm, dawn);
      surface.visible = held.visible = !orbit;
      if (orbit) return;
      sites(up, restored);
      features(up, time);
      tools(player, time, sweeping, moving);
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
