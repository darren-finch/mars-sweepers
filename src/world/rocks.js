// What every rock is made of. The ground, the orbit view and the collision code all read
// the same list of parts, so a rock is exactly as solid as it looks.
//   Red plains   boulders, and layered mesas standing together
//   Rust fields  terraces of iron plate, with chimneys and arches
//   Basalt flats stepped piles of six-sided columns
//   Glass dunes  clear peaks and blades
//   Frost caps   blue-shadowed blocks of ice, and vents that steam
import { LANDING } from '../data/landing.js';
import { ROCKS } from '../data/scenery.js';
import { hash, noise } from './biomes.js';
import { mediumRock, rockSize } from './drifts.js';
import { gapTo, hullOf, placed, slice } from './hull.js';
import { neighbours } from './grid.js';
import { direction, unit } from './surface.js';

const { PI, abs, cos, hypot, max, min, sin } = Math;
const { foot: FOOT, least: LEAST } = ROCKS;

/* ---------- Shapes, about a metre in radius ---------- */

// These are built while the file loads, before `unit` is there: surface.js, the dust and
// the rocks all need each other.
const onBall = p => p.map(v => v / hypot(...p));
function icosahedron(detail) {
  const g = (1 + Math.sqrt(5)) / 2;
  const points = [];
  for (const a of [-1, 1]) for (const b of [-g, g]) points.push([0, a, b], [a, b, 0], [b, 0, a]);
  const corners = points.map(onBall);
  if (!detail) return corners;
  const all = [...corners];
  corners.forEach((a, i) =>
    corners.slice(i + 1).forEach(b => {
      if (hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1.2) all.push(onBall(a.map((v, k) => v + b[k])));
    }),
  );
  return all;
}
const boulder = v =>
  icosahedron(1).map(([a, b, c]) => {
    const bump = (s, x, y, z) => 0.5 + 0.5 * noise(s, x, y, z);
    const k =
      0.74 +
      0.46 * bump(41 + v, a * 1.6 + 7, b * 1.6 + 7, c * 1.6 + 7) +
      0.12 * bump(61 + v, a * 4, b * 4, c * 4);
    return [a * k, b * k * (v === 2 ? 1.6 : 0.85), c * k];
  });
// A slab with an uneven outline, one metre tall.
function plate(seed, sides, inset) {
  const ring = (r, y) =>
    Array.from({ length: sides }, (_, i) => {
      const a = (i * 2 * PI) / sides;
      const k = r * (0.84 + 0.2 * abs(sin(seed * 3.1 + i * 2.3)));
      return [cos(a) * k, y, sin(a) * k];
    });
  return [...ring(1, -0.5), ...ring(1.02, 0.22), ...ring(inset, 0.5)];
}
const drum = (top, bottom, sides) =>
  [-0.5, 0.5].flatMap(y =>
    Array.from({ length: sides }, (_, i) => {
      const a = (i * 2 * PI) / sides;
      const r = y > 0 ? top : bottom;
      return [sin(a) * r, y, cos(a) * r];
    }),
  );
// A leaning splinter with a chisel tip, one metre tall from its foot.
function blade() {
  const foot = Array.from({ length: 5 }, (_, i) => [cos((i * 2 * PI) / 5), 0, 0.72 * sin((i * 2 * PI) / 5)]);
  const waist = foot.map(([x, , z], i) => [x * 0.72 + 0.06, 0.55 + (i % 2) * 0.09, z * 0.72]);
  return [...foot, ...waist, [0.2, 1, 0.06]];
}
export const SHAPES = Object.fromEntries(
  Object.entries({
    boulder0: boulder(0),
    boulder1: boulder(1),
    boulder2: boulder(2),
    plate0: plate(1, 9, 0.88),
    plate1: plate(4, 7, 0.8),
    iron: plate(7, 8, 0.93),
    block: plate(2, 5, 0.84),
    pebble: icosahedron(0),
    column: drum(0.96, 1, 6),
    blade: blade(),
  }).map(([name, points]) => [name, hullOf(points)]),
);

/* ---------- One rock ---------- */

// Every number about one rock comes from its region's id, so nothing is ever stored.
function dice(seed, id) {
  let state = Math.imul(id + 1, 0x9e3779b1) ^ seed || 1;
  const random = () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
  random();
  return random;
}

