// Every tool a contractor can hold. The business end is at the origin and the handle
// runs along +Z to the hand. `grip` is where the hand is, in metres.
import * as T from 'three';
import { grip as fist, toothbrush } from './cast.js';
import { Form, stand } from './form.js';
import { BLUE, box, cyl, DARK, GLOW, mk, RUST, sph, STEEL, tor, WHITE, YEL } from './models.js';

const { PI, cos, sin } = Math;
const STRAW = 0xc9a468;
const GLASS = 0x18303f;
const HEAT = { emissive: 0xff5717, emissiveIntensity: 2 };
const AMBER = { emissive: 0xffa02e, emissiveIntensity: 1.6 };
const GREEN = { emissive: 0x5effac, emissiveIntensity: 1.1 };
const AXIS = 0.05; // Height of the handle.
const along = mesh => ((mesh.rotation.x = PI / 2), mesh);

function kitOf(g) {
  const h = (g.head = new T.Group());
  g.add(h);
  const rod = (r, l, c, z = 0, y = AXIS) => along(mk(g, cyl(r, r, l), c, 0, y, z + l / 2));
  return {
    h,
    rod,
    ring: (r, t, c, z, light) => mk(h, tor(r, t), c, 0, AXIS, z, light),
    // A wrapped grip with a pommel, where the hand goes.
    // It is no thicker than a glove can close around.
    handle(z, r = 0.032, length = 0.26) {
      r = Math.min(r, 0.028 / viewScale(null, z));
      g.thick = r + 0.004;
      rod(r, length, DARK, z - length / 2);
      for (let i = 0; i < 4; i++)
        along(mk(g, cyl(r + 0.004, r + 0.004, 0.018), 0x4a4448, 0, AXIS, z - length / 2 + 0.05 + i * 0.055));
      along(mk(g, cyl(r + 0.01, r + 0.004, 0.03), STEEL, 0, AXIS, z + length / 2 + 0.01));
    },
    bristles(w, d, n, y, colors, tall = 0.13) {
      for (let k = 0; k < n; k++) {
        const x = -w / 2 + (w / n) * (k + 0.5);
        const tuft = mk(h, new T.BoxGeometry((w / n) * 0.86, tall, d), colors[k % colors.length], x, y, 0);
        tuft.rotation.z = (x / w) * 0.16;
        tuft.rotation.x = ((k * 37) % 5) * 0.02 - 0.04;
      }
    },
  };
}

// Long tools are drawn smaller, or they would fill the view. The hands never are.
const HAND = 0.92;
export const viewScale = (id, reach) =>
  reach > 2 ? 0.5 : id === 21 || id === 25 ? 0.68 : id === 0 || id === 1 ? 1 : 0.83;

// The first-person hands: the right one at the end of the handle with the thumb towards
// the business end. Anything long gets the left hand too, further up and from below.
function addHands(g, id, z, r) {
  const f = new Form();
  const big = HAND / viewScale(id, z);
  // Form axes: x is right, y is ahead and z is up. A tool's own +z runs back to the hand.
  const put = (at, side, elbow, back, { way = 1, ...more }) => {
    const from = [0, -at, AXIS];
    fist(
      f,
      from,
      [0, way, 0],
      from.map((v, k) => v + elbow[k] * big),
      back,
      {
        side,
        scale: big,
        exact: true,
        ...more,
      },
    );
  };
  put(z, 'right', [0.17, -0.42, -0.17], [0.8, 0, 0.6], { r, lean: 0.72 });
  // A pole is held from above, with the thumb back towards the player, as anyone sweeps.
  if (z > 2) put(z - 0.62, 'left', [-0.34, -0.36, -0.3], [-0.5, 0, 0.87], { r: 0.028, lean: 0.2, way: -1 });
  // A heavy barrel rests in the palm instead.
  const support = SUPPORT[id];
  if (support) put(support[0], 'left', [-0.36, -0.34, -0.3], [0.45, 0, -0.9], { r: support[1], lean: 0.25 });
  const arms = stand(f);
  arms.userData.hand = true;
  g.add(arms);
}
// Where the left hand holds the heavy ones, and how thick they are there.
const SUPPORT = {
  7: [0.62, 0.062],
  11: [0.62, 0.062],
  14: [0.62, 0.062],
  15: [0.95, 0.062],
  17: [0.42, 0.06],
  19: [0.62, 0.062],
};

