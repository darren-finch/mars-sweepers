// The rocks of each biome, built only from instanced shapes. The ground and the orbit
// view both use this, so they match. Large ones fill a region and stop the player.
//   Red plains   boulders and layered mesas
//   Rust fields  terraces of iron plate, with chimneys and arches
//   Basalt flats stepped piles of six-sided columns
//   Glass dunes  clear peaks and blades
//   Frost caps   blue-shadowed blocks of ice, and vents that steam
import * as T from 'three';
import { LANDING } from '../data/landing.js';
import { rockSize } from '../world/drifts.js';
import { surface } from './look.js';
import { cyl } from './models.js';
import { rockGeo } from './renderer.js';

const { PI, cos, sin, max } = Math;
const FOOT = 1.4; // Metres a large rock reaches down into the ground.

// A slab with an uneven outline, one metre tall and about one in radius.
function plateGeo(seed, sides, inset) {
  const ring = (r, y) =>
    Array.from({ length: sides }, (_, i) => {
      const a = (i * 2 * PI) / sides;
      const k = r * (0.84 + 0.2 * Math.abs(sin(seed * 3.1 + i * 2.3)));
      return [cos(a) * k, y, sin(a) * k];
    });
  const [low, mid, top] = [ring(1, -0.5), ring(1.02, 0.22), ring(inset, 0.5)];
  const position = [];
  const quad = (a, b, c, d) => position.push(...a, ...c, ...b, ...b, ...c, ...d);
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    quad(low[i], low[j], mid[i], mid[j]);
    quad(mid[i], mid[j], top[i], top[j]);
    position.push(0, 0.5, 0, ...top[j], ...top[i]);
    // The underside shows wherever a slab sticks out over the one below.
    position.push(0, -0.5, 0, ...low[i], ...low[j]);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  geometry.computeVertexNormals();
  return geometry;
}
// A leaning splinter with a chisel tip, one metre tall from its foot.
function bladeGeo() {
  const foot = Array.from({ length: 5 }, (_, i) => [cos((i * 2 * PI) / 5), 0, 0.72 * sin((i * 2 * PI) / 5)]);
  const waist = foot.map(([x, , z], i) => [x * 0.72 + 0.06, 0.55 + (i % 2) * 0.09, z * 0.72]);
  const tip = [0.2, 1, 0.06];
  const position = [];
  for (let i = 0; i < 5; i++) {
    const j = (i + 1) % 5;
    position.push(...foot[i], ...waist[i], ...foot[j], ...foot[j], ...waist[i], ...waist[j]);
    position.push(...waist[i], ...tip, ...waist[j]);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function createRocks(group, seed, capacity) {
  let frame;
  const part = new T.Object3D();
  const matrix = new T.Matrix4();
  const tint = new T.Color();
  const batches = [];
  const batch = (geometry, roughness, metalness = 0, extra = {}) => {
    const material = surface(
      new T.MeshStandardMaterial({
        roughness,
        metalness,
        flatShading: true,
        envMapIntensity: metalness || roughness < 0.4 ? 0.8 : 0.25,
        ...extra,
      }),
    );
    const mesh = new T.InstancedMesh(geometry, material, capacity);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.count = 0;
    group.add(mesh);
    batches.push(mesh);
    return mesh;
  };
  const boulders = [0, 1, 2].map(v => batch(rockGeo(v), 0.95));
  const plates = [batch(plateGeo(1, 9, 0.88), 0.94), batch(plateGeo(4, 7, 0.8), 0.94)];
  const iron = batch(plateGeo(7, 8, 0.93), 0.34, 0.84);
  const pebble = batch(new T.IcosahedronGeometry(1, 0), 0.9);
  const column = batch(cyl(0.96, 1, 1, 6), 0.72, 0.08);
  const block = batch(plateGeo(2, 5, 0.84), 0.34);
  const blade = batch(bladeGeo(), 0.1, 0.2, { transparent: true, opacity: 0.86 });
  const drift = batch(new T.SphereGeometry(1, 9, 4, 0, 2 * PI, 0, PI / 2), 1);

  let state;
  const random = () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
  function put(mesh, color, x, y, z, w, h, d, yaw = 0, tilt = 0, shade = 1) {
    if (mesh.count >= capacity) return;
    part.position.set(x, y, z);
    part.rotation.set(0, yaw, tilt, 'YXZ');
    part.scale.set(w, h, d);
    part.updateMatrix();
    matrix.multiplyMatrices(frame, part.matrix);
    mesh.setMatrixAt(mesh.count, matrix);
    mesh.setColorAt(mesh.count++, tint.setHex(color).multiplyScalar(shade));
  }
  const vary = () => 0.86 + 0.28 * random();
  // Loose stones around the foot of something.
  function rubble(n, r, color, size) {
    for (let j = 0; j < n; j++) {
      const a = random() * 2 * PI;
      const s = size * (0.35 + random());
      put(
        pebble,
        color,
        cos(a) * r * (0.9 + random() * 0.4),
        s * 0.3,
        sin(a) * r * (0.9 + random() * 0.4),
        s,
        s * 0.8,
        s,
        a,
        0,
        vary(),
      );
    }
  }

  const build = {
    1(r, large, lift, angle) {
      const kind = random();
      if (large && kind < 0.45) {
        // A mesa: broad courses of stone, each set back from the one below.
        // Its foot goes well into the ground, which is rarely level.
        let y = -FOOT;
        const courses = 4 + Math.floor(random() * 3);
        for (let i = 0; i < courses; i++) {
          const t = i / courses;
          const h = r * (0.26 + random() * 0.2) + (i ? 0 : FOOT - 0.2);
          const w = r * (1.0 - t * 0.42 - random() * 0.05);
          put(
            plates[i % 2],
            i % 2 ? 0x8a5342 : 0x9a6350,
            sin(angle + i) * 0.1 * r,
            y + h / 2,
            cos(angle + i) * 0.1 * r,
            w,
            h,
            w * 0.86,
            angle + i * 0.35,
            0,
            vary(),
          );
          y += h * 0.97;
        }
        rubble(8, r, 0x8c4c39, r * 0.14);
        return;
      }
      const main = boulders[Math.floor(random() * 3)];
      put(
        main,
        0x87503f,
        0,
        lift * 0.4 + r * 0.12,
        0,
        r * 0.95,
        r * (0.8 + random() * 0.35) + lift,
        r * 0.88,
        angle,
        0,
        vary(),
      );
      for (let j = 0; j < (large ? 3 : 1); j++) {
        const a = angle + 1.7 + j * 2.1;
        const s = r * (0.34 + 0.2 * random());
        put(
          boulders[j % 3],
          0x7c4938,
          cos(a) * r * 0.78,
          s * 0.3 + lift * 0.3,
          sin(a) * r * 0.78,
          s,
          s * 0.9 + lift,
          s,
          a,
          0,
          vary(),
        );
      }
      rubble(large ? 7 : 4, r * 1.02, 0x7e4333, r * 0.13);
    },
    2(r, large, lift, angle) {
      if (!large) {
        for (let j = 0; j < 3; j++)
          put(
            iron,
            j ? 0x6b4036 : 0x824b3d,
            sin(angle + j * 2) * r * 0.2,
            lift * 0.4 + j * r * 0.24,
            cos(angle + j * 2) * r * 0.2,
            r * (1 - j * 0.24),
            r * 0.27 + (j ? 0 : lift),
            r * (0.86 - j * 0.2),
            angle + j,
            0.05,
            vary(),
          );
        return rubble(4, r, 0x5f3029, r * 0.13);
      }
      put(iron, 0x6b4036, 0, -FOOT / 2, 0, r * 0.98, FOOT + 0.3, r * 0.94, angle, 0, vary());
      // Terraces around a pair of chimneys, sometimes joined by an arch.
      for (let j = 0; j < 7; j++) {
        const a = angle + j * 0.9;
        const w = r * (0.62 + random() * 0.3);
        const h = r * (0.12 + 0.1 * random());
        const away = r * 0.42 * (j % 3 ? 1 : 0.2);
        put(
          iron,
          j % 2 ? 0x6b4036 : 0x824b3d,
          cos(a) * away,
          h * 0.5 + (j % 3) * r * 0.13 - 0.1,
          sin(a) * away,
          w,
          h,
          w * 0.8,
          a,
          0,
          vary(),
        );
      }
      const tall = r * (0.95 + random() * 0.5);
      for (const s of [-1, 1]) {
        const h = tall * (s > 0 ? 1 : 0.86);
        for (let k = 0; k < 4; k++) {
          const w = r * (0.24 - k * 0.022 + (k % 2) * 0.03);
          put(
            iron,
            k % 2 ? 0x8e5344 : 0x74433a,
            s * r * 0.4 * cos(angle),
            (k + 0.5) * (h / 4) + r * 0.2,
            s * r * 0.4 * sin(angle),
            w,
            h / 4 + 0.04,
            w,
            k * 1.1 + s,
            0,
            vary(),
          );
        }
      }
      if (random() < 0.6)
        put(iron, 0x824b3d, 0, tall * 0.98 + r * 0.24, 0, r * 0.66, r * 0.16, r * 0.24, -angle, 0.06);
      rubble(8, r, 0x5f3029, r * 0.12);
    },
    3(r, large, lift, angle) {
      // Columns packed on their own hexagonal grid, highest off to one side.
      const w = r * (large ? 0.155 : 0.27);
      const rings = large ? 4 : 1;
      const peak = [cos(angle) * r * 0.25, sin(angle) * r * 0.25];
      for (let q = -rings; q <= rings; q++)
        for (let p = max(-rings, -q - rings); p <= Math.min(rings, -q + rings); p++) {
          const x = w * 1.74 * (q + p / 2);
          const z = w * 1.51 * p;
          const away = Math.hypot(x - peak[0], z - peak[1]) / r;
          if (Math.hypot(x, z) > r * 0.98 || random() < 0.06) continue;
          const h =
            r * (large ? 1.5 : 1.1) * max(0.1, max(0, 1 - away * 0.92) ** 1.35 + (random() - 0.5) * 0.17) +
            lift;
          const foot = large ? FOOT : 0.1;
          put(column, (q + p) % 2 ? 0x4b454a : 0x565056, x, (h - foot) / 2, z, w, h + foot, w, 0, 0, vary());
        }
      rubble(large ? 6 : 2, r, 0x3f3a3f, r * 0.1);
    },
    4(r, large, lift, angle) {
      const n = large ? 11 : 5;
      for (let j = 0; j < n; j++) {
        const a = angle + j * 2.4;
        const away = j ? r * (0.2 + 0.62 * Math.sqrt(j / n)) : 0;
        const h = r * (j ? 0.55 + random() * 0.75 : large ? 1.75 : 1.9) * (large ? 1 : 0.8) + lift;
        const w = r * (j ? 0.17 + 0.1 * random() : 0.32);
        put(
          blade,
          [0xbfe0dc, 0x9cc9c9, 0xd6ece6][j % 3],
          cos(a) * away,
          -0.1,
          sin(a) * away,
          w,
          h,
          w,
          -a + PI,
          j ? 0.12 + 0.34 * (away / r) : 0.05,
          vary(),
        );
      }
      // Fused sand the blades grow out of.
      if (large) put(plates[0], 0xa7ac9a, 0, 0.14 - FOOT / 2, 0, r * 0.94, FOOT, r * 0.9, angle);
      else put(plates[0], 0xa7ac9a, 0, 0.02, 0, r * 0.7, 0.24 + lift * 0.6, r * 0.62, angle);
      rubble(large ? 6 : 3, r, 0xb7d6d2, r * 0.09);
    },
    5(r, large, lift, angle) {
      if (!large && random() < 0.35) {
        // A vent: a collar of ice around a dark throat.
        for (let j = 0; j < 7; j++) {
          const a = (j * 2 * PI) / 7;
          put(
            block,
            0xb9d6e6,
            cos(a) * 0.5,
            lift * 0.6 + 0.1,
            sin(a) * 0.5,
            0.26,
            0.42 + random() * 0.3 + lift,
            0.24,
            a,
            0.1,
          );
        }
        put(column, 0x24506c, 0, lift + 0.05, 0, 0.34, 0.12, 0.34);
        return true;
      }
      const n = large ? 9 : 4;
      for (let j = 0; j < n; j++) {
        const a = angle + j * 2.4;
        const away = j ? r * (0.24 + 0.56 * Math.sqrt(j / n)) : 0;
        const h = r * (j ? 0.35 + random() * 0.55 : large ? 1.25 : 1) + lift;
        const w = r * (j ? 0.24 + 0.12 * random() : 0.4);
        put(
          block,
          [0xdcecf6, 0xbcd9ea, 0x8fbbd6][j % 3],
          cos(a) * away,
          h / 2 - 0.1,
          sin(a) * away,
          w,
          h,
          w * 0.86,
          a * 1.7,
          0.05 * (j % 3),
          vary(),
        );
      }
      if (large) put(plates[1], 0xc8dce8, 0, 0.2 - FOOT / 2, 0, r * 0.97, FOOT, r * 0.93, angle);
      else put(plates[1], 0xc8dce8, 0, 0.05, 0, r * 0.95, 0.3 + lift * 0.6, r * 0.88, angle);
      if (large)
        for (let j = 0; j < 4; j++)
          put(
            block,
            0x3f83ad,
            cos(angle + j * 1.6) * r * 0.36,
            r * 0.3,
            sin(angle + j * 1.6) * r * 0.36,
            r * 0.12,
            r * 0.62,
            r * 0.08,
            j,
          );
      rubble(large ? 6 : 3, r, 0xe3f1f8, r * 0.1);
    },
  };

  // The frame stands on bare ground. Small rocks reach down through the dust layer, so
  // sweeping around one never leaves it floating. Returns true for a gas vent.
  function dress(id, kind, large, matrixOnGround) {
    frame = matrixOnGround;
    state = Math.imul(id + 1, 0x9e3779b1) ^ seed || 1;
    random();
    const lift = large ? 0 : LANDING.depth;
    const angle = random() * PI * 2;
    const r = rockSize(seed, id, large);
    return build[kind](r, large, lift, angle) === true;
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
    drift,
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
