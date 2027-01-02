// What a contractor holds, throws or kicks up during an emote. Nothing here is real: no dust
// is added to the world, and the broom is not one of their tools.
import * as T from 'three';
import { clamp, ease, mix } from './emote-moves.js';
import { HELD } from './emote-holds.js';
import { held } from './equipment.js';
import { factoryPaint } from './factory-art.js';
import { Form } from './form.js';
import { surface } from './look.js';
import { robotBrush, robotGeometry } from './robot-art.js';

const { PI, abs, cos, exp, max, sin } = Math;
const GOLD = 0xf2b632;
const BEHIND = [0, 0.95, -0.2]; // Where things are fetched from: behind the back.
const AHEAD = new T.Vector3(0, 0, 1);

// Shapes are drawn with Z up, like everything made with Form.
function drawn(draw) {
  const f = new Form({ matrix: new T.Matrix4().makeRotationX(-PI / 2) });
  draw(f);
  return f.done();
}

const MAKE = {
  broom: () => held(2, false),
  // Upside down, because it is a seat.
  bucket: () =>
    drawn(f => {
      f.tube(0x6f8fa8, [0, 0, 0.02], [0, 0, 0.4], 0.22, 0.17, 16, 0.01);
      for (const z of [0.13, 0.28]) f.ring(0x5d7b93, [0, 0, z], 0.215 - z * 0.13, 0.006, 0.014, 16, 'z');
      f.ring('rust', [0, 0, 0.018], 0.226, 0.012, 0.034, 16, 'z');
      f.tube('steel', [-0.235, 0, 0.05], [-0.17, -0.19, 0.03], 0.006);
      f.tube('steel', [0.235, 0, 0.05], [0.17, -0.19, 0.03], 0.006);
      f.tube('steel', [-0.17, -0.19, 0.03], [0.17, -0.19, 0.03], 0.006);
    }),
  // The handle is big enough for a glove.
  mug: () =>
    drawn(f => {
      f.tube('white', [0, 0, -0.06], [0, 0, 0.095], 0.049, 0.054, 14, 0.004);
      f.ring('rust', [0, 0, 0.068], 0.053, 0.003, 0.02, 14, 'z');
      f.tube(0x3a2018, [0, 0, 0.09], [0, 0, 0.0965], 0.046, 0.046, 14);
      f.tube('rust', [0.05, 0, 0.078], [0.1, 0, 0.078], 0.009, 0.009, 6);
      f.tube('rust', [0.1, 0, 0.078], [0.1, 0, -0.043], 0.009, 0.009, 6);
      f.tube('rust', [0.1, 0, -0.043], [0.047, 0, -0.043], 0.009, 0.009, 6);
    }),
  board: () =>
    drawn(f => {
      f.box('wood', [0, 0, 0], [0.24, 0.014, 0.32], 0.005);
      f.box('paper', [0, -0.01, -0.012], [0.21, 0.005, 0.27], 0.001);
      f.box('steel', [0, -0.014, 0.145], [0.09, 0.018, 0.032], 0.005);
      for (let i = 0; i < 3; i++) {
        f.box('ink', [-0.07, -0.0135, 0.07 - i * 0.075], [0.032, 0.003, 0.032], 0);
        f.box('paper', [-0.07, -0.0155, 0.07 - i * 0.075], [0.023, 0.002, 0.023], 0);
        f.box('gray', [0.025, -0.0135, 0.07 - i * 0.075], [0.105, 0.003, 0.011], 0);
      }
    }),
  pen: () =>
    drawn(f => {
      f.tube('blue', [0, 0, -0.06], [0, 0, 0.075], 0.008, 0.009, 8, 0.002);
      f.tube('ink', [0, 0, -0.078], [0, 0, -0.06], 0.002, 0.007, 8);
    }),
  letter: () =>
    drawn(f => {
      f.box('paper', [0, 0, 0], [0.26, 0.004, 0.34], 0.001);
      f.box('rust', [0, -0.003, 0.115], [0.19, 0.003, 0.036], 0);
      for (let i = 0; i < 5; i++) f.box('gray', [0, -0.003, 0.055 - i * 0.04], [0.17, 0.003, 0.01], 0);
    }),
  // A thick wad of certificates, each with a gold seal and a red border.
  stack: () =>
    drawn(f => {
      for (let i = 0; i < 6; i++) {
        const [x, y] = [0.003 * sin(i * 5), 0.003 * cos(i * 3)];
        f.box(i % 2 ? 'paper' : 0xe9d3a4, [x, y, -0.0175 + i * 0.007], [0.17, 0.11, 0.0066], 0.001);
      }
      f.box('rust', [0, 0, 0.0212], [0.15, 0.092, 0.001], 0);
      f.box('paper', [0, 0, 0.022], [0.14, 0.082, 0.001], 0);
      f.tube(GOLD, [0.04, -0.015, 0.0215], [0.04, -0.015, 0.025], 0.016, 0.015, 12);
      for (const y of [0.02, 0.005]) f.box('gray', [-0.02, y, 0.0228], [0.07, 0.006, 0.001], 0);
    }),
  crumb() {
    const robot = new T.Group();
    robot.add(new T.Mesh(robotGeometry('crumb', 1), factoryPaint()));
    const brush = robotBrush('crumb');
    for (const [x, y, z] of brush.at) {
      const part = new T.Mesh(brush.make(), factoryPaint());
      part.position.set(x, y, z);
      robot.add(part);
    }
    robot.scale.setScalar(0.62);
    return robot;
  },
};

