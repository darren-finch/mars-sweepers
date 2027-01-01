// Every vehicle, after the side views in plan/style-refs/plan-25/vehicles. They face -Z,
// stand on y = 0 and keep the brush sizes and places the simulation sweeps with.
// `spin` holds the turning brushes: a disc turns flat, and `roll` marks a drum. A drum
// with `rolls` is also a wheel of that radius. `wheels` and `tracks` turn as it drives.
import * as T from 'three';
import { BLUE, box, cyl, DARK, GLOW, mk, RUST, sph, STEEL, tor, WHITE, YEL } from './models.js';

const { PI, cos, sin } = Math;
const TYRE = 0x4a4448;
const GLASS = 0x18303f;
const STRAW = 0xc9a468;
const AMBER = { emissive: 0xffa02e, emissiveIntensity: 1.7 };
const WARM = { emissive: 0xfff0d2, emissiveIntensity: 1.8 };
const TAIL = { emissive: 0xff3a1c, emissiveIntensity: 1.6 };
const GREEN = { emissive: 0x5effac, emissiveIntensity: 1.1 };

// A plate cut from a side view: corners are [z, y], and it is `width` metres wide.
export function cut(g, color, corners, width, x = 0, bevel = 0.05, options) {
  const shape = new T.Shape(corners.map(([z, y]) => new T.Vector2(z, y)));
  const edge = Math.min(bevel, width * 0.3);
  const geometry = new T.ExtrudeGeometry(shape, {
    depth: width - 2 * edge,
    bevelEnabled: edge > 0.004,
    bevelThickness: edge,
    bevelSize: edge,
    bevelOffset: -edge,
    bevelSegments: 1,
  });
  geometry.translate(0, 0, edge - width / 2).rotateY(-PI / 2);
  return mk(g, geometry, color, x, 0, 0, options);
}

const pair = make => [-1, 1].forEach(make);
const flat = mesh => ((mesh.rotation.x = PI / 2), mesh);
const across = mesh => ((mesh.rotation.z = PI / 2), mesh);

// A group at the axle, so a wheel can turn on its own.
function axle(g, r, x, y, z) {
  const hub = new T.Group();
  hub.position.set(x, y, z);
  hub.r = r;
  g.add(hub);
  g.wheels.push(hub);
  return hub;
}

function wheel(body, r, w, x, z, cap = STEEL) {
  const s = Math.sign(x);
  const g = axle(body, r, x, r, z);
  across(mk(g, cyl(r * 0.95, r * 0.95, w * 0.94), DARK, 0, 0, 0));
  const lugs = r > 0.8 ? 14 : 11;
  for (let i = 0; i < lugs * 2; i++) {
    const a = (i * PI) / lugs;
    const lug = mk(g, new T.BoxGeometry(w * 0.52, r * 0.1, r * 0.2), DARK, (i % 2 ? 1 : -1) * w * 0.24);
    lug.position.y = cos(a) * r * 0.95;
    lug.position.z = sin(a) * r * 0.95;
    lug.rotation.x = a;
  }
  across(mk(g, cyl(r * 0.7, r * 0.7, w + 0.02), TYRE, 0, 0, 0));
  across(mk(g, cyl(r * 0.48, r * 0.48, w + 0.07), STEEL, 0, 0, 0));
  across(mk(g, cyl(r * 0.2, r * 0.24, 0.12), cap, s * (w / 2 + 0.05), 0, 0));
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * PI) / 5;
    const bolt = [s * (w / 2 + 0.045), cos(a) * r * 0.36, sin(a) * r * 0.36];
    across(mk(g, cyl(r * 0.05, r * 0.05, 0.04, 6), DARK, ...bolt));
  }
}

// The steel shoes of a track, which run around a loop of [z, y] corners. The loop starts
// along the ground from front to back.
const shoe = new T.Object3D();
function track(g, corners, x, width) {
  const ends = corners.map((from, i) => {
    const to = corners[(i + 1) % corners.length];
    return { from, to, length: Math.hypot(to[0] - from[0], to[1] - from[1]) };
  });
  const around = ends.reduce((sum, { length }) => sum + length, 0);
  const count = Math.round(around / 0.8);
  const material = mk(g, box(1, 1, 1), STEEL);
  const shoes = new T.InstancedMesh(box(width, 0.13, 0.5), material.material, count);
  material.removeFromParent();
  shoes.castShadow = shoes.receiveShadow = true;
  // The box around it is measured once, from the first shoes, and the loop never leaves it.
  const at = metres => {
    let left = ((metres % around) + around) % around;
    for (const { from, to, length } of ends) {
      if (left <= length) return from.map((v, i) => v + ((to[i] - v) * left) / length);
      left -= length;
    }
    return corners[0];
  };
  shoes.x = x;
  shoes.run = metres => {
    for (let i = 0; i < count; i++) {
      const s = metres + (i * around) / count;
      const [a, b] = [at(s - 0.25), at(s + 0.25)];
      shoe.position.set(x, (a[1] + b[1]) / 2, (a[0] + b[0]) / 2);
      shoe.rotation.x = Math.atan2(a[1] - b[1], b[0] - a[0]);
      shoe.updateMatrix();
      shoes.setMatrixAt(i, shoe.matrix);
    }
    shoes.instanceMatrix.needsUpdate = true;
  };
  shoes.run(0);
  g.tracks.push(shoes);
}

function lamp(g, r, x, y, z, light = WARM) {
  flat(mk(g, cyl(r * 1.25, r * 1.35, 0.1), DARK, x, y, z));
  flat(mk(g, cyl(r, r, 0.05), 0xffffff, x, y, z - 0.055, light));
}
const beacon = (g, x, y, z, size = 1) => {
  mk(g, cyl(0.13 * size, 0.15 * size, 0.07 * size), DARK, x, y, z);
  mk(g, cyl(0.09 * size, 0.11 * size, 0.18 * size), YEL, x, y + 0.12 * size, z, AMBER);
};
const vents = (g, n, w, x, y, z, turn = 0) => {
  for (let i = 0; i < n; i++) mk(g, box(w, 0.035, 0.03), DARK, x, y + i * 0.08, z).rotation.y = turn;
};

function disc(g, sp, r, x, z, color = YEL) {
  const b = mk(g, cyl(r * 0.88, r, 0.14), color, x, 0.2, z);
  mk(b, cyl(r * 0.3, r * 0.42, 0.13), DARK, 0, 0.11);
  mk(b, cyl(r * 0.14, r * 0.14, 0.08), STEEL, 0, 0.2);
  const n = Math.round(12 + r * 6);
  for (let k = 0; k < n; k++) {
    const a = (k * 2 * PI) / n;
    const tuft = mk(
      b,
      new T.BoxGeometry(r * 0.2, 0.15, 0.09),
      k % 2 ? STRAW : DARK,
      cos(a) * r * 0.96,
      -0.1,
      sin(a) * r * 0.96,
    );
    tuft.rotation.set(0, -a, 0.35, 'YXZ');
  }
  for (let k = 0; k < 4; k++) {
    const a = (k * PI) / 2 + 0.4;
    mk(b, box(0.05, 0.02, r * 0.4), WHITE, cos(a) * r * 0.62, 0.078, sin(a) * r * 0.62).rotation.y =
      PI / 2 - a;
  }
  sp.push(b);
  return b;
}