const BUILD = {
  1({ r, large, lift, angle, random, rubble, put, mesa, tall }) {
    if (mesa) {
      // Broad courses of stone, each set back from the one below. The foot goes well into
      // the ground, which is rarely level.
      let y = -FOOT;
      const courses = 4 + Math.floor(random() * 3);
      for (let i = 0; i < courses; i++) {
        const t = i / courses;
        const h = r * (0.26 + random() * 0.2) * tall + (i ? 0 : FOOT - 0.2);
        const w = r * (1.0 - t * 0.42 - random() * 0.05);
        put(`plate${i % 2}`, i % 2 ? 0x8a5342 : 0x9a6350, {
          x: sin(angle + i) * 0.1 * r,
          y: y + h / 2,
          z: cos(angle + i) * 0.1 * r,
          w,
          h,
          d: w * 0.86,
          yaw: angle + i * 0.35,
        });
        y += h * 0.97;
      }
      rubble(8, 0x8c4c39, 0.14);
      return;
    }
    const h = r * (0.8 + random() * 0.35);
    put(`boulder${Math.floor(random() * 3)}`, 0x87503f, {
      y: lift * 0.4 + r * 0.12,
      w: r * 0.95,
      h: h * (large ? tall : 1) + lift,
      d: r * 0.88,
      yaw: angle,
    });
    for (let j = 0; j < (large ? 3 : 1); j++) {
      const a = angle + 1.7 + j * 2.1;
      const s = r * (0.34 + 0.15 * random());
      put(`boulder${j % 3}`, 0x7c4938, {
        x: cos(a) * r * 0.74,
        y: s * 0.3 + lift * 0.3,
        z: sin(a) * r * 0.74,
        w: s,
        h: s * 0.9 + lift,
        d: s,
        yaw: a,
      });
    }
    rubble(large ? 7 : 4, 0x7e4333, 0.13);
  },
  2({ r, large, lift, angle, random, rubble, put, tall: grow }) {
    if (!large) {
      for (let j = 0; j < 3; j++)
        put('iron', j ? 0x6b4036 : 0x824b3d, {
          x: sin(angle + j * 2) * r * 0.2,
          y: lift * 0.4 + j * r * 0.24,
          z: cos(angle + j * 2) * r * 0.2,
          w: r * (1 - j * 0.24),
          h: r * 0.27 + (j ? 0 : lift),
          d: r * (0.86 - j * 0.2),
          yaw: angle + j,
          tilt: 0.05,
        });
      rubble(4, 0x5f3029, 0.13);
      return;
    }
    put('iron', 0x6b4036, { y: -FOOT / 2, w: r * 0.98, h: FOOT + 0.3, d: r * 0.94, yaw: angle });
    // Terraces around a pair of chimneys, sometimes joined by an arch.
    for (let j = 0; j < 7; j++) {
      const a = angle + j * 0.9;
      const w = r * (0.62 + random() * 0.3);
      const h = r * (0.12 + 0.1 * random());
      const away = r * 0.42 * (j % 3 ? 1 : 0.2);
      put('iron', j % 2 ? 0x6b4036 : 0x824b3d, {
        x: cos(a) * away,
        y: h * 0.5 + (j % 3) * r * 0.13 - 0.1,
        z: sin(a) * away,
        w,
        h,
        d: w * 0.8,
        yaw: a,
      });
    }
    const tall = r * (0.95 + random() * 0.5) * grow;
    for (const s of [-1, 1]) {
      const h = tall * (s > 0 ? 1 : 0.86);
      for (let k = 0; k < 4; k++) {
        const w = r * (0.24 - k * 0.022 + (k % 2) * 0.03);
        put('iron', k % 2 ? 0x8e5344 : 0x74433a, {
          x: s * r * 0.4 * cos(angle),
          y: (k + 0.5) * (h / 4) + r * 0.2,
          z: s * r * 0.4 * sin(angle),
          w,
          h: h / 4 + 0.04,
          d: w,
          yaw: k * 1.1 + s,
        });
      }
    }
    if (random() < 0.6)
      put('iron', 0x824b3d, {
        y: tall * 0.98 + r * 0.24,
        w: r * 0.66,
        h: r * 0.16,
        d: r * 0.24,
        yaw: -angle,
        tilt: 0.06,
      });
    rubble(8, 0x5f3029, 0.12);
  },
  3({ r, large, lift, angle, random, rubble, put, tall }) {
    // Columns packed on their own hexagonal grid, highest off to one side.
    const w = r * (large ? 0.155 : 0.27);
    const rings = large ? 4 : 1;
    const peak = [cos(angle) * r * 0.25, sin(angle) * r * 0.25];
    for (let q = -rings; q <= rings; q++)
      for (let p = max(-rings, -q - rings); p <= min(rings, -q + rings); p++) {
        const x = w * 1.74 * (q + p / 2);
        const z = w * 1.51 * p;
        const away = hypot(x - peak[0], z - peak[1]) / r;
        if (hypot(x, z) > r * 0.98 || random() < 0.06) continue;
        const rise = max(0.1, max(0, 1 - away * 0.92) ** 1.35 + (random() - 0.5) * 0.17);
        const h = r * (large ? 1.5 * tall : 1.1) * rise + lift;
        const foot = large ? FOOT : 0.1;
        put('column', (q + p) % 2 ? 0x4b454a : 0x565056, { x, y: (h - foot) / 2, z, w, h: h + foot, d: w });
      }
    rubble(large ? 6 : 2, 0x3f3a3f, 0.1);
  },
  4({ r, large, lift, angle, random, rubble, put, tall }) {
    const n = large ? 11 : 5;
    for (let j = 0; j < n; j++) {
      const a = angle + j * 2.4;
      const away = j ? r * (0.2 + 0.62 * Math.sqrt(j / n)) : 0;
      const h = r * (j ? 0.55 + random() * 0.75 : large ? 1.75 : 1.9) * (large ? tall : 0.8) + lift;
      const w = r * (j ? 0.17 + 0.1 * random() : 0.32);
      put('blade', [0xbfe0dc, 0x9cc9c9, 0xd6ece6][j % 3], {
        x: cos(a) * away,
        y: -0.1,
        z: sin(a) * away,
        w,
        h,
        d: w,
        yaw: -a + PI,
        tilt: j ? 0.12 + 0.34 * (away / r) : 0.05,
      });
    }
    // Fused sand the blades grow out of.
    if (large) put('plate0', 0xa7ac9a, { y: 0.14 - FOOT / 2, w: r * 0.94, h: FOOT, d: r * 0.9, yaw: angle });
    else put('plate0', 0xa7ac9a, { y: 0.02, w: r * 0.7, h: 0.24 + lift * 0.6, d: r * 0.62, yaw: angle });
    rubble(large ? 6 : 3, 0xb7d6d2, 0.09);
  },
  5({ r, large, lift, angle, random, rubble, put, tall }) {
    if (!large && random() < 0.35) {
      // A vent: a collar of ice around a dark throat.
      for (let j = 0; j < 7; j++) {
        const a = (j * 2 * PI) / 7;
        put('block', 0xb9d6e6, {
          x: cos(a) * 0.5,
          y: lift * 0.6 + 0.1,
          z: sin(a) * 0.5,
          w: 0.26,
          h: 0.42 + random() * 0.3 + lift,
          d: 0.24,
          yaw: a,
          tilt: 0.1,
          shade: 1,
        });
      }
      put('column', 0x24506c, { y: lift + 0.05, w: 0.34, h: 0.12, d: 0.34, shade: 1 });
      return true;
    }
    const n = large ? 9 : 4;
    for (let j = 0; j < n; j++) {
      const a = angle + j * 2.4;
      const away = j ? r * (0.24 + 0.56 * Math.sqrt(j / n)) : 0;
      const h = r * (j ? 0.35 + random() * 0.55 : large ? 1.25 : 1) * (large ? tall : 1) + lift;
      const w = r * (j ? 0.24 + 0.12 * random() : 0.4);
      put('block', [0xdcecf6, 0xbcd9ea, 0x8fbbd6][j % 3], {
        x: cos(a) * away,
        y: h / 2 - 0.1,
        z: sin(a) * away,
        w,
        h,
        d: w * 0.86,
        yaw: a * 1.7,
        tilt: 0.05 * (j % 3),
      });
    }
    if (large) put('plate1', 0xc8dce8, { y: 0.2 - FOOT / 2, w: r * 0.97, h: FOOT, d: r * 0.93, yaw: angle });
    else put('plate1', 0xc8dce8, { y: 0.05, w: r * 0.95, h: 0.3 + lift * 0.6, d: r * 0.88, yaw: angle });
    if (large)
      for (let j = 0; j < 4; j++)
        put('block', 0x3f83ad, {
          x: cos(angle + j * 1.6) * r * 0.36,
          y: r * 0.3,
          z: sin(angle + j * 1.6) * r * 0.36,
          w: r * 0.12,
          h: r * 0.62,
          d: r * 0.08,
          yaw: j,
          shade: 1,
        });
    rubble(large ? 6 : 3, 0xe3f1f8, 0.1);
  },
};