// What is added to a thing while it is held: a tick in each box.
const PARTS = {
  board: () =>
    [0, 1, 2].map(i =>
      drawn(f => {
        const z = 0.07 - i * 0.075;
        f.tube(0x2f9e6d, [-0.083, -0.018, z], [-0.073, -0.018, z - 0.011], 0.004, 0.004, 6);
        f.tube(0x2f9e6d, [-0.073, -0.018, z - 0.011], [-0.05, -0.018, z + 0.019], 0.004, 0.004, 6);
      }),
    ),
};

export function makeProp(name) {
  const prop = new T.Group();
  prop.add(MAKE[name]());
  if (PARTS[name]) prop.add(...(prop.userData.parts = PARTS[name]()));
  prop.traverse(part => (part.castShadow = part.receiveShadow = true));
  return prop;
}

// `out` runs from 0, behind the back, to 1, in place. A broom is placed by its handle.
// A thing that is 'held' hangs from a hand, and stays as it is in there.
export function placeProp(prop, name, where, out) {
  prop.visible = out > 0.01;
  if (where === 'held') {
    const { position, turn } = HELD[name];
    prop.position.fromArray(position);
    prop.quaternion.copy(turn);
    return void prop.scale.setScalar(max(0.01, out));
  }
  const { head, way, roll = 0, chest, position, turn, parts = 0 } = where;
  const from = chest ? [0, 0.1, -0.2] : BEHIND;
  prop.userData.parts?.forEach((part, i) => (part.visible = i < parts));
  prop.position.fromArray(mix(from, head ?? position, out));
  prop.scale.setScalar(max(0.01, out));
  if (!head) return void prop.rotation.set(...turn);
  prop.quaternion.setFromUnitVectors(AHEAD, new T.Vector3(...way).normalize());
  prop.rotateZ(roll);
}

/* Dust and paper */

const GRAINS = 300;
const PAPERS = 200;
const LIFE = 1.1; // Seconds a puff lasts.
const FALL = 2.6; // And a slip of paper.
const CONFETTI = [0xb4481f, 0x7cc8ff, 0xf6b21f, 0xf4efe9, 0x2f9e6d];
const spot = new T.Object3D();
const tint = new T.Color();
// A number from 0 to 1 that looks like chance and never changes.
const chance = (i, k) => abs(sin(i * k) * 43758.5453) % 1;

function cloud(geometry, color, most) {
  const mesh = new T.InstancedMesh(
    geometry,
    surface(new T.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true })),
    most,
  );
  mesh.frustumCulled = false;
  mesh.count = 0;
  return mesh;
}
export const makeDust = () => cloud(new T.IcosahedronGeometry(1, 0), 0xd9804f, GRAINS);
// A certificate is a sheet with a gold seal. Both are painted onto one shape.
function certificate() {
  const parts = [
    [new T.BoxGeometry(1, 0.03, 0.66), 0xfdf4e6],
    [new T.BoxGeometry(0.9, 0.034, 0.56), 0xb4481f],
    [new T.BoxGeometry(0.84, 0.038, 0.5), 0xfdf4e6],
    [new T.CylinderGeometry(0.13, 0.13, 0.07, 10).translate(0.24, 0, 0.08), GOLD],
  ].map(([shape, color]) => [shape.toNonIndexed(), tint.set(color).toArray()]);
  const all = (name, from) =>
    new T.Float32BufferAttribute(
      parts.flatMap(part => from(part)),
      name === 'uv' ? 2 : 3,
    );
  const geometry = new T.BufferGeometry();
  for (const name of ['position', 'normal', 'uv'])
    geometry.setAttribute(
      name,
      all(name, ([shape]) => [...shape.getAttribute(name).array]),
    );
  const count = ([shape]) => shape.getAttribute('position').count;
  geometry.setAttribute(
    'color',
    all('color', part => Array.from({ length: count(part) }, () => part[1]).flat()),
  );
  return geometry;
}
export function makeSlips(kind) {
  const sheet = kind === 'certificates';
  const mesh = cloud(sheet ? certificate() : new T.BoxGeometry(1, 0.03, 0.66), 0xffffff, PAPERS);
  mesh.material.vertexColors = sheet;
  mesh.userData.kind = kind;
  return mesh;
}

