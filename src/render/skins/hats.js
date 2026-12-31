// Everything a skin puts on the helmet, in the helmet's own axes: the visor looks along
// -Y and the crown is 0.39 m up. Nothing may reach past 0.68 m, where the name tag starts.
import { brim, drape, onHelmet, plate, rope, sheet, spots } from './shapes.js';

const TAU = 2 * Math.PI;
const { PI, abs, cos, max, sin } = Math;
const STEEL = 'steel';

// The conveyor of the belt planet: its inside radius, and where it hangs.
const BELT_IN = 0.243;
const BELT = [
  [0, 0.004, 0.185],
  [-0.5, 0, 0],
];

// A band around the helmet above the visor.
const strap = (f, color, z = 0.3, tall = 0.036, lift = 0.012) =>
  drape(
    f,
    color,
    onHelmet,
    [
      [z - tall / 2, 0.5, lift],
      [z + tall / 2, 0.5, lift],
    ],
    { steps: 14 },
  );

export const HATS = {
  // A working hopper. The dust in it is a sample.
  hopperHat: {
    head(f) {
      const g = f.at([0, 0.02, 0]);
      g.loft(
        'dark',
        [
          [0, 0, 0.33, 0.165, 0.165],
          [0, 0, 0.375, 0.125, 0.125],
        ],
        8,
      );
      g.loft(
        0xb3a899,
        [
          [0, 0, 0.36, 0.1, 0.1],
          [0, 0, 0.41, 0.1, 0.1],
          [0, 0, 0.54, 0.255, 0.255],
          [0, 0, 0.555, 0.255, 0.255],
        ],
        4,
      );
      g.blob('dust', [0, 0, 0.55], [0.15, 0.15, 0.055], 4, 0.2, 2);
      const side = 0.18;
      for (let i = 0; i < 4; i++) {
        const wall = g.at([0, 0, 0.575], (TAU * i) / 4);
        for (let k = 0; k < 5; k++)
          wall.box(k % 2 ? 'ink' : 'yellow', [(k - 2) * 0.076, -side, 0], [0.077, 0.022, 0.055], 0);
      }
    },
  },
  earCups: {
    head(f, { color }) {
      for (const s of [-1, 1]) {
        f.tube('dark', [s * 0.2, 0.01, 0.17], [s * 0.245, 0.01, 0.17], 0.088, 0.088, 10);
        f.tube(color, [s * 0.24, 0.01, 0.17], [s * 0.285, 0.01, 0.17], 0.09, 0.066, 10, 0.012);
      }
    },
  },
  sweatband: {
    head(f, { color, line }) {
      strap(f, color, 0.305, 0.062, 0.009);
      strap(f, line, 0.305, 0.018, 0.012);
    },
  },
  // Flipped up, so that people can see how calm the visor is.
  weldMask: {
    head(f) {
      strap(f, 'dark', 0.285, 0.04);
      for (const s of [-1, 1]) {
        f.tube(STEEL, [s * 0.2, 0.0, 0.265], [s * 0.225, 0.0, 0.265], 0.035, 0.03, 8);
        f.tube('dark', [s * 0.205, 0, 0.27], [s * 0.15, -0.17, 0.4], 0.016, 0.016, 5);
      }
      const g = f.at([0, -0.2, 0.43], [-0.95, 0, 0]);
      g.box(0x54504e, [0, 0, 0.02], [0.3, 0.035, 0.27], 0.02, [0, 0, 0], [0.8, 1]);
      g.box('rust', [0, -0.018, 0.045], [0.21, 0.02, 0.1], 0.008);
      g.box('dark', [0, -0.028, 0.045], [0.17, 0.012, 0.065], 0.004);
      g.box('flame', [0, -0.034, 0.045], [0.14, 0.006, 0.02], 0);
    },
  },
  minerLamp: {
    head(f) {
      strap(f, 'dark', 0.3, 0.04);
      const g = f.at([0, -0.19, 0.315], [-0.12, 0, 0]);
      g.box('rust', [0, 0, 0], [0.12, 0.05, 0.1], 0.016);
      g.tube(STEEL, [0, -0.01, 0], [0, -0.065, 0], 0.045, 0.056, 9);
      g.tube('warm', [0, -0.06, 0], [0, -0.07, 0], 0.046, 0.046, 9);
      f.box('rust', [0, 0.2, 0.3], [0.1, 0.05, 0.07], 0.014);
    },
  },
  // A scholar's cap. The board is a slice of basalt column.
  hexCap: {
    head(f, { color, tassel }) {
      f.loft(
        color,
        [
          [0, 0.01, 0.27, 0.2, 0.208],
          [0, 0.01, 0.34, 0.165, 0.175],
          [0, 0.01, 0.42, 0.13, 0.13],
        ],
        12,
      );
      strap(f, tassel, 0.285, 0.024, 0.024);
      const g = f.at([0, 0.02, 0.425], [0.1, 0, 0]);
      g.loft(
        color,
        [
          [0, 0, 0, 0.29, 0.29],
          [0, 0, 0.026, 0.29, 0.29],
        ],
        6,
      );
      g.loft(
        0x574c49,
        [
          [0, 0, 0.0262, 0.262, 0.262],
          [0, 0, 0.0285, 0.262, 0.262],
        ],
        6,
      );
      g.tube(tassel, [0, 0, 0.02], [0, 0, 0.045], 0.022, 0.022, 6);
      rope(
        g,
        tassel,
        [
          [0, 0, 0.04],
          [0.14, -0.06, 0.038],
          [0.255, -0.115, 0.034],
          [0.262, -0.12, -0.07],
        ],
        0.0075,
        5,
      );
      g.tube(tassel, [0.262, -0.12, -0.05], [0.262, -0.12, -0.15], 0.015, 0.03, 7);
    },
  },
  spectacles: {
    head(f) {
      for (const s of [-1, 1]) {
        const g = f.at([s * 0.072, -0.238, 0.175], [0, 0, s * 0.3]);
        g.ring(0xf0a83a, [0, 0, 0], 0.05, 0.011, 0.014, 12);
        rope(
          f,
          0xf0a83a,
          [
            [s * 0.128, -0.224, 0.18],
            [s * 0.205, -0.07, 0.185],
          ],
          0.007,
          4,
        );
      }
      f.box(0xf0a83a, [0, -0.256, 0.185], [0.035, 0.012, 0.012], 0);
    },
  },
  // The sock nobody claimed, worn where it can be seen.
  sockHat: {
    head(f, { color, other, toe }) {
      f.loft(
        toe,
        [
          [0, 0, 0.262, 0.203, 0.212],
          [0, 0, 0.275, 0.213, 0.222],
          [0, 0, 0.315, 0.2, 0.21],
          [0, 0, 0.33, 0.185, 0.195],
        ],
        12,
      );
      const path = [
        [0, 0, 0.325, 0.176],
        [0.005, 0, 0.385, 0.14],
        [0.035, 0, 0.445, 0.112],
        [0.095, -0.005, 0.5, 0.096],
        [0.17, -0.01, 0.515, 0.088],
        [0.24, -0.02, 0.475, 0.082],
        [0.28, -0.03, 0.4, 0.074],
      ];
      for (let i = 0; i + 1 < path.length; i++) {
        const [a, b] = [path[i], path[i + 1]];
        f.tube(i % 2 ? other : color, a.slice(0, 3), b.slice(0, 3), a[3], b[3], 10);
        if (i) f.blob(i % 2 ? other : color, a.slice(0, 3), a[3] * 0.985, 0, 0, 2);
      }
      f.blob(toe, [0.285, -0.032, 0.385], [0.076, 0.076, 0.07], 0, 0, 2);
      // The heel, which is not where a heel should be.
      f.blob(toe, [0.105, 0, 0.545], [0.07, 0.075, 0.06], 0, 0, 2);
    },
  },
  noseCone: {
    head(f) {
      f.loft(
        'cream',
        [
          [0, 0, 0.3, 0.182, 0.192],
          [0, 0, 0.325, 0.176, 0.186],
        ],
        12,
      );
      f.loft(
        'rust',
        [
          [0, 0, 0.325, 0.165, 0.175],
          [0, 0, 0.4, 0.128, 0.134],
          [0, 0, 0.49, 0.072, 0.074],
          [0, 0, 0.56, 0.016, 0.016],
        ],
        12,
      );
      f.tube(STEEL, [0, 0, 0.55], [0, 0, 0.61], 0.007, 0.004, 5);
      f.blob('redlamp', [0, 0, 0.615], 0.013, 0, 0, 1);
    },
  },
  // One of the hundred, on its break.
  crumbPassenger: {
    head(f) {
      const g = f.at([0, 0.005, 0.368], [-0.05, 0, 0.35]);
      g.loft(
        'dark',
        [
          [0, 0, 0, 0.13, 0.13],
          [0, 0, 0.03, 0.14, 0.14],
        ],
        12,
      );
      g.loft(
        'blue',
        [
          [0, 0, 0.026, 0.152, 0.152],
          [0, 0, 0.062, 0.15, 0.15],
        ],
        8,
      );
      g.loft(
        'white',
        [
          [0, 0, 0.06, 0.138, 0.138],
          [0, 0, 0.1, 0.12, 0.12],
          [0, 0, 0.12, 0.09, 0.09],
        ],
        12,
      );
      g.box('dark', [0, -0.108, 0.098], [0.14, 0.055, 0.05], 0.012, [-0.3, 0, 0]);
      for (const s of [-1, 1])
        g.box('eye', [s * 0.032, -0.135, 0.103], [0.026, 0.012, 0.024], 0.003, [-0.3, 0, 0]);
      g.tube('orange', [0, 0.01, 0.115], [0, 0.01, 0.142], 0.052, 0.042, 9);
      g.tube(STEEL, [-0.075, 0.05, 0.1], [-0.075, 0.05, 0.21], 0.005, 0.004, 4);
      g.box('yellow', [-0.075, 0.072, 0.193], [0.006, 0.042, 0.028], 0);
      // Brushes, still turning over in its mind.
      for (const s of [-1, 1])
        g.tube('straw', [s * 0.11, -0.085, 0.0], [s * 0.11, -0.085, 0.03], 0.05, 0.03, 8);
    },
  },
  sleepMask: {
    head(f) {
      strap(f, 0x8d7bd0, 0.3, 0.03, 0.012);
      const g = f.at([0, -0.188, 0.32], [-0.42, 0, 0]);
      for (const s of [-1, 1]) {
        const eye = g.at([s * 0.062, 0.012, 0], [0, 0, s * 0.32]);
        eye.tube(0xa393e6, [0, 0.02, 0], [0, -0.024, 0], 0.062, 0.05, 10);
        // Shut, and staying that way.
        for (let i = 0; i < 4; i++) {
          const t = (i - 1.5) / 1.5;
          eye.box('ink', [t * 0.026, -0.0255, -0.006 - (1 - t * t) * 0.01], [0.02, 0.005, 0.006], 0, [
            0,
            -t * 0.6,
            0,
          ]);
          eye.box('ink', [t * 0.03, -0.0255, -0.024 - (1 - t * t) * 0.007], [0.004, 0.005, 0.014], 0, [
            0,
            -t * 0.5,
            0,
          ]);
        }
      }
      g.box(0xa393e6, [0, -0.002, 0.004], [0.06, 0.03, 0.045], 0.008);
    },
  },
  // A small greenhouse for a plant with ambitions.
  cloche: {
    head(f) {
      f.loft(
        'cream',
        [
          [0, 0, 0.345, 0.15, 0.158],
          [0, 0, 0.385, 0.15, 0.158],
        ],
        12,
      );
      f.loft(
        'wood',
        [
          [0, 0, 0.38, 0.13, 0.136],
          [0, 0, 0.39, 0.13, 0.136],
        ],
        12,
      );
      const [r, tall] = [0.136, 0.2];
      for (let i = 0; i < 3; i++) {
        const a = (PI * i) / 3 + 0.26;
        rope(
          f,
          'cream',
          spots(9, t => [cos(a) * cos(PI * t) * r, sin(a) * cos(PI * t) * r, 0.385 + sin(PI * t) * tall]),
          0.0075,
          4,
        );
      }
      rope(
        f,
        'cream',
        spots(13, t => [cos(TAU * t) * r * 0.86, sin(TAU * t) * r * 0.86, 0.385 + tall * 0.5]),
        0.006,
        4,
      );
      f.blob('cream', [0, 0, 0.59], 0.018, 0, 0, 1);
      rope(
        f,
        0x4f8f3a,
        [
          [0, 0, 0.385],
          [0.008, -0.004, 0.45],
          [0, 0, 0.52],
        ],
        0.009,
        5,
      );
      for (const [a, z, long, up] of [
        [0.4, 0.43, 0.1, 0.5],
        [3.5, 0.45, 0.095, 0.6],
        [2, 0.475, 0.08, 0.7],
        [5.2, 0.49, 0.075, 0.8],
        [1, 0.52, 0.055, 1.2],
      ])
        leaf(f.at([0, 0, z], [0, 0, a]).at([0, 0, 0], [-up, 0, 0]), long, 0x62b84a);
    },
  },
  // Bristles from brow to nape. Medium firm.
  bristleCrest: {
    head(f, { jets }) {
      const n = 11;
      // Behind the helmet it stops above the bottles of a jet pack.
      const [from, to] = [-0.62, jets ? 1.7 : 1.95];
      for (let i = 0; i < n; i++) {
        const a = from + ((to - from) * i) / (n - 1);
        const g = f.at([0, 0, 0.18], [-a, 0, 0]);
        const long = 0.1 - abs(i - 4) * 0.005;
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
      }
    },
  },
  souwester: {
    head(f, { look }) {
      const color = look.cloth;
      const g = f.at([0, 0, 0.0], [-0.1, 0, 0]);
      g.loft(
        color,
        [
          [0, 0.01, 0.285, 0.212, 0.222],
          [0, 0.01, 0.355, 0.165, 0.175],
          [0, 0.015, 0.425, 0.09, 0.095],
          [0, 0.015, 0.44, 0.03, 0.03],
        ],
        10,
      );
      // Short over the eyes and long down the back, for all the rain.
      const back = turn => 0.5 - 0.5 * cos(TAU * turn);
      brim(g, color, {
        inner: 0.2,
        outer: turn => 0.285 + 0.09 * back(turn),
        z: 0.305,
        drop: turn => 0.03 + 0.12 * back(turn),
        steps: 16,
      });
      drape(
        g,
        look.trim,
        (turn, z, lift) => {
          const a = (turn - 0.25) * TAU;
          return [cos(a) * (0.212 + lift), 0.01 + sin(a) * (0.222 + lift), z];
        },
        [
          [0.292, 0.5, 0.004],
          [0.318, 0.5, -0.006],
        ],
        { steps: 14 },
      );
      g.tube(look.trim, [0, 0.015, 0.435], [0, 0.015, 0.455], 0.022, 0.016, 7);
      for (const s of [-1, 1])
        rope(
          f,
          look.trim,
          [
            [s * 0.215, -0.04, 0.29],
            [s * 0.216, -0.075, 0.15],
            [s * 0.15, -0.13, 0.015],
          ],
          0.009,
          4,
        );
    },
  },
  furHood: {
    head(f, { color, fur }) {
      // A shell behind the helmet that stops short of the visor.
      const rows = [
        [-0.02, 0.17, 0.1],
        [0.08, 0.232, 0.06],
        [0.2, 0.25, 0.04],
        [0.32, 0.215, 0.05],
        [0.4, 0.14, 0.07],
        [0.435, 0.03, 0.06],
      ];
      sheet(
        f,
        color,
        rows.map(([z, r, y]) =>
          Array.from({ length: 13 }, (_, i) => {
            const a = -0.95 + ((PI + 1.9) * i) / 12;
            return [cos(a) * r, sin(a) * r * 1.08 + y * 0.5, z];
          }),
        ),
      );
      f.loft(
        color,
        [
          [0, -0.02, 0.3, 0.196, 0.2],
          [0, -0.01, 0.385, 0.15, 0.16],
          [0, 0, 0.43, 0.06, 0.07],
        ],
        12,
      );
      const n = 15;
      for (let i = 0; i < n; i++) {
        const a = (TAU * i) / n;
        const size = 0.05 + 0.009 * ((i * 7) % 3);
        f.blob(
          i % 2 ? fur : 0xe2cba8,
          [cos(a) * 0.196, -0.185 + 0.045 * abs(cos(a)), 0.172 + sin(a) * 0.203],
          [size, size * 0.95, size],
          i,
          0.22,
          1,
        );
      }
    },
  },
  kerchief: {
    head(f, { color, dots }) {
      f.loft(
        color,
        [
          [0, 0.006, 0.255, 0.21, 0.22],
          [0, 0.006, 0.3, 0.194, 0.204],
          [0, 0.006, 0.376, 0.118, 0.128],
          [0, 0.006, 0.4, 0.05, 0.06],
        ],
        12,
      );
      for (let i = 0; i < 22; i++) {
        const turn = (i * 0.618) % 1;
        const z = 0.275 + 0.09 * ((i * 0.37) % 1);
        const [a, b] = [onHelmet(turn, z, 0.006), onHelmet(turn, z, 0.012)];
        f.tube(dots, a, [b[0], b[1], b[2] + 0.004], 0.013, 0.012, 6);
      }
      // The knot at the front, with two ears.
      f.blob(color, [0, -0.175, 0.355], [0.04, 0.034, 0.034], 0, 0, 2);
      for (const s of [-1, 1]) {
        const g = f.at([s * 0.02, -0.18, 0.37], [0.25, s * 0.62, 0]);
        g.box(color, [0, 0, 0.055], [0.05, 0.02, 0.11], 0.007, [0, 0, 0], [1.75, 1]);
        g.box(dots, [0.012, -0.0105, 0.075], [0.02, 0.003, 0.02], 0);
      }
    },
  },
  halo: {
    head(f) {
      const g = f.at([0, 0.03, 0.535], [0.16, 0.1, 0]);
      g.ring('warm', [0, 0, 0], 0.185, 0.032, 0.03, 18, 'z');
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
    },
  },
  // The thing nobody looked up at.
  moonlet: {
    head(f) {
      const g = f.at([0.2, -0.03, 0.548], [0.16, 0.1, -0.35]);
      g.box(STEEL, [0, 0, 0], [0.05, 0.05, 0.055], 0.008);
      for (const s of [-1, 1]) {
        g.box(STEEL, [s * 0.036, 0, 0], [0.03, 0.01, 0.01], 0);
        g.box('blue', [s * 0.082, 0, 0], [0.066, 0.008, 0.05], 0.002, [0.35, 0, 0]);
      }
      g.blob('redlamp', [0, -0.012, 0.04], 0.015, 0, 0, 1);
      g.tube('white', [0, -0.025, 0], [0, -0.045, 0], 0.012, 0.026, 8);
    },
  },
  fireHelmet: {
    head(f, { look }) {
      const back = turn => 0.5 - 0.5 * cos(TAU * turn);
      f.loft(
        0xb8262a,
        [
          [0, 0.005, 0.27, 0.215, 0.225],
          [0, 0.005, 0.33, 0.192, 0.202],
          [0, 0.005, 0.41, 0.12, 0.13],
          [0, 0.005, 0.44, 0.04, 0.05],
        ],
        12,
      );
      brim(f, 0xb8262a, {
        inner: 0.2,
        outer: turn => 0.272 + 0.085 * back(turn),
        z: 0.29,
        drop: turn => 0.02 + 0.055 * back(turn),
        steps: 16,
      });
      for (let i = 0; i < 4; i++) {
        const a = (PI * i) / 4;
        rope(
          f,
          look.trim,
          spots(7, t => {
            const c = PI * (t * 0.84 + 0.08);
            return [cos(a) * cos(c) * 0.2, 0.005 + sin(a) * cos(c) * 0.21, 0.292 + sin(c) ** 0.8 * 0.152];
          }),
          0.01,
          4,
        );
      }
      const g = f.at([0, -0.232, 0.375], [-0.28, 0, 0]);
      plate(
        g,
        look.trim,
        [
          [-0.062, 0.07],
          [-0.066, -0.02],
          [0, -0.075],
          [0.066, -0.02],
          [0.062, 0.07],
        ],
        0.018,
      );
      plate(
        g.at([0, -0.011, 0]),
        'white',
        [
          [-0.044, 0.053],
          [-0.047, -0.014],
          [0, -0.052],
          [0.047, -0.014],
          [0.044, 0.053],
        ],
        0.008,
      );
      // One drop, in dust.
      g.blob('rust', [0, -0.018, -0.006], [0.018, 0.006, 0.02], 0, 0, 1);
      g.tube('rust', [0, -0.018, 0.0], [0, -0.018, 0.036], 0.015, 0.002, 5);
    },
  },
  eyeshade: {
    head(f, { color }) {
      strap(f, 0x6b4128, 0.29, 0.034);
      brim(f, color, {
        inner: turn => 0.185 + 0.012 * cos(TAU * turn),
        outer: turn => 0.2 + 0.155 * max(0, cos(TAU * turn * 0.98)) ** 0.6,
        z: 0.29,
        drop: turn => 0.055 * max(0, cos(TAU * turn)),
        from: -0.235,
        to: 0.235,
        steps: 12,
        thick: 0.008,
      });
    },
  },
  pencils: {
    head(f) {
      for (const [s, turn] of [
        [-1, 0.12],
        [1, 0.2],
      ]) {
        const g = f.at([s * 0.232, 0.01, 0.255], [1.35 + turn, 0, s * -0.08]);
        g.tube('yellow', [0, 0, -0.1], [0, 0, 0.085], 0.0115, 0.0115, 6);
        g.tube('skin', [0, 0, 0.085], [0, 0, 0.115], 0.0115, 0.002, 6);
        g.tube('rust', [0, 0, -0.118], [0, 0, -0.1], 0.0118, 0.0118, 6);
      }
    },
  },
  // One hat in three sizes, for three sizes of planet.
  wardenHat: {
    head(f, { size, look }) {
      const [reach, tall, band] = [
        [0.255, 0.11, 0x5d3f2b],
        [0.315, 0.145, 0xc9532a],
        [0.385, 0.165, look.trim],
      ][size];
      const felt = [0x9b7648, 0x7d5a38, 0x5d3f2b][size];
      const g = f.at([0, 0.005, 0.305], [-0.05, 0, 0]);
      const width = [0.178, 0.19, 0.2][size];
      brim(g, felt, {
        inner: 0.15,
        outer: reach,
        z: 0.018,
        drop: turn => 0.018 * cos(2 * TAU * turn),
        steps: 18,
        thick: 0.016,
      });
      g.loft(
        felt,
        [
          [0, 0, 0, width, width * 1.04],
          [0, 0, tall * 0.62, width * 0.88, width * 0.92],
          [0, 0, tall, width * 0.55, width * 0.6],
          [0, 0, tall * 1.06, width * 0.18, width * 0.2],
        ],
        12,
      );
      g.loft(
        band,
        [
          [0, 0, 0.012, width * 1.02, width * 1.06],
          [0, 0, 0.012 + 0.03 + size * 0.004, width * 0.985, width * 1.025],
        ],
        12,
      );
      if (size) {
        const p = g.at([0, -width * 1.07, 0.05]);
        p.tube(look.trim, [0, 0.01, 0], [0, -0.012, 0], 0.03 + size * 0.004, 0.026 + size * 0.004, 8);
        p.blob('rust', [0, -0.014, 0], [0.017, 0.012, 0.017], 0, 0, 1);
      }
      // Gold leaves all round the brim. It took a committee.
      if (size === 2)
        for (let i = 0; i < 18; i++) {
          const a = (TAU * (i + 0.5)) / 18;
          g.box(
            look.trim,
            [cos(a) * (reach - 0.03), sin(a) * (reach - 0.03), 0.018 - 0.0155 * cos(2 * a + PI)],
            [0.022, 0.07, 0.012],
            0.003,
            [0, 0, a + (i % 2 ? 0.5 : -0.5)],
          );
        }
    },
  },
  // It goes round once in eight seconds. Mars takes longer and complains less.
  hatPlanet: {
    head(f, { motion, look }) {
      const at = [0, 0.005, 0.57];
      f.tube(look.trim, [0, 0.005, 0.47], [0, 0.005, 0.52], 0.03, 0.02, 7);
      const g = motion.spin(f, at, [0.3, 0, 0], 0.12);
      g.blob('rust', [0, 0, 0], 0.062, 3, 0.03, 2, way =>
        way.z > 0.044 ? 0xfdf4e6 : way.x * way.y > 0.0006 ? 0x8c4430 : 0xc4683c,
      );
      g.ring(look.trim, [0, 0, 0], 0.088, 0.012, 0.01, 16, 'z');
      g.blob('warm', [0.095, 0, 0], 0.017, 0, 0, 1);
      motion.lamps(f, 'run', 9, (lamps, i) => {
        const a = (TAU * i) / 9;
        lamps.blob(
          'warm',
          [cos(a) * 0.372, 0.005 + sin(a) * 0.372, 0.317 - sin(a) * 0.02 - 0.018 * cos(2 * a + PI)],
          [0.014, 0.014, 0.01],
          0,
          0,
          1,
        );
      });
    },
  },
  iceCap: {
    head(f) {
      f.loft(
        'ice',
        [
          [0, 0, 0.345, 0.146, 0.156],
          [0, 0, 0.375, 0.106, 0.116],
          [0, 0, 0.402, 0.045, 0.055],
        ],
        9,
      );
      // Two craters and a small volcano.
      for (const [turn, z, r] of [
        [0.32, 0.2, 0.03],
        [0.62, 0.24, 0.036],
        [0.44, 0.12, 0.026],
      ]) {
        const [a, b] = [onHelmet(turn, z, -0.004), onHelmet(turn, z, 0.012)];
        f.tube(0x7a3a28, a, b, r * 1.2, r, 8);
        f.tube(0x5a2a20, a, onHelmet(turn, z, 0.014), r * 0.7, r * 0.66, 8);
      }
    },
  },
  // A conveyor round the equator, tilted so that it clears the visor.
  planetBelt: {
    head(f, { motion }) {
      const g = f.at(...BELT);
      g.ring('dark', [0, 0, 0], BELT_IN, 0.062, 0.022, 20, 'z');
      for (const z of [-1, 1])
        g.ring('steel', [0, 0, 0.012], z < 0 ? BELT_IN - 0.006 : BELT_IN + 0.056, 0.012, 0.03, 20, 'z');
      const cargo = motion.spin(f, ...BELT, 0.05);
      const goods = ['rust', 0xf0b52f, 0x2fb3b0, 'cream', 'rust', 0xe97c39, 0x8fd0ff];
      goods.forEach((color, i) => {
        const a = (TAU * i) / goods.length;
        cargo.box(
          color,
          [cos(a) * (BELT_IN + 0.031), sin(a) * (BELT_IN + 0.031), 0.034],
          [0.042, 0.052, 0.042],
          0.008,
          [0, 0, a],
        );
      });
    },
  },
  beltLights: {
    head(f, { motion }) {
      motion.lamps(f, 'run', 14, (lamps, i) => {
        const a = (TAU * i) / 14;
        lamps
          .at(...BELT)
          .box(
            i % 2 ? 'lamp' : 'flame',
            [cos(a) * (BELT_IN + 0.071), sin(a) * (BELT_IN + 0.071), 0.004],
            [0.012, 0.05, 0.02],
            0.003,
            [0, 0, a],
          );
      });
    },
  },
  // Management hair. It has been arranged with care.
  combOver: {
    head(f) {
      const hair = 0x6b5344;
      for (const s of [-1, 1])
        drape(
          f,
          hair,
          onHelmet,
          [
            [0.13, 0.1, 0.014],
            [0.2, 0.125, 0.03],
            [0.27, 0.115, 0.018],
          ],
          { steps: 6, middle: s * 0.36 },
        );
      drape(
        f,
        hair,
        onHelmet,
        [
          [0.11, 0.16, 0.012],
          [0.2, 0.18, 0.03],
          [0.265, 0.17, 0.016],
        ],
        { steps: 8, middle: 0.5 },
      );
      for (let i = 0; i < 6; i++) {
        const y = -0.1 + i * 0.038;
        rope(
          f,
          i % 2 ? hair : 0x7d6250,
          spots(8, t => {
            const c = PI * (0.12 + 0.72 * t);
            return [cos(c) * 0.2, y + 0.025 * sin(c * 2), 0.18 + sin(c) * (0.222 - abs(y) * 0.32)];
          }),
          0.0135,
          4,
        );
      }
    },
  },
  hardHat: {
    head(f) {
      const shell = 0xf6f1e8;
      f.loft(
        shell,
        [
          [0, 0.005, 0.27, 0.218, 0.228],
          [0, 0.005, 0.35, 0.178, 0.188],
          [0, 0.005, 0.415, 0.11, 0.12],
          [0, 0.005, 0.435, 0.04, 0.05],
        ],
        12,
      );
      brim(f, shell, {
        inner: 0.2,
        outer: turn => 0.238 + 0.085 * max(0, cos(TAU * turn)),
        z: 0.288,
        drop: turn => 0.016 * max(0, cos(TAU * turn)),
        steps: 16,
      });
      for (const x of [-0.05, 0, 0.05])
        rope(
          f,
          x ? shell : 'orange',
          spots(8, t => {
            const c = PI * (0.1 + 0.8 * t);
            return [x, 0.005 - cos(c) * 0.205, 0.285 + sin(c) * (0.158 - abs(x) * 0.25)];
          }),
          0.014,
          4,
        );
      strap(f, 'orange', 0.284, 0.022, 0.034);
    },
  },
};

// A pointed leaf that grows along -Y.
export function leaf(f, long, color) {
  const wide = long * 0.28;
  f.mesh(
    color,
    [
      [0, 0, 0],
      [-wide, -long * 0.45, 0.012],
      [0, -long, 0],
      [wide, -long * 0.45, 0.012],
      [0, -long * 0.45, -0.004],
    ],
    [
      [0, 1, 4],
      [1, 2, 4],
      [2, 3, 4],
      [3, 0, 4],
    ],
    { both: true },
  );
}
