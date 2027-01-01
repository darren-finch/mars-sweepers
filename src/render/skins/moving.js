// The parts of the rarest skins that move by themselves. Each is drawn in the axes of its
// joint, like the parts in hats.js and clothes.js, and then moved through a loop that `p`
// counts from 0 to 1. Whole numbers of turns in a loop meet themselves without a jump.
import * as T from 'three';
import { createHair, POINTS, unit } from './hair.js';
import { joins } from './motion.js';
import { brim, clearOfHelmet, onHelmet, onTorso, plate, ribbon, rope, sheet } from './shapes.js';

const TAU = 2 * Math.PI;
const { PI, abs, atan2, cos, floor, max, min, sin, sqrt } = Math;
const GOLD = 0xf0a83a;
const STEEL = 'steel';
const AHEAD = new T.Vector3(0, 1, 0);
const UP = new T.Vector3(0, 0, 1);
const part = value => value - floor(value);
const ease = t => t * t * (3 - 2 * t);
const between = (a, b, v) => ease(max(0, min(1, (v - a) / (b - a))));
// Scattered, but the same every time.
const odd = (i, step = 0.618) => part(i * step);

// The top of a warden's hat brim, and how it lies on the helmet.
const BRIM = { at: [0, 0.005, 0.31], turn: [-0.05, 0, 0] };
// The halo: where its middle is, and how it leans.
const RING = [
  [0, 0.03, 0.535],
  [0.16, 0.1, 0],
];
// A breeze that comes twice in a loop.
const gustAt = p => max(0, sin(TAU * p * 2 - 0.6)) ** 1.5;

// A tiny cleaning robot, 12 cm across.
function crumb(f) {
  const g = f.at([0.262, 0, 0.02]);
  g.loft(
    'dark',
    [
      [0, 0, 0, 0.05, 0.05],
      [0, 0, 0.012, 0.055, 0.055],
    ],
    10,
  );
  g.loft(
    'blue',
    [
      [0, 0, 0.011, 0.06, 0.06],
      [0, 0, 0.026, 0.059, 0.059],
    ],
    8,
  );
  g.loft(
    'white',
    [
      [0, 0, 0.025, 0.054, 0.054],
      [0, 0, 0.042, 0.047, 0.047],
      [0, 0, 0.05, 0.035, 0.035],
    ],
    10,
  );
  for (const s of [-1, 1]) g.box('eye', [s * 0.014, -0.052, 0.036], [0.013, 0.008, 0.012], 0);
  g.tube('orange', [0, 0, 0.048], [0, 0, 0.06], 0.02, 0.016, 8);
}

/* ---------- Hair and ties ---------- */

// A soft strip, drawn straight and then laid along a line of frames. Corner heights count
// frames, so the strip is `shape` rings of [half width, half thickness].
const strip = (f, color, shape, sides) =>
  f.loft(
    color,
    shape.map(([wide, thick], i) => [0, 0, i, wide, thick]),
    sides,
  );
// `across` and `out` are the two directions of the strip at each frame.
const laid = frames => (x, y, z, put) => {
  const { at, across, out } = frames[z];
  for (let k = 0; k < 3; k++) put[k] = at[k] + across[k] * x - out[k] * y;
};

// A strand as it was combed: from the side of the head, up over the top and down the other
// side. The three ways point from the middle of the helmet: where it grows, what it passes
// over, and where it ends.
const combed = ({ root, over, end, lift }) =>
  Array.from({ length: POINTS }, (_, i) => {
    const t = i / (POINTS - 1);
    const way = root.map((v, k) => v * (1 - t) ** 2 + 2 * over[k] * t * (1 - t) + end[k] * t * t);
    const [x, y, z] = unit(way).map(v => v * 0.1);
    return clearOfHelmet([x, y, 0.18 + z], lift);
  });