export function blowDust(mesh, { puffs = [], swirl }, t) {
  let n = 0;
  const put = (x, y, z, r) => {
    spot.position.set(x, y, z);
    spot.rotation.set(n, n * 2, 0);
    spot.scale.setScalar(max(0.0001, r));
    spot.updateMatrix();
    mesh.setMatrixAt(n++, spot.matrix);
  };
  for (const [when, x, y, z] of puffs) {
    const age = t - when;
    if (age < 0 || age > LIFE) continue;
    for (let i = 0; i < 18; i++) {
      const a = 2 * PI * chance(i + when, 12.9898);
      const go = (0.1 + 0.28 * chance(i + when, 78.233)) * (1 - exp(-age * 4));
      const lift = (chance(i, 37.719) - 0.3) * go;
      put(
        x + cos(a) * go,
        max(0.02, y + lift - 0.9 * age * age),
        z + abs(sin(a)) * go,
        (0.008 + 0.014 * chance(i, 93.989)) * (1 - age / LIFE),
      );
    }
  }
  if (swirl) {
    const power = ease(t, 0.5, 2) - ease(t, 3.3, 4.4);
    // Scattered, so it never lines up into a neat spiral.
    if (power > 0.01)
      for (let i = 0; i < 260; i++) {
        const [one, two, three] = [12.9898, 78.233, 37.719].map(k => chance(i, k));
        const h = ((one + t * (0.2 + 0.3 * three)) % 1) * 1.9;
        const a = two * 2 * PI + t * (6 + 4 * three);
        const r = 0.42 + 0.3 * h + 0.25 * three;
        put(cos(a) * r, h * power + 0.03, sin(a) * r, 0.016 * power * (1 + 0.5 * sin(i * 3.3)));
      }
  }
  mesh.count = n;
  mesh.visible = n > 0;
  if (n) mesh.instanceMatrix.needsUpdate = true;
}

// Certificates dealt off a stack, or confetti from both hands. Each falls and turns by itself, and
// those still in the air when the loop starts again go on falling. `turns` counts the loops.
export function flySlips(mesh, kind, t, long, turns) {
  let n = 0;
  const put = (age, from, go, size, color, i) => {
    if (age < 0 || age > FALL || n >= PAPERS) return;
    const drag = (1 - exp(-age * 2.2)) / 2.2;
    const y = from[1] + go[1] * drag - 0.55 * max(0, age - 0.1) ** 1.4;
    const down = y < 0.03;
    spot.position.set(from[0] + go[0] * drag + 0.05 * sin(age * 5 + i), max(0.03, y), from[2] + go[2] * drag);
    spot.rotation.set(down ? 0 : age * 5 + i, i * 2, down ? 0 : age * 4);
    spot.scale.setScalar(size * clamp((FALL - age) * 3));
    spot.updateMatrix();
    mesh.setMatrixAt(n, spot.matrix);
    mesh.setColorAt(n++, tint.set(color));
  };
  for (const ago of turns ? [0, long] : [0]) {
    if (kind === 'certificates') {
      const slow = long / 16;
      for (let i = 0; i < 16; i++) {
        // Eight to one side, then eight to the other. See memoRain in emote-moves.js.
        const way = i < 8 ? -0.35 : 0.45;
        const when = (i < 8 ? 0.25 + i / 2 : 8.25 + (i - 8) / 2) * slow;
        const [s, c] = [sin(way), cos(way)];
        const out = 1.5 + 0.35 * cos(i * 3);
        const aside = 0.5 * sin(i * 2);
        put(
          t + ago - when,
          [0.45 * s, 1.34, 0.45 * c],
          [out * s + aside * c, 1.3, out * c - aside * s],
          0.17,
          0xffffff,
          i,
        );
      }
      for (let i = 0; i < 40; i++)
        put(
          t + ago - 14.75 * slow,
          [i % 2 ? 0.45 : -0.45, 1.75, 0.2],
          [1.9 * sin(i * 7.3), 2.3 + sin(i * 3.1), 0.5 + 1.6 * cos(i * 5.9)],
          0.17,
          0xffffff,
          i,
        );
    } else
      for (let n = 1; n <= 4; n++)
        for (let i = 0; i < 48; i++)
          put(
            t + ago - (n * long) / 4 - 0.05,
            [i % 2 ? 0.42 : -0.42, 1.85, 0.15],
            [1.6 * sin(i * 7.3), 2.2 + sin(i * 3.1), 1.4 * cos(i * 5.9)],
            0.05,
            CONFETTI[i % 5],
            i,
          );
  }
  mesh.count = n;
  mesh.visible = n > 0;
  if (!n) return;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
}