// The parts of the rock in a region, in metres from its centre, on bare ground. Small
// rocks reach down through the dust layer, so sweeping around one never leaves it floating.
export function rockParts(world, id) {
  const { seed } = world;
  const biome = world.biome[id];
  const large = world.features[id] === 2;
  const random = dice(seed, id);
  const parts = [];
  const r = rockSize(seed, id, large);
  const vary = () => 0.86 + 0.28 * random();
  const put = (shape, color, spot) => {
    const shade = spot.shade ?? vary();
    parts.push({ shape, color, x: 0, y: 0, z: 0, w: 1, h: 1, d: 1, yaw: 0, tilt: 0, ...spot, shade });
  };
  // Loose stones around the foot of something.
  const rubble = (n, color, share) => {
    for (let j = 0; j < n; j++) {
      const a = random() * 2 * PI;
      const s = r * share * (0.35 + random());
      const away = r * (0.9 + random() * (large ? 0.2 : 0.4));
      put('pebble', color, {
        x: cos(a) * away,
        y: s * 0.3,
        z: sin(a) * away,
        w: s,
        h: s * 0.8,
        d: s,
        yaw: a,
      });
    }
  };
  const [x, y, z] = direction(world, id);
  const k = world.radius / ROCKS.range;
  const vent = BUILD[biome]({
    r,
    large,
    lift: large ? 0 : LANDING.depth,
    angle: random() * PI * 2,
    random,
    rubble,
    put,
    // Neighbours in a group are cut from the same stone.
    mesa: large && noise(seed ^ 91, x * k, y * k, z * k) > ROCKS.mesa,
    tall: ROCKS.tall[0] + (ROCKS.tall[1] - ROCKS.tall[0]) * hash(seed, id, 9, 0),
  });
  return { parts, vent: vent === true };
}