function drum(g, sp, r, width, y, z, color, bristle) {
  const d = across(mk(g, cyl(r, r, width), color, 0, y, z));
  d.roll = 1;
  for (const s of [-1, 1]) {
    mk(d, cyl(r * 0.72, r * 0.72, 0.05), DARK, 0, (s * width) / 2);
    mk(d, cyl(r * 0.3, r * 0.3, 0.12), STEEL, 0, (s * width) / 2);
  }
  bristle?.(d);
  sp.push(d);
  return d;
}
// Long rows of bristles around a drum.
const rows = (r, width, n, colors) => d => {
  for (let k = 0; k < n; k++) {
    const a = (k * 2 * PI) / n;
    const row = mk(
      d,
      new T.BoxGeometry(0.1, width * 0.98, 0.05),
      colors[k % colors.length],
      cos(a) * (r + 0.02),
      0,
      sin(a) * (r + 0.02),
    );
    row.rotation.y = -a;
  }
};

function seat(g, x, y, z) {
  cut(
    g,
    DARK,
    [
      [z - 0.42, y],
      [z - 0.46, y + 0.13],
      [z + 0.2, y + 0.11],
      [z + 0.24, y],
    ],
    0.62,
    x,
    0.04,
  );
  cut(
    g,
    DARK,
    [
      [z + 0.12, y + 0.08],
      [z + 0.2, y + 0.72],
      [z + 0.36, y + 0.72],
      [z + 0.3, y + 0.02],
    ],
    0.58,
    x,
    0.045,
  );
  cut(
    g,
    DARK,
    [
      [z + 0.2, y + 0.76],
      [z + 0.22, y + 0.98],
      [z + 0.34, y + 0.98],
      [z + 0.34, y + 0.76],
    ],
    0.36,
    x,
    0.04,
  );
  mk(g, box(0.36, 0.03, 0.36), TYRE, x, y + 0.13, z - 0.14);
}
// The middle of the wheel is kept for the driver, whose hands go on its rim.
function steering(g, y, z) {
  g.helm = [y + 0.44, z + 0.05];
  const post = mk(g, cyl(0.035, 0.045, 0.62), STEEL, 0, y + 0.18, z - 0.12);
  post.rotation.x = 0.6;
  const rim = mk(g, tor(0.19, 0.032), DARK, 0, y + 0.44, z + 0.05);
  rim.rotation.x = -0.96;
  mk(g, cyl(0.055, 0.055, 0.05), RUST, 0, y + 0.44, z + 0.05).rotation.x = 0.6;
}

// A closed cab with real windows, a sun visor, wipers and mirrors.
function cab(g, { w, h, d, y, z, color = WHITE, roof = RUST, lights = 2 }) {
  const lean = d * 0.16;
  const [front, back, top] = [z - d / 2, z + d / 2, y + h];
  cut(
    g,
    color,
    [
      [front, y],
      [front, y + h * 0.42],
      [front + lean, top],
      [back, top],
      [back, y],
    ],
    w,
    0,
    0.07,
  );
  const tilt = Math.atan2(lean, h * 0.58);
  const glass = mk(g, box(w * 0.82, h * 0.46, 0.05), GLASS, 0, y + h * 0.68, front + lean * 0.42);
  glass.rotation.x = tilt;
  const frame = (dx, dy, fw, fh) =>
    (mk(
      g,
      box(fw, fh, 0.07),
      DARK,
      dx,
      y + h * 0.68 + dy,
      front + lean * 0.42 + dy * Math.tan(tilt) - 0.005,
    ).rotation.x = tilt);
  frame(0, h * 0.25, w * 0.88, 0.05);
  frame(0, -h * 0.25, w * 0.88, 0.05);
  pair(s => frame(s * w * 0.42, 0, 0.05, h * 0.52));
  pair(s => {
    cut(
      g,
      GLASS,
      [
        [front + lean * 0.75 + 0.06, y + h * 0.46],
        [front + lean + 0.1, y + h * 0.88],
        [z + d * 0.22, y + h * 0.88],
        [z + d * 0.22, y + h * 0.46],
      ],
      0.05,
      s * (w / 2 + 0.005),
      0.01,
    );
    mk(g, box(0.06, 0.05, 0.16), DARK, s * (w / 2 + 0.02), y + h * 0.36, z + d * 0.1);
    mk(g, box(0.03, h * 0.8, 0.03), DARK, s * (w / 2 + 0.01), y + h * 0.46, z + d * 0.27);
    // Mirrors on stalks, and one wiper each.
    mk(g, box(0.22, 0.03, 0.03), DARK, s * (w / 2 + 0.13), y + h * 0.78, front + lean);
    mk(g, box(0.05, h * 0.2, 0.14), color, s * (w / 2 + 0.25), y + h * 0.7, front + lean);
    const wiper = mk(g, box(0.02, h * 0.3, 0.02), DARK, s * w * 0.2, y + h * 0.58, front + lean * 0.2);
    wiper.rotation.set(tilt, 0, s * 0.7);
  });
  cut(
    g,
    roof,
    [
      [front + lean * 0.3 - 0.12, top],
      [front + lean * 0.5 - 0.1, top + 0.13],
      [back + 0.05, top + 0.13],
      [back + 0.1, top],
    ],
    w + 0.2,
    0,
    0.04,
  );
  for (let i = 0; i < lights; i++) {
    const x = (i - (lights - 1) / 2) * ((w * 0.7) / Math.max(1, lights - 1));
    lamp(g, 0.09, x, top + 0.2, front + lean * 0.8);
  }
}

const ladder = (g, x, y0, y1, z, side) => {
  for (const dz of [-0.16, 0.16]) mk(g, box(0.04, y1 - y0, 0.04), STEEL, x, (y0 + y1) / 2, z + dz);
  for (let y = y0 + 0.12; y < y1; y += 0.24) mk(g, box(0.05, 0.035, 0.32), side ?? YEL, x, y, z);
};

