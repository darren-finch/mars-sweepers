// Everything a skin adds below the helmet. Each part names the joints it belongs to and
// is drawn in that joint's axes, so it bends with the walk. The back stays clear of the
// jet pack, and the front stays flat enough for a broom handle.
import { drape, onHips, onThigh, onTorso, plate, ribbon, rope, sheet, spots } from './shapes.js';
import { leaf } from './hats.js';

const TAU = 2 * Math.PI;
const { PI, cos, sin } = Math;

// A flat round badge on the chest, facing outwards.
function disc(f, color, turn, z, radius, { lift = 0.012, thick = 0.014, sides = 8 } = {}) {
  f.tube(color, onTorso(turn, z, lift - 0.01), onTorso(turn, z, lift + thick), radius, radius * 0.9, sides);
}
// Two rings of cloth that flare below the belt.
const skirt = (f, color, top, low, [rx, ry]) =>
  f.loft(
    color,
    [
      [0, 0, low, rx, ry],
      [0, 0, top - 0.115, rx * 0.955, ry * 0.95],
      [0, 0, top - 0.035, rx * 0.92, ry * 0.92],
      [0, 0, top, 0.207, 0.165],
    ],
    12,
    2.5,
  );

export const CLOTHES = {
  /* ---------- Aprons, coats and cuffs ---------- */

  apron: {
    torso(f, { color, edge, rivets, frill }) {
      drape(f, color, onTorso, [
        [-0.02, 0.2, 0.014],
        [0.14, 0.17, 0.014],
        [0.3, 0.115, 0.014],
      ]);
      drape(f, edge, onTorso, [
        [0.285, 0.12, 0.018],
        [0.312, 0.12, 0.018],
      ]);
      for (const s of [-1, 1])
        ribbon(f, edge, onTorso, [s * 0.1, 0.3], [s * 0.15, 0.385], 0.034, { lift: 0.02 });
      if (rivets)
        for (const s of [-1, 1])
          for (const z of [0.05, 0.298])
            disc(f, rivets, s * (z > 0.1 ? 0.1 : 0.165), z, 0.013, { lift: 0.018, thick: 0.01, sides: 6 });
      if (frill)
        for (const s of [-1, 1])
          for (let i = 0; i < 6; i++) {
            const [x, y, z] = onTorso(s * (0.125 + 0.007 * (i % 2)), 0.03 + i * 0.05, 0.02);
            f.box(color, [x, y, z], [0.045, 0.02, 0.046], 0.006, [0, 0, s * 0.7]);
          }
    },
    hips(f, { color, edge, frill }) {
      drape(f, color, onHips, [
        [-0.1, 0.17, 0.03],
        [0, 0.18, 0.014],
        [0.12, 0.18, 0.012],
      ]);
      drape(
        f,
        edge,
        onHips,
        [
          [0.066, 0.5, 0.02],
          [0.104, 0.5, 0.02],
        ],
        { steps: 14 },
      );
      if (!frill) f.box(edge, [0.13, -0.166, 0.0], [0.1, 0.03, 0.09], 0.012, [0, 0, 0.35]);
    },
    // The skirt is split, so it walks and sits.
    thigh(f, { color, edge, frill, s }) {
      const middle = s * 0.03;
      drape(
        f,
        color,
        onThigh,
        [
          [-0.27, 0.23, 0.03],
          [-0.12, 0.23, 0.024],
          [0.0, 0.22, 0.02],
        ],
        { middle, steps: 6 },
      );
      drape(
        f,
        edge,
        onThigh,
        [
          [-0.285, 0.235, 0.034],
          [-0.255, 0.235, 0.034],
        ],
        { middle, steps: 6 },
      );
      if (!frill) return;
      for (let i = 0; i < 5; i++) {
        const [x, y] = onThigh(middle + (i - 2) * 0.095, -0.2, 0.034);
        f.box(color, [x, y, -0.3], [0.05, 0.026, 0.045], 0.008, [0, 0, (i - 2) * 0.55]);
      }
    },
  },
  gauntlets: {
    foreArm(f, { look }) {
      f.loft(
        look.glove,
        [
          [0, 0, -0.235, 0.084, 0.084],
          [0, 0, -0.17, 0.089, 0.089],
          [0, 0, -0.1, 0.107, 0.107],
        ],
        9,
      );
      f.loft(
        look.trim,
        [
          [0, 0, -0.118, 0.105, 0.105],
          [0, 0, -0.098, 0.111, 0.111],
        ],
        9,
      );
    },
  },
  coat: {
    torso(f, { hem, fur }) {
      if (fur) return;
      drape(
        f,
        hem,
        onTorso,
        [
          [-0.02, 0.012, 0.016],
          [0.16, 0.012, 0.016],
          [0.385, 0.014, 0.016],
        ],
        { steps: 2 },
      );
    },
    hips(f, { color, hem, fur }) {
      skirt(f, color, 0.06, -0.17, [0.262, 0.222]);
      f.loft(
        hem,
        [
          [0, 0, -0.185, 0.272, 0.232],
          [0, 0, -0.148, 0.268, 0.228],
        ],
        12,
        2.5,
      );
      if (fur)
        for (let i = 0; i < 16; i++) {
          const a = (TAU * i) / 16;
          f.blob(hem, [cos(a) * 0.258, sin(a) * 0.218, -0.168], [0.05, 0.045, 0.034], i, 0.2, 1);
        }
    },
  },
  toggles: {
    torso(f, { color }) {
      for (const z of [0.045, 0.32]) {
        const [x, y] = onTorso(0, z, 0.024);
        f.tube(color, [x - 0.04, y, z], [x + 0.04, y, z], 0.012, 0.012, 6);
      }
    },
  },
  // Quilting: one fat ring after another.
  puffs: {
    torso(f, { color }) {
      for (const [z, rx, ry] of [
        [0.045, 0.226, 0.182],
        [0.3, 0.262, 0.192],
      ])
        f.loft(
          color,
          [
            [0, 0, z - 0.05, rx * 0.95, ry * 0.95],
            [0, 0, z - 0.02, rx, ry],
            [0, 0, z + 0.03, rx, ry],
            [0, 0, z + 0.06, rx * 0.93, ry * 0.93],
          ],
          12,
          2.6,
        );
    },
    upperArm(f, { color }) {
      for (const z of [-0.04, -0.125, -0.21])
        f.loft(
          color,
          [
            [0, 0, z - 0.036, 0.092, 0.092],
            [0, 0, z, 0.112, 0.112],
            [0, 0, z + 0.036, 0.094, 0.094],
          ],
          9,
        );
    },
    foreArm(f, { color }) {
      f.loft(
        color,
        [
          [0, 0, -0.115, 0.08, 0.08],
          [0, 0, -0.07, 0.098, 0.098],
          [0, 0, -0.02, 0.08, 0.08],
        ],
        9,
      );
      for (let i = 0; i < 8; i++)
        f.blob(0xf3e2c8, [cos((TAU * i) / 8) * 0.074, sin((TAU * i) / 8) * 0.074, -0.2], 0.034, i, 0.2, 1);
    },
  },
  bristleCuffs: {
    foreArm(f, { color }) {
      for (let i = 0; i < 12; i++) {
        const a = (TAU * i) / 12;
        f.box(color, [cos(a) * 0.086, sin(a) * 0.086, -0.205], [0.012, 0.036, 0.075], 0, [0, 0, a]);
      }
      f.loft(
        'wood',
        [
          [0, 0, -0.18, 0.093, 0.093],
          [0, 0, -0.15, 0.093, 0.093],
        ],
        10,
      );
    },
  },
  elbowPatches: {
    foreArm(f) {
      f.blob(0x6b4128, [0, 0.052, -0.01], [0.048, 0.034, 0.066], 0, 0, 2);
    },
  },
  towel: {
    torso(f) {
      const linen = 0xfdf4e6;
      f.loft(
        linen,
        [
          [0, 0, 0.36, 0.188, 0.166],
          [0, -0.004, 0.395, 0.206, 0.188],
          [0, -0.004, 0.432, 0.196, 0.182],
          [0, 0, 0.45, 0.17, 0.16],
        ],
        12,
      );
      for (const [turn, low] of [
        [-0.115, 0.13],
        [0.12, 0.2],
      ]) {
        drape(
          f,
          linen,
          onTorso,
          [
            [low, 0.042, 0.024],
            [0.3, 0.04, 0.026],
            [0.4, 0.034, 0.04],
          ],
          { steps: 3, middle: turn },
        );
        drape(
          f,
          0x2a78bd,
          onTorso,
          [
            [low + 0.025, 0.043, 0.029],
            [low + 0.05, 0.043, 0.029],
          ],
          { steps: 3, middle: turn },
        );
      }
    },
  },
  sockTop: {
    shinR(f, { color }) {
      f.loft(
        color,
        [
          [0, 0, -0.045, 0.1, 0.107],
          [0, 0, -0.035, 0.108, 0.115],
          [0, 0, 0.02, 0.108, 0.115],
          [0, 0, 0.03, 0.098, 0.105],
        ],
        9,
        2.3,
      );
    },
  },
  bow: {
    hips(f, { color }) {
      const g = f.at([0, 0.185, 0.0]);
      for (const s of [-1, 1]) {
        g.box(color, [s * 0.062, 0.006, 0.006], [0.034, 0.03, 0.1], 0.01, [0, s * 1.35, 0], [1.9, 1.3]);
        g.box(color, [s * 0.04, 0.012, -0.09], [0.05, 0.012, 0.15], 0.004, [0, s * 0.24, 0]);
      }
      g.blob(color, [0, 0.012, 0.004], [0.03, 0.022, 0.03], 0, 0, 1);
    },
  },

  /* ---------- Things worn on the chest ---------- */

  pocketBroom: {
    torso(f) {
      const [x, y] = onTorso(-0.12, 0.13, 0.016);
      const g = f.at([x, y, 0], [0, 0, -0.62]);
      g.box(0x9b5a34, [0, 0, 0.13], [0.085, 0.026, 0.09], 0.008);
      g.tube('wood', [0, -0.004, 0.15], [0.004, -0.002, 0.25], 0.0085, 0.0085, 6);
      g.box('rust', [0.004, -0.002, 0.256], [0.085, 0.024, 0.022], 0.005);
      for (let i = 0; i < 6; i++)
        g.box('straw', [0.004 + (i - 2.5) * 0.0145, -0.002, 0.29], [0.0125, 0.022, 0.056], 0, [
          0,
          (i - 2.5) * 0.06,
          0,
        ]);
    },
  },
  raceBib: {
    torso(f) {
      drape(
        f,
        'white',
        onTorso,
        [
          [0.0, 0.085, 0.016],
          [0.12, 0.085, 0.016],
        ],
        { steps: 4 },
      );
      const [, y] = onTorso(0, 0.06, 0.02);
      f.box('ink', [0.004, y, 0.06], [0.022, 0.006, 0.084], 0);
      f.box('ink', [-0.012, y, 0.09], [0.022, 0.006, 0.014], 0, [0, -0.6, 0]);
      f.box('ink', [0.004, y, 0.022], [0.052, 0.006, 0.012], 0);
      // The stopwatch is still running.
      rope(
        f,
        'ink',
        [onTorso(-0.1, 0.4, 0.02), onTorso(-0.125, 0.33, 0.02), onTorso(-0.13, 0.27, 0.02)],
        0.006,
        4,
      );
      disc(f, 0xf0a83a, -0.13, 0.245, 0.036, { lift: 0.014, thick: 0.016, sides: 10 });
      disc(f, 'white', -0.13, 0.245, 0.027, { lift: 0.026, thick: 0.008, sides: 10 });
    },
  },
  stole: {
    torso(f, { color }) {
      for (const s of [-1, 1]) {
        drape(
          f,
          color,
          onTorso,
          [
            [-0.02, 0.03, 0.02],
            [0.14, 0.03, 0.02],
            [0.3, 0.032, 0.02],
            [0.395, 0.036, 0.024],
          ],
          { steps: 2, middle: s * 0.13 },
        );
        for (const z of [0.03, 0.09])
          drape(
            f,
            0x3d3635,
            onTorso,
            [
              [z, 0.03, 0.023],
              [z + 0.018, 0.03, 0.023],
            ],
            { steps: 2, middle: s * 0.13 },
          );
      }
    },
    hips(f) {
      // Volume one of nine.
      const g = f.at([0.2, -0.085, -0.045], [0, 0, 0.95]);
      g.box(0x8a3a2a, [0, 0, 0], [0.13, 0.05, 0.17], 0.008);
      g.box('paper', [0.006, 0, 0], [0.125, 0.036, 0.158], 0);
      g.box(0xf0a83a, [0, -0.026, 0.03], [0.07, 0.004, 0.02], 0);
    },
  },
  crumbSash: {
    torso(f) {
      ribbon(f, 0xf07a3c, onTorso, [0.2, 0.36], [-0.2, 0.03], 0.075, { lift: 0.014 });
      for (const t of [0.12, 0.3, 0.72, 0.9]) {
        const [turn, z] = [0.2 - 0.4 * t, 0.36 - 0.33 * t];
        disc(f, 'blue', turn, z, 0.03, { lift: 0.018 });
        disc(f, 'white', turn, z, 0.023, { lift: 0.03, thick: 0.008 });
        disc(f, 'ink', turn, z, 0.011, { lift: 0.036, thick: 0.006, sides: 6 });
      }
    },
  },
  tapes: {
    torso(f) {
      for (const z of [0.045, 0.33])
        drape(
          f,
          'planline',
          onTorso,
          [
            [z - 0.013, 0.5, 0.008],
            [z + 0.013, 0.5, 0.008],
          ],
          { steps: 16 },
        );
    },
  },
  moonPatch: {
    torso(f) {
      const at = onTorso(-0.13, 0.25, 0.016);
      const g = f.at(at, [0, 0, -0.75]);
      const rim = r =>
        spots(8, t => [Math.cos(PI * (t * 1.3 - 0.65)) * r, Math.sin(PI * (t * 1.3 - 0.65)) * 0.042]);
      const [outer, inner] = [rim(0.042), rim(0.014)];
      sheet(g, 'warm', [outer.map(([x, z]) => [x - 0.012, 0, z]), inner.map(([x, z]) => [x - 0.012, 0, z])]);
    },
  },
  leaves: {
    torso(f) {
      for (const s of [-1, 1])
        for (const [a, long, up] of [
          [0.5, 0.17, 0.75],
          [1.25, 0.2, 0.5],
          [2.05, 0.16, 0.8],
        ])
          leaf(
            f.at([s * 0.19, 0, 0.415], [0, 0, s * a]).at([0, 0, 0], [up * -1, 0, 0]),
            long,
            a > 1 && a < 2 ? 0x62b84a : 0x4f9a3e,
          );
    },
  },
  shirtAndTie: {
    torso(f, { tie, pin }) {
      drape(
        f,
        'white',
        onTorso,
        [
          [0.05, 0.012, 0.012],
          [0.22, 0.06, 0.012],
          [0.39, 0.105, 0.012],
        ],
        { steps: 4 },
      );
      for (const s of [-1, 1]) {
        // Lapels, then the collar.
        ribbon(f, 'ink', onTorso, [s * 0.016, 0.045], [s * 0.115, 0.385], 0.008, { lift: 0.017 });
        const [x, y] = onTorso(s * 0.05, 0.38, 0.02);
        f.box('white', [x, y - 0.006, 0.385], [0.075, 0.018, 0.045], 0.005, [0.2, s * 0.45, s * 0.25]);
      }
      drape(
        f,
        tie,
        onTorso,
        [
          [0.05, 0.004, 0.02],
          [0.085, 0.04, 0.02],
          [0.2, 0.03, 0.021],
          [0.345, 0.017, 0.024],
        ],
        { steps: 2 },
      );
      const [, y] = onTorso(0, 0.36, 0.026);
      f.box(tie, [0, y, 0.362], [0.05, 0.026, 0.042], 0.007, [0, 0, 0], [1.25, 1]);
      if (pin) f.box(pin, [0, onTorso(0, 0.2, 0.026)[1], 0.2], [0.075, 0.008, 0.013], 0.002);
    },
  },
  sash: {
    torso(f, { color, edge }) {
      ribbon(f, edge, onTorso, [0.2, 0.375], [-0.215, 0.02], 0.104, { lift: 0.014, steps: 10 });
      ribbon(f, color, onTorso, [0.2, 0.375], [-0.215, 0.02], 0.076, { lift: 0.018, steps: 10 });
    },
  },
  wardenBadge: {
    torso(f, { size, look }) {
      // On the right, where the sash leaves room, until the medals need it.
      const [turn, z] = [size < 2 ? -0.122 : 0.125, 0.27];
      const r = [0.03, 0.036, 0.042][size];
      const at = onTorso(turn, z, 0.022);
      const g = f.at(at, [0, 0, size < 2 ? -0.72 : 0.72]);
      plate(
        g,
        look.trim,
        [
          [-r, r],
          [-r * 0.95, -r * 0.4],
          [0, -r * 1.35],
          [r * 0.95, -r * 0.4],
          [r, r],
          [0, r * 1.3],
        ],
        0.016,
      );
      g.blob('rust', [0, -0.01, 0], [r * 0.48, 0.012, r * 0.48], 0, 0, 1);
    },
  },
  epaulettes: {
    torso(f, { color, fringe, grand }) {
      const wide = grand ? 0.17 : 0.13;
      for (const s of [-1, 1]) {
        const g = f.at([s * 0.255, 0, 0.424], [0, s * 0.16, 0]);
        g.box(color, [0, 0, 0], [0.15, wide, 0.022], 0.007);
        const n = grand ? 9 : 6;
        for (let i = 0; i < n; i++) {
          const a = ((i / (n - 1)) * 2 - 1) * 1.15;
          const at = [s * (0.055 + cos(a) * 0.045), sin(a) * wide * 0.58, grand ? -0.032 : -0.022];
          g.box(fringe, at, [0.022, 0.022, grand ? 0.075 : 0.05], 0, [0, 0, s * a]);
        }
        if (grand) g.blob('rust', [0, 0, 0.014], [0.03, 0.03, 0.014], 0, 0, 1);
      }
    },
  },
  medals: {
    torso(f) {
      for (let i = 0; i < 3; i++) {
        const turn = -0.085 - i * 0.042;
        const ribbonColor = ['blue', 'rust', 'white'][i];
        drape(
          f,
          ribbonColor,
          onTorso,
          [
            [0.27, 0.015, 0.02],
            [0.325, 0.015, 0.02],
          ],
          { steps: 1, middle: turn },
        );
        disc(f, [0xf0a83a, 0xc7a68a, 0xf0a83a][i], turn, 0.25, 0.021, {
          lift: 0.02,
          thick: 0.01,
          sides: [8, 6, 8][i],
        });
      }
    },
  },
  cargoStrap: {
    torso(f) {
      ribbon(f, 'dark', onTorso, [0.21, 0.37], [-0.21, 0.02], 0.09, { lift: 0.014 });
      for (const side of [-1, 1])
        ribbon(f, 'steel', onTorso, [0.21, 0.37 + side * 0.045], [-0.21, 0.02 + side * 0.045], 0.012, {
          lift: 0.021,
        });
      // In is orange and out is blue. Even here.
      for (const [t, color] of [
        [0.1, 'orange'],
        [0.3, 0xf0b52f],
        [0.74, 0x2fb3b0],
        [0.92, 'blue'],
      ]) {
        const [x, y, z] = onTorso(0.21 - 0.42 * t, 0.37 - 0.35 * t, 0.03);
        f.box(color, [x, y, z], [0.046, 0.034, 0.04], 0.008, [0, 0.6, (0.21 - 0.42 * t) * TAU]);
      }
    },
  },

  /* ---------- Shoulders, back and belt ---------- */

  shoulderRocks: {
    torso(f) {
      for (const s of [-1, 1]) {
        f.blob(0x786c61, [s * 0.25, 0.01, 0.42], [0.1, 0.095, 0.062], 5 + s, 0.4, 1);
        f.blob(0x9b8268, [s * 0.2, -0.05, 0.45], [0.046, 0.046, 0.036], 9 + s, 0.4, 1);
        f.blob(0x5f544b, [s * 0.3, 0.05, 0.425], [0.05, 0.05, 0.04], 14 + s, 0.4, 1);
      }
    },
  },
  icicles: {
    head(f) {
      for (const [turn, long] of [
        [-0.17, 0.05],
        [-0.115, 0.085],
        [-0.06, 0.06],
        [0.0, 0.035],
        [0.065, 0.075],
        [0.12, 0.05],
        [0.175, 0.09],
      ]) {
        const a = (turn - 0.25) * TAU;
        const at = [cos(a) * 0.182, -0.02 + sin(a) * 0.206, 0.308];
        f.tube('planline', at, [at[0], at[1], at[2] - long], 0.017, 0.002, 5);
      }
      f.loft(
        0xfdf4e6,
        [
          [0, -0.02, 0.3, 0.192, 0.216],
          [0, -0.01, 0.335, 0.165, 0.185],
        ],
        12,
      );
    },
    foreArm(f) {
      for (const [y, long] of [
        [-0.06, 0.055],
        [0.0, 0.09],
        [0.055, 0.065],
      ])
        f.tube('planline', [0, y * 0.9, -0.21], [0, y * 1.25, -0.23 - long], 0.018, 0.002, 5);
    },
    torso(f) {
      // Along the bottom of the pack.
      for (const [x, long] of [
        [-0.12, 0.07],
        [-0.07, 0.12],
        [-0.015, 0.06],
        [0.05, 0.1],
        [0.11, 0.075],
      ])
        f.tube('planline', [x, 0.215, -0.02], [x, 0.215, -0.03 - long], 0.021, 0.002, 5);
      f.box(0xfdf4e6, [0, 0.2, 0.374], [0.29, 0.125, 0.026], 0.012);
    },
  },
  poleFlags: {
    torso(f) {
      for (const [s, color] of [
        [-1, 0x2a78bd],
        [1, 0xd8433a],
      ]) {
        const top = [s * 0.29, 0.43, 0.84];
        const foot = [s * 0.025, 0.235, 0.36];
        f.tube('wood', foot, top, 0.0095, 0.0085, 6);
        f.blob(0xf0a83a, top, 0.015, 0, 0, 1);
        const down = foot.map((v, k) => (v - top[k]) * 0.24 + top[k]);
        const mid = foot.map((v, k) => (v - top[k]) * 0.1 + top[k]);
        f.mesh(color, [top, down, [mid[0] + s * 0.17, mid[1] + 0.05, mid[2] - 0.03]], [[0, 1, 2]], {
          both: true,
        });
      }
    },
  },
  flask: {
    hips(f) {
      const g = f.at([0.165, -0.125, -0.03], [0, 0.08, 0]);
      g.tube('rust', [0, 0, -0.09], [0, 0, 0.055], 0.04, 0.04, 9, 0.006);
      g.tube('steel', [0, 0, 0.055], [0, 0, 0.105], 0.034, 0.03, 9, 0.006);
      g.tube('cream', [0, 0, -0.04], [0, 0, -0.01], 0.0415, 0.0415, 9);
    },
  },
  notebooks: {
    hips(f) {
      const g = f.at([0.175, -0.115, -0.04], [0, 0, 0.75]);
      for (const [y, color, tilt] of [
        [0, 0x2a6a78, 0],
        [0.036, 0xb8492a, 0.08],
      ]) {
        g.box(color, [0, y, 0], [0.13, 0.032, 0.17], 0.005, [0, tilt, 0]);
        g.box('paper', [0.004, y, 0.004], [0.126, 0.022, 0.172], 0, [0, tilt, 0]);
      }
      g.box('cream', [0, -0.0175, 0.03], [0.07, 0.003, 0.04], 0);
    },
    torso(f) {
      // Loose pages in the top pocket.
      const g = f.at(onTorso(0.125, 0.25, 0.012), [0, 0, 0.72]);
      g.box(0x7d5632, [0, -0.004, -0.015], [0.09, 0.018, 0.07], 0.005);
      g.box('paper', [-0.012, 0, 0.03], [0.05, 0.004, 0.06], 0, [0, -0.15, 0]);
      g.box('paper', [0.016, 0.005, 0.034], [0.05, 0.004, 0.06], 0, [0, 0.18, 0]);
    },
  },
  deskMug: {
    hips(f) {
      const g = f.at([0.185, -0.13, -0.02]);
      g.tube(0xf0a83a, [0, 0, -0.05], [0, 0, 0.055], 0.042, 0.045, 10, 0.004);
      g.tube('ink', [0, 0, 0.05], [0, 0, 0.0565], 0.037, 0.037, 10);
      rope(
        g,
        0xf0a83a,
        spots(6, t => [0.028 + sin(PI * t) * 0.045, -0.028 - sin(PI * t) * 0.03, 0.03 - 0.06 * t]),
        0.007,
        5,
      );
    },
  },
  fins: {
    shin(f, { s }) {
      const outline = [
        [0.07, -0.1],
        [0.07, -0.38],
        [0.175, -0.44],
        [0.165, -0.33],
      ];
      f.at([s * 0.01, 0, 0], [0, 0, s > 0 ? 0 : PI]).at([0, 0, 0]);
      plate(f.at([0, 0, 0], [0, 0, s > 0 ? 0 : PI]), 'rust', outline, 0.022);
      plate(f.at([0, 0, 0], [0, 0, PI / 2]), 'rust', outline, 0.022);
    },
  },

  /* ---------- Hoses, lamps and marks ---------- */

  hose: {
    torso(f) {
      // Over the left shoulder, across the front, down to the right hip.
      for (const drop of [0, 0.052])
        rope(
          f,
          drop ? 0xd8c48a : 0xe6d6a4,
          spots(12, t => onTorso(0.235 - 0.44 * t, 0.415 - drop - 0.385 * t ** 1.1, 0.03)),
          0.026,
          7,
        );
    },
  },
  nozzle: {
    hips(f) {
      const g = f.at([-0.165, -0.2, 0.03], [0.45, -0.28, 0]);
      g.tube(0xf0a83a, [0, 0, 0.05], [0, 0, 0.005], 0.038, 0.038, 9, 0.006);
      g.tube('dark', [0, 0, 0.01], [0, 0, -0.035], 0.029, 0.029, 9);
      g.tube(0xf0a83a, [0, 0, -0.03], [0, 0, -0.15], 0.034, 0.02, 9);
      g.tube(0xf0a83a, [0, 0, -0.145], [0, 0, -0.17], 0.027, 0.027, 9, 0.004);
    },
  },
  // Light runs round the hem and the cuffs like water that has somewhere to be.
  sprayTrim: {
    hips(f, { motion }) {
      const n = 20;
      motion.lamps(f, 'run', n, (g, i) => {
        const a = (TAU * i) / n;
        const [c, s] = [cos(a), sin(a)];
        const edge = (v, r) => Math.sign(v) * Math.abs(v) ** (2 / 2.5) * r;
        const r = 0.012 + 0.005 * (i % 2);
        g.blob('lamp', [edge(c, 0.268), edge(s, 0.229), -0.112 + 0.02 * (i % 2)], [r, r, r * 1.6], 0, 0, 1);
      });
    },
    foreArm(f, { motion }) {
      motion.lamps(f, 'run', 8, (g, i) => {
        const a = (TAU * i) / 8;
        g.blob('lamp', [cos(a) * 0.083, sin(a) * 0.083, -0.165], [0.011, 0.011, 0.017], 0, 0, 1);
      });
    },
  },
  // They climb from the boots to the shoulders, the way out.
  landingLights: {
    shin(f, { motion }) {
      motion.lamps(f, 'run', 4, (g, i) =>
        g.box('warm', [0, -0.101 + i * 0.001, -0.29 + i * 0.05], [0.034, 0.014, 0.022], 0.004),
      );
    },
    torso(f, { motion }) {
      motion.lamps(f, 'run', 12, (g, i) => {
        const s = i % 2 ? 1 : -1;
        const z = 0.02 + Math.floor(i / 2) * 0.062;
        const at = onTorso(s * 0.135, z, 0.017);
        g.box(i % 4 < 2 ? 'warm' : 'headlamp', at, [0.036, 0.016, 0.022], 0.004, [0, 0, s * 0.75]);
      });
      for (const s of [-1, 1])
        drape(
          f,
          'dark',
          onTorso,
          [
            [0, 0.03, 0.013],
            [0.16, 0.03, 0.013],
            [0.35, 0.03, 0.013],
          ],
          { steps: 2, middle: s * 0.135 },
        );
    },
  },
  nameLamp: {
    torso(f, { motion }) {
      const at = onTorso(-0.122, 0.255, 0.024);
      const g = f.at(at, [0, 0, -0.72]);
      g.box(0xf0a83a, [0, 0, 0], [0.13, 0.02, 0.058], 0.005);
      motion.lamps(f, 'breathe', 1, lamps => {
        const face = lamps.at(at, [0, 0, -0.72]);
        face.box('warm', [0, -0.011, 0], [0.112, 0.008, 0.04], 0.002);
      });
      for (let i = 0; i < 2; i++)
        g.box('ink', [0, -0.0165, 0.007 - i * 0.015], [i ? 0.055 : 0.085, 0.002, 0.006], 0);
    },
  },
  hiVis: {
    torso(f) {
      const tape = 0xe9e4d8;
      drape(
        f,
        'orange',
        onTorso,
        [
          [0.03, 0.5, 0.007],
          [0.095, 0.5, 0.007],
        ],
        { steps: 16 },
      );
      drape(
        f,
        tape,
        onTorso,
        [
          [0.046, 0.5, 0.012],
          [0.079, 0.5, 0.012],
        ],
        { steps: 16 },
      );
      for (const s of [-1, 1]) {
        ribbon(f, 'orange', onTorso, [s * 0.105, 0.09], [s * 0.115, 0.4], 0, { lift: 0.007 });
        for (const [half, lift, color] of [
          [0.034, 0.008, 'orange'],
          [0.017, 0.013, tape],
        ])
          drape(
            f,
            color,
            onTorso,
            [
              [0.08, half, lift],
              [0.24, half, lift],
              [0.395, half * 1.2, lift],
            ],
            { steps: 2, middle: s * 0.13 },
          );
      }
      drape(
        f,
        'ink',
        onTorso,
        [
          [-0.02, 0.005, 0.013],
          [0.16, 0.005, 0.013],
          [0.38, 0.006, 0.013],
        ],
        { steps: 1 },
      );
    },
    thigh(f) {
      f.loft(
        'orange',
        [
          [0, 0, -0.19, 0.104, 0.112],
          [0, 0, -0.13, 0.109, 0.117],
        ],
        16,
        2.3,
      );
    },
  },
  // One for the chest and a larger one for whoever is behind.
  clipboard: {
    torso(f) {
      list(f.at([0, 0.272, 0.165], [0, 0, PI]), 0.2, 0.27);
      list(f.at(onTorso(0, 0.215, 0.026), [-0.04, 0, 0]), 0.082, 0.112);
    },
  },
  badgeLamp: {
    torso(f, { motion }) {
      const at = onTorso(-0.02, 0.33, 0.02);
      f.box('dark', onTorso(0, 0.325, 0.02), [0.092, 0.018, 0.034], 0.005);
      motion.lamps(f, 'badge', 3, (g, i) =>
        g.box(
          ['redlamp', 'towerlit', 'screen'][i],
          [(i - 1) * 0.027, at[1] - 0.011, 0.325],
          [0.018, 0.008, 0.018],
          0.003,
        ),
      );
    },
    head(f, { motion }) {
      f.box('dark', [0, -0.222, 0.35], [0.1, 0.03, 0.062], 0.008, [-0.4, 0, 0]);
      motion.lamps(f, 'badge', 1, g =>
        g.at([0, -0.24, 0.355], [-0.4, 0, 0]).box('towerlit', [0, 0, 0], [0.076, 0.01, 0.04], 0.004),
      );
    },
  },
};

// A clipboard with three things checked and one that never will be.
function list(g, wide, tall) {
  const u = wide / 0.2;
  g.box('wood', [0, 0, 0], [wide, 0.014 * u + 0.004, tall], 0.004);
  g.box('paper', [0, -0.009 * u - 0.002, -tall * 0.04], [wide * 0.84, 0.004, tall * 0.82], 0);
  g.box('steel', [0, -0.013 * u - 0.002, tall * 0.44], [wide * 0.42, 0.014, tall * 0.11], 0.002);
  for (let i = 0; i < 4; i++) {
    const z = tall * (0.24 - i * 0.17);
    const y = -0.0125 * u - 0.003;
    g.box(i < 3 ? 0x3f9f4f : 'rust', [-wide * 0.28, y, z], [wide * 0.13, 0.003, tall * 0.09], 0);
    g.box('ink', [wide * 0.09, y, z], [wide * (i % 2 ? 0.4 : 0.48), 0.003, tall * 0.035], 0);
  }
}