function vacuum(g, { h, rod, ring, handle }, id) {
  const trim = { 7: RUST, 11: YEL, 14: BLUE, 15: BLUE, 19: 0xff7744 }[id];
  const light = id === 19 ? HEAT : GLOW;
  const length = id === 15 ? 1.35 : 0.85;
  // A flared mouth with a rubber lip, then a ribbed neck.
  along(mk(h, cyl(0.12, 0.25, 0.4), id === 11 ? DARK : BLUE, 0, AXIS, 0.1));
  ring(0.235, 0.034, DARK, -0.1);
  along(mk(h, cyl(0.19, 0.21, 0.02), 0x000000, 0, AXIS, -0.085));
  for (let k = 0; k < 6; k++)
    along(mk(h, cyl(0.105, 0.105, 0.034), k % 2 ? WHITE : trim, 0, AXIS, 0.33 + k * 0.045));
  // The barrel stops short of the grip behind it.
  rod(0.062, length - 0.64, STEEL, 0.5);
  along(mk(h, cyl(0.066, 0.045, 0.05), trim, 0, AXIS, length - 0.12));
  // The motor pod rides on top, with a gauge the player can read.
  mk(h, box(0.17, 0.16, 0.34), WHITE, 0, 0.19, 0.42);
  mk(h, box(0.18, 0.05, 0.35), trim, 0, 0.12, 0.42);
  for (let k = 0; k < 4; k++) mk(h, box(0.175, 0.014, 0.018), DARK, 0, 0.245, 0.33 + k * 0.04);
  mk(h, box(0.1, 0.012, 0.07), GLASS, 0, 0.274, 0.54);
  mk(h, box(0.07, 0.008, 0.014), 0xffffff, 0, 0.281, 0.54, light);
  const hose = new T.CatmullRomCurve3([
    new T.Vector3(0.08, 0.2, 0.58),
    new T.Vector3(0.2, 0.16, 0.74),
    new T.Vector3(0.17, -0.02, 0.98),
    new T.Vector3(0.1, -0.12, length + 0.55),
  ]);
  mk(g, new T.TubeGeometry(hose, 12, 0.036, 6), DARK);
  if (id === 7)
    for (const s of [-1, 1]) mk(h, box(0.07, 0.2, 0.26), RUST, s * 0.2, AXIS, 0.06).rotation.z = s * 0.12;
  if (id === 11)
    for (let k = 0; k < 10; k++) {
      const a = (PI * k) / 5;
      const tooth = mk(h, cyl(0.02, 0.055, 0.17, 5), YEL, 0.235 * sin(a), AXIS + 0.235 * cos(a), -0.17);
      tooth.rotation.x = PI / 2;
    }
  if (id === 14 || id === 15 || id === 19)
    for (let k = 0; k < 3; k++) ring(0.235 - k * 0.032, 0.013, trim, 0.01 + k * 0.09, light);
  if (id === 15) {
    // A scope, and a longer barrel braced to the body.
    along(mk(h, cyl(0.05, 0.05, 0.36), DARK, 0, 0.36, 0.42));
    along(mk(h, cyl(0.062, 0.062, 0.05), BLUE, 0, 0.36, 0.24));
    along(mk(h, cyl(0.045, 0.045, 0.02), 0xffffff, 0, 0.36, 0.215, GLOW));
    for (const z of [0.34, 0.52]) mk(h, box(0.04, 0.1, 0.04), STEEL, 0, 0.3, z);
  }
  if (id === 19)
    for (const s of [-1, 1])
      mk(h, cyl(0.045, 0.045, 0.3), 0xffffff, s * 0.12, 0.2, 0.42, HEAT).rotation.x = PI / 2;
  handle(length, 0.045, 0.3);
  return length;
}