const MODELS = {
  scuttle(g, sp) {
    cut(
      g,
      WHITE,
      [
        [-1.2, 0.76],
        [-1.2, 0.98],
        [-1.06, 1.12],
        [0.35, 1.12],
        [0.5, 1.2],
        [1.3, 1.2],
        [1.38, 1.1],
        [1.38, 0.76],
      ],
      1.7,
      0,
      0.07,
    );
    cut(
      g,
      RUST,
      [
        [-1.24, 0.58],
        [-1.24, 0.78],
        [1.4, 0.78],
        [1.4, 0.62],
        [1.3, 0.54],
        [-1.1, 0.54],
      ],
      1.74,
      0,
      0.05,
    );
    mk(g, box(1.1, 0.14, 2.2), DARK, 0, 0.5, 0.1);
    // Hazard bumper, grille and lamps.
    mk(g, box(1.5, 0.16, 0.14), DARK, 0, 0.66, -1.3);
    pair(s => mk(g, box(0.3, 0.17, 0.15), YEL, s * 0.45, 0.66, -1.305));
    vents(g, 3, 0.5, 0, 0.86, -1.21);
    pair(s => lamp(g, 0.115, s * 0.55, 0.97, -1.2));
    // The dust box, strapped down, with a hatch and a gauge.
    cut(
      g,
      RUST,
      [
        [0.42, 1.18],
        [0.42, 1.78],
        [0.54, 1.92],
        [1.26, 1.92],
        [1.36, 1.8],
        [1.36, 1.18],
      ],
      1.34,
      0,
      0.07,
    );
    pair(s =>
      cut(
        g,
        RUST,
        [
          [0.56, 1.28],
          [0.56, 1.72],
          [0.64, 1.8],
          [1.14, 1.8],
          [1.24, 1.7],
          [1.24, 1.28],
        ],
        0.05,
        s * 0.68,
        0.015,
      ),
    );
    for (const z of [0.62, 1.16]) mk(g, box(1.39, 0.8, 0.07), DARK, 0, 1.55, z);
    mk(g, cyl(0.24, 0.28, 0.09), STEEL, 0, 1.95, 0.89);
    mk(g, box(0.3, 0.05, 0.05), YEL, 0, 2.02, 0.89);
    mk(g, box(0.05, 0.34, 0.06), 0xffffff, 0.5, 1.5, 1.385, GREEN);
    pair(s => mk(g, box(0.16, 0.1, 0.04), RUST, s * 0.62, 0.95, 1.39, TAIL));
    beacon(g, -0.5, 1.95, 1.18, 0.9);
    mk(g, cyl(0.012, 0.012, 1.1, 6), STEEL, 0.58, 2.4, 1.2);
    mk(g, box(0.02, 0.14, 0.24), YEL, 0.58, 2.86, 1.33);
    seat(g, 0, 1.12, 0.04);
    steering(g, 1.18, -0.62);
    mk(g, box(0.62, 0.2, 0.16), DARK, 0, 1.18, -0.84);
    mk(g, box(0.3, 0.09, 0.02), 0xffffff, 0, 1.24, -0.75, GLOW).rotation.x = 0.35;
    pair(s => {
      wheel(g, 0.45, 0.3, s * 0.96, 0.95, RUST);
      wheel(g, 0.36, 0.26, s * 0.96, -0.75, RUST);
      // Mudguards, a step, and an arm out to each brush.
      cut(
        g,
        WHITE,
        [
          [0.42, 0.86],
          [0.58, 1.02],
          [1.32, 1.02],
          [1.48, 0.86],
          [1.4, 0.94],
          [0.5, 0.94],
        ],
        0.32,
        s * 0.98,
        0.02,
      );
      cut(
        g,
        WHITE,
        [
          [-1.16, 0.7],
          [-1.02, 0.84],
          [-0.48, 0.84],
          [-0.34, 0.7],
          [-0.44, 0.77],
          [-1.08, 0.77],
        ],
        0.28,
        s * 0.97,
        0.02,
      );
      mk(g, box(0.2, 0.06, 0.5), STEEL, s * 0.94, 0.5, 0.08);
      const x = s * 1.19;
      mk(g, box(0.13, 0.12, 1.05), STEEL, x * 0.93, 0.56, -1.4);
      mk(g, box(0.17, 0.17, 0.22), RUST, x * 0.9, 0.57, -0.98);
      mk(g, cyl(0.09, 0.09, 0.3), DARK, x, 0.42, -1.75);
      mk(g, cyl(0.035, 0.035, 0.6, 6), YEL, x * 0.82, 0.78, -1.3).rotation.x = PI / 2 - 0.25;
      disc(g, sp, 0.7, x, -1.75);
    });
  },

  dash(g, sp) {
    cut(
      g,
      RUST,
      [
        [-1.5, 0.62],
        [-1.42, 0.82],
        [-0.7, 0.98],
        [0.42, 0.94],
        [1.38, 0.96],
        [1.42, 0.62],
        [1.2, 0.52],
        [-1.2, 0.52],
      ],
      1.46,
      0,
      0.07,
    );
    pair(s =>
      cut(
        g,
        RUST,
        [
          [-0.44, 0.62],
          [-0.4, 0.86],
          [0.5, 0.84],
          [0.5, 0.62],
        ],
        0.05,
        s * 0.735,
        0.012,
      ),
    );
    mk(g, box(1.1, 0.12, 2.5), DARK, 0, 0.48, 0);
    // Engine box with a soft top, and a spare wheel on the back.
    cut(
      g,
      WHITE,
      [
        [0.4, 0.94],
        [0.4, 1.28],
        [0.5, 1.34],
        [1.3, 1.34],
        [1.36, 1.26],
        [1.36, 0.94],
      ],
      1.32,
      0,
      0.05,
    );
    cut(
      g,
      DARK,
      [
        [0.42, 1.34],
        [0.5, 1.62],
        [1.16, 1.62],
        [1.3, 1.52],
        [1.32, 1.34],
      ],
      1.16,
      0,
      0.06,
    );
    pair(s => vents(g, 3, 0.02, s * 0.665, 1.05, 0.9));
    flat(mk(g, cyl(0.34, 0.34, 0.2), DARK, 0, 1.0, 1.5));
    flat(mk(g, cyl(0.17, 0.17, 0.24), STEEL, 0, 1.0, 1.5));
    pair(s => mk(g, box(0.18, 0.09, 0.04), RUST, s * 0.52, 0.84, 1.44, TAIL));
    seat(g, 0, 0.96, 0.02);
    steering(g, 0.98, -0.62);
    // Roll cage with a light bar.
    pair(s => {
      const x = s * 0.66;
      cut(
        g,
        STEEL,
        [
          [-0.62, 0.94],
          [-0.5, 2.3],
          [-0.42, 2.3],
          [-0.54, 0.94],
        ],
        0.075,
        x,
        0.012,
      );
      cut(
        g,
        STEEL,
        [
          [0.4, 0.94],
          [0.34, 2.3],
          [0.42, 2.3],
          [0.48, 0.94],
        ],
        0.075,
        x,
        0.012,
      );
      const stay = mk(g, box(0.05, 0.05, 1.5), STEEL, x, 1.62, -0.06);
      stay.rotation.x = -0.92;
    });
    cut(
      g,
      WHITE,
      [
        [-0.66, 2.3],
        [-0.6, 2.4],
        [0.5, 2.4],
        [0.56, 2.3],
      ],
      1.5,
      0,
      0.03,
    );
    pair(s => mk(g, box(0.1, 0.03, 0.9), BLUE, s * 0.6, 2.415, -0.05));
    mk(g, box(1.2, 0.09, 0.1), DARK, 0, 2.46, -0.56);
    for (const x of [-0.45, -0.15, 0.15, 0.45]) lamp(g, 0.075, x, 2.47, -0.62);
    beacon(g, 0.5, 2.42, 0.36, 0.8);
    pair(s => lamp(g, 0.13, s * 0.46, 0.8, -1.46));
    mk(g, box(0.5, 0.12, 0.05), DARK, 0, 0.74, -1.48);
    pair(s => {
      for (const z of [1, -1]) {
        wheel(g, 0.5, 0.34, s * 0.95, z, WHITE);
        mk(g, box(0.34, 0.07, 0.09), STEEL, s * 0.72, 0.56, z);
        mk(g, cyl(0.05, 0.05, 0.46), YEL, s * 0.68, 0.8, z - 0.12).rotation.set(0.3, 0, s * 0.4);
      }
      mk(g, box(0.12, 0.12, 0.6), STEEL, s * 0.45, 0.46, -1.55);
    });
    cut(
      g,
      BLUE,
      [
        [-2.02, 0.42],
        [-1.94, 0.5],
        [-1.62, 0.5],
        [-1.58, 0.3],
        [-1.72, 0.24],
      ],
      1.96,
      0,
      0.03,
    );
    pair(s => mk(g, box(0.16, 0.05, 0.05), 0xffffff, s * 0.82, 0.45, -1.98, AMBER));
    drum(g, sp, 0.15, 1.9, 0.18, -1.95, YEL, rows(0.15, 1.9, 8, [STRAW, DARK]));
  },

  quad(g, sp) {
    cut(
      g,
      BLUE,
      [
        [-1.42, 0.86],
        [-1.42, 1.18],
        [-1.24, 1.32],
        [1.7, 1.32],
        [1.84, 1.2],
        [1.84, 0.8],
        [1.6, 0.7],
        [-1.2, 0.7],
      ],
      1.94,
      0,
      0.08,
    );
    mk(g, box(2, 0.12, 3.1), WHITE, 0, 0.94, 0.2);
    mk(g, box(1.3, 0.16, 3), DARK, 0, 0.66, 0.2);
    // A barrel of a tank lying across the back.
    across(mk(g, cyl(0.82, 0.82, 1.72), WHITE, 0, 2.02, 0.98));
    for (const x of [-0.62, 0, 0.62]) across(mk(g, cyl(0.85, 0.85, 0.09), BLUE, x, 2.02, 0.98));
    pair(s => {
      across(mk(g, cyl(0.5, 0.5, 0.08), STEEL, s * 0.88, 2.02, 0.98));
      cut(
        g,
        STEEL,
        [
          [0.3, 1.3],
          [0.5, 1.62],
          [1.46, 1.62],
          [1.66, 1.3],
        ],
        0.1,
        s * 0.5,
        0.02,
      );
    });
    mk(g, cyl(0.2, 0.24, 0.16), RUST, 0, 2.88, 0.98);
    mk(g, box(0.05, 0.5, 0.05), 0xffffff, 0.95, 2.02, 0.98, GREEN);
    cab(g, { w: 1.44, h: 1.16, d: 1.12, y: 1.3, z: -0.72, roof: BLUE, lights: 2 });
    beacon(g, 0, 2.6, -0.5);
    vents(g, 4, 0.7, 0, 0.92, -1.43);
    pair(s => {
      lamp(g, 0.12, s * 0.7, 1.08, -1.45);
      mk(g, box(0.16, 0.1, 0.04), RUST, s * 0.78, 1.08, 1.86, TAIL);
      wheel(g, 0.62, 0.45, s * 1.25, 1.3, WHITE);
      wheel(g, 0.62, 0.45, s * 1.25, -0.9, WHITE);
      cut(
        g,
        BLUE,
        [
          [0.52, 1.2],
          [0.76, 1.4],
          [1.84, 1.4],
          [2.06, 1.2],
          [1.96, 1.3],
          [0.62, 1.3],
        ],
        0.46,
        s * 1.26,
        0.025,
      );
      // The arm: a shoulder, a hydraulic ram and an elbow over the brush.
      mk(g, cyl(0.16, 0.18, 0.4), DARK, s * 0.92, 0.94, -1.5);
      const arm = mk(g, box(1.9, 0.17, 0.2), STEEL, s * 1.18, 0.86, -2.1);
      arm.rotation.y = s * 0.42 + PI;
      arm.rotation.y = s > 0 ? 0.62 : -0.62;
      const ram = mk(g, cyl(0.05, 0.05, 1.1), YEL, s * 1.0, 1.06, -1.92);
      ram.rotation.set(0, s * 0.62, PI / 2);
      mk(g, cyl(0.13, 0.16, 0.6), RUST, s * 1.44, 0.58, -2.6);
      disc(g, sp, 1.1, s * 1.44, -2.6);
    });
  },

  roller(g, sp) {
    cut(
      g,
      YEL,
      [
        [-0.9, 1.1],
        [-0.9, 1.72],
        [-0.2, 1.9],
        [0.7, 2.24],
        [2.3, 2.24],
        [2.72, 1.94],
        [2.76, 1.24],
        [2.5, 1.08],
        [0.6, 0.92],
      ],
      2.1,
      0,
      0.1,
    );
    pair(s => {
      cut(
        g,
        YEL,
        [
          [1.1, 1.36],
          [1.1, 1.98],
          [1.24, 2.08],
          [2.12, 2.08],
          [2.34, 1.88],
          [2.34, 1.36],
        ],
        0.06,
        s * 1.06,
        0.015,
      );
      vents(g, 5, 0.02, s * 1.1, 1.46, 1.7);
    });
    mk(g, box(2.0, 0.24, 3.2), DARK, 0, 1.0, 1);
    cab(g, { w: 1.8, h: 1.6, d: 1.5, y: 1.9, z: -0.02, roof: RUST, lights: 3 });
    beacon(g, -0.6, 3.66, 0.34, 1.1);
    // Exhaust with a bent tip.
    mk(g, cyl(0.12, 0.12, 0.8), DARK, 0.62, 2.6, 1.7);
    mk(g, cyl(0.075, 0.075, 0.5), STEEL, 0.62, 3.2, 1.7);
    mk(g, cyl(0.075, 0.075, 0.26), DARK, 0.62, 3.46, 1.79).rotation.x = 0.8;
    mk(g, cyl(0.2, 0.22, 0.12), STEEL, -0.4, 2.28, 1.7);
    cut(
      g,
      DARK,
      [
        [2.7, 1.1],
        [2.7, 1.5],
        [2.95, 1.5],
        [2.98, 1.1],
      ],
      1.9,
      0,
      0.05,
    );
    pair(s => {
      wheel(g, 1.05, 0.62, s * 1.45, 1.9, YEL);
      cut(
        g,
        YEL,
        [
          [0.62, 1.8],
          [1.0, 2.24],
          [2.7, 2.24],
          [3.08, 1.8],
          [2.9, 1.96],
          [0.8, 1.96],
        ],
        0.6,
        s * 1.42,
        0.04,
      );
      mk(g, box(0.2, 0.12, 0.04), RUST, s * 0.75, 1.72, 2.8, TAIL);
      lamp(g, 0.13, s * 0.62, 1.5, -0.92);
      // Drum arms, pinned at both ends.
      cut(
        g,
        YEL,
        [
          [-0.3, 1.02],
          [-0.3, 1.48],
          [-2.5, 1.46],
          [-2.95, 1.36],
          [-2.95, 1.12],
          [-2.5, 1.02],
        ],
        0.26,
        s * 2.62,
        0.05,
      );
      cut(
        g,
        YEL,
        [
          [-0.46, 1.06],
          [-0.46, 1.44],
          [0.2, 1.44],
          [0.2, 1.06],
        ],
        1.7,
        s * 1.86,
        0.05,
      );
      across(mk(g, cyl(0.2, 0.2, 0.14), DARK, s * 2.78, 1.25, -2.7));
      across(mk(g, cyl(0.09, 0.09, 0.2), STEEL, s * 2.78, 1.25, -2.7));
      for (let i = 0; i < 4; i++)
        mk(g, box(0.275, 0.13, 0.12), DARK, s * 2.62, 1.38, -0.75 - i * 0.3).rotation.x = 0.7;
    });
    drum(g, sp, 1.18, 4.96, 1.25, -2.7, RUST, d => {
      for (const s of [-1, 1]) mk(d, cyl(1.22, 1.22, 0.12), RUST, 0, s * 2.42);
      for (let k = 0; k < 14; k++)
        for (let j = 0; j < 7; j++) {
          const a = (k * 2 * PI) / 14;
          const spike = mk(
            d,
            box(0.24, 0.22, 0.16),
            k % 2 ? WHITE : DARK,
            cos(a) * 1.22,
            -2.16 + (j + (k % 2) * 0.5) * 0.66,
            sin(a) * 1.22,
          );
          spike.rotation.y = -a;
        }
    }).rolls = 1.22;
  },

  hauler(g, sp) {
    cut(
      g,
      WHITE,
      [
        [-2.5, 1.36],
        [-2.5, 2.0],
        [-2.36, 2.12],
        [3.0, 2.12],
        [3.1, 2.02],
        [3.1, 1.36],
      ],
      3.1,
      0,
      0.09,
    );
    mk(g, box(3.2, 0.24, 5.66), BLUE, 0, 1.38, 0.3);
    mk(g, box(1.7, 0.4, 5.4), DARK, 0, 1.1, 0.3);
    // The tank rests in cradles, with a walkway along its spine.
    flat(mk(g, cyl(1.32, 1.32, 3.7), WHITE, 0, 3.1, 1.2));
    for (const z of [-0.65, 1.2, 3.05]) flat(mk(g, cyl(1.02, 1.02, 0.1), STEEL, 0, 3.1, z === 1.2 ? 3.1 : z));
    for (const z of [-0.3, 1.2, 2.7]) {
      flat(mk(g, cyl(1.37, 1.37, 0.16), BLUE, 0, 3.1, z));
      cut(
        g,
        STEEL,
        [
          [z - 0.16, 2.08],
          [z - 0.1, 2.44],
          [z + 0.1, 2.44],
          [z + 0.16, 2.08],
        ],
        2.3,
        0,
        0.03,
      );
    }
    mk(g, box(0.62, 0.06, 3), DARK, 0, 4.46, 1.2);
    pair(s => {
      mk(g, box(0.04, 0.04, 3), YEL, s * 0.34, 4.86, 1.2);
      for (const z of [-0.2, 1.2, 2.6]) mk(g, box(0.04, 0.4, 0.04), YEL, s * 0.34, 4.67, z);
    });
    for (const z of [0.4, 2]) mk(g, cyl(0.28, 0.32, 0.12), RUST, 0, 4.52, z);
    ladder(g, 1.42, 2.1, 4.3, 2.05);
    mk(g, box(0.06, 1.2, 0.06), 0xffffff, -1.36, 3.1, 0.45, GREEN);
    cab(g, { w: 2.5, h: 1.6, d: 1.5, y: 2.06, z: -1.68, roof: BLUE, lights: 4 });
    beacon(g, 0.95, 3.8, -1.3, 1.4);
    cut(
      g,
      WHITE,
      [
        [-2.62, 1.4],
        [-2.62, 2.0],
        [-2.3, 2.2],
        [-2.3, 1.4],
      ],
      2.7,
      0,
      0.06,
    );
    vents(g, 5, 1.2, 0, 1.52, -2.64);
    pair(s => {
      lamp(g, 0.17, s * 1.0, 1.72, -2.66);
      for (const z of [-1.5, 0.5, 2.4]) wheel(g, 0.85, 0.65, s * 1.85, z, BLUE);
      // One long mudguard with cut arches.
      cut(
        g,
        WHITE,
        [
          [-2.5, 1.66],
          [-2.2, 1.92],
          [3.1, 1.92],
          [3.3, 1.66],
          [3.1, 1.78],
          [-2.3, 1.78],
        ],
        0.62,
        s * 1.86,
        0.03,
      );
      mk(g, box(0.24, 0.13, 0.04), RUST, s * 1.2, 1.75, 3.14, TAIL);
      mk(g, box(0.27, 0.27, 1.5), STEEL, s * 1.1, 1.0, -3);
      mk(g, cyl(0.08, 0.08, 1.2), YEL, s * 1.1, 1.36, -2.9).rotation.x = PI / 2 - 0.35;
      mk(g, box(0.5, 0.42, 0.7), STEEL, s * 1.35, 1.04, -0.5);
      mk(g, box(0.3, 0.14, 0.2), YEL, s * 2.62, 0.95, -3.72, AMBER);
    });
    cut(
      g,
      RUST,
      [
        [-4.02, 0.36],
        [-3.96, 0.86],
        [-3.4, 0.92],
        [-3.26, 0.72],
        [-3.26, 0.3],
      ],
      5.5,
      0,
      0.06,
    );
    mk(g, box(5.6, 0.14, 0.9), DARK, 0, 0.24, -3.64);
    for (let i = -3; i <= 3; i++)
      mk(g, box(0.3, 0.16, 0.05), i % 2 ? YEL : DARK, i * 0.62, 0.72, -4.0).rotation.x = 0.1;
    drum(g, sp, 0.3, 5.36, 0.36, -4.15, YEL, rows(0.3, 5.36, 12, [WHITE, DARK, STRAW]));
  },

  crab(g, sp) {
    // A shell in two halves: cream over rust.
    const shell = mk(g, new T.SphereGeometry(1.9, 12, 5, 0, 2 * PI, 0, 1.45), WHITE, 0, 2.86, 0.1);
    shell.scale.set(1.12, 0.66, 1);
    const belly = mk(g, new T.SphereGeometry(1.95, 12, 5, 0, 2 * PI, 1.35, 1.6), RUST, 0, 2.86, 0.1);
    belly.scale.set(1.15, 0.62, 1.02);
    const rim = mk(g, tor(1.93, 0.1), DARK, 0, 2.9, 0.1);
    rim.rotation.x = PI / 2;
    rim.scale.set(1.13, 1.0, 1);
    // Bridge windows under the brow, and lamps along the shell.
    for (const x of [-0.62, 0, 0.62])
      mk(g, box(0.52, 0.3, 0.1), GLASS, x, 3.24, -1.66 + Math.abs(x) * 0.22).rotation.set(-0.5, -x * 0.5, 0);
    mk(g, box(1.9, 0.09, 0.2), RUST, 0, 3.5, -1.48).rotation.x = -0.4;
    pair(s => {
      mk(g, cyl(0.1, 0.13, 0.85), STEEL, s * 0.55, 4.1, -0.95);
      mk(g, tor(0.13, 0.05), DARK, s * 0.55, 3.72, -0.95).rotation.x = PI / 2;
      mk(g, sph(0.33), WHITE, s * 0.55, 4.6, -1.0);
      flat(mk(g, cyl(0.22, 0.24, 0.12), DARK, s * 0.55, 4.62, -1.29));
      flat(
        mk(g, cyl(0.17, 0.17, 0.06), 0xffffff, s * 0.55, 4.62, -1.36, {
          emissive: 0x3fa4ff,
          emissiveIntensity: 2,
        }),
      );
      lamp(g, 0.13, s * 1.15, 2.62, -1.66);
      mk(g, cyl(0.16, 0.2, 0.36), DARK, s * 0.7, 3.95, 1.0).rotation.x = 0.4;
      mk(g, box(0.3, 0.12, 0.06), RUST, s * 0.7, 2.7, 2.02, TAIL);
    });
    mk(g, box(0.8, 0.12, 0.7), STEEL, 0, 4.06, 0.5);
    beacon(g, 0, 4.1, 0.5, 1.3);
    vents(g, 4, 0.9, 0, 2.3, 1.98);
    g.legs = [];
    pair(s => {
      for (let k = 0; k < 3; k++) {
        const l = new T.Group();
        l.position.set(s * 1.7, 2.5, -1.1 + k * 1.15);
        l.s = s;
        g.add(l);
        mk(l, sph(0.34), STEEL, s * 0.05, 0.02, 0);
        const thigh = mk(l, box(1.75, 0.42, 0.46), RUST, s * 0.8, 0.36, 0);
        thigh.rotation.z = s * 0.42;
        mk(l, box(1.0, 0.1, 0.3), WHITE, s * 0.74, 0.58, 0).rotation.z = s * 0.42;
        mk(l, cyl(0.24, 0.24, 0.6), STEEL, s * 1.6, 0.68, 0).rotation.x = PI / 2;
        mk(l, cyl(0.12, 0.12, 0.66), YEL, s * 1.6, 0.68, 0).rotation.x = PI / 2;
        const shin = mk(l, cyl(0.27, 0.14, 2.5, 7), RUST, s * 1.78, -0.62, 0);
        shin.rotation.z = s * 0.15;
        mk(l, cyl(0.29, 0.26, 0.3, 7), DARK, s * 1.69, -0.1, 0).rotation.z = s * 0.15;
        mk(l, cyl(0.17, 0.05, 0.62, 6), DARK, s * 1.98, -2.0, 0);
        mk(l, cyl(0.24, 0.34, 0.16, 7), STEEL, s * 1.98, -2.35, 0);
        g.legs.push(l);
      }
      // The claws that carry the brushes.
      mk(g, sph(0.36), STEEL, s * 1.35, 2.3, -1.45);
      const claw = mk(g, box(0.4, 0.42, 1.95), RUST, s * 1.74, 1.98, -2.3);
      claw.rotation.set(-0.42, s * -0.36, 0);
      mk(g, box(0.28, 0.1, 1.3), WHITE, s * 1.72, 2.24, -2.2).rotation.set(-0.42, s * -0.36, 0);
      mk(g, sph(0.3), STEEL, s * 2.1, 1.52, -3.2);
      mk(g, cyl(0.15, 0.19, 1.1), DARK, s * 2.1, 0.9, -3.2);
      disc(g, sp, 1.75, s * 2.1, -3.2, BLUE);
    });
  },

  skimmer(g, sp) {
    // A pebble of a hull, faceted along its length.
    const rings = [
      [-3.3, 0.16, 0.1, 1.5],
      [-2.7, 0.9, 0.42, 1.5],
      [-1.5, 1.62, 0.76, 1.54],
      [0.3, 1.94, 0.88, 1.56],
      [1.8, 1.6, 0.74, 1.6],
      [3.0, 0.92, 0.52, 1.64],
    ];
    const n = 14;
    const points = rings.flatMap(([z, w, h, y]) =>
      Array.from({ length: n }, (_, i) => {
        const a = ((i + 0.5) * 2 * PI) / n;
        return [
          Math.sign(cos(a)) * Math.abs(cos(a)) ** 0.8 * w,
          y + Math.sign(sin(a)) * Math.abs(sin(a)) ** 0.9 * h,
          z,
        ];
      }),
    );
    const hull = low => {
      const position = [];
      const tri = (...ids) => ids.forEach(i => position.push(...points[i]));
      for (let r = 0; r + 1 < rings.length; r++)
        for (let i = 0; i < n; i++) {
          if (sin(((i + 1) * 2 * PI) / n) < -0.3 !== low) continue;
          const [a, b] = [r * n + i, r * n + ((i + 1) % n)];
          tri(a, b, a + n);
          tri(b, b + n, a + n);
        }
      if (!low)
        for (let i = 1; i + 1 < n; i++) {
          tri(0, i + 1, i);
          tri((rings.length - 1) * n, (rings.length - 1) * n + i, (rings.length - 1) * n + i + 1);
        }
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3));
      geometry.computeVertexNormals();
      return geometry;
    };
    mk(g, hull(false), WHITE);
    mk(g, hull(true), BLUE);
    const canopy = mk(g, new T.SphereGeometry(1, 10, 4, 0, 2 * PI, 0, PI / 2), GLASS, 0, 2.12, -0.9);
    canopy.scale.set(0.98, 0.76, 1.42);
    mk(g, box(0.07, 0.08, 2.5), WHITE, 0, 2.84, -0.86).rotation.x = 0.02;
    for (const z of [-1.5, -0.3]) mk(g, tor(0.8, 0.045), WHITE, 0, 2.1, z).scale.y = 0.86;
    // Running lights along both sides.
    pair(s => {
      for (const [z, x, light] of [
        [-2.2, 1.24, GLOW],
        [-0.4, 1.84, AMBER],
        [1.5, 1.72, AMBER],
      ])
        mk(g, box(0.06, 0.07, 0.42), 0xffffff, s * x, 1.62, z, light).rotation.y =
          z < -1 ? -s * 0.5 : z > 1 ? s * 0.22 : 0;
      cut(
        g,
        BLUE,
        [
          [-0.5, 1.28],
          [-0.3, 1.42],
          [1.16, 1.42],
          [1.3, 1.28],
        ],
        1.9,
        s * 2.3,
        0.04,
      );
      mk(g, box(1.2, 0.03, 0.12), WHITE, s * 2.3, 1.435, 0.1);
      const fin = cut(
        g,
        RUST,
        [
          [0.36, 1.4],
          [0.7, 2.5],
          [1.5, 2.6],
          [1.62, 1.4],
        ],
        0.16,
        s * 3.1,
        0.03,
      );
      fin.castShadow = true;
      mk(g, box(0.18, 0.07, 0.4), 0xffffff, s * 3.1, 2.3, 1.18, s > 0 ? TAIL : GREEN);
      // Lift fans, ringed and lit from inside.
      mk(g, cyl(0.86, 0.95, 0.5), DARK, s * 3, 1.05, 0.4);
      mk(g, tor(0.88, 0.09), STEEL, s * 3, 1.3, 0.4).rotation.x = PI / 2;
      const fan = mk(g, cyl(0.2, 0.2, 0.5), STEEL, s * 3, 1.05, 0.4);
      for (let k = 0; k < 6; k++)
        mk(fan, box(0.64, 0.05, 0.2), WHITE, cos(k * 1.047) * 0.42, 0.26, sin(k * 1.047) * 0.42).rotation.set(
          0.4,
          -k * 1.047,
          0,
          'YXZ',
        );
      sp.push(fan);
      mk(g, cyl(0.66, 0.6, 0.04), 0xffffff, s * 3, 0.79, 0.4, GLOW);
    });
    flat(mk(g, cyl(0.56, 0.42, 1), DARK, 0, 1.66, 3.3));
    flat(mk(g, cyl(0.38, 0.38, 0.08), 0xffffff, 0, 1.66, 3.8, AMBER));
    flat(mk(g, tor(0.52, 0.09), STEEL, 0, 1.66, 3.78)).rotation.x = 0;
    cut(
      g,
      RUST,
      [
        [1.7, 2.2],
        [2.2, 3.2],
        [2.9, 3.24],
        [3.0, 2.1],
      ],
      0.18,
      0,
      0.04,
    );
    // The sweeping bar and its row of soft brushes.
    cut(
      g,
      YEL,
      [
        [-2.92, 0.5],
        [-2.84, 0.7],
        [-2.2, 0.7],
        [-2.12, 0.5],
      ],
      6.7,
      0,
      0.05,
    );
    pair(s => (mk(g, box(0.24, 0.74, 0.3), STEEL, s * 0.7, 0.96, -2.36).rotation.x = 0.2));
    for (let k = 0; k < 9; k++) {
      const x = -2.92 + k * 0.73;
      mk(g, cyl(0.2, 0.22, 0.12), DARK, x, 0.45, -2.54);
      mk(g, cyl(0.22, 0.36, 0.34), k % 2 ? STRAW : STEEL, x, 0.23, -2.54);
      mk(g, box(0.2, 0.05, 0.03), 0xffffff, x, 0.6, -2.94, AMBER);
    }
  },

  titan(g, sp) {
    cut(
      g,
      RUST,
      [
        [-3.5, 3.2],
        [-3.5, 5.0],
        [-3.1, 5.6],
        [6.3, 5.6],
        [6.5, 5.4],
        [6.5, 3.2],
      ],
      6.9,
      0,
      0.16,
    );
    mk(g, box(7.1, 0.42, 10.1), DARK, 0, 3.1, 1.5);
    pair(s => {
      // Side doors, a stripe and a stair.
      for (const [a, b] of [
        [-2.6, 0.2],
        [0.5, 3.2],
        [3.5, 6.0],
      ])
        cut(
          g,
          RUST,
          [
            [a, 3.6],
            [a, 5.1],
            [a + 0.2, 5.3],
            [b, 5.3],
            [b, 3.6],
          ],
          0.1,
          s * 3.47,
          0.03,
        );
      mk(g, box(0.08, 0.22, 9.6), YEL, s * 3.5, 3.46, 1.5);
      ladder(g, s * 3.62, 3.2, 6.0, -2.95);
      mk(g, box(0.1, 0.5, 1.1), 0xffffff, s * 3.54, 4.5, 1.85, GREEN);
      vents(g, 6, 0.04, s * 3.54, 4.1, 4.7);
    });
    cut(
      g,
      WHITE,
      [
        [-0.7, 5.5],
        [-0.7, 7.4],
        [-0.5, 7.6],
        [5.7, 7.6],
        [5.9, 7.4],
        [5.9, 5.5],
      ],
      5.9,
      0,
      0.14,
    );
    for (const z of [0, 2.4, 4.8])
      pair(s => {
        mk(g, cyl(0.95, 1.14, 2.2), STEEL, s * 1.8, 8.6, z);
        mk(g, cyl(1.02, 1.02, 0.26), BLUE, s * 1.8, 9.66, z);
        mk(g, cyl(0.8, 0.8, 0.06), DARK, s * 1.8, 9.8, z);
        mk(g, cyl(1.16, 1.2, 0.2), DARK, s * 1.8, 7.68, z);
        mk(g, box(0.09, 1.2, 0.07), 0xffffff, s * 2.86, 8.6, z, AMBER);
      });
    mk(g, box(0.9, 0.08, 6.4), DARK, 0, 7.66, 2.4);
    pair(s => mk(g, box(0.05, 0.05, 6.2), YEL, s * 0.44, 8.2, 2.4));
    cab(g, { w: 3.4, h: 1.95, d: 2.5, y: 5.56, z: -2.4, roof: WHITE, lights: 4 });
    for (const x of [-1.2, 0, 1.2]) beacon(g, x, 7.66, -1.8, 1.7);
    // The gun that throws the load home.
    const gun = new T.Group();
    gun.position.set(0, 7.8, 5.6);
    gun.rotation.x = 0.7;
    g.add(gun);
    mk(gun, cyl(0.42, 0.55, 2), RUST, 0, 0.8);
    for (const y of [0.3, 0.9, 1.5]) mk(gun, cyl(0.62, 0.62, 0.16), STEEL, 0, y);
    mk(gun, cyl(0.3, 0.3, 0.06), DARK, 0, 1.82);
    pair(s => {
      const x = s * 3.9;
      // Tracks: a rubber loop with cleats, and five road wheels inside it.
      cut(
        g,
        DARK,
        [
          [-3.2, 0.1],
          [-3.9, 0.8],
          [-3.9, 1.6],
          [-3.3, 2.4],
          [6.2, 2.4],
          [6.8, 1.6],
          [6.8, 0.8],
          [6.1, 0.1],
        ],
        1.7,
        x,
        0.12,
      );
      cut(
        g,
        TYRE,
        [
          [-2.9, 0.42],
          [-3.4, 0.9],
          [-3.4, 1.55],
          [-2.9, 2.06],
          [5.8, 2.06],
          [6.3, 1.55],
          [6.3, 0.9],
          [5.7, 0.42],
        ],
        1.78,
        x,
        0.03,
      );
      for (let k = 0; k < 5; k++) {
        const z = -2.4 + k * 1.95;
        const hub = axle(g, 0.78, x, 1.22, z);
        across(mk(hub, cyl(0.78, 0.78, 1.86), DARK, 0, 0, 0));
        across(mk(hub, cyl(0.5, 0.5, 1.94), STEEL, 0, 0, 0));
        across(mk(hub, cyl(0.2, 0.2, 2.02), YEL, 0, 0, 0));
        for (let i = 0; i < 6; i++) {
          const a = (i * PI) / 3;
          across(mk(hub, cyl(0.07, 0.07, 1.99, 6), DARK, 0, cos(a) * 0.35, sin(a) * 0.35));
        }
      }
      const loop = [
        [-3.24, 0.08],
        [6.14, 0.08],
        [6.87, 0.77],
        [6.87, 1.63],
        [6.24, 2.47],
        [-3.34, 2.47],
        [-3.97, 1.63],
        [-3.97, 0.77],
      ];
      track(g, loop, x, 1.86);
      cut(
        g,
        RUST,
        [
          [-3.7, 2.6],
          [-3.5, 2.92],
          [6.4, 2.92],
          [6.7, 2.6],
        ],
        1.9,
        x,
        0.05,
      );
      lamp(g, 0.32, s * 2.6, 4.6, -3.56);
      mk(g, box(0.5, 0.24, 0.06), RUST, s * 2.7, 4.6, 6.54, TAIL);
      mk(g, box(0.8, 0.8, 3.3), STEEL, s * 2.6, 2.6, -4.6);
      mk(g, cyl(0.2, 0.2, 2.5), YEL, s * 2.6, 3.32, -4.5).rotation.x = PI / 2 - 0.24;
      mk(g, box(0.5, 0.3, 0.3), YEL, s * 4.9, 2.4, -6.7, AMBER);
    });
    cut(
      g,
      YEL,
      [
        [-7.6, 0.9],
        [-7.5, 1.9],
        [-7.0, 2.3],
        [-5.8, 2.3],
        [-5.6, 2.0],
        [-5.6, 0.8],
      ],
      10.4,
      0,
      0.12,
    );
    for (let i = -7; i <= 7; i++)
      mk(g, box(0.32, 0.5, 0.06), i % 2 ? DARK : RUST, i * 0.68, 1.55, -7.58).rotation.z = 0.5;
    mk(g, box(10.6, 0.3, 2), DARK, 0, 0.7, -6.6);
    drum(g, sp, 0.78, 10, 0.9, -7.9, WHITE, d => {
      for (let k = 0; k < 8; k++)
        for (let j = 0; j < 14; j++) {
          const a = (k * PI) / 4;
          const tooth = mk(
            d,
            new T.BoxGeometry(0.26, 0.26, 0.2),
            k % 2 ? RUST : DARK,
            cos(a) * 0.86,
            (-6.8 + j + (k % 2) * 0.5) * 0.69,
            sin(a) * 0.86,
          );
          tooth.rotation.y = -a;
        }
    });
  },

  // A wide snow blade with a brush behind it, on four big wheels.
  plow(g, sp) {
    cut(
      g,
      WHITE,
      [
        [-1.5, 1.16],
        [-1.5, 1.8],
        [-1.3, 1.96],
        [2.7, 1.96],
        [2.92, 1.8],
        [2.92, 1.16],
      ],
      2.6,
      0,
      0.09,
    );
    mk(g, box(2.72, 0.22, 4.46), RUST, 0, 1.24, 0.7);
    mk(g, box(1.7, 0.3, 4.2), DARK, 0, 1.02, 0.7);
    cab(g, { w: 2.1, h: 1.42, d: 1.6, y: 1.92, z: -0.56, roof: RUST, lights: 4 });
    beacon(g, 0.72, 3.5, -0.2, 1.2);
    flat(mk(g, cyl(0.84, 0.84, 2.3), WHITE, 0, 2.6, 1.72));
    for (const z of [0.8, 1.72, 2.64]) flat(mk(g, cyl(0.88, 0.88, 0.12), YEL, 0, 2.6, z));
    flat(mk(g, cyl(0.56, 0.56, 0.1), STEEL, 0, 2.6, 2.9));
    mk(g, cyl(0.24, 0.28, 0.14), RUST, 0, 3.48, 1.4);
    ladder(g, 0.98, 1.95, 3.3, 2.2);
    vents(g, 5, 1.0, 0, 1.36, -1.52);
    pair(s => {
      lamp(g, 0.14, s * 0.95, 1.62, -1.54);
      mk(g, box(0.2, 0.12, 0.04), RUST, s * 0.95, 1.6, 2.95, TAIL);
      for (const z of [-0.7, 2]) wheel(g, 0.95, 0.6, s * 1.6, z, RUST);
      cut(
        g,
        WHITE,
        [
          [-1.8, 1.74],
          [-1.5, 2.02],
          [0.2, 2.02],
          [0.44, 1.74],
          [0.3, 1.86],
          [-1.66, 1.86],
        ],
        0.62,
        s * 1.62,
        0.03,
      );
      cut(
        g,
        WHITE,
        [
          [0.96, 1.74],
          [1.2, 2.02],
          [2.86, 2.02],
          [3.14, 1.74],
          [3.0, 1.86],
          [1.1, 1.86],
        ],
        0.62,
        s * 1.62,
        0.03,
      );
      const blade = new T.Group();
      blade.position.set(s * 2.24, 0, -3.35);
      blade.rotation.y = -s * 0.2;
      g.add(blade);
      // A curled mouldboard with ribs, a hazard edge and a cutting lip.
      cut(
        blade,
        YEL,
        [
          [-0.16, 0.12],
          [0.02, 0.4],
          [0.1, 0.78],
          [0.0, 1.14],
          [-0.2, 1.36],
          [-0.12, 1.42],
          [0.12, 1.2],
          [0.24, 0.78],
          [0.16, 0.36],
          [0.0, 0.08],
        ],
        4.65,
        0,
        0.02,
      );
      mk(blade, box(4.65, 0.12, 0.16), DARK, 0, 0.1, -0.1);
      for (let k = -4; k <= 4; k++)
        mk(blade, box(0.26, 0.13, 0.05), k % 2 ? DARK : WHITE, k * 0.5, 1.34, -0.13).rotation.x = 0.7;
      for (let k = -2; k <= 2; k++)
        cut(
          blade,
          STEEL,
          [
            [0.14, 0.24],
            [0.2, 0.8],
            [0.12, 1.2],
            [0.36, 1.0],
            [0.42, 0.4],
          ],
          0.12,
          k * 0.95,
          0.02,
        );
      mk(g, box(0.25, 0.25, 1.9), STEEL, s * 0.95, 0.95, -2.3);
      mk(g, cyl(0.075, 0.075, 1.2), YEL, s * 0.95, 1.3, -2.1).rotation.x = PI / 2 - 0.3;
      mk(g, cyl(0.03, 0.03, 1.1, 6), STEEL, s * 4.4, 1.6, -2.85);
      mk(g, box(0.05, 0.3, 0.4), RUST, s * 4.4, 2.05, -2.7);
      mk(g, sph(0.07), 0xffffff, s * 4.4, 2.24, -2.85, AMBER);
    });
    drum(g, sp, 0.22, 8.6, 0.27, -2.55, RUST, rows(0.22, 8.6, 10, [WHITE, DARK]));
  },
};

export function vehicleModel(kind) {
  const g = new T.Group();
  g.spin = [];
  g.wheels = [];
  g.tracks = [];
  MODELS[kind](g, g.spin);
  return g;
}