/* ---------- Solids ---------- */

const KEEP = 600; // Rocks remembered. Only the ones near a contractor are ever asked for.
const solids = new WeakMap();

// The solid in a region, or null for open ground and for stones small enough to step over.
export function rockSolid(world, id) {
  const kind = world.features?.[id];
  if (!kind || (kind === 1 && !mediumRock(world, id))) return null;
  let known = solids.get(world);
  if (!known) solids.set(world, (known = new Map()));
  let solid = known.get(id);
  if (solid) return solid;
  const pieces = rockParts(world, id)
    .parts.map(part => placed(SHAPES[part.shape], part))
    .filter(piece => piece.hi > LEAST);
  const reach = max(...pieces.map(p => hypot(p.x, p.z) + p.reach));
  // What touches the ground, for the dust that can never lie there.
  const feet = pieces.map(p => slice(p, ...ROCKS.ground)).filter(Boolean);
  solid = { ...frameOf(direction(world, id)), height: world.height[id], pieces, reach, feet, rock: kind };
  if (known.size >= KEEP) known.delete(known.keys().next().value);
  known.set(id, solid);
  return solid;
}
export function forgetRocks(world) {
  solids.delete(world);
  large.delete(world);
}

// The axes a model stands in: z is north and x is west, as in surfaceFrame.
export function frameOf(up) {
  const [ux, uy, uz] = up;
  const [nx, ny, nz] = abs(uy) > 0.99999 ? [0, 0, 1] : [0, 1, 0];
  const x = unit([uy * nz - uz * ny, uz * nx - ux * nz, ux * ny - uy * nx]);
  const z = [x[1] * uz - x[2] * uy, x[2] * ux - x[0] * uz, x[0] * uy - x[1] * ux];
  return { up, x, z };
}

// The large rocks that can reach into a region. Laying a belt asks about the same few
// regions thousands of times.
const large = new WeakMap();
function largeNear(world, region) {
  let known = large.get(world);
  if (!known || known.size > 4000) large.set(world, (known = new Map()));
  let list = known.get(region);
  if (!list) {
    list = [region, ...neighbours(world, region)].filter(id => world.features[id] === 2);
    known.set(region, list);
  }
  return list;
}

// Metres of open ground between a place and one rock, on the level.
function gapFrom(world, id, p) {
  const { x: ax, z: az, feet } = rockSolid(world, id);
  const x = world.radius * (p[0] * ax[0] + p[1] * ax[1] + p[2] * ax[2]);
  const z = world.radius * (p[0] * az[0] + p[1] * az[1] + p[2] * az[2]);
  return feet.reduce((least, foot) => min(least, gapTo(foot, x, z).d), Infinity);
}
// The same to the nearest large rock, and every one that is closer than this.
export const rockGap = (world, region, p) =>
  largeNear(world, region).reduce((least, id) => min(least, gapFrom(world, id, p)), Infinity);
export const rocksWithin = (world, region, p, metres) =>
  largeNear(world, region).filter(id => gapFrom(world, id, p) < metres);