// Wide heads on a long pole: magnets, teeth, sonic horns and heaters.
function wideHead(g, { h, rod, handle }, id) {
  const n = id === 5 ? 7 : 11;
  const trim = id === 10 ? YEL : id === 13 ? BLUE : RUST;
  const w = n * 0.145;
  mk(h, box(w, 0.13, 0.2), trim, 0, 0.11);
  mk(h, box(w + 0.03, 0.04, 0.22), WHITE, 0, 0.19);
  for (const s of [-1, 1]) mk(h, box(0.06, 0.2, 0.26), DARK, s * (w / 2 + 0.02), 0.09);
  mk(h, box(0.3, 0.2, 0.32), DARK, 0, 0.13, 0.13);
  mk(h, box(0.2, 0.06, 0.2), trim, 0, 0.25, 0.12);
  for (const s of [-1, 1])
    mk(h, box(0.05, 0.02, 0.05), 0xffffff, s * w * 0.36, 0.215, 0, id === 18 ? HEAT : GLOW);
  for (let k = 0; k < n; k++) {
    const x = (k - (n - 1) / 2) * 0.145;
    if (id === 5) {
      mk(h, box(0.045, 0.05, 0.36), STEEL, x, 0.05, -0.18).rotation.x = -0.12;
      mk(h, box(0.045, 0.16, 0.05), RUST, x, -0.03, -0.35);
    } else if (id === 6) {
      mk(h, box(0.132, 0.13, 0.26), k % 2 ? BLUE : RUST, x, 0, -0.05);
      mk(h, box(0.132, 0.045, 0.27), STEEL, x, -0.075, -0.05);
    } else if (id === 10) {
      mk(h, cyl(0.075, 0.075, 0.1, 6), STEEL, x, 0.0, -0.04);
      mk(h, cyl(0.07, 0.012, 0.18, 6), DARK, x, -0.13, -0.04);
    } else {
      mk(h, cyl(0.045, 0.062, 0.2), STEEL, x, 0.0, 0);
      mk(h, cyl(0.055, 0.074, 0.06), id === 18 ? YEL : WHITE, x, -0.11, 0, id === 18 ? HEAT : GLOW);
    }
  }
  rod(0.036, 2.05, STEEL, 0.2);
  for (const z of [0.34, 0.44, 1.6]) along(mk(g, cyl(0.05, 0.05, 0.05), trim, 0, AXIS, z));
  mk(g, box(0.09, 0.1, 0.24), WHITE, 0, 0.11, 1.52);
  mk(g, box(0.05, 0.012, 0.1), 0xffffff, 0, 0.166, 1.52, id === 18 ? HEAT : GREEN);
  handle(2.13, 0.04, 0.36);
  return 2.13;
}

function brushOf(g, { h, rod, handle, bristles }, id) {
  if (id === 0) {
    const f = new Form();
    // The back half of the handle sits in the hand; the bristles are at the origin.
    toothbrush(f, [0, -0.34, AXIS], [0, 1, 0], [0, 0, 1], 1.5);
    g.add(stand(f));
    return 0.36;
  }
  if (id === 1) {
    mk(h, box(0.36, 0.06, 0.17), RUST, 0, 0.09);
    mk(h, box(0.3, 0.03, 0.12), YEL, 0, 0.13);
    bristles(0.35, 0.15, 11, 0.01, [YEL, STRAW], 0.12);
    // A looped handle, like a floor brush from any cupboard.
    mk(h, box(0.05, 0.09, 0.07), RUST, 0, 0.12, 0.06);
    rod(0.026, 0.34, 0xb98a5c, 0.05);
    handle(0.42, 0.034, 0.24);
    return 0.42;
  }
  const wide = id === 3;
  const w = wide ? 1.7 : 0.95;
  mk(h, box(w, 0.07, 0.15), wide ? BLUE : RUST, 0, 0.14);
  mk(h, box(w * 0.98, 0.025, 0.09), WHITE, 0, 0.185);
  bristles(w, 0.13, wide ? 30 : 18, 0.045, wide ? [0x6f9cc0, WHITE, 0x6f9cc0] : [STRAW, YEL, STRAW]);
  mk(h, box(0.12, 0.1, 0.12), STEEL, 0, 0.19, 0.05);
  for (const s of [-1, 1]) {
    const brace = mk(h, box(0.022, 0.022, 0.46), STEEL, s * 0.16, 0.13, 0.22);
    brace.rotation.y = -s * 0.68;
    mk(h, cyl(0.02, 0.02, 0.03, 6), DARK, s * w * 0.4, 0.2);
  }
  rod(0.026, 2.35, wide ? STEEL : 0xb98a5c, 0.05);
  along(mk(g, cyl(0.034, 0.034, 0.12), wide ? BLUE : RUST, 0, AXIS, 0.42));
  handle(2.25, 0.032, 0.3);
  return 2.25;
}

