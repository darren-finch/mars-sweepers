// The places in the story that are not Mars: BCI headquarters, the boss's office, the
// cabin of a rocket and what its window shows. Ported from tools/storyboards/sets.py,
// with the same measurements: metres, Z up, and the player looks along +Y.
import * as T from 'three';
import { noise } from '../world/biomes.js';
import { Form } from './form.js';
import { ramp } from './cast.js';
import { createPuffs } from './clouds.js';

const TAU = 2 * Math.PI;
const { cos, floor, hypot, max, min, PI, sin } = Math;
const UP = PI / 2;

// The same furniture in the same places every time.
function dice(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  const next = () => {
    s = (Math.imul(s ^ (s >>> 15), 1 | s) + 0x6d2b79f5) | 0;
    let t = s ^ (s + Math.imul(s ^ (s >>> 7), 61 | s));
    t = (t ^ (t >>> 14)) >>> 0;
    return t / 4294967296;
  };
  return {
    next,
    from: (a, b) => a + (b - a) * next(),
    pick: list => list[floor(next() * list.length)],
  };
}

/* ---------- Light ---------- */

function bulb(scene, at, power, color, reach = 9) {
  const light = new T.PointLight(color, power, reach, 1.6);
  light.position.set(...at);
  scene.add(light);
  return light;
}

// Sun and sky for an indoor set. `from` is where the sun stands, as a direction.
function daylight(scene, { from, color, power, low, high, fill, wide = 9, middle = [0, 4, 1] }) {
  const sun = new T.DirectionalLight(color, power);
  const at = new T.Vector3(...from).normalize().multiplyScalar(40);
  sun.position.set(...middle).add(at);
  sun.target.position.set(...middle);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -wide, right: wide, top: wide, bottom: -wide, near: 4, far: 90 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  const soft = new T.HemisphereLight(high, low, fill);
  // Light from above, in a room where up is Z.
  soft.position.set(0, 0, 1);
  scene.add(sun, sun.target, soft);
  return { sun, soft };
}

// A room and its lights in one scene. Everything in it uses the storyboard's axes.
function stage(backdrop) {
  const scene = new T.Scene();
  scene.background = new T.Color(backdrop);
  return scene;
}

