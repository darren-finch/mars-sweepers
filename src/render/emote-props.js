// What a contractor holds, throws or kicks up during an emote. Nothing here is real: no dust
// is added to the world, and the broom is not one of their tools.
import * as T from 'three';
import { clamp, ease, mix } from './emote-moves.js';
import { held } from './equipment.js';
import { factoryPaint } from './factory-art.js';
import { Form } from './form.js';
import { surface } from './look.js';
import { robotBrush, robotGeometry } from './robot-art.js';

const { PI, abs, cos, exp, max, sin } = Math;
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
  mug: () =>
    drawn(f => {
      f.tube('white', [0, 0, -0.055], [0, 0, 0.055], 0.045, 0.052, 14, 0.004);
      f.ring('rust', [0, 0, 0.02], 0.051, 0.003, 0.018, 14, 'z');
      f.tube(0x3a2018, [0, 0, 0.05], [0, 0, 0.0565], 0.044, 0.044, 14);
      f.tube('rust', [0.048, 0, 0.03], [0.086, 0, 0.018], 0.008, 0.008, 6);
      f.tube('rust', [0.086, 0, 0.018], [0.082, 0, -0.022], 0.008, 0.008, 6);
      f.tube('rust', [0.082, 0, -0.022], [0.045, 0, -0.032], 0.008, 0.008, 6);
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
      f.box('paper', [0, 0, 0], [0.2, 0.004, 0.27], 0.001);
      f.box('rust', [0, -0.003, 0.085], [0.15, 0.003, 0.03], 0);
      for (let i = 0; i < 4; i++) f.box('gray', [0, -0.003, 0.03 - i * 0.035], [0.14, 0.003, 0.009], 0);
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

export function makeProp(name) {
  const prop = new T.Group();
  prop.add(MAKE[name]());
  prop.traverse(part => (part.castShadow = part.receiveShadow = true));
  return prop;
}

// `out` runs from 0, behind the back, to 1, in place. A broom is placed by its handle.
export function placeProp(prop, { head, way, roll = 0, chest, position, turn }, out) {
  const from = chest ? [0, 0.1, -0.2] : BEHIND;
  prop.visible = out > 0.01;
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
export const makeSlips = () => cloud(new T.BoxGeometry(1, 0.03, 0.66), 0xffffff, PAPERS);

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

// Memos dealt off a palm, or confetti from both hands. Each falls and turns by itself, and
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
    if (kind === 'memos')
      for (let i = 0; i < 10; i++)
        put(
          t + ago - 0.43 - i * 0.4286,
          [0, 1.25, 0.5],
          [-0.9 + 0.3 * sin(i * 2), 1.1, 1.1 + 0.3 * cos(i * 3)],
          0.17,
          i % 3 ? 0xfdf4e6 : 0xf0d9b8,
          i,
        );
    else
      for (const when of [1.93, 3.8, 5.68, 7.5])
        for (let i = 0; i < 48; i++)
          put(
            t + ago - when,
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