const BUILD = {
  // The horseshoe magnet, barely big enough for a glove.
  4(g, { h, handle }) {
    mk(h, new T.TorusGeometry(0.12, 0.048, 6, 12, PI), RUST, 0, 0.08, 0).rotation.x = PI / 2;
    for (const x of [-0.12, 0.12]) {
      mk(h, box(0.094, 0.094, 0.18), RUST, x, 0.08, -0.09);
      mk(h, box(0.098, 0.098, 0.075), STEEL, x, 0.08, -0.215);
      mk(h, box(0.05, 0.012, 0.03), 0xffffff, x, 0.133, -0.1, GLOW);
    }
    handle(0.18, 0.03, 0.16);
    return 0.18;
  },
  8(g, { h, rod, handle }) {
    // The head crosses the handle: a long point below, curved back towards the hand, and a
    // chisel above.
    mk(h, box(0.12, 0.19, 0.17), RUST, 0, AXIS);
    for (const s of [-1, 1]) mk(h, box(0.132, 0.03, 0.182), YEL, 0, AXIS + s * 0.085);
    mk(h, cyl(0.064, 0.05, 0.2, 6), STEEL, 0, -0.13, 0.012).rotation.x = -0.12;
    mk(h, cyl(0.05, 0.005, 0.29, 6), DARK, 0, -0.355, 0.062).rotation.x = -0.27;
    mk(h, cyl(0.05, 0.064, 0.16, 6), STEEL, 0, 0.21, 0.01).rotation.x = 0.12;
    mk(h, box(0.14, 0.13, 0.036), DARK, 0, 0.33, 0.034).rotation.x = 0.24;
    mk(h, box(0.05, 0.05, 0.012), 0xffffff, 0, AXIS, -0.089, GLOW);
    rod(0.036, 0.66, 0xb98a5c, 0.06);
    along(mk(g, cyl(0.05, 0.05, 0.06), RUST, 0, AXIS, 0.2));
    handle(0.66, 0.042, 0.28);
    return 0.66;
  },
  // The rotary breaker: a guard over a ring of cutters that turn.
  9(g, { h, rod, handle }) {
    mk(h, cyl(0.86, 0.98, 0.14), BLUE, 0, 0.21);
    mk(h, cyl(0.99, 0.99, 0.05), WHITE, 0, 0.13);
    for (let k = 0; k < 6; k++) {
      const a = (k * PI) / 3;
      mk(h, box(0.09, 0.05, 0.56), 0x57c9d3, sin(a) * 0.56, 0.3, cos(a) * 0.56).rotation.y = a;
    }
    mk(h, cyl(0.28, 0.4, 0.24), RUST, 0, 0.4);
    mk(h, cyl(0.2, 0.24, 0.12), DARK, 0, 0.56);
    mk(h, box(0.05, 0.03, 0.05), 0xffffff, 0, 0.63, 0, AMBER);
    const p = (g.disc = new T.Group());
    h.add(p);
    for (let k = 0; k < 20; k++) {
      const a = (k * PI) / 10;
      const tooth = mk(p, box(0.13, 0.13, 0.1), k % 2 ? YEL : DARK, cos(a) * 0.93, 0.05, sin(a) * 0.93);
      tooth.rotation.y = -a;
    }
    rod(0.036, 2.0, STEEL, 0.25);
    along(mk(g, cyl(0.055, 0.055, 0.14), RUST, 0, AXIS, 0.5));
    handle(2.25, 0.036, 0.34);
    return 2.25;
  },
  // The leaf blower: a round engine with a pull cord and a long nozzle.
  20(g, { h, handle }) {
    along(mk(h, cyl(0.085, 0.07, 0.85), YEL, 0, AXIS, 0.145));
    // The end flattens into a wide lip, so it is plain which way the air goes.
    mk(h, box(0.3, 0.1, 0.17), DARK, 0, AXIS, -0.33);
    mk(h, box(0.26, 0.06, 0.02), 0x000000, 0, AXIS, -0.418);
    for (const z of [-0.18, 0.06, 0.3]) along(mk(h, cyl(0.094, 0.09, 0.035), WHITE, 0, AXIS, z));
    // The engine hangs below the pipe, where it hides nothing.
    mk(g, box(0.25, 0.25, 0.36), RUST, 0, -0.12, 0.56);
    mk(g, box(0.26, 0.06, 0.37), DARK, 0, -0.2, 0.56);
    for (const s of [-1, 1]) {
      mk(g, cyl(0.105, 0.105, 0.05), DARK, s * 0.14, -0.1, 0.56).rotation.z = PI / 2;
      mk(g, cyl(0.045, 0.045, 0.07), YEL, s * 0.15, -0.1, 0.56).rotation.z = PI / 2;
    }
    mk(g, box(0.09, 0.025, 0.05), 0xffffff, 0, 0.135, 0.5, AMBER);
    handle(0.95, 0.038, 0.24);
    return 0.95;
  },
  // The vacuum bomb: a ribbed ball with a fuse light, a lever and a pin.
  21(g, { h }) {
    mk(h, new T.IcosahedronGeometry(0.17, 1), BLUE, 0, 0.1);
    mk(h, tor(0.172, 0.026), WHITE, 0, 0.1).rotation.x = PI / 2;
    mk(h, tor(0.172, 0.018), DARK, 0, 0.1);
    mk(h, cyl(0.055, 0.075, 0.07), DARK, 0, 0.275);
    mk(h, box(0.05, 0.025, 0.17), YEL, 0, 0.315, 0.06).rotation.x = 0.35;
    mk(h, tor(0.035, 0.008), STEEL, 0.075, 0.29, 0);
    for (let k = 0; k < 4; k++) {
      const a = (k * PI) / 2 + PI / 4;
      mk(h, sph(0.03), 0xffffff, sin(a) * 0.155, 0.1, cos(a) * 0.155, k % 2 ? GLOW : AMBER);
    }
    return 0.2;
  },
  // The steam lance: a long insulated barrel, a boiler and a pressure dial.
  17(g, { h, rod, handle }) {
    rod(0.055, 1.25, WHITE, -0.5);
    along(mk(h, cyl(0.075, 0.105, 0.16), RUST, 0, AXIS, -0.5));
    along(mk(h, cyl(0.05, 0.05, 0.03), 0xffffff, 0, AXIS, -0.59, HEAT));
    for (let k = 0; k < 5; k++)
      along(mk(g, cyl(0.075, 0.075, 0.05), k % 2 ? STEEL : BLUE, 0, AXIS, -0.3 + k * 0.17));
    along(mk(g, cyl(0.12, 0.12, 0.42), RUST, 0, -0.03, 0.62));
    for (const z of [0.45, 0.79]) along(mk(g, cyl(0.128, 0.128, 0.05), DARK, 0, -0.03, z));
    along(mk(g, cyl(0.036, 0.036, 0.42), STEEL, 0, 0.17, 0.46));
    mk(g, cyl(0.07, 0.07, 0.05), WHITE, 0, 0.21, 0.66).rotation.x = 0.8;
    mk(g, cyl(0.055, 0.055, 0.02), 0xffffff, 0, 0.235, 0.683, AMBER).rotation.x = 0.8;
    handle(0.95, 0.042, 0.26);
    return 0.95;
  },
  // The resource monitor: a slate with its screen turned back toward the contractor.
  24(g, { h, handle }) {
    const slate = new T.Group();
    slate.position.set(0, 0.16, 0.02);
    slate.rotation.x = -0.32;
    h.add(slate);
    mk(slate, box(0.52, 0.35, 0.05), WHITE);
    for (const x of [-0.26, 0.26]) mk(slate, box(0.05, 0.38, 0.075), RUST, x);
    mk(slate, box(0.44, 0.28, 0.014), GLASS, 0, 0.005, 0.024);
    for (let k = 0; k < 5; k++)
      mk(
        slate,
        box(0.042, 0.05 + k * 0.03, 0.008),
        0xffffff,
        -0.17 + k * 0.055,
        -0.1 + k * 0.015,
        0.034,
        GLOW,
      );
    mk(slate, box(0.12, 0.018, 0.008), 0xffffff, 0.13, 0.09, 0.034, AMBER);
    for (const y of [0.05, 0.015, -0.02]) mk(slate, box(0.12, 0.012, 0.008), 0xffffff, 0.13, y, 0.034, GREEN);
    for (const x of [-0.12, 0, 0.12]) mk(slate, box(0.05, 0.022, 0.03), DARK, x, -0.158, 0.03);
    mk(slate, cyl(0.012, 0.012, 0.18, 6), STEEL, 0.2, 0.25, 0);
    mk(slate, sph(0.024), 0xffffff, 0.2, 0.35, 0, AMBER);
    mk(h, box(0.08, 0.1, 0.12), DARK, 0, 0.03, 0.05);
    handle(0.2, 0.034, 0.2);
    return 0.2;
  },
  // The strike designator: a folding dish, a feed horn and a covered switch.
  25(g, { h, rod, handle }) {
    along(mk(h, cyl(0.07, 0.26, 0.13), WHITE, 0, AXIS, -0.05));
    along(mk(h, cyl(0.2, 0.2, 0.02), STEEL, 0, AXIS, -0.105));
    mk(h, tor(0.25, 0.02), RUST, 0, AXIS, -0.115);
    along(mk(h, cyl(0.013, 0.013, 0.2, 6), STEEL, 0, AXIS, -0.19));
    mk(h, sph(0.034), 0xffffff, 0, AXIS, -0.3, { emissive: 0xff3a1c, emissiveIntensity: 2.2 });
    rod(0.045, 0.44, WHITE, 0);
    mk(h, box(0.17, 0.12, 0.24), BLUE, 0, 0.14, 0.22);
    mk(h, box(0.12, 0.012, 0.13), GLASS, 0, 0.206, 0.25);
    for (const r of [0.02, 0.045]) mk(h, tor(r, 0.005), 0xffffff, 0, 0.214, 0.25, GLOW).rotation.x = PI / 2;
    mk(h, box(0.05, 0.035, 0.05), RUST, 0, 0.215, 0.145);
    for (const s of [-1, 1]) {
      mk(h, box(0.21, 0.014, 0.13), 0x1f3f78, s * 0.2, 0.11, 0.22).rotation.z = s * 0.12;
      mk(h, box(0.215, 0.018, 0.012), WHITE, s * 0.2, 0.11, 0.22).rotation.z = s * 0.12;
    }
    handle(0.5, 0.038, 0.24);
    return 0.5;
  },
  hammer(g, { h, rod, handle }) {
    mk(h, box(0.17, 0.3, 0.18), STEEL, 0, AXIS);
    mk(h, box(0.2, 0.14, 0.21), YEL, 0, AXIS);
    for (const s of [-1, 1]) {
      mk(h, cyl(0.095, 0.095, 0.06, 8), RUST, 0, AXIS + s * 0.18);
      mk(h, cyl(0.135, 0.12, 0.1, 8), DARK, 0, AXIS + s * 0.25);
      mk(h, cyl(0.115, 0.115, 0.016, 8), STEEL, 0, AXIS + s * 0.306);
      mk(h, box(0.014, 0.06, 0.11), 0xffffff, s * 0.104, AXIS, 0, GLOW);
      for (const z of [-0.07, 0.07])
        mk(h, cyl(0.016, 0.016, 0.02, 6), DARK, s * 0.095, 0.15, z).rotation.z = PI / 2;
    }
    // A small level on top, because standards.
    mk(h, box(0.05, 0.03, 0.09), 0xffffff, 0, 0.2, 0.12, GREEN);
    rod(0.036, 0.66, YEL, 0.06);
    along(mk(g, cyl(0.05, 0.05, 0.05), DARK, 0, AXIS, 0.16));
    handle(0.66, 0.044, 0.3);
    return 0.66;
  },
};
// The wands: a coil of rings around a barrel. Sonic, heat and pulse.
function wand(g, { h, rod, ring, handle }, id) {
  const heat = id === 16,
    pulse = id === 22;
  const light = heat ? HEAT : GLOW;
  rod(0.055, 0.62, WHITE, -0.02);
  along(mk(h, cyl(0.075, 0.075, 0.05), DARK, 0, AXIS, -0.04));
  along(mk(h, cyl(0.045, 0.045, 0.03), 0xffffff, 0, AXIS, -0.075, light));
  for (let k = 0; k < 4; k++) {
    const r = pulse ? 0.25 - k * 0.04 : 0.105;
    ring(r, 0.022, heat ? RUST : BLUE, k * 0.11);
    ring(r - 0.012, 0.012, 0xffffff, k * 0.11 + 0.042, light);
    if (pulse) for (const s of [-1, 1]) mk(h, box(r * 0.9, 0.022, 0.022), STEEL, s * r * 0.5, AXIS, k * 0.11);
  }
  mk(h, box(0.11, 0.11, 0.24), heat ? RUST : BLUE, 0, 0.13, 0.5);
  mk(h, box(0.07, 0.01, 0.12), GLASS, 0, 0.19, 0.5);
  mk(h, box(0.05, 0.008, 0.02), 0xffffff, 0, 0.197, 0.5, light);
  if (heat) {
    mk(h, box(0.2, 0.17, 0.26), RUST, 0, AXIS, 0.36);
    for (let k = 0; k < 4; k++) mk(h, box(0.205, 0.1, 0.018), DARK, 0, AXIS, 0.28 + k * 0.05);
  }
  handle(0.69, 0.045, 0.27);
  return 0.69;
}

// Tools that are swung instead of pushed. `chop` lifts them slowly, from 0 to 1, and drops
// them fast.
const CHOP = 0.85; // Seconds.
export const SWUNG = new Set([8]);
export function chop(time) {
  const t = (time / CHOP) % 1;
  if (t < 0.6) return (1 - cos((PI * t) / 0.6)) / 2;
  return t < 0.76 ? 1 - ((t - 0.6) / 0.16) ** 2 : 0;
}

export function toolModel(id, hands = true) {
  const g = new T.Group();
  const parts = kitOf(g);
  const z =
    typeof id === 'number' && id < 4
      ? brushOf(g, parts, id)
      : [7, 11, 14, 15, 19].includes(id)
        ? vacuum(g, parts, id)
        : [5, 6, 10, 13, 18].includes(id)
          ? wideHead(g, parts, id)
          : [12, 16, 22].includes(id)
            ? wand(g, parts, id)
            : (id === 23 ? BUILD.hammer : BUILD[id])(g, parts);
  g.grip = z;
  if (hands) addHands(g, id, z, g.thick ?? 0.012);
  return g;
}