// Sky for a window: low colour, high colour, and stars above the air.
export function backdrop(low, high, stars = 0) {
  const dome = new T.Mesh(
    new T.SphereGeometry(2600, 24, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        low: { value: new T.Color(low) },
        high: { value: new T.Color(high) },
        stars: { value: stars },
      },
      vertexShader: `varying vec3 d; void main() { d=normalize(position);
        gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww; }`,
      fragmentShader: `varying vec3 d; uniform vec3 low,high; uniform float stars;
        float h(vec3 p) { return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5); }
        void main() {
          vec3 n=normalize(d);
          vec3 c=mix(low,high,pow(clamp(n.z*1.6,0.,1.),.6));
          vec3 g=floor(n*150.);
          c+=stars*step(.997,h(g))*(1.-smoothstep(.1,.45,length(fract(n*150.)-.5)));
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  dome.frustumCulled = false;
  dome.renderOrder = -2;
  return dome;
}

/* ---------- Furniture ---------- */

function chair(g, [x, y], turn = 0, color = 'navy') {
  const c = g.at([x, y, 0], turn);
  for (let i = 0; i < 5; i++) {
    const a = (TAU * i) / 5;
    const foot = [cos(a) * 0.29, sin(a) * 0.29];
    c.tube('dark', [0, 0, 0.1], [...foot, 0.05], 0.024, 0.018, 5);
    c.tube('dark', [...foot, 0], [...foot, 0.055], 0.026, 0.026, 6);
  }
  c.tube('steel', [0, 0, 0.08], [0, 0, 0.44], 0.028, 0.028, 7);
  c.box(color, [0, 0, 0.47], [0.48, 0.46, 0.09], 0.03);
  c.box('dark', [0, 0.24, 0.62], [0.06, 0.03, 0.3], 0.006);
  c.box(color, [0, 0.25, 0.84], [0.44, 0.07, 0.42], 0.03, [-0.12, 0, 0]);
}

function desk(g, at, turn = 0, seed = 0, buried = false) {
  const d = g.at(at, turn);
  const r = dice(seed + 1);
  d.box('cream', [0, 0, 0.73], [1.5, 0.72, 0.045]);
  for (const s of [-1, 1]) d.box('steel', [s * 0.7, 0, 0.355], [0.05, 0.62, 0.71], 0.01);
  d.box(seed % 2 ? 'blue' : 'rust', [0, 0.33, 0.95], [1.5, 0.045, 0.62]);
  d.box('cream', [0.46, 0, 0.42], [0.4, 0.6, 0.55]);
  for (let i = 0; i < 3; i++) d.box('steel', [0.46, -0.31, 0.25 + i * 0.18], [0.14, 0.02, 0.02], 0.004);
  if (buried) return;
  // A computer older than most of the staff.
  d.box('wall', [-0.2, 0.1, 0.93], [0.4, 0.36, 0.33], 0.03, [0, 0, 0], [0.94, 0.8]);
  d.box('glass', [-0.2, -0.085, 0.935], [0.31, 0.012, 0.23], 0.01);
  for (let i = 0; i < 4; i++)
    d.box(
      'screen',
      [-0.24 - r.next() * 0.03, -0.093, 0.99 - i * 0.032],
      [0.12 + r.next() * 0.08, 0.003, 0.009],
      0.001,
    );
  d.box('wall', [-0.2, -0.22, 0.765], [0.42, 0.15, 0.025], 0.008);
  for (let i = 0; i < 3 + (seed % 3); i++)
    d.box('paper', [0.42, 0.05, 0.763 + i * 0.022], [0.23, 0.3, 0.018], 0.002, [0, 0, r.from(-0.2, 0.2)]);
  d.tube(seed % 2 ? 'rust' : 'blue', [0.17, -0.18, 0.752], [0.17, -0.18, 0.85], 0.037, 0.04, 9, 0.004);
  for (let i = 0; i < 4; i++)
    d.box(r.pick(['yellow', 'paper']), [-0.5 + i * 0.3, 0.302, 1 + r.next() * 0.14], [0.09, 0.004, 0.09], 0, [
      0,
      r.from(-0.15, 0.15),
      0,
    ]);
  chair(d, [-0.15 + r.from(-0.1, 0.2), -0.68], r.from(-0.7, 0.7) + PI);
}

function plant(g, at, size = 1, sad = true) {
  const p = g.at(at);
  p.tube('rust', [0, 0, 0], [0, 0, 0.3 * size], 0.13 * size, 0.17 * size, 9, 0.01);
  p.tube('ink', [0, 0, 0.27 * size], [0, 0, 0.29 * size], 0.15 * size, 0.15 * size, 9);
  for (let i = 0; i < 9; i++) {
    const a = (TAU * i) / 9 + i;
    const wilted = sad && i % 3 === 0;
    const tall = (0.55 + ((i * 37) % 5) * 0.09) * size;
    const out = (wilted ? 0.34 : 0.2) * size;
    const [wx, wy] = [cos(a), sin(a)];
    const [sx, sy] = [-wy * 0.045 * size, wx * 0.045 * size];
    const low = 0.28 * size;
    const mid = [wx * out * 0.55, wy * out * 0.55, low + tall * 0.75];
    p.mesh(
      wilted ? 'straw' : 'leaf',
      [
        [-sx * 0.3, -sy * 0.3, low],
        [sx * 0.3, sy * 0.3, low],
        [mid[0] + sx, mid[1] + sy, mid[2]],
        [mid[0] - sx, mid[1] - sy, mid[2]],
        [wx * out * 1.5, wy * out * 1.5, low + tall * (wilted ? 0.35 : 1)],
      ],
      [
        [0, 1, 2, 3],
        [3, 2, 4],
      ],
      { both: true },
    );
  }
}

// A framed company poster. The art is one of a few simple drawings.
function poster(g, at, [w, h], turn, title, line, art, paint = 'blue') {
  const p = g.at(at, turn);
  p.box('darkwood', [0, 0, 0], [w + 0.07, 0.03, h + 0.07], 0.008);
  p.box(paint, [0, -0.012, 0], [w, 0.02, h], 0.002);
  p.text('paper', title, [0, -0.03, -h * 0.27], w * 0.17);
  p.text('paper', line, [0, -0.03, -h * 0.4], w * 0.088, [UP, 0, 0], { bold: false });
  const y = -0.026;
  const z = h * 0.13;
  if (art === 'broom') {
    p.box('wood', [0, y, z + w * 0.05], [w * 0.035, 0.006, w * 0.62], 0, [0, 0.5, 0]);
    p.box('yellow', [-w * 0.16, y - 0.004, z - w * 0.24], [w * 0.3, 0.008, w * 0.13], 0, [0, 0.5, 0]);
  } else if (art === 'mars') {
    p.tube('orange', [0, y + 0.004, z], [0, y - 0.006, z], w * 0.31, w * 0.31, 14);
    p.tube(
      'rust',
      [-w * 0.08, y - 0.004, z + w * 0.08],
      [-w * 0.08, y - 0.01, z + w * 0.08],
      w * 0.08,
      w * 0.08,
      7,
    );
    p.tube(
      'rust',
      [w * 0.12, y - 0.004, z - w * 0.07],
      [w * 0.12, y - 0.01, z - w * 0.07],
      w * 0.06,
      w * 0.06,
      7,
    );
    p.box('paper', [w * 0.3, y - 0.004, z + w * 0.3], [w * 0.05, 0.006, w * 0.16], 0, [0, 0.7, 0]);
  } else if (art === 'chart') {
    for (let i = 0; i < 5; i++)
      p.box(
        i < 4 ? 'paper' : 'yellow',
        [(i - 2) * w * 0.15, y, z - w * 0.2 + w * (0.05 + i * i * 0.012)],
        [w * 0.1, 0.006, w * (0.1 + i * i * 0.024)],
        0,
      );
  } else {
    p.tube('paper', [0, y + 0.004, z], [0, y - 0.004, z], w * 0.3, w * 0.3, 12);
    p.box('wood', [0, y - 0.006, z + w * 0.05], [w * 0.03, 0.005, w * 0.34], 0);
    p.box('straw', [0, y - 0.006, z - w * 0.15], [w * 0.17, 0.006, w * 0.1], 0, [0, 0, 0], [0.5, 1]);
  }
}

function clock(g, at, hour = 5.02) {
  const c = g.at(at);
  c.tube('ink', [0, 0, 0], [0, -0.05, 0], 0.24, 0.24, 14, 0.01);
  c.tube('paper', [0, -0.045, 0], [0, -0.056, 0], 0.205, 0.205, 14);
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12;
    c.box('ink', [sin(a) * 0.17, -0.06, cos(a) * 0.17], [0.012, 0.006, 0.034], 0, [0, a, 0]);
  }
  for (const [turns, long, wide] of [
    [hour / 12, 0.1, 0.02],
    [hour % 1, 0.15, 0.013],
  ]) {
    const a = TAU * turns;
    c.box(
      long < 0.12 ? 'rust' : 'ink',
      [(sin(a) * long) / 2, -0.066, (cos(a) * long) / 2],
      [wide, 0.006, long],
      0,
      [0, a, 0],
    );
  }
}

// Office dust, with the things people drop.
export function pile(g, at, wide, tall, seed = 0) {
  const p = g.at(at);
  const r = dice(seed + 40);
  const [rows, sides] = [7, 22];
  const points = [];
  for (let row = 0; row < rows; row++) {
    const out = row / (rows - 1);
    for (let i = 0; i < sides; i++) {
      const a = (TAU * i) / sides;
      const lump = 1 + 0.35 * noise(seed + 3, cos(a) * 1.4, sin(a) * 1.4, out);
      const z =
        row < rows - 1
          ? tall * (0.5 + 0.5 * cos(PI * out)) * (1 + 0.5 * noise(seed + 5, a * 2, out * 5, 1))
          : 0;
      points.push([cos(a) * wide * out * lump, sin(a) * wide * 0.75 * out * lump, z]);
    }
  }
  const faces = [];
  for (let row = 0; row < rows - 1; row++)
    for (let i = 0; i < sides; i++) {
      const [a, b] = [row * sides + i, row * sides + ((i + 1) % sides)];
      faces.push([a, b, b + sides], [a, b + sides, a + sides]);
    }
  p.mesh('officedust', points, faces, {
    out: [0, 0, -6],
    pick: () => (r.next() < 0.35 ? 'officedust2' : 'officedust'),
  });
}

export function litter(g, [x, y], spread, count, seed = 3) {
  const r = dice(seed);
  for (let i = 0; i < count; i++) {
    const a = r.next() * TAU;
    const out = spread * r.next() ** 0.6;
    const size = r.from(0.006, 0.022);
    g.blob(
      r.pick(['officedust', 'officedust2']),
      [x + cos(a) * out, y + sin(a) * out, 0.006],
      size,
      i,
      0.3,
      1,
    );
  }
}

// BCI's idea of a view.
export function city(g, near, ground, count = 70, seed = 4, lit = 0.35) {
  const r = dice(seed);
  for (let i = 0; i < count; i++) {
    const x = r.from(-170, 170);
    const far = near + r.from(0, 150);
    const w = r.from(8, 18);
    const tall = r.from(18, 75) * (1 + (far - near) / 300);
    g.box(r.pick(['towerA', 'towerB']), [x, far, ground + tall / 2], [w, w, tall], 0);
    for (let k = 0; k < floor(tall / 5); k++)
      if (r.next() < lit)
        g.box(
          'towerlit',
          [x + r.from(-w * 0.2, w * 0.2), far - w / 2 - 0.1, ground + 3 + k * 4.6],
          [w * r.from(0.2, 0.55), 0.2, 1.5],
          0,
        );
  }
}

// A wall across the back of a room, with a strip of windows in it.
function windowWall(g, y, left, right, sill, head, top, bays) {
  const [wide, mid] = [right - left, (left + right) / 2];
  g.box('wall', [mid, y, sill / 2], [wide, 0.18, sill], 0);
  g.box('wall', [mid, y, (head + top) / 2], [wide, 0.18, top - head], 0);
  g.box('cream', [mid, y - 0.13, sill + 0.01], [wide, 0.26, 0.05], 0.01);
  for (let i = 0; i <= bays; i++)
    g.box('cream', [left + (wide * i) / bays, y - 0.03, (sill + head) / 2], [0.1, 0.2, head - sill], 0.015);
  g.box('cream', [mid, y - 0.02, sill + (head - sill) * 0.68], [wide, 0.08, 0.05], 0.01);
}

/* ---------- BCI headquarters ---------- */

function bucket(g, at) {
  const b = g.at(at, 0.5);
  b.box('yellow', [0, 0, 0.24], [0.52, 0.36, 0.34], 0.02, [0, 0, 0], [1.1, 1.1]);
  b.box('dark', [0, 0, 0.405], [0.5, 0.33, 0.02], 0);
  b.box('gray', [0.14, 0, 0.5], [0.22, 0.38, 0.16], 0.015);
  for (const x of [-1, 1])
    for (const y of [-1, 1])
      b.tube('dark', [x * 0.2, y * 0.15 - 0.02, 0.045], [x * 0.2, y * 0.15 + 0.02, 0.045], 0.045, 0.045, 8);
  b.tube('wood', [-0.05, 0, 0.3], [0.36, 0.1, 1.55], 0.014, 0.014, 6);
}

// The other huge room. Nobody has been in since the desks went under.
function annex(g) {
  const a = g.at([3.87, 10.2, 0]);
  a.box('officedust', [0, 22, -0.05], [30, 44, 0.1], 0);
  a.box('gray', [0, 44, 4], [30, 0.2, 8], 0);
  for (const s of [-1, 1]) {
    a.box('wall', [s * 13, 22, 4], [0.2, 44, 8], 0);
    for (let i = 0; i < 6; i++) a.box('steel', [s * 6.5, 4 + i * 7.5, 4], [0.5, 0.5, 8], 0.03);
  }
  a.box('gray', [0, 22, 8], [30, 44, 0.1], 0);
  for (let i = 0; i < 6; i++)
    for (const x of [-3.5, 3.5]) {
      if ((i === 1 && x > 0) || (i === 4 && x < 0)) continue;
      a.box('panel', [x, 4 + i * 7, 7.4], [2.4, 0.35, 0.08], 0);
    }
  const r = dice(9);
  const [nx, ny] = [40, 60];
  const points = [];
  for (let iy = 0; iy <= ny; iy++)
    for (let ix = 0; ix <= nx; ix++) {
      const x = -13 + (26 * ix) / nx + r.from(-0.18, 0.18);
      const y = 0.7 + (42 * iy) / ny + r.from(-0.18, 0.18);
      const rise = min(1, iy / 9);
      const hill =
        max(0, noise(5, x * 0.21, y * 0.17, 5) + 0.28) * 4.4 + noise(1, x * 0.9, y * 0.9, 1) * 0.25;
      points.push([x, y, max(0.02, hill * rise + 0.12 * rise)]);
    }
  const faces = [];
  for (let iy = 0; iy < ny; iy++)
    for (let ix = 0; ix < nx; ix++) {
      const q = iy * (nx + 1) + ix;
      faces.push([q, q + 1, q + nx + 2], [q, q + nx + 2, q + nx + 1]);
    }
  a.mesh('officedust', points, faces, {
    out: [0, 22, -400],
    pick: () => (r.next() < 0.3 ? 'officedust2' : 'officedust'),
  });
  for (const [i, [x, y, z, tilt]] of [
    [-2, 6.5, 0.35, 0.2],
    [2.6, 9, 0.7, -0.25],
    [-3.4, 14, 1, 0.3],
    [4.2, 17, 1.2, 0.1],
  ].entries())
    desk(a, [x, y, z], [tilt, tilt * 0.6, i * 0.8], i, true);
  chair(a.at([1, 5.2, 0.3], [0.5, 0.4, 0.8]), [0, 0], 0, 'rust');
}

// The open-plan floor at five in the afternoon. `doors` can swing open on the annex.
export function officeSet() {
  const scene = stage(0xe9a878);
  const g = new Form();
  for (let ix = -7; ix < 7; ix++)
    for (let iy = -4; iy < 12; iy++)
      g.box((ix + iy) % 2 ? 'tileA' : 'tileB', [ix + 0.5, iy + 0.5, -0.03], [0.992, 0.992, 0.06], 0);
  g.box('ink', [0, 4, -0.07], [14, 16, 0.02], 0);
  // Rust below the rail, cream panels above it.
  for (const s of [1, -1]) {
    const x = -6.6 * s;
    g.box('wall', [x, 4, 1.65], [0.16, 16, 3.3], 0);
    g.box('rust', [x + s * 0.09, 4, 0.5], [0.05, 16, 1], 0);
    g.box('darkwood', [x + s * 0.1, 4, 1.03], [0.08, 16, 0.07]);
    g.box('ink', [x + s * 0.1, 4, 0.07], [0.07, 16, 0.14], 0.01);
    for (let i = 0; i < 8; i++) g.box('cream', [x + s * 0.085, -3 + i * 2, 2.1], [0.03, 0.07, 2.1], 0.008);
  }
  windowWall(g, 10, -6.6, 2, 1, 2.75, 3.3, 5);
  g.box('rust', [-2.3, 9.89, 0.5], [8.6, 0.05, 0.96], 0);
  g.box('ink', [-2.3, 9.87, 0.07], [8.6, 0.05, 0.14], 0);
  g.box('wall', [2.28, 10, 1.65], [0.56, 0.18, 3.3], 0);
  g.box('wall', [5.9, 10, 1.65], [1.4, 0.18, 3.3], 0);
  g.box('wall', [3.9, 10, 2.95], [2.8, 0.18, 0.7], 0);
  g.box('rust', [5.9, 9.89, 0.5], [1.4, 0.05, 1], 0);
  for (const x of [2.54, 5.2]) g.box('gray', [x, 9.95, 1.3], [0.14, 0.32, 2.6], 0.02);
  g.box('gray', [3.87, 9.95, 2.62], [2.8, 0.32, 0.14], 0.02);
  g.box('navy', [3.87, 9.8, 2.95], [1.9, 0.05, 0.36], 0.015);
  g.text('paper', 'ANNEX B', [3.87, 9.765, 2.95], 0.27);
  const doors = [
    [1, 2.61],
    [-1, 5.13],
  ].map(([s, hinge]) => {
    const d = g.joint([hinge, 9.95, 0]);
    d.box('blue', [s * 0.625, 0, 1.27], [1.23, 0.06, 2.52]);
    d.box('glass', [s * 0.86, -0.02, 1.7], [0.28, 0.06, 0.6], 0.01);
    d.box('steel', [s * 1.1, -0.05, 1.08], [0.05, 0.06, 0.34]);
    d.box('steel', [s * 0.625, -0.035, 0.18], [1.1, 0.02, 0.28], 0.004);
    return { s, object: d.object };
  });
  // Ceiling tiles, with one light that has given up.
  g.box('cream', [0, 3, 3.34], [13.4, 14.4, 0.06], 0);
  for (let i = 0; i < 12; i++) g.box('steel', [0, -3 + i * 1.2, 3.3], [13.2, 0.03, 0.03], 0);
  for (let i = 0; i < 11; i++) g.box('steel', [-6 + i * 1.2, 3, 3.3], [0.03, 14, 0.03], 0);
  [
    [-3.6, 1.8],
    [-3.6, 5.4],
    [0, 3.6],
    [0, 7.2],
    [3.6, 1.8],
    [3.6, 5.4],
  ].forEach(([x, y], i) => g.box(i === 2 ? 'gray' : 'panel', [x, y, 3.295], [1.1, 0.5, 0.03], 0));
  [
    [-4.9, 3],
    [-2.75, 3.9],
    [-4.9, 5.7],
    [-2.75, 6.6],
    [-4.9, 8.3],
  ].forEach(([x, y], i) => desk(g, [x, y, 0], 0.02 * i, i));
  plant(g, [-1.35, 9.3, 0], 1.5);
  poster(
    g,
    [-6.46, 3.1, 2.05],
    [0.85, 1.15],
    TAU / 4,
    'SWEEP HARDER',
    'Promotions are out there. Somewhere.',
    'broom',
  );
  poster(g, [-6.46, 6.4, 2.05], [0.85, 1.15], TAU / 4, 'GROWTH', 'Yours not included.', 'chart', 'rust');
  // Cabinets, boxes, the water cooler and the clock.
  for (let i = 0; i < 4; i++) {
    const y = 5.2 + i * 0.62;
    g.box('steel', [6.2, y, 0.68], [0.62, 0.58, 1.36], 0.015);
    for (let k = 0; k < 4; k++) {
      g.box('gray', [5.885, y, 0.2 + k * 0.33], [0.02, 0.5, 0.29], 0.006);
      g.box('dark', [5.868, y, 0.24 + k * 0.33], [0.025, 0.16, 0.025], 0.004);
    }
  }
  for (let i = 0; i < 5; i++)
    g.box('straw', [6.15, 5.3 + (i % 3) * 0.6, 1.47 + floor(i / 3) * 0.24], [0.42, 0.5, 0.23], 0.012, [
      0,
      0,
      i * 0.3 - 0.4,
    ]);
  g.box('cream', [6.2, 8.2, 0.52], [0.38, 0.38, 1.04], 0.03);
  g.tube('blue', [6.2, 8.2, 1.06], [6.2, 8.2, 1.42], 0.13, 0.155, 10, 0.02);
  poster(g, [6.46, 4.15, 2], [0.8, 1.1], -TAU / 4, 'BCI OFF-WORLD', 'Now hiring anyone.', 'mars', 'navy');
  clock(g, [2.28, 9.88, 2.5]);
  g.box('navy', [-2.3, 9.8, 3.02], [4.6, 0.05, 0.42], 0.015);
  g.text('paper', 'BIG CAPITALIST INCORPORATION', [-2.3, 9.765, 3.02], 0.3);
  // A sign that hangs where every desk can see it.
  const sign = g.at([-2.9, 4, 2.8], 0.4);
  for (const x of [-0.9, 0.9]) sign.tube('steel', [x, 0, 0.2], [x, 0, 0.52], 0.012, 0.012, 6);
  sign.box('darkwood', [0, 0, 0], [2.24, 0.06, 0.46]);
  sign.box('paper', [0, -0.035, 0], [2.16, 0.02, 0.38], 0.004);
  sign.text('ink', 'DAYS SINCE LAST PROMOTION', [-0.36, -0.05, 0], 0.125);
  sign.box('ink', [0.76, -0.048, 0], [0.52, 0.014, 0.28], 0.006);
  sign.text('yellow', '4,015', [0.76, -0.06, 0], 0.235);
  // The copier, boxes and bins.
  g.box('wall', [0.75, 9.35, 0.5], [0.95, 0.66, 1], 0.03);
  g.box('gray', [0.75, 9.32, 1.04], [0.97, 0.68, 0.1], 0.02);
  g.box('screen', [0.98, 9.02, 0.9], [0.2, 0.02, 0.09], 0.004);
  for (const [x, y, z, w] of [
    [-0.3, 9.45, 0.18, 0.5],
    [-0.33, 9.45, 0.52, 0.42],
    [5.9, 2.6, 0.2, 0.6],
    [5.95, 3.25, 0.18, 0.5],
    [5.9, 2.7, 0.58, 0.46],
  ])
    g.box('straw', [x, y, z], [w, 0.44, 0.34], 0.012, [0, 0, ((x + z + 9) % 0.3) - 0.1]);
  for (const [x, y] of [
    [-3.75, 2.6],
    [-1.7, 3.6],
    [-1.7, 6.3],
    [4.9, 7.2],
  ]) {
    g.tube('navy', [x, y, 0], [x, y, 0.36], 0.12, 0.155, 9, 0.006);
    g.blob('paper', [x + 0.02, y, 0.37], 0.1, floor(x * 9) + 90, 0.3, 1);
    g.blob('paper', [x + 0.3, y - 0.2, 0.04], 0.05, floor(y * 9), 0.35, 1);
  }
  bucket(g, [4.7, 4.3, 0]);
  const wet = g.at([2, 7.4, 0], -0.4);
  for (const s of [-1, 1])
    wet.box('yellow', [0, s * 0.12, 0.32], [0.32, 0.02, 0.66], 0.006, [s * 0.35, 0, 0], [0.7, 1]);
  wet.text('ink', 'WET', [0, -0.128, 0.42], 0.13, [UP - 0.35, 0, 0]);
  wet.text('ink', 'ISH', [0, -0.168, 0.3], 0.13, [UP - 0.35, 0, 0]);
  const beyond = new Form();
  annex(beyond);
  city(g, 130, -78, 70, 8);
  // What you are sweeping when the story opens.
  pile(g, [-0.35, 2.72, 0], 0.62, 0.2, 2);
  pile(g, [0.45, 3, 0], 0.3, 0.09, 5);
  litter(g, [-0.2, 2.8], 1.3, 90);
  g.blob('paper', [0.05, 2.75, 0.16], 0.055, 2, 0.35, 2);
  g.blob('yellow', [-0.62, 2.95, 0.12], 0.04, 5, 0.35, 2);
  g.tube('blue', [-0.42, 2.52, 0.16], [-0.27, 2.6, 0.18], 0.006, 0.006, 6);
  pile(g, [3.4, 9.9, 0], 0.8, 0.22, 8);
  pile(g, [4.4, 10.2, 0], 0.7, 0.3, 3);
  const next = beyond.done();
  scene.add(g.done(), next, backdrop(0xf6ac66, 0x86a9c6));
  daylight(scene, {
    from: [-0.3, 1, 0.42],
    color: 0xffae6a,
    power: 3.6,
    low: 0xc79274,
    high: 0xffeccf,
    fill: 2.3,
    middle: [0, 5, 1],
  });
  for (const at of [
    [-3.2, 3.4, 2.9],
    [0, 6.6, 2.9],
    [3.4, 3.2, 2.9],
  ])
    bulb(scene, at, 11, 0xffe9cc);
  bulb(scene, [3.9, 17, 6.2], 60, 0xffe3bb, 28);
  return {
    scene,
    doors(open) {
      // It would show through the windows, so it is only there behind an open door.
      next.visible = open > 0;
      for (const { s, object } of doors) object.rotation.z = s * 1.75 * open;
    },
  };
}

/* ---------- The boss's office ---------- */

export function bossOfficeSet() {
  const scene = stage(0xe9a878);
  const g = new Form();
  g.box('carpet', [0, 3, -0.03], [9, 10, 0.06], 0);
  g.box('rug', [0.2, 3.6, 0.008], [4.6, 3.6, 0.02], 0.004);
  g.box('cream', [0, 3, 3.24], [9, 10, 0.06], 0);
  g.box('wall', [0, -2, 1.6], [9, 0.16, 3.2], 0);
  for (const s of [1, -1]) {
    const x = -4.1 * s;
    g.box('wall', [x, 3, 1.6], [0.16, 10, 3.2], 0);
    g.box('darkwood', [x + s * 0.09, 3, 0.52], [0.06, 10, 1.04], 0);
    for (let i = 0; i < 8; i++) g.box('wood', [x + s * 0.125, -1.4 + i * 1.2, 0.53], [0.03, 0.95, 0.72]);
    g.box('wood', [x + s * 0.12, 3, 1.07], [0.1, 10, 0.07]);
  }
  windowWall(g, 7, -4.1, 4.1, 0.95, 2.7, 3.2, 4);
  g.box('darkwood', [0, 6.89, 0.47], [8.2, 0.05, 0.92], 0);
  // The desk, big enough to say no from.
  g.box('darkwood', [0.35, 4.75, 0.77], [2.7, 1.05, 0.075], 0.02);
  g.box('wood', [0.35, 4.32, 0.39], [2.5, 0.06, 0.7]);
  for (const s of [-1, 1]) {
    g.box('darkwood', [0.35 + s * 1.12, 4.78, 0.38], [0.4, 0.9, 0.74], 0.016);
    g.box('darkwood', [0.35 + s * 0.42, 4.28, 0.39], [0.7, 0.03, 0.46]);
  }
  g.box('navy', [0.35, 4.36, 0.86], [0.62, 0.09, 0.12], 0.015, [0.3, 0, 0]);
  g.text('yellow', 'THE BOSS', [0.35, 4.302, 0.865], 0.1, [UP + 0.3, 0, 0]);
  for (let i = 0; i < 6; i++)
    g.box('paper', [-0.55, 4.8, 0.82 + i * 0.024], [0.24, 0.32, 0.02], 0.002, [
      0,
      0,
      (((i * 37) % 5) - 2) * 0.07,
    ]);
  g.box('dark', [1.3, 4.75, 0.84], [0.24, 0.26, 0.07], 0.015, [0.12, 0, -0.2]);
  g.tube('dark', [1.18, 4.72, 0.91], [1.44, 4.68, 0.91], 0.028, 0.028, 7);
  // A small Mars, on a stand.
  g.tube('darkwood', [-0.05, 4.95, 0.8], [-0.05, 4.95, 0.86], 0.12, 0.08, 9);
  g.blob('orange', [-0.05, 4.95, 1.06], 0.19, 3, 0.02, 3, p =>
    noise(4, p.x * 9, p.y * 9, p.z * 9) > 0.12 ? 'rust' : 'orange',
  );
  g.ring('yellow', [-0.05, 4.95, 1.06], 0.205, 0.014, 0.014, 18);
  chair(g, [0.5, 5.75], 0.1, 'rust');
  // Employees of the month: the same mop.
  ['JANUARY', 'FEBRUARY', 'MARCH'].forEach((month, i) =>
    poster(
      g,
      [-3.98, 2.6 + i * 0.95, 1.95],
      [0.6, 0.8],
      TAU / 4,
      month,
      'Employee of the month: Mop',
      'mop',
      'navy',
    ),
  );
  poster(
    g,
    [3.98, 3.2, 1.95],
    [0.95, 1.25],
    -TAU / 4,
    'BCI OFF-WORLD',
    'Still hiring anyone.',
    'mars',
    'navy',
  );
  g.box('darkwood', [3.6, 5.6, 0.95], [0.7, 1.5, 1.9], 0.02);
  for (let k = 0; k < 3; k++) {
    g.box('dark', [3.28, 5.6, 0.45 + k * 0.55], [0.1, 1.36, 0.46], 0);
    for (let i = 0; i < 8; i++) {
      const tall = 0.28 + ((i * 31 + k * 17) % 5) * 0.03;
      g.box(
        ['rust', 'navy', 'straw', 'leaf', 'cream'][(i * 3 + k) % 5],
        [3.24, 5.02 + i * 0.13, 0.24 + k * 0.55 + tall / 2],
        [0.16, 0.1, tall],
        0.006,
      );
    }
  }
  g.tube('yellow', [3.5, 5.3, 1.9], [3.5, 5.3, 2.05], 0.05, 0.08, 8);
  g.tube('yellow', [3.5, 5.3, 2.05], [3.5, 5.3, 2.24], 0.06, 0.12, 8);
  plant(g, [-3.4, 6.2, 0], 1.7, false);
  g.box('panel', [0, 3.2, 3.2], [1.5, 0.6, 0.03], 0);
  city(g, 95, -72, 60, 11);
  scene.add(g.done(), backdrop(0xf6b271, 0x86a9c6));
  daylight(scene, {
    from: [0.42, 1, 0.5],
    color: 0xffae6a,
    power: 3.4,
    low: 0xb07a5e,
    high: 0xffead0,
    fill: 2,
    wide: 7,
    middle: [0, 3, 1],
  });
  bulb(scene, [0, 2.4, 2.8], 9, 0xffe8c6);
  bulb(scene, [-1.6, 0.4, 2.4], 5, 0xffe2be);
  return { scene };
}

/* ---------- The cabin of a rocket ---------- */

// The grab bar: metres ahead of you, and up.
export const BAR = [0.8, 0.98];

// You sit at the origin with your eyes about 1.4 m up. The round window is ahead.
export function cabinSet(motto) {
  const scene = stage(0x05060c);
  const g = new Form();
  const [wall, sides, hole] = [1.2, 12, 0.47];
  const [ring, outer] = [[], []];
  for (let i = 0; i < sides; i++) {
    const a = (TAU * (i + 0.5)) / sides;
    const [c, s] = [cos(a), sin(a)];
    ring.push([c * hole, wall, 1.42 + s * hole]);
    const far = 1.75 / max(Math.abs(c), Math.abs(s));
    outer.push([c * far, wall, 1.42 + s * far]);
  }
  g.mesh(
    'cream',
    [...ring, ...outer],
    ring.map((_, i) => [i, (i + 1) % sides, sides + ((i + 1) % sides), sides + i]),
    { out: [0, 9, 1.42] },
  );
  g.ring('steel', [0, wall - 0.03, 1.42], hole - 0.02, 0.1, 0.14);
  g.ring('rust', [0, wall - 0.005, 1.42], hole + 0.08, 0.05, 0.05);
  for (let i = 0; i < sides; i++) {
    const a = (TAU * i) / sides;
    const [x, z] = [cos(a) * (hole + 0.03), 1.42 + sin(a) * (hole + 0.03)];
    g.tube('gray', [x, wall - 0.1, z], [x, wall - 0.122, z], 0.018, 0.015, 6);
  }
  for (const s of [-1, 1]) {
    g.box('cream', [s * 1.22, 0.3, 1.4], [0.08, 2.2, 3.2], 0, [0, s * 0.1, 0]);
    g.box('rust', [s, wall - 0.05, 1.42], [0.13, 0.13, 3.4], 0.02);
    g.box('gray', [s * 0.84, wall - 0.06, 1.78], [0.17, 0.09, 0.4], 0.015);
    for (let k = 0; k < 3; k++)
      g.tube(
        ['lamp', 'warm', 'redlamp'][(k + (s > 0 ? 1 : 0)) % 3],
        [s * 0.84, wall - 0.105, 1.66 + k * 0.12],
        [s * 0.84, wall - 0.125, 1.66 + k * 0.12],
        0.026,
        0.022,
        8,
      );
    g.tube('steel', [s * 1.1, -0.4, 2.15], [s * 0.9, wall - 0.08, 2.05], 0.03, 0.03, 7);
    g.tube('steel', [s * 0.52, wall - 0.05, BAR[1]], [s * 0.52, BAR[0], BAR[1]], 0.017, 0.017, 7);
  }
  g.box('gray', [0, wall - 0.15, 0.71], [2.2, 0.3, 0.12], 0.02, [0.25, 0, 0]);
  g.box('cream', [0, wall - 0.06, 0.48], [2.3, 0.12, 0.4], 0.02);
  g.box('navy', [0, wall - 0.075, 2.08], [0.94, 0.03, 0.13], 0.01);
  g.text('paper', motto, [0, wall - 0.095, 2.08], 0.075);
  g.tube('yellow', [-0.56, ...BAR], [0.56, ...BAR], 0.021, 0.021, 8);
  const cabin = g.done();
  scene.add(cabin);
  const { sun, soft } = daylight(scene, {
    from: [-0.62, -0.7, 0.62],
    color: 0xffecd2,
    power: 3.3,
    low: 0x7d5f52,
    high: 0xffe2c0,
    fill: 1.25,
    wide: 2.4,
    middle: [0, 0.8, 1.3],
  });
  bulb(scene, [0, -0.1, 2.3], 5, 0xffd9a8, 4);
  bulb(scene, [0.72, 0.7, 1.35], 0.7, 0x7cc8ff, 2);
  return { scene, cabin, sun, soft };
}

// A faceted world for the window. Clean Mars keeps its frost caps, so it is not a moon.
export function planet(at, radius, kind, seed = 1, turn = [0, 0, 0]) {
  const g = new Form();
  const looks = {
    earth: ['sea', 'land', 'ice'],
    mars: ['dust', 'rock', 'dust2', 'ice'],
    clean: ['bare', 'slab', 'bare2', 'ice'],
  }[kind];
  g.blob(looks[0], [0, 0, 0], radius, seed, 0.004, 5, p => {
    const [x, y, z] = [p.x / radius, p.y / radius, p.z / radius];
    const land = noise(seed + 20, x * 1.9, y * 1.9, z * 1.9) + 0.4 * noise(seed + 21, x * 5, y * 5, z * 5);
    if (kind === 'earth') return looks[Math.abs(z) > 0.88 + land * 0.1 ? 2 : land > 0.06 ? 1 : 0];
    if (Math.abs(z) > 0.9 + land * 0.08) return 'ice';
    return looks[land > 0.2 ? 1 : land < -0.16 ? 2 : 0];
  });
  if (kind === 'earth') {
    const r = dice(seed + 7);
    const bell = () => r.next() + r.next() + r.next() - 1.5;
    for (let i = 0; i < 46; i++) {
      const way = [bell(), bell(), bell() * 0.7];
      const long = hypot(...way) || 1;
      for (let k = 0; k < 3; k++) {
        const off = way.map((v, n) => v / long + bell() * (n < 2 ? 0.09 : 0.045));
        const size = hypot(...off);
        g.blob(
          'ice',
          off.map(v => (v / size) * radius * 1.015),
          radius * r.from(0.02, 0.05),
          i + k,
          0.2,
          1,
        );
      }
    }
  }
  const world = g.done();
  world.position.set(...at);
  world.rotation.set(...turn);
  world.traverse(part => {
    part.castShadow = part.receiveShadow = false;
  });
  return world;
}

// The city at liftoff. Headquarters is the tallest thing down there, naturally.
export function launchView() {
  const g = new Form();
  g.box('towerA', [0, 700, -132], [3000, 1400, 2], 0);
  city(g, 150, -130, 170, 21, 0.4);
  g.box('cream', [24, 185, -78], [30, 30, 110], 0);
  g.box('navy', [24, 169, -36], [24, 1, 15], 0);
  g.text('paper', 'BCI', [24, 168, -36], 14);
  for (let i = 0; i < 18; i++) {
    const a = i * 2.4;
    g.blob(
      'smoke',
      [-26 + cos(a) * (6 + i * 0.8), 95 + sin(a) * 14, -62 + (i % 6) * 5],
      7 + (i % 5) * 1.6,
      i,
      0.16,
      2,
    );
  }
  const view = g.done();
  view.traverse(part => {
    part.castShadow = part.receiveShadow = false;
  });
  return view;
}

// The helmet you are about to need, in your lap.
export function helmet() {
  const h = new Form();
  h.loft(
    'rust',
    [
      [0, 0, -0.2, 0.17, 0.165],
      [0, 0, -0.15, 0.175, 0.17],
    ],
    12,
  );
  h.loft(
    'cream',
    [
      [0, 0, -0.16, 0.16, 0.16],
      [0, 0, -0.08, 0.2, 0.2],
      [0, 0, 0.03, 0.218, 0.222],
      [0, 0, 0.13, 0.19, 0.2],
      [0, 0, 0.2, 0.11, 0.12],
      [0, 0, 0.22, 0.04, 0.05],
    ],
    12,
  );
  h.loft(
    'visor',
    [
      [0, -0.06, -0.09, 0.14, 0.13],
      [0, -0.075, 0, 0.166, 0.168],
      [0, -0.07, 0.08, 0.155, 0.155],
      [0, -0.055, 0.13, 0.11, 0.11],
    ],
    12,
  );
  for (const s of [-1, 1]) h.tube('blue', [s * 0.2, 0.01, 0], [s * 0.24, 0.01, 0], 0.06, 0.052, 8, 0.006);
  return h.done();
}

// The same helmet from the inside: the edge of the visor, with your eyes at the origin.
export function helmetInside() {
  const h = new Form();
  const n = 14;
  // Wide at the sides, flat across the brow, a little deeper at the chin.
  const rim = (wide, tall) =>
    Array.from({ length: n }, (_, i) => {
      const a = (2 * Math.PI * (i + 0.5)) / n;
      const [x, z] = [Math.sin(a), Math.cos(a)];
      return [x * wide, z * tall * (z < 0 ? 1.08 : 1)];
    });
  const rings = [
    [0.13, rim(0.142, 0.092)],
    [0.115, rim(0.155, 0.104)],
    [0.02, rim(0.4, 0.4)],
  ];
  const points = rings.flatMap(([y, ring]) => ring.map(([x, z]) => [x, y, z]));
  const band = k =>
    Array.from({ length: n }, (_, i) => [
      k * n + i,
      k * n + ((i + 1) % n),
      (k + 1) * n + ((i + 1) % n),
      (k + 1) * n + i,
    ]);
  h.mesh('gray', points, band(0), { both: true });
  h.mesh('dark', points, band(1), { both: true });
  return h.done();
}

/* ---------- The hatch ---------- */

// Standing inside an open hatch, looking down the ramp along +Y.
export function hatch(sill, run) {
  const g = new Form();
  const f = g.at([0, 0, sill]);
  f.box('gray', [0, -0.3, -0.05], [2.4, 2.6, 0.1], 0.01);
  for (let i = 0; i < 4; i++) f.box('steel', [0, i * 0.25, 0.006], [1.2, 0.035, 0.016], 0.004);
  const outline = [
    [-0.66, 0],
    [-0.66, 1.75],
    [-0.38, 2.16],
    [0.38, 2.16],
    [0.66, 1.75],
    [0.66, 0],
  ];
  const outer = [
    [-2.4, 0],
    [-2.4, 1.9],
    [-1.2, 3.4],
    [1.2, 3.4],
    [2.4, 1.9],
    [2.4, 0],
  ];
  f.mesh(
    'cream',
    [...outline, ...outer].map(([x, z]) => [x, 0.78, z]),
    [0, 1, 2, 3, 4].map(i => [i, i + 1, 7 + i, 6 + i]),
    { out: [0, 9, 1] },
  );
  const frame = outline.map(([x, z]) => [x * 1.13, z * 1.04]);
  const points = [0.68, 0.98].flatMap(y => [...outline, ...frame].map(([x, z]) => [x, y, z]));
  const faces = [];
  for (let i = 0; i < 5; i++)
    faces.push(
      [i, i + 1, 7 + i, 6 + i],
      [12 + i, 13 + i, 19 + i, 18 + i],
      [i, i + 1, 13 + i, 12 + i],
      [6 + i, 7 + i, 19 + i, 18 + i],
    );
  f.mesh('rust', points, faces, { both: true });
  f.box('warm', [0, 0.66, 2.02], [0.5, 0.04, 0.05], 0.01);
  f.box('gray', [0.92, 0.72, 1.35], [0.2, 0.1, 0.34], 0.015);
  f.tube('lamp', [0.92, 0.665, 1.42], [0.92, 0.64, 1.42], 0.035, 0.03, 8);
  f.tube('redlamp', [0.92, 0.665, 1.28], [0.92, 0.64, 1.28], 0.035, 0.03, 8);
  ramp(g.at([0, 0.95, sill], PI), [0, 0, -0.02], sill - 0.1, run, 1.5);
  return g.done();
}

/* ---------- Things you are handed ---------- */

// A site plan that is the site, all of it.
export function sitePlan() {
  const g = new Form();
  const n = 9;
  const bow = x => 0.001 * cos((x / 0.78) * 9);
  const points = [];
  for (let i = 0; i <= n; i++)
    for (const j of [0, 1]) points.push([(i / n - 0.5) * 0.78, (j - 0.5) * 0.43, bow((i / n - 0.5) * 0.78)]);
  g.mesh(
    'plan',
    points,
    Array.from({ length: n }, (_, i) => [i * 2, i * 2 + 2, i * 2 + 3, i * 2 + 1]),
    { both: true },
  );
  function line([ax, ay], [bx, by], wide = 0.0011) {
    const long = hypot(bx - ax, by - ay) || 1;
    const [sx, sy] = [((ay - by) / long) * wide, ((bx - ax) / long) * wide];
    const lift = x => bow(x) + 0.0012;
    g.mesh(
      'planline',
      [
        [ax - sx, ay - sy, lift(ax)],
        [ax + sx, ay + sy, lift(ax)],
        [bx + sx, by + sy, lift(bx)],
        [bx - sx, by - sy, lift(bx)],
      ],
      [[0, 1, 2, 3]],
      { out: [0, 0, -5] },
    );
  }
  // Mars as a globe of hexagons, drawn flat. No part of it is left out.
  const [mx, radius, cell] = [-0.12, 0.165, 0.17];
  const drawn = new Set();
  for (let q = -11; q < 12; q++)
    for (let r = -11; r < 12; r++) {
      const [cx, cy] = [cell * Math.sqrt(3) * (q + r / 2), cell * 1.5 * r];
      const corner = k => [cx + cell * cos((TAU * (k + 0.5)) / 6), cy + cell * sin((TAU * (k + 0.5)) / 6)];
      for (let k = 0; k < 6; k++) {
        const ends = [corner(k), corner((k + 1) % 6)];
        if (max(...ends.map(p => hypot(...p))) > TAU / 4) continue;
        const key = ends
          .map(p => p.map(v => v.toFixed(3)).join())
          .sort()
          .join('|');
        if (drawn.has(key)) continue;
        drawn.add(key);
        line(
          ...ends.map(([x, y]) => {
            const out = max(hypot(x, y), 1e-6);
            return [mx + (x / out) * sin(out) * radius, (y / out) * sin(out) * radius];
          }),
          0.0007,
        );
      }
    }
  const rim = k => [mx + cos((TAU * k) / 40) * radius, sin((TAU * k) / 40) * radius];
  for (let k = 0; k < 40; k++) line(rim(k), rim(k + 1), 0.0016);
  for (const [a, b] of [
    [
      [-0.37, -0.2],
      [0.37, -0.2],
    ],
    [
      [-0.37, 0.2],
      [0.37, 0.2],
    ],
    [
      [-0.37, -0.2],
      [-0.37, 0.2],
    ],
    [
      [0.37, -0.2],
      [0.37, 0.2],
    ],
    [
      [0.09, 0.2],
      [0.09, -0.2],
    ],
    [
      [0.09, 0.085],
      [0.37, 0.085],
    ],
    [
      [-0.142, 0.012],
      [-0.262, 0.165],
    ],
  ])
    line(a, b);
  const words = (text, x, y, size, bold = false) =>
    g.text('planline', text, [x, y, 0.003], size, [0, 0, 0], { bold });
  words('SITE PLAN', 0.23, 0.148, 0.06, true);
  words('SHEET 1 OF 1', 0.23, 0.108, 0.027);
  words('AREA TO BE SWEPT', 0.23, 0.05, 0.031);
  words('ALL OF IT', 0.23, 0.005, 0.062, true);
  words('CREW', 0.23, -0.058, 0.031);
  words('1', 0.23, -0.108, 0.078, true);
  words('YOU ARE HERE', -0.305, 0.176, 0.025, true);
  g.tube('orange', [-0.142, 0.012, 0.002], [-0.142, 0.012, 0.007], 0.0055, 0.0055, 10);
  return g.done();
}

// The name tag, the right way round to read.
export function nameTag(name) {
  const g = new Form();
  g.box('white', [0, 0, 0], [0.235, 0.12, 0.008], 0.004);
  g.box('rust', [0, 0.043, 0.002], [0.235, 0.034, 0.008], 0.003);
  const words = (color, text, x, y, z, size) =>
    g.text(color, text, [x, y, z], size, [0, 0, 0], { most: 0.215 });
  words('white', 'BCI', -0.088, 0.043, 0.0085, 0.03);
  words('ink', name.toUpperCase(), 0, 0.004, 0.0065, 0.044);
  words('ink', 'SUPER SENIOR JANITOR', 0, -0.036, 0.0065, 0.0275);
  return g.done();
}

// A thin rising trail over a wide, low skirt of kicked-up dust.
const RISING = 22;
export function launchSmoke() {
  const puffs = createPuffs(72, { opacity: 0.8, glow: 0.38, near: 1 });
  const whole = new T.Group();
  whole.add(puffs.mesh);
  // `height` is how far the ship has climbed, and `age` the seconds since it lit.
  whole.pose = (height, age) => {
    for (let i = 0; i < puffs.count; i++) {
      if (i < RISING) {
        const t = i / RISING;
        const size = (1.25 - t * 0.7) * min(1, height / 4) * (1 + age * 0.09);
        puffs.set(
          i,
          [sin(i * 2.2) * 0.3, cos(i * 2.2) * 0.35, 0.6 + t * max(0, height - 1.5)],
          max(0.01, size),
          i + age * 0.5,
          0xe9cdb2,
          0.95 - 0.25 * t,
        );
      } else {
        const n = i - RISING;
        const a = n * 2.4;
        const out = min(1, age / 2.4) * (1.2 + n * 0.17) + age * 0.25;
        const size = (1.5 - n * 0.012) * min(1, age * 1.6) * (1 + age * 0.12);
        puffs.set(
          i,
          [cos(a) * out, sin(a) * out * 0.85, 0.3 + size * 0.25 + 0.1 * age],
          [max(0.01, size * 1.2), max(0.01, size), max(0.01, size * 0.72)],
          i + age * 0.8,
          n % 3 ? 0xc98058 : 0xe3bd9c,
          0.95 * (1 - min(0.75, age * 0.07)),
        );
      }
    }
    puffs.done();
  };
  whole.free = puffs.dispose;
  return whole;
}