export const MOVING = {
  /* ---------- Toothbrush hero ---------- */

  // The comb of bristles, still brushing, and the foam it makes.
  bristleCrest: {
    head(f, { jets, motion }) {
      const n = 11;
      // Behind the helmet it stops above the bottles of a jet pack.
      const [from, to] = [-0.62, jets ? 1.7 : 1.95];
      const tufts = Array.from({ length: n }, (_, i) => {
        const long = 0.1 - abs(i - 4) * 0.005;
        const draw = g => {
          g.box('blue', [0, 0, 0.213], [0.082, 0.062, 0.03], 0.006);
          for (const s of [-1, 1])
            g.box(
              i % 3 === 1 ? 0x2a78bd : i % 3 === 2 ? 0x8fe0c4 : 'white',
              [s * 0.019, 0, 0.222 + long / 2],
              [0.034, 0.047, long],
              0.005,
              [0, s * 0.07, 0],
              [1.05, 1.18],
            );
        };
        const back = from + ((to - from) * i) / (n - 1);
        return { back, tuft: motion.loose(f, draw, { at: [0, 0, 0.18], turn: [-back, 0, 0] }) };
      });
      const foam = motion.swarm(f, 16, (g, i) =>
        g.blob('planline', [0, 0, 0], 0.02 + 0.011 * ((i * 7) % 3), i, 0.05, 2),
      );
      motion.each(p => {
        tufts.forEach(({ tuft, back }, i) => {
          const brush = sin(TAU * (p * 6 - i / 5.5));
          const hop = 0.018 * max(0, brush);
          tuft.turnBy(AHEAD, 0.2 * brush);
          tuft.position.set(0, sin(back) * hop, 0.18 + cos(back) * hop);
        });
        foam.forEach((bubble, i) => {
          const k = part(p * 2 + i * 0.381);
          const s = i % 2 ? 1 : -1;
          bubble.position.set(
            s * (0.12 + 0.1 * odd(i, 0.37)) + 0.03 * sin(TAU * (k + i * 0.3)),
            (((i * 2.4) % 1.6) - 0.8) * 0.14 - 0.02,
            0.33 + 0.3 * k * (0.6 + 0.4 * odd(i, 0.7)),
          );
          bubble.scale.setScalar(k < 0.85 ? min(1, k * 5) : (1 - k) * 6);
        });
      });
    },
  },

  /* ---------- Storm slicker ---------- */

  // A storm of one's own. It is not very large, and it is very loyal.
  privateStorm: {
    head(f, { motion }) {
      const cloud = motion.loose(f, g => {
        for (const [x, y, z, r, color] of [
          [0, 0, 0, 0.085, 0x7f9cc8],
          [0.1, 0.02, -0.01, 0.066, 0x94aed6],
          [-0.1, -0.01, -0.008, 0.07, 0x86a2cc],
          [0.04, -0.06, 0.012, 0.06, 0xa9c0e2],
          [-0.05, 0.06, 0.01, 0.062, 0x7c98c4],
          [0.17, 0.01, -0.018, 0.04, 0xa9c0e2],
          [-0.165, 0, -0.016, 0.042, 0x94aed6],
        ])
          g.blob(color, [x, y, z], [r, r, r * 0.68], x * 50 + 3, 0.12, 2);
      });
      const bolt = motion.loose(f, g =>
        plate(
          g,
          'flamecore',
          [
            [0.015, 0.06],
            [-0.03, -0.005],
            [-0.004, -0.005],
            [-0.02, -0.075],
            [0.035, 0.012],
            [0.008, 0.012],
          ],
          0.012,
        ),
      );
      const rain = motion.swarm(f, 22, g =>
        g.tube('planline', [0, 0, 0.018], [0, 0, -0.018], 0.004, 0.006, 4),
      );
      motion.each((p, _, act) => {
        // Somebody has brought a mug.
        const pour = joins(act, 'coffee', [0.1, 0.6, 5.3, 5.8]);
        const [x, y] = [0.07 * cos(TAU * p) - 0.15 * pour, 0.05 * sin(TAU * p) - 0.36 * pour];
        cloud.position.set(x, y, 0.595 + 0.008 * sin(TAU * p * 3));
        cloud.rotation.z = 0.3 * sin(TAU * p);
        bolt.visible = (p > 0.46 && p < 0.49) || (p > 0.52 && p < 0.57);
        bolt.position.set(x - 0.05, y - 0.09, 0.52);
        rain.forEach((drop, i) => {
          const k = part(p * (5 + (i % 3)) + i * 0.377);
          const r = (0.17 - 0.11 * pour) * sqrt(odd(i));
          drop.position.set(
            x + cos(i * 2.4) * r,
            y + sin(i * 2.4) * r * 0.6 - 0.02,
            0.56 - (0.16 + 0.62 * pour) * k,
          );
          drop.visible = k < 0.92;
        });
      });
    },
  },

  /* ---------- Halo ring ---------- */

  halo: {
    head(f, { motion }) {
      // It is held up by a bracket. Everybody can see the bracket.
      rope(
        f,
        STEEL,
        [
          [0, 0.2, 0.2],
          [0, 0.262, 0.3],
          [0, 0.27, 0.45],
          [0, 0.236, 0.555],
        ],
        0.0095,
        6,
      );
      f.box(STEEL, [0, 0.212, 0.2], [0.07, 0.03, 0.06], 0.008);
      f.at(...RING).ring(0xffd27a, [0, 0, 0], 0.19, 0.022, 0.022, 24, 'z');
      // The ring lights up where the moonlet has just been.
      const n = 24;
      const hoop = motion.loose(f, () => {}, { at: RING[0], turn: RING[1] });
      const beads = Array.from({ length: n }, (_, i) => {
        const a = (TAU * i) / n;
        return motion.loose(f, g => g.box('warm', [0, 0, 0], [0.036, 0.05, 0.026], 0), {
          at: [cos(a) * 0.201, sin(a) * 0.201, 0.006],
          turn: [0, 0, a],
          under: hoop,
        });
      });
      motion.each(p =>
        beads.forEach((bead, i) => {
          const behind = part(p - 0.25 - i / n);
          bead.visible = behind < 0.5;
          bead.scale.z = max(0.01, 1 - behind * 2);
        }),
      );
    },
  },
  moonlet: {
    head(f, { motion }) {
      const moonlet = motion.loose(
        f,
        form => {
          const g = form.at([0.201, 0, 0.035]);
          g.box(STEEL, [0, 0, 0], [0.05, 0.05, 0.055], 0.008);
          for (const s of [-1, 1]) {
            g.box(STEEL, [0, s * 0.036, 0], [0.01, 0.03, 0.01], 0);
            g.box('blue', [0, s * 0.082, 0], [0.05, 0.066, 0.008], 0.002, [0, 0.35, 0]);
          }
          g.blob('redlamp', [0, 0, 0.04], 0.015, 0, 0, 1);
          g.tube('white', [-0.02, 0, 0], [-0.045, 0, -0.01], 0.012, 0.026, 8);
        },
        { at: RING[0], turn: RING[1] },
      );
      const away = new T.Vector3();
      motion.each((p, _, act) => {
        moonlet.turnBy(UP, TAU * (p - 0.25));
        // Spin fast enough and it leaves, as far as it can.
        const flung = joins(act, 'whirl', [0.8, 2.6, 4.2, 5.8]);
        moonlet.position
          .fromArray(RING[0])
          .add(away.set(0.75 * flung, 0, 0).applyQuaternion(moonlet.quaternion));
      });
    },
  },

  /* ---------- Firehose coat ---------- */

  // Lumps of water in the hose, and a beacon to apologise for them.
  pressure: {
    torso(f, { motion }) {
      const lumps = motion.swarm(f, 4, (g, i) => g.blob(0x6fb4e6, [0, 0, 0], 0.033, i, 0.03, 2));
      motion.each((p, _, act) => {
        const swell = joins(act, 'solo', [3.5, 4.6, 6.9, 7.4]);
        lumps.forEach((lump, i) => {
          const t = part(p * 3 + i / 4);
          lump.position.set(...onTorso(0.235 - 0.44 * t, 0.415 - (i % 2) * 0.052 - 0.385 * t ** 1.1, 0.03));
          lump.scale.setScalar((0.5 + 0.5 * sin(PI * t)) * (1 + 0.7 * swell));
        });
      });
    },
    head(f, { motion }) {
      f.tube('dark', [0, 0.01, 0.435], [0, 0.01, 0.455], 0.045, 0.045, 10);
      for (const s of [-1, 1])
        f.tube(GOLD, [s * 0.036, 0.01, 0.455], [s * 0.036, 0.01, 0.51], 0.005, 0.005, 4);
      f.tube(GOLD, [0, 0.01, 0.507], [0, 0.01, 0.518], 0.043, 0.03, 8);
      const beacon = motion.loose(
        f,
        g => {
          g.box('redlamp', [0, -0.016, 0], [0.05, 0.022, 0.045], 0.004);
          g.box('dark', [0, 0.012, 0], [0.05, 0.02, 0.045], 0.004);
        },
        { at: [0, 0.01, 0.48] },
      );
      motion.each(p => (beacon.rotation.z = TAU * p * 4));
    },
  },

  /* ---------- Belt planet ---------- */

  // A belt across the chest that really runs. Its chevrons are in textures.js.
  cargoStrap: {
    torso(f, { motion }) {
      const [from, to] = [
        [0.21, 0.37],
        [-0.21, 0.02],
      ];
      ribbon(f, 0x2f2a2c, onTorso, from, to, 0.09, { lift: 0.016, steps: 14 });
      for (const side of [-1, 1]) {
        const edge = ([turn, z]) => [turn, z + side * 0.05];
        ribbon(f, STEEL, onTorso, edge(from), edge(to), 0.014, { lift: 0.022 });
      }
      // In is orange and out is blue. Even here.
      const goods = ['orange', 0xf0b52f, 0x2fb3b0, 'cream', 'blue'];
      const cargo = motion.swarm(f, goods.length, (g, i) => {
        g.box(goods[i], [0, 0, 0], [0.056, 0.046, 0.05], 0.008);
        g.box('dark', [0, -0.0225, 0], [0.012, 0.004, 0.05], 0);
      });
      motion.each(p =>
        cargo.forEach((crate, i) => {
          const t = part(p * 2 + i / goods.length);
          const turn = 0.21 - 0.42 * t;
          crate.position.set(...onTorso(turn, 0.37 - 0.35 * t, 0.04));
          crate.rotation.set(0, 0.5, turn * TAU);
          crate.scale.setScalar(min(1, t * 12, (1 - t) * 12));
        }),
      );
    },
  },
  orbiter: {
    head(f, { motion }) {
      const ship = motion.loose(
        f,
        form => {
          const g = form.at([0, -0.268, 0]);
          g.tube('cream', [-0.03, 0, 0], [0.02, 0, 0], 0.016, 0.016, 7);
          g.tube('rust', [0.02, 0, 0], [0.05, 0, 0], 0.016, 0.002, 7);
          g.tube('flame', [-0.03, 0, 0], [-0.065, 0, 0], 0.011, 0.001, 6);
        },
        { at: [0, 0, 0.375], turn: [0.28, 0.15, 0] },
      );
      motion.each(p => ship.turnBy(UP, TAU * p * 2));
    },
  },

  /* ---------- The wardens ---------- */

  // One broom for the whole brim. It is a small planet.
  brimBroom: {
    head(f, { motion }) {
      const broom = motion.loose(
        f,
        form => {
          const g = form.at([0, -0.222, 0.03]);
          g.tube('wood', [0, 0, 0.03], [0, 0, 0.17], 0.006, 0.006, 6);
          g.box('rust', [0, 0, 0.028], [0.07, 0.022, 0.016], 0.003);
          for (let i = 0; i < 6; i++) g.box('straw', [(i - 2.5) * 0.0115, 0, 0.006], [0.01, 0.02, 0.034], 0);
        },
        BRIM,
      );
      const puffs = motion.swarm(f, 6, (g, i) =>
        g.blob('dust', [0, 0, 0], 0.014 + 0.004 * (i % 2), i, 0.2, 1),
      );
      motion.each(p => {
        // Short strokes, always moving on.
        broom.turnBy(UP, TAU * (p + 0.02 * sin(TAU * p * 9)));
        puffs.forEach((puff, i) => {
          const k = part(p * 6 + i / 6);
          const a = TAU * p + 0.25 + i / 60 + 0.1 * k - PI / 2;
          const r = 0.225 + 0.07 * k;
          puff.position.set(cos(a) * r, sin(a) * r, 0.335 + 0.05 * k * (1 - 0.3 * k));
          puff.scale.setScalar(1 - k);
        });
      });
    },
  },
  // The small warden's badge turns over now and then, so that everybody has seen it.
  proudBadge: {
    torso(f, { look, motion }) {
      const r = 0.042;
      const badge = motion.loose(
        f,
        g => {
          const shield = [
            [-r, r],
            [-r * 0.95, -r * 0.4],
            [0, -r * 1.35],
            [r * 0.95, -r * 0.4],
            [r, r],
            [0, r * 1.3],
          ];
          plate(g, look.trim, shield, 0.014);
          for (const s of [-1, 1]) g.blob('rust', [0, s * 0.008, 0], [r * 0.48, 0.01, r * 0.48], 0, 0, 1);
        },
        { at: onTorso(-0.122, 0.27, 0.05), turn: [0, 0, -0.72] },
      );
      motion.each(p => badge.turnBy(UP, TAU * 2 * between(0.5, 0.75, p)));
    },
  },
  // Two robots keep the brim clean. The dust that settles behind them is in textures.js.
  brimCrew: {
    head(f, { motion }) {
      const g = f.at(BRIM.at, BRIM.turn);
      brim(g, 0xbe7b52, {
        inner: 0.205,
        outer: 0.312,
        z: 0.0215,
        drop: turn => 0.0185 * cos(2 * TAU * turn),
        steps: 48,
        thick: 0.001,
      });
      const robots = [0, 1].map(() => motion.loose(f, crumb, BRIM));
      const puffs = motion.swarm(f, 8, (puff, i) => puff.blob('dust', [0, 0, 0], 0.013, i, 0.2, 1));
      motion.each(p => {
        robots.forEach((robot, i) => robot.turnBy(UP, TAU * (p + i / 2)));
        puffs.forEach((puff, i) => {
          const k = part(p * 8 + i / 4);
          const a = TAU * (p + (i % 2) / 2) + 0.22 + 0.1 * k;
          const r = 0.25 + 0.05 * ((i % 3) - 1) * k;
          puff.position.set(cos(a) * r, sin(a) * r, 0.34 + 0.05 * k);
          puff.scale.setScalar(1 - k);
        });
      });
    },
  },
  swayingFringe: {
    torso(f, { color, motion }) {
      const n = 7;
      for (const s of [-1, 1])
        for (let i = 0; i < n; i++) {
          const a = ((i / (n - 1)) * 2 - 1) * 1.15;
          const thread = motion.loose(f, g => g.box(color, [0, 0, -0.03], [0.02, 0.02, 0.066], 0), {
            at: [s * (0.31 + cos(a) * 0.045), sin(a) * 0.082, 0.418],
          });
          motion.each(p =>
            thread.rotation.set(
              0.45 * sin(TAU * (p * 4 - i * 0.12)),
              -s * 0.25 * (1 + sin(TAU * (p * 4 - i * 0.1))),
              0,
            ),
          );
        }
    },
  },

  // A whole planet, in orbit round the hat, with moons of its own.
  hatPlanet: {
    head(f, { look, motion }) {
      const at = [0, 0.005, 0.572];
      f.tube(look.trim, [0, 0.005, 0.47], [0, 0.005, 0.52], 0.03, 0.02, 7);
      const planet = motion.loose(
        f,
        g => {
          g.blob('rust', [0, 0, 0], 0.066, 3, 0.03, 3, way =>
            way.z > 0.05 ? 0xfdf4e6 : way.x * way.y > 0.0006 ? 0x8c4430 : 0xc4683c,
          );
          for (let i = 0; i < 16; i++) {
            const a = (TAU * i) / 16;
            const ring = g.at([cos(a) * 0.1, sin(a) * 0.1, 0], [0, 0, a]);
            ring.box(i % 4 ? look.trim : 'warm', [0, 0, 0], [0.016, 0.036, 0.01], 0);
          }
        },
        { at, turn: [0.3, 0, 0] },
      );
      const moons = [
        { away: 0.15, size: 0.02, color: 0xd8cdbb, speed: 2 },
        { away: 0.2, size: 0.015, color: 0x9a8d80, speed: -1 },
      ].map(({ away, size, color, speed }) => {
        const draw = g => g.blob(color, [away, 0, 0], size, 5, 0.25, 2);
        return { speed, moon: motion.loose(f, draw, { at, turn: [0.22, 0.12, 0] }) };
      });
      const n = 18;
      const lamps = Array.from({ length: n }, (_, i) => {
        const a = (TAU * (i + 0.5)) / n;
        const droop = sin(a) * 0.02 + 0.018 * cos(2 * a + PI);
        return motion.loose(f, g => g.blob('warm', [0, 0, 0], 0.014, 0, 0, 1), {
          at: [cos(a) * 0.376, 0.005 + sin(a) * 0.376, 0.317 - droop],
        });
      });
      motion.each((p, _, act) => {
        planet.turnBy(UP, TAU * p);
        // A bow tips it down to the brim, and it just makes it back.
        const slid = joins(act, 'bow', [0.7, 1.3, 1.7, 2.3], [3.1, 3.6, 3.9, 4.5]);
        planet.position.set(at[0], at[1] - 0.3 * slid, at[2] - 0.17 * slid);
        moons.forEach(({ moon, speed }, i) => {
          moon.turnBy(UP, TAU * (p * speed + 0.3 * i));
          moon.position.copy(planet.position);
        });
        lamps.forEach((lamp, i) => lamp.scale.setScalar(0.45 + 1.1 * max(0, 1 - part(p * 3 - i / n) * 2.2)));
      });
    },
  },
  medals: {
    torso(f, { motion }) {
      const medals = ['blue', 'rust', 'white'].map((color, i) => {
        const turn = -0.075 - i * 0.05;
        const metal = i === 1 ? 0xc7a68a : GOLD;
        return motion.loose(
          f,
          g => {
            g.box(color, [0, 0, -0.03], [0.034, 0.006, 0.06], 0);
            g.tube(metal, [0, 0.006, -0.078], [0, -0.008, -0.078], 0.026, 0.023, 8);
            g.blob('rust', [0, -0.01, -0.078], [0.01, 0.005, 0.01], 0, 0, 1);
          },
          { at: onTorso(turn, 0.335, 0.026), turn: [0, 0, turn * TAU] },
        );
      });
      motion.each(p =>
        medals.forEach((medal, i) => medal.turnBy(AHEAD, 0.32 * sin(TAU * (p * 4 - i * 0.13)))),
      );
    },
  },

  /* ---------- Ride-home gold ---------- */

  noseCone: {
    head(f, { motion }) {
      f.loft(
        0xb8492a,
        [
          [0, 0, 0.3, 0.178, 0.188],
          [0, 0, 0.4, 0.128, 0.134],
          [0, 0, 0.49, 0.072, 0.074],
          [0, 0, 0.56, 0.016, 0.016],
        ],
        16,
      );
      f.tube(STEEL, [0, 0, 0.55], [0, 0, 0.61], 0.007, 0.004, 5);
      const lamp = motion.loose(f, g => g.blob('redlamp', [0, 0, 0], 0.016, 0, 0, 1), {
        at: [0, 0, 0.616],
      });
      motion.each(p => lamp.scale.setScalar(part(p * 6) < 0.5 ? 1.3 : 0.7));
    },
  },
  heelRockets: {
    shin(f, { motion, s }) {
      f.tube(STEEL, [0, 0.135, -0.11], [0, 0.135, -0.19], 0.03, 0.046, 9);
      f.tube('dark', [0, 0.135, -0.185], [0, 0.135, -0.195], 0.038, 0.038, 9);
      const flame = motion.loose(
        f,
        g => {
          g.tube('flame', [0, 0, 0], [0, 0, -0.19], 0.04, 0.004, 7);
          g.tube('flamecore', [0, 0, 0.002], [0, 0, -0.1], 0.042, 0.002, 7);
        },
        { at: [0, 0.135, -0.195] },
      );
      const smoke = motion.swarm(f, 8, (g, i) =>
        g.blob(i % 2 ? 0xe2cdb6 : 0xcdb49b, [0, 0, 0], 0.034, i, 0.2, 2),
      );
      motion.each(p => {
        const burn = 0.5 + 0.5 * sin(TAU * p - 1.57);
        const wide = 0.6 + 0.5 * burn;
        flame.scale.set(wide, wide, (0.25 + 0.95 * burn) * (1 + 0.22 * sin(TAU * (p * 26 + s * 0.2))));
        smoke.forEach((puff, i) => {
          const k = part(p * 3 + i / 8);
          puff.position.set(
            s * (0.04 + 0.08 * k) + cos(i * 2.4) * 0.2 * k,
            0.15 + 0.22 * k * (0.5 + 0.5 * sin(i * 2.4)),
            -0.43 + 0.09 * k,
          );
          puff.scale.setScalar((0.35 + burn) * sin(PI * k) * 0.95);
        });
      });
    },
  },

  /* ---------- Super Senior ---------- */

  // What the job has left him. Short at the sides and back, and a few strands that are
  // combed over the top every morning. They move as he does: see hair.js.
  combOver: {
    head(f, { motion }) {
      const browns = [0x6b5344, 0x7d6250];
      // Each row is a height, where the hair starts at that height in turns from the front,
      // and how thick it is. It is ridged, as if somebody had used a comb.
      const rows = [
        [0.11, 0.335, 0.004],
        [0.145, 0.3, 0.013],
        [0.19, 0.25, 0.019],
        [0.235, 0.24, 0.018],
        [0.265, 0.262, 0.011],
        [0.28, 0.285, 0.002],
      ];
      const steps = 26;
      const fringe = rows.map(([z, edge, lift]) =>
        Array.from({ length: steps + 1 }, (_, i) => {
          const inside = between(0, 2, min(i, steps - i));
          const at = onHelmet(edge + ((1 - 2 * edge) * i) / steps, z, 0);
          return clearOfHelmet(at, 0.003 + (lift + (i % 2 ? 0.004 : 0)) * inside);
        }),
      );
      sheet(f, browns[0], fringe);

      const hair = createHair(motion.setOf(f).form.object);
      // Five claps, and the whole arrangement lifts with each of them.
      const claps = [0.9, 1.9, 2.9, 3.5, 3.95].map(t => [t - 0.02, t + 0.03, t + 0.08, t + 0.22]);
      motion.each((_, clock, act) => hair.move(clock, 2.6 * joins(act, 'slowClap', ...claps)));
      const n = 7;
      for (let i = 0; i < n; i++) {
        // From the front strand to the one at the back. Everything in front is scalp.
        const back = -0.42 + 0.86 * (i / (n - 1)) + 0.05 * sin(i * 2.4);
        const wide = i % 3 === 1 ? 0.0095 : 0.0145;
        const shape = Array.from({ length: POINTS }, (_, k) => {
          const t = k / (POINTS - 1);
          return [wide * (1 - 0.68 * between(0.55, 1, t)), 0.0065 * (1 - 0.5 * t)];
        });
        const lift = 0.0095 + 0.0025 * (i % 2);
        const frames = hair.strand(
          combed({
            root: unit([-1, back * 0.75 + 0.14, 0.42]),
            over: unit([-0.1, back * 1.15, 1]).map(v => v * 1.5),
            end: unit([1, back + 0.3 + 0.1 * sin(i * 1.9), 0.5 + 0.12 * cos(i * 2.7)]),
            lift,
          }),
          { lift, light: 0.8 + 0.5 * odd(i), phase: odd(i, 0.29) },
        );
        const put = laid(frames);
        motion.bend(
          f,
          g => strip(g, browns[i % 2], shape, 6),
          () => put,
        );
      }
    },
  },
  // It has somewhere to be.
  windTie: {
    torso(f, { color, pin, motion }) {
      const n = 6;
      const long = 0.062;
      const top = onTorso(0, 0.345, 0.032);
      const rest = Array.from({ length: n }, (_, i) => {
        const [a, b] = [i, i + 1].map(k => onTorso(0, 0.345 - long * k, 0.032));
        return atan2(b[1] - a[1], long);
      });
      const frames = Array.from({ length: n }, () => ({
        at: [0, 0, 0],
        across: [1, 0, 0],
        out: [0, 0, 0],
      }));
      f.box(color, [0, onTorso(0, 0.35, 0.03)[1], 0.362], [0.05, 0.03, 0.042], 0.007, [0, 0, 0], [1.25, 1]);
      motion.bend(
        f,
        g =>
          strip(
            g,
            color,
            [0.017, 0.022, 0.027, 0.032, 0.037, 0.005].map(wide => [wide * 1.3, 0.005]),
            4,
          ),
        p => {
          const gust = gustAt(p);
          let [y, z] = [top[1], top[2]];
          frames.forEach(({ at, out }, i) => {
            const swing = rest[i] - gust * (0.2 + 0.2 * i) * (1 + 0.25 * sin(TAU * (p * 8 - i * 0.2)));
            at[0] = 0.012 * gust * i;
            at[1] = y;
            at[2] = z;
            out[1] = -cos(swing);
            out[2] = -sin(swing);
            y += long * sin(swing);
            z -= long * cos(swing);
          });
          return laid(frames);
        },
      );
      const clip = motion.loose(f, g => g.box(pin, [0, -0.008, 0], [0.072, 0.008, 0.013], 0.002));
      motion.each(() => {
        const { at, out } = frames[2];
        clip.position.set(...at);
        clip.rotation.x = atan2(-out[2], -out[1]);
      });
    },
  },
  steam: {
    hips(f, { motion }) {
      const puffs = motion.swarm(f, 9, (g, i) => g.blob('planline', [0, 0, 0], 0.026, i, 0.15, 2));
      motion.each(p =>
        puffs.forEach((puff, i) => {
          const k = part(p * 2 + i / 9);
          const curl = 0.036 * k * sin(TAU * (k * 1.3 + 0.1 * i));
          puff.position.set(0.185 + curl + 0.03 * k, -0.13 - 0.03 * k, 0.05 + 0.34 * k);
          puff.scale.setScalar(max(0, sin(PI * min(1, k * 1.05))) * (0.55 + 0.8 * k));
        }),
      );
    },
  },

  /* ---------- Playtest hi-vis ---------- */

  // Nobody knows what it is loading.
  loading: {
    head(f, { motion }) {
      const n = 12;
      const bars = Array.from({ length: n }, (_, i) => {
        const a = (TAU * i) / n;
        return motion.loose(f, g => g.box('lamp', [0, 0, 0], [0.018, 0.016, 0.042], 0.003), {
          at: [sin(a) * 0.075, 0, 0.565 + cos(a) * 0.075],
          turn: [0, a, 0],
        });
      });
      motion.each(p =>
        bars.forEach((bar, i) => {
          const behind = part(p * 3 - i / n);
          bar.visible = behind < 0.93;
          bar.scale.setScalar(0.45 + 0.75 * (1 - behind) ** 2);
        }),
      );
    },
  },
  // Known, reported, and still on the hat.
  knownBug: {
    head(f, { motion }) {
      const bug = motion.loose(f, g => {
        g.blob(0xb02a2a, [0, 0, 0.022], [0.026, 0.036, 0.02], 3, 0.05, 2);
        g.blob('ink', [0, -0.038, 0.018], [0.016, 0.014, 0.013], 1, 0, 2);
        g.box('ink', [0, 0.004, 0.0405], [0.004, 0.05, 0.004], 0);
        for (const s of [-1, 1]) {
          g.blob('ink', [s * 0.012, 0.008, 0.039], [0.006, 0.007, 0.004], 0, 0, 1);
          g.tube('ink', [s * 0.006, -0.048, 0.022], [s * 0.016, -0.07, 0.036], 0.002, 0.002, 4);
        }
      });
      const legs = [-1, 1].flatMap(s =>
        [0, 1, 2].map(i => {
          const draw = g =>
            rope(
              g,
              'ink',
              [
                [0, 0, 0],
                [s * 0.022, 0, 0.008],
                [s * 0.034, 0, -0.014],
              ],
              0.0028,
              4,
            );
          const leg = motion.loose(f, draw, { at: [s * 0.02, -0.018 + i * 0.018, 0.016], under: bug });
          return { leg, step: (i % 2) * 0.5 + (s > 0 ? 0.5 : 0) };
        }),
      );
      motion.each(p => {
        // Four dashes round the brim, with a pause after each to look innocent.
        const dash = part(p * 4) * 1.7;
        const a = (TAU * (floor(p * 4) + min(1, dash))) / 4 - 1.9;
        bug.position.set(cos(a) * 0.232, 0.005 + sin(a) * 0.24, 0.292 + 0.006 * sin(a));
        bug.rotation.z = a + PI;
        for (const { leg, step } of legs) leg.rotation.z = dash < 1 ? 0.5 * sin(TAU * (p * 60 + step)) : 0;
      });
    },
  },
};
