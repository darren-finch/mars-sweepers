// Procedural models for tools, vehicles, machines, robots and relics.
import * as T from 'three';
import { M_ } from './renderer.js';
import { softBox, softDrum } from './soft-shapes.js';
import { cloth, trim } from './suits.js';
const { PI, cos, sin } = Math;

/* ---------- Model kit ---------- */
const mk = (g, geo, c, x = 0, y = 0, z = 0, o) => {
  const m = new T.Mesh(geo, typeof c === 'number' ? M_(c, o) : c);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  g.add(m);
  return m;
};
const box = softBox;
// Low poly on purpose: a round thing gets only as many sides as its size deserves.
const sidesFor = r => (r < 0.09 ? 6 : r < 0.3 ? 8 : r < 1 ? 10 : r < 2.4 ? 12 : r < 5 ? 18 : 24);
const cyl = (top, bottom, height, sides = 20) =>
  softDrum(top, bottom, height, sides <= 8 ? sides : sidesFor(Math.max(top, bottom)));
export const sph = (r, ...q) =>
  new T.SphereGeometry(r, ...(r < 0.1 ? [6, 4] : r < 0.5 ? [8, 6] : r < 2.5 ? [12, 7] : [24, 9]), ...q);
export const tor = (r, t) =>
  new T.TorusGeometry(r, t, r < 0.2 ? 5 : 6, r < 0.2 ? 10 : r < 1 ? 14 : r < 3 ? 20 : 36);
const WHITE = 0xf4efe9;
const BLUE = 0x2f8fe0;
export { mk, box, cyl, WHITE, BLUE };
export const RUST = 0xc9532a;
export const DARK = 0x33272e;
export const STEEL = 0x9aa0ab;
export const YEL = 0xf2b632;
export const GLOW = {
  emissive: 0x7cc8ff,
  emissiveIntensity: 1.3,
};

// Bake the kit's fixed pieces into one draw per material, retaining glass, lights
// and shadow flags. Run before placing the group; articulated models stay separate.
export function batchModel(group) {
  group.updateMatrixWorld(true);
  const batches = new Map();
  group.traverse(mesh => {
    if (!mesh.isMesh) return;
    const key = mesh.material.id * 2 + Number(mesh.castShadow);
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(mesh);
  });
  for (const parts of batches.values()) {
    if (parts.length === 1) continue;
    const positions = [];
    const normals = [];
    const indices = [];
    // Kit parts share one material and carry their paint on their corners.
    const painted = parts[0].geometry.hasAttribute('glow') ? { color: [], glow: [] } : {};
    for (const part of parts) {
      const geometry = part.geometry.applyMatrix4(part.matrixWorld);
      const offset = positions.length / 3;
      const { position, normal } = geometry.attributes;
      for (let i = 0; i < position.array.length; i++) {
        positions.push(position.array[i]);
        normals.push(normal.array[i]);
      }
      for (const key in painted) for (const v of geometry.attributes[key].array) painted[key].push(v);
      const count = geometry.index?.count ?? position.count;
      for (let i = 0; i < count; i++) indices.push(offset + (geometry.index?.array[i] ?? i));
      part.removeFromParent();
      geometry.dispose();
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
    for (const key in painted) geo.setAttribute(key, new T.Float32BufferAttribute(painted[key], 3));
    geo.setIndex(indices);
    mk(group, geo, parts[0].material).castShadow = parts[0].castShadow;
  }
  return group;
}

const wheel = (g, r, w, x, y, z) => {
  const m = mk(g, cyl(r, r, w, 18), DARK, x, y, z);
  m.rotation.z = PI / 2;
  const h = mk(g, cyl(r * 0.5, r * 0.5, w + 0.04, 12), STEEL, x, y, z);
  h.rotation.z = PI / 2;
  return m;
};
// The handle runs along z, so the striking faces point straight up and down.
function hammerHead(h) {
  mk(h, box(0.19, 0.36, 0.2), STEEL, 0, 0.05);
  mk(h, box(0.21, 0.13, 0.22), YEL, 0, 0.05);
  for (const s of [-1, 1]) {
    mk(h, cyl(0.105, 0.105, 0.05, 8), RUST, 0, 0.05 + s * 0.2);
    mk(h, cyl(0.14, 0.14, 0.1, 8), DARK, 0, 0.05 + s * 0.26);
    mk(h, cyl(0.12, 0.12, 0.014, 8), STEEL, 0, 0.05 + s * 0.316);
    mk(h, box(0.012, 0.055, 0.12), BLUE, s * 0.108, 0.05, 0, GLOW);
    for (const z of [-0.075, 0.075])
      mk(h, cyl(0.016, 0.016, 0.02, 6), DARK, s * 0.1, 0.16, z).rotation.z = PI / 2;
  }
}

// tools: business end at the origin, handle running along +z toward the hand
export function toolModel(id, hands = true) {
  // Keep the original nozzles, rotary head, blower, bomb and lance. Their
  // indices in the old parts kit are not the persistent equipment ids.
  const i = id < 4 ? id : { 7: 4, 9: 5, 11: 4, 14: 4, 15: 4, 17: 8, 19: 4, 20: 6, 21: 7 }[id];
  const g = new T.Group(),
    h = new T.Group();
  g.add(h);
  g.head = h;
  const rod = (r, l, c, z0 = 0) => {
    const m = mk(g, cyl(r, r, l, 12), c, 0, 0.05, z0 + l / 2);
    m.rotation.x = PI / 2;
    return m;
  };
  const tufts = (w, d, n, c, y) => {
    for (let k = 0; k < n; k++)
      mk(h, box((w / n) * 0.8, 0.13, d), k % 2 ? c : WHITE, -w / 2 + (w / n) * (k + 0.5), y, 0);
  };
  const glove = z => {
    g.grip = z;
    // Other contractors already have suit arms. The first-person sleeve is only for the local view.
    if (!hands) return;
    const a = mk(g, sph(0.085), cloth(WHITE), 0, 0.04, z);
    a.scale.set(1, 0.9, 1.3);
    const s = mk(g, cyl(0.075, 0.1, 0.5, 14), cloth(WHITE), 0.03, -0.02, z + 0.3);
    s.rotation.x = PI / 2;
    mk(g, tor(0.085, 0.02), trim(BLUE), 0.02, 0.01, z + 0.14);
    mk(g, tor(0.085, 0.009), RUST, 0.02, 0.01, z + 0.18);
    mk(g, sph(0.039), cloth(WHITE), -0.061, 0.068, z - 0.03).scale.z = 1.5;
  };
  if (i === 0) {
    rod(0.022, 0.62, BLUE);
    mk(h, box(0.09, 0.035, 0.24), BLUE, 0, 0.05, 0);
    for (let r = 0; r < 5; r++)
      for (let c = 0; c < 3; c++)
        mk(h, box(0.022, 0.075, 0.034), r % 2 ? 0x7cc8ff : WHITE, -0.029 + c * 0.029, 0, -0.09 + r * 0.045);
    glove(0.48);
  }
  if (i === 1) {
    mk(h, box(0.34, 0.07, 0.17), RUST, 0, 0.08, 0);
    tufts(0.34, 0.15, 9, YEL, 0);
    rod(0.03, 0.5, RUST);
    glove(0.42);
  }
  if (i === 2 || i === 3) {
    const w = i === 2 ? 0.95 : 1.7;
    mk(h, box(w, 0.09, 0.16), i === 2 ? RUST : BLUE, 0, 0.13, 0);
    tufts(w, 0.13, i === 2 ? 14 : 24, i === 2 ? YEL : 0x7cc8ff, 0.03);
    rod(0.028, 2.9, i === 2 ? 0xd9b07c : STEEL);
    glove(2.25);
  }
  if (i === 4) {
    const trim = { 7: RUST, 11: YEL, 14: BLUE, 15: BLUE, 19: 0xff7744 }[id];
    const c = mk(h, cyl(0.11, 0.24, 0.42, 20), BLUE, 0, 0.05, 0.1);
    c.rotation.x = PI / 2;
    mk(h, tor(0.235, 0.03), DARK, 0, 0.05, -0.1);
    const length = id === 15 ? 1.35 : 0.85;
    rod(0.06, length, STEEL, 0.2);
    rod(0.075, 0.5, DARK, length);
    for (let k = 0; k < 5; k++) mk(h, tor(0.077, 0.019), k % 2 ? WHITE : trim, 0, 0.05, 0.34 + k * 0.078);
    if (id === 7) {
      for (const x of [-0.18, 0.18]) mk(h, box(0.08, 0.18, 0.28), RUST, x, 0.05, 0.08);
    } else if (id === 11) {
      for (let k = 0; k < 10; k++) {
        const a = (PI * k) / 5;
        mk(h, box(0.09, 0.08, 0.16), YEL, 0.24 * sin(a), 0.05 + 0.24 * cos(a), -0.13).rotation.z = -a;
      }
    } else {
      const light = id === 19 ? { emissive: 0xff4612, emissiveIntensity: 2 } : GLOW;
      for (let k = 0; k < 3; k++) mk(h, tor(0.23 - k * 0.03, 0.015), trim, 0, 0.05, k * 0.09, light);
      if (id === 15) {
        mk(h, box(0.08, 0.14, 0.13), DARK, 0, 0.15, 0.77);
        rod(0.072, 0.35, WHITE, 0.6).position.y = 0.26;
        mk(h, tor(0.074, 0.019), BLUE, 0, 0.26, 0.95);
      }
    }
    glove(length);
  }
  if (i === 5) {
    mk(h, cyl(0.95, 1, 0.16, 36), BLUE, 0, 0.2, 0);
    mk(h, tor(0.97, 0.06), WHITE, 0, 0.14, 0).rotation.x = PI / 2;
    mk(h, cyl(0.3, 0.4, 0.3, 20), RUST, 0, 0.42, 0);
    const p = (g.disc = new T.Group());
    h.add(p);
    for (let k = 0; k < 20; k++)
      mk(p, box(0.12, 0.1, 0.12), k % 2 ? YEL : WHITE, cos(k * 0.314) * 0.92, 0.06, sin(k * 0.314) * 0.92);
    rod(0.035, 2.9, STEEL);
    glove(2.25);
  }
  if (i === 6) {
    const c = mk(h, cyl(0.09, 0.13, 0.7, 18), YEL, 0, 0.05, 0.15);
    c.rotation.x = PI / 2;
    mk(h, tor(0.1, 0.025), DARK, 0, 0.05, -0.2);
    mk(g, box(0.3, 0.34, 0.42), RUST, 0, 0.06, 0.62);
    const f = mk(g, cyl(0.12, 0.12, 0.34, 18), DARK, 0, 0.08, 0.62);
    f.rotation.z = PI / 2;
    mk(g, tor(0.11, 0.025), DARK, 0, 0.27, 0.7).rotation.y = PI / 2;
    glove(0.95);
  }
  if (i === 7) {
    mk(h, sph(0.17), BLUE, 0, 0.1, 0);
    mk(h, tor(0.175, 0.03), WHITE, 0, 0.1, 0).rotation.x = PI / 2;
    mk(h, cyl(0.05, 0.05, 0.08, 12), YEL, 0, 0.29, 0);
    mk(h, sph(0.05), 0xffffff, 0, 0.1, -0.16, GLOW);
    glove(0.2);
  }
  if (i === 8) {
    const b = rod(0.07, 1.3, WHITE, -0.5);
    mk(h, cyl(0.11, 0.09, 0.16, 18), RUST, 0, 0.05, -0.52).rotation.x = PI / 2;
    for (const z of [-0.2, 0.1, 0.4]) mk(g, tor(0.085, 0.02), BLUE, 0, 0.05, z);
    mk(g, box(0.16, 0.26, 0.4), RUST, 0, -0.02, 0.72);
    const q = mk(g, cyl(0.045, 0.045, 0.4, 14), DARK, 0, 0.2, 0.45);
    q.rotation.x = PI / 2;
    glove(0.9);
  }
  if (id === 4) {
    // The red enamel horseshoe is barely large enough for the contractor's glove.
    mk(h, new T.TorusGeometry(0.115, 0.045, 10, 22, PI), RUST, 0, 0.08, 0).rotation.x = PI / 2;
    for (const x of [-0.115, 0.115]) {
      mk(h, box(0.09, 0.09, 0.19), RUST, x, 0.08, -0.09);
      mk(h, box(0.092, 0.092, 0.07), STEEL, x, 0.08, -0.22);
    }
    glove(0.16);
  }
  if ([5, 6, 10, 13, 18].includes(id)) {
    const n = id === 5 ? 7 : 11;
    const trim = id === 10 ? YEL : id === 13 ? BLUE : RUST;
    const w = n * 0.145;
    mk(h, box(w, 0.14, 0.21), trim, 0, 0.1);
    mk(h, box(w + 0.02, 0.04, 0.22), WHITE, 0, 0.17);
    mk(h, box(0.28, 0.21, 0.36), DARK, 0, 0.11, 0.1);
    for (let k = 0; k < n; k++) {
      const x = (k - (n - 1) / 2) * 0.145;
      if (id === 5) {
        mk(h, box(0.05, 0.16, 0.34), STEEL, x, 0, -0.16).rotation.x = -0.27;
      } else if (id === 6) {
        mk(h, box(0.136, 0.14, 0.26), k % 2 ? BLUE : RUST, x, 0, -0.06);
        mk(h, box(0.13, 0.03, 0.26), STEEL, x, -0.07, -0.06);
      } else if (id === 10) {
        mk(h, cyl(0.08, 0.015, 0.23, 6), DARK, x, -0.07, -0.05);
      } else {
        const thermal = id === 18;
        const light = thermal ? { emissive: 0xff5717, emissiveIntensity: 2 } : GLOW;
        mk(h, cyl(0.052, 0.07, 0.23, 10), STEEL, x, 0, 0);
        mk(h, cyl(0.072, 0.072, 0.08, 10), thermal ? YEL : WHITE, x, -0.09, 0, light);
      }
    }
    rod(0.041, 2.5, STEEL);
    rod(0.061, 0.38, DARK, 1.86);
    for (const z of [0.33, 0.43, 1.83]) mk(g, tor(0.048, 0.018), trim, 0, 0.05, z);
    glove(2.13);
  }
  if (id === 24) {
    // A slate with its screen turned back toward the contractor.
    const slate = new T.Group();
    slate.position.set(0, 0.16, 0.02);
    slate.rotation.x = -0.32;
    h.add(slate);
    mk(slate, box(0.5, 0.34, 0.035), WHITE);
    for (const x of [-0.25, 0.25]) mk(slate, box(0.035, 0.36, 0.055), RUST, x);
    mk(slate, box(0.43, 0.27, 0.012), 0x12304a, 0, 0, 0.02);
    for (let k = 0; k < 4; k++)
      mk(slate, box(0.05, 0.05 + k * 0.032, 0.008), BLUE, -0.15 + k * 0.07, -0.09 + k * 0.016, 0.03, GLOW);
    mk(slate, box(0.11, 0.022, 0.008), YEL, 0.13, 0.08, 0.03);
    mk(slate, box(0.11, 0.022, 0.008), WHITE, 0.13, 0.04, 0.03);
    mk(slate, cyl(0.012, 0.012, 0.16, 6), STEEL, 0.2, 0.24, 0);
    mk(slate, sph(0.022), RUST, 0.2, 0.32, 0);
    rod(0.035, 0.26, DARK);
    glove(0.2);
  }
  if (id === 8 || id === 'hammer') {
    const hammer = id === 'hammer';
    rod(0.04, 0.81, hammer ? YEL : RUST);
    rod(0.057, 0.31, DARK, 0.53);
    if (hammer) hammerHead(h);
    else {
      mk(h, box(0.38, 0.19, 0.21), STEEL, 0, 0.05);
      for (const s of [-1, 1]) {
        mk(h, cyl(0.009, 0.1, 0.35, 6), DARK, s * 0.35, 0.05).rotation.z = (-s * PI) / 2;
        mk(h, box(0.032, 0.2, 0.22), RUST, s * 0.13, 0.05);
      }
      mk(h, box(0.13, 0.03, 0.11), BLUE, 0, 0.16, 0, GLOW);
    }
    glove(0.66);
  }
  // The strike designator: a handheld dish and a trigger.
  if (id === 25) {
    rod(0.05, 0.62, WHITE);
    rod(0.07, 0.24, DARK, 0.36);
    const dish = mk(h, cyl(0.24, 0.07, 0.12, 24), WHITE, 0, 0.05, -0.04);
    dish.rotation.x = -PI / 2;
    mk(h, tor(0.235, 0.018), RUST, 0, 0.05, -0.1);
    mk(h, cyl(0.012, 0.012, 0.2, 6), STEEL, 0, 0.05, -0.16).rotation.x = PI / 2;
    mk(h, sph(0.03), 0xff5a36, 0, 0.05, -0.27, { emissive: 0xff3a1c, emissiveIntensity: 2 });
    mk(h, box(0.16, 0.12, 0.2), BLUE, 0, 0.14, 0.2);
    mk(h, box(0.11, 0.012, 0.13), 0x12304a, 0, 0.205, 0.2, GLOW);
    for (const s of [-1, 1]) mk(h, box(0.2, 0.014, 0.12), 0x1f3f78, s * 0.2, 0.1, 0.22);
    glove(0.5);
  }
  if (id === 12 || id === 16 || id === 22) {
    const heat = id === 16,
      pulse = id === 22;
    const trim = heat ? RUST : BLUE;
    rod(0.065, 0.88, WHITE);
    rod(0.085, 0.26, DARK, 0.57);
    if (heat) {
      mk(h, box(0.23, 0.23, 0.35), RUST, 0, 0.06, 0.33);
      mk(h, box(0.12, 0.24, 0.16), DARK, 0, -0.07, 0.49).rotation.x = -0.3;
    }
    for (let k = 0; k < 4; k++) {
      const r = pulse ? 0.25 - k * 0.04 : 0.1;
      mk(h, tor(r, 0.021), trim, 0, 0.05, k * 0.11);
      mk(
        h,
        tor(r - 0.015, 0.012),
        WHITE,
        0,
        0.05,
        k * 0.11 + 0.043,
        heat ? { emissive: 0xff4811, emissiveIntensity: 2 } : GLOW,
      );
    }
    glove(0.69);
  }
  return g;
}
export function carModel(i) {
  const g = new T.Group(),
    sp = (g.spin = []);
  if (cars4[i]) {
    cars4[i](g, sp);
    return g;
  }
  if (i === 0) {
    mk(g, box(1.7, 0.5, 2.5), WHITE, 0, 0.85, 0.1);
    mk(g, box(1.74, 0.16, 2.54), RUST, 0, 0.72, 0.1);
    mk(g, box(1.3, 0.75, 0.95), RUST, 0, 1.4, 0.85);
    mk(g, box(0.75, 0.14, 0.7), DARK, 0, 1.18, -0.15);
    mk(g, box(0.75, 0.7, 0.14), DARK, 0, 1.5, 0.25);
    const s = mk(g, tor(0.2, 0.035), DARK, 0, 1.5, -0.65);
    s.rotation.x = -1;
    mk(g, cyl(0.04, 0.04, 0.5, 8), STEEL, 0, 1.28, -0.82).rotation.x = 0.5;
    for (const x of [-0.95, 0.95]) {
      wheel(g, 0.45, 0.3, x, 0.45, 0.95);
      wheel(g, 0.36, 0.26, x, 0.36, -0.75);
      const b = mk(g, cyl(0.62, 0.7, 0.16, 24), YEL, x * 1.25, 0.14, -1.75);
      sp.push(b);
      for (let k = 0; k < 8; k++) {
        const t = mk(b, box(0.09, 0.12, 0.09), DARK, cos(k * 0.785) * 0.6, -0.05, sin(k * 0.785) * 0.6);
      }
      mk(g, box(0.12, 0.1, 1), STEEL, x * 1.1, 0.5, -1.4);
    }
    for (const x of [-0.55, 0.55]) mk(g, sph(0.11), 0xffffff, x, 0.95, -1.18, GLOW);
  } else {
    mk(g, box(3.2, 0.9, 5.6), WHITE, 0, 1.7, 0.3);
    mk(g, box(3.26, 0.28, 5.66), BLUE, 0, 1.42, 0.3);
    const t = mk(g, cyl(1.35, 1.35, 3.5, 28), WHITE, 0, 2.9, 1.2);
    t.rotation.x = PI / 2;
    for (const z of [-0.2, 1.2, 2.6]) {
      const q = mk(g, tor(1.36, 0.07), BLUE, 0, 2.9, z);
    }
    mk(g, box(2.5, 1.4, 1.5), WHITE, 0, 2.75, -1.6);
    mk(g, box(2.3, 0.8, 0.1), 0x18303f, 0, 2.95, -2.36, {
      roughness: 0.15,
      metalness: 0.3,
    });
    mk(g, box(2.6, 0.12, 1.7), BLUE, 0, 3.5, -1.6);
    for (const x of [-1.85, 1.85]) for (const z of [-1.5, 0.5, 2.4]) wheel(g, 0.85, 0.65, x, 0.85, z);
    mk(g, box(5.5, 0.6, 0.9), RUST, 0, 0.55, -3.7);
    mk(g, box(5.6, 0.18, 1.1), DARK, 0, 0.2, -3.7);
    const r = mk(g, cyl(0.32, 0.32, 5.4, 14), YEL, 0, 0.36, -4.15);
    r.rotation.z = PI / 2;
    r.roll = 1;
    sp.push(r);
    for (let k = 0; k < 10; k++) {
      const a = (k * PI) / 5;
      mk(r, box(0.07, 5.35, 0.07), k % 2 ? WHITE : DARK, cos(a) * 0.32, 0, sin(a) * 0.32);
    }
    for (const x of [-1.1, 1.1]) {
      mk(g, box(0.25, 0.25, 1.6), STEEL, x, 1.05, -3);
      mk(g, sph(0.17), 0xffffff, x, 3.62, -2.3, GLOW);
    }
    const b = mk(g, cyl(0.14, 0.14, 0.25, 12), YEL, 0.9, 3.7, -1.2, {
      emissive: 0xf2b632,
      emissiveIntensity: 1,
    });
  }
  return g;
}
const cars4 = [
  null,
  (g, sp) => {
    mk(g, box(1.5, 0.35, 2.7), RUST, 0, 0.75, 0);
    mk(g, box(1.35, 0.5, 1), WHITE, 0, 1.05, 0.8);
    mk(g, box(1.2, 0.35, 0.75), DARK, 0, 1.42, 0.85);
    mk(g, box(0.5, 0.5, 0.12), DARK, 0, 1.2, 0.22);
    const s = mk(g, tor(0.18, 0.03), DARK, 0, 1.25, -0.45);
    s.rotation.x = -1;
    for (const x of [-0.65, 0.65]) {
      for (const z of [-0.5, 0.35]) {
        const b = mk(g, cyl(0.04, 0.04, 1.5, 8), STEEL, x, 1.65, z);
      }
      mk(g, box(0.07, 0.07, 1), STEEL, x, 2.4, -0.08);
    }
    mk(g, box(1.4, 0.06, 1), WHITE, 0, 2.45, -0.08);
    for (const x of [-0.95, 0.95]) {
      wheel(g, 0.5, 0.34, x, 0.5, 1);
      wheel(g, 0.5, 0.34, x, 0.5, -1);
    }
    mk(g, box(1.9, 0.2, 0.35), BLUE, 0, 0.35, -1.75);
    const r = mk(g, cyl(0.16, 0.16, 3, 12), YEL, 0, 0.18, -1.95);
    r.rotation.z = PI / 2;
    r.roll = 1;
    sp.push(r);
    for (let k = 0; k < 6; k++)
      mk(r, box(0.05, 2.95, 0.05), k % 2 ? WHITE : DARK, cos(k * 1.047) * 0.16, 0, sin(k * 1.047) * 0.16);
    for (const x of [-0.45, 0.45]) mk(g, sph(0.13), 0xffffff, x, 0.85, -1.38, GLOW);
  },
  (g, sp) => {
    mk(g, box(2, 0.6, 3.2), BLUE, 0, 1.05, 0.2);
    mk(g, box(2.04, 0.16, 3.24), WHITE, 0, 0.82, 0.2);
    mk(g, cyl(0.85, 0.85, 1.7, 22), WHITE, 0, 1.75, 0.9).rotation.z = PI / 2;
    mk(g, box(1.5, 1, 1.1), WHITE, 0, 1.75, -0.75);
    mk(g, box(1.35, 0.55, 0.08), 0x18303f, 0, 1.9, -1.32, {
      roughness: 0.15,
      metalness: 0.3,
    });
    for (const x of [-1.25, 1.25]) {
      wheel(g, 0.62, 0.45, x, 0.62, 1.3);
      wheel(g, 0.62, 0.45, x, 0.62, -0.9);
      const a = mk(g, box(1.9, 0.16, 0.2), STEEL, x * 1.2, 0.75, -2.1);
      a.rotation.y = x > 0 ? 0.35 : -0.35;
      const b = mk(g, cyl(1.05, 1.15, 0.18, 26), YEL, x * 1.15, 0.16, -2.6);
      sp.push(b);
      for (let k = 0; k < 10; k++)
        mk(b, box(0.13, 0.14, 0.13), DARK, cos(k * 0.628) * 1.02, -0.05, sin(k * 0.628) * 1.02);
      mk(g, cyl(0.06, 0.06, 0.7, 8), STEEL, x * 1.15, 0.5, -2.6);
      mk(g, sph(0.13), 0xffffff, x * 0.55, 1.15, -1.45, GLOW);
    }
  },
  (g, sp) => {
    mk(g, box(2.6, 1, 3.4), YEL, 0, 1.7, 1);
    mk(g, box(2.64, 0.2, 3.44), DARK, 0, 1.35, 1);
    mk(g, box(1.9, 1.3, 1.5), WHITE, 0, 2.8, 0.1);
    mk(g, box(1.7, 0.75, 0.08), 0x18303f, 0, 2.95, -0.68, {
      roughness: 0.15,
      metalness: 0.3,
    });
    mk(g, box(2.1, 0.12, 1.7), RUST, 0, 3.5, 0.1);
    mk(g, cyl(0.14, 0.14, 1.1, 10), DARK, 0.8, 2.7, 2.1);
    for (const x of [-1.55, 1.55]) {
      wheel(g, 1.05, 0.6, x, 1.05, 1.9);
      mk(g, box(0.3, 0.35, 3), YEL, x * 2.05, 1.25, -1.6);
      mk(g, box(1.9, 0.3, 0.3), YEL, x * 1.45, 1.25, -0.2);
    }
    const d = mk(g, cyl(1.25, 1.25, 5.2, 30), RUST, 0, 1.25, -2.7);
    d.rotation.z = PI / 2;
    sp.push(d);
    d.roll = 1;
    for (let k = 0; k < 14; k++) {
      const a = k * 0.449;
      for (let j = 0; j < 6; j++)
        mk(
          d,
          box(0.12, 0.5, 0.12),
          k % 2 ? WHITE : DARK,
          cos(a) * 1.27,
          (-2.5 + j + (k % 2) * 0.4) * 0.86,
          sin(a) * 1.27,
        );
    }
  },
  null,
  (g, sp) => {
    const b = mk(g, sph(1.9), RUST, 0, 2.7, 0);
    b.scale.set(1.15, 0.62, 1);
    mk(g, sph(1.95, 0, 6.3, 0, 1.2), WHITE, 0, 2.75, 0.15).scale.set(1.1, 0.7, 0.95);
    for (const x of [-0.55, 0.55]) {
      mk(g, cyl(0.09, 0.09, 0.9, 8), STEEL, x, 3.9, -1.1);
      mk(g, sph(0.3), 0xffffff, x, 4.4, -1.15);
      mk(g, sph(0.15), DARK, x, 4.44, -1.4);
    }
    g.legs = [];
    for (const s of [-1, 1])
      for (let k = 0; k < 3; k++) {
        const l = new T.Group();
        l.position.set(s * 1.7, 2.5, -1.1 + k * 1.15);
        l.s = s;
        g.add(l);
        const a = mk(l, cyl(0.16, 0.2, 1.9, 10), RUST, s * 0.75, 0.35, 0);
        a.rotation.z = -s * 1.15;
        const c = mk(l, cyl(0.09, 0.17, 2.9, 10), DARK, s * 1.75, -0.8, 0);
        c.rotation.z = s * 0.16;
        mk(l, sph(0.24), YEL, s * 1.6, 0.65, 0);
        mk(l, cyl(0.3, 0.36, 0.16, 14), STEEL, s * 1.98, -2.35, 0);
        g.legs.push(l);
      }
    for (const s of [-1, 1]) {
      const a = mk(g, cyl(0.16, 0.2, 2, 10), RUST, s * 1.8, 1.9, -2.25);
      a.rotation.set(1.1, 0, -s * 0.3);
      mk(g, sph(0.27), YEL, s * 2.1, 1.45, -3.2);
      mk(g, cyl(0.12, 0.12, 1.2, 10), STEEL, s * 2.1, 0.85, -3.2);
      const d = mk(g, cyl(1.7, 1.8, 0.2, 28), BLUE, s * 2.1, 0.2, -3.2);
      sp.push(d);
      for (let k = 0; k < 12; k++)
        mk(d, box(0.16, 0.16, 0.16), WHITE, cos(k * 0.524) * 1.62, -0.06, sin(k * 0.524) * 1.62);
    }
  },
  (g, sp) => {
    const b = mk(g, sph(1.6), WHITE, 0, 1.5, 0);
    b.scale.set(1.25, 0.55, 2.1);
    const c = mk(g, sph(0.95), 0x18303f, 0, 2.1, -0.9, {
      roughness: 0.1,
      metalness: 0.4,
    });
    c.scale.set(0.95, 0.75, 1.3);
    mk(g, box(6.4, 0.16, 1.5), BLUE, 0, 1.35, 0.5);
    for (const x of [-3, 3]) {
      mk(g, box(0.14, 1.2, 1.3), RUST, x, 1.75, 0.9);
      const e = mk(g, cyl(0.75, 0.85, 0.5, 24), DARK, x, 1.05, 0.4);
      const f = mk(g, cyl(0.6, 0.6, 0.52, 20), 0xffffff, x, 1.03, 0.4, GLOW);
      sp.push(f);
    }
    mk(g, cyl(0.5, 0.35, 1, 18), DARK, 0, 1.6, 3.2).rotation.x = PI / 2;
    const r = mk(g, box(6.6, 0.2, 0.7), YEL, 0, 0.55, -2.5);
    for (let k = 0; k < 9; k++) mk(g, cyl(0.18, 0.4, 0.6, 12), STEEL, -2.9 + k * 0.72, 0.25, -2.6);
    mk(g, box(0.3, 0.8, 0.3), STEEL, 0, 1, -2.4);
    mk(g, box(0.16, 1.3, 1), RUST, 0, 2.6, 2.2);
  },
  (g, sp) => {
    mk(g, box(7, 3, 10), RUST, 0, 4.2, 1.5);
    mk(g, box(7.1, 0.4, 10.1), DARK, 0, 3.1, 1.5);
    mk(g, box(6, 2, 6.5), WHITE, 0, 6.6, 2.6);
    for (const z of [0, 2.4, 4.8]) {
      const t = mk(g, cyl(0.9, 1.1, 2.4, 20), STEEL, -1.8, 8.4, z);
      mk(g, cyl(0.9, 1.1, 2.4, 20), STEEL, 1.8, 8.4, z);
      mk(g, tor(0.95, 0.12), BLUE, -1.8, 9.5, z).rotation.x = PI / 2;
      mk(g, tor(0.95, 0.12), BLUE, 1.8, 9.5, z).rotation.x = PI / 2;
    }
    mk(g, box(3.4, 1.9, 2.4), WHITE, 0, 6.6, -2.6);
    mk(g, box(3.2, 1, 0.1), 0x18303f, 0, 6.8, -3.82, {
      roughness: 0.15,
      metalness: 0.3,
    });
    for (const x of [-3.9, 3.9]) {
      mk(g, box(1.8, 2.2, 10.6), DARK, x, 1.4, 1.5);
      for (let k = 0; k < 5; k++) wheel(g, 0.95, 1.9, x, 1.1, -2.4 + k * 1.95);
      for (let k = 0; k < 9; k++) mk(g, box(1.95, 0.16, 0.5), STEEL, x, 2.55, -3.2 + k * 1.15);
    }
    mk(g, box(10.4, 1.6, 1.8), YEL, 0, 1.5, -6.6);
    mk(g, box(10.6, 0.3, 2.2), DARK, 0, 0.7, -6.6);
    const r = mk(g, cyl(0.85, 0.85, 10, 20), WHITE, 0, 0.9, -7.9);
    r.rotation.z = PI / 2;
    r.roll = 1;
    sp.push(r);
    for (let k = 0; k < 8; k++)
      for (let j = 0; j < 14; j++)
        mk(
          r,
          box(0.2, 0.24, 0.2),
          k % 2 ? RUST : DARK,
          cos(k * 0.785) * 0.88,
          (-6.8 + j + (k % 2) * 0.4) * 0.69,
          sin(k * 0.785) * 0.88,
        );
    for (const x of [-2.6, 2.6]) {
      mk(g, box(0.8, 0.8, 3.4), STEEL, x, 2.6, -4.6);
      mk(g, sph(0.4), 0xffffff, x, 5, -3.6, GLOW);
    }
    for (let k = 0; k < 3; k++)
      mk(g, cyl(0.18, 0.18, 0.35, 12), YEL, -1.2 + k * 1.2, 7.75, -2.6, {
        emissive: 0xf2b632,
        emissiveIntensity: 1,
      });
  },
  // The Skim plow: a wide snow blade with a brush behind it, on four big wheels.
  (g, sp) => {
    mk(g, box(2.7, 0.8, 4.4), WHITE, 0, 1.55, 0.7);
    mk(g, box(2.76, 0.22, 4.46), RUST, 0, 1.24, 0.7);
    mk(g, box(2.1, 1.25, 1.6), WHITE, 0, 2.55, -0.5);
    mk(g, box(1.9, 0.72, 0.08), 0x18303f, 0, 2.7, -1.33, { roughness: 0.15, metalness: 0.3 });
    for (const x of [-1.07, 1.07])
      mk(g, box(0.06, 0.66, 1.1), 0x18303f, x, 2.72, -0.5, { roughness: 0.15, metalness: 0.3 });
    mk(g, box(2.3, 0.14, 1.85), RUST, 0, 3.24, -0.5);
    const tank = mk(g, cyl(0.86, 0.86, 2.3, 24), WHITE, 0, 2.5, 1.7);
    tank.rotation.x = PI / 2;
    for (const z of [0.8, 2.6]) mk(g, tor(0.87, 0.06), YEL, 0, 2.5, z);
    for (const x of [-1.6, 1.6]) for (const z of [-0.7, 2]) wheel(g, 0.95, 0.6, x, 0.95, z);
    for (const s of [-1, 1]) {
      const blade = new T.Group();
      blade.position.set(s * 2.24, 0, -3.35);
      blade.rotation.y = -s * 0.2;
      g.add(blade);
      mk(blade, box(4.65, 0.95, 0.14), YEL, 0, 0.72).rotation.x = -0.24;
      mk(blade, box(4.65, 0.2, 0.2), DARK, 0, 0.16, -0.1);
      mk(blade, box(4.65, 0.12, 0.24), WHITE, 0, 1.2, 0.12);
      for (let k = -2; k <= 2; k++) mk(blade, box(0.12, 0.8, 0.28), STEEL, k * 0.95, 0.7, 0.2);
      mk(g, box(0.24, 0.24, 1.9), STEEL, s * 0.95, 0.95, -2.3);
      mk(g, sph(0.15), 0xffffff, s * 0.85, 3.4, -1.2, GLOW);
      mk(g, cyl(0.03, 0.03, 1.1, 6), STEEL, s * 4.4, 1.6, -2.85);
      mk(g, box(0.05, 0.3, 0.4), RUST, s * 4.4, 2.05, -2.7);
    }
    const roll = mk(g, cyl(0.24, 0.24, 8.6, 14), RUST, 0, 0.27, -2.55);
    roll.rotation.z = PI / 2;
    roll.roll = 1;
    sp.push(roll);
    for (let k = 0; k < 10; k++) {
      const a = (k * PI) / 5;
      mk(roll, box(0.06, 8.5, 0.06), k % 2 ? WHITE : DARK, cos(a) * 0.25, 0, sin(a) * 0.25);
    }
    mk(g, cyl(0.13, 0.13, 0.24, 12), YEL, 0.75, 3.42, -0.3, { emissive: 0xf2b632, emissiveIntensity: 1 });
  },
];
export function machModel(k) {
  if (!k) return hopModel();
  const g = new T.Group(),
    hot = (c, i = 2) =>
      new T.MeshStandardMaterial({
        color: c,
        emissive: c,
        emissiveIntensity: i,
      }),
    leg = (w, h) => {
      for (const x of [-w, w]) for (const z of [-w, w]) mk(g, box(0.16, h, 0.16), STEEL, x, h / 2, z);
    };
  mk(g, cyl(1.95, 2.1, 0.24, 28), 0x565b6b, 0, 0.1, 0);
  if (k === 1) {
    mk(g, cyl(1.35, 1.65, 2.1, 24), RUST, 0, 1.25, 0);
    mk(g, cyl(0.4, 1.35, 0.8, 24), RUST, 0, 2.7, 0);
    mk(g, cyl(0.34, 0.4, 1.3, 16), DARK, 0, 3.6, 0);
    const f = mk(g, box(0.95, 0.75, 0.2), hot(0xff7a2c), 0, 0.8, 1.5);
    mk(g, tor(1.5, 0.09), WHITE, 0, 1.75, 0).rotation.x = PI / 2;
    g.work = b => (f.material.emissiveIntensity = 0.4 + b * 2.6);
  }
  if (k === 2) {
    const c = mk(g, cyl(1.3, 0.95, 1.5, 24), DARK, 0, 1.5, 0);
    mk(g, tor(1.3, 0.13), STEEL, 0, 2.25, 0).rotation.x = PI / 2;
    const f = mk(g, cyl(1.15, 1.15, 0.08, 24), hot(0xffb03c), 0, 2.24, 0);
    for (const x of [-1.5, 1.5]) {
      mk(g, box(0.3, 3.4, 0.5), BLUE, x, 1.8, 0);
    }
    mk(g, box(3.4, 0.35, 0.6), BLUE, 0, 3.5, 0);
    mk(g, cyl(0.09, 0.09, 1.1, 8), STEEL, 0, 2.9, 0);
    g.work = b => (f.material.emissiveIntensity = 0.3 + b * 3);
  }
  if (k === 3) {
    for (const x of [-0.75, 0.75]) {
      mk(g, cyl(0.65, 0.65, 2.3, 22), WHITE, x, 1.45, 0);
      mk(g, sph(0.65, 0, 6.3, 0, 1.57), WHITE, x, 2.6, 0);
      mk(g, tor(0.66, 0.07), BLUE, x, 2.1, 0).rotation.x = PI / 2;
    }
    const f = mk(g, box(0.5, 1.5, 0.1), hot(0x3fa8ff, 1), 0, 1.5, 0.62);
    mk(g, tor(0.5, 0.09), STEEL, 0, 2.9, 0);
    g.work = b => (f.material.emissiveIntensity = 0.3 + b * 2);
  }
  if (k === 4) {
    mk(g, box(2.6, 1.1, 2.2), WHITE, 0, 0.8, 0);
    mk(g, box(2.7, 0.16, 2.3), BLUE, 0, 1.4, 0);
    const a = new T.Group();
    a.position.set(0, 1.5, 0);
    g.add(a);
    mk(a, cyl(0.35, 0.45, 0.4, 16), RUST, 0, 0.2, 0);
    const b = mk(a, box(0.22, 1.4, 0.22), RUST, 0, 0.95, 0);
    b.rotation.x = 0.4;
    const c = mk(a, box(0.18, 1.2, 0.18), YEL, 0, 1.75, 0.65);
    c.rotation.x = 1.5;
    mk(a, box(0.4, 0.3, 0.3), DARK, 0, 1.65, 1.25);
    const f = mk(g, box(0.5, 0.2, 0.1), hot(0x7cff9a, 1), 0.8, 1, 1.12);
    g.work = (q, dt) => {
      a.rotation.y += q * dt * 2.6;
      f.material.emissiveIntensity = 0.2 + q * 2;
    };
  }
  if (k === 5) {
    mk(g, box(3, 1.7, 2.6), RUST, 0, 1.05, 0);
    mk(g, box(3.1, 0.18, 2.7), WHITE, 0, 1.95, 0);
    const c = mk(g, cyl(0.75, 0.75, 2.4, 24), STEEL, 0, 2.6, 0);
    c.rotation.z = PI / 2;
    const w = [-1, 1].map(s => {
      const q = mk(g, cyl(0.9, 0.9, 0.2, 8), YEL, s * 1.3, 2.6, 0);
      q.rotation.z = PI / 2;
      return q;
    });
    const f = mk(g, box(1.6, 0.5, 0.1), hot(0xff9a3c), 0, 1, 1.32);
    mk(g, cyl(0.2, 0.24, 1.5, 12), DARK, -1, 2.9, -1);
    g.work = (b, dt) => {
      w.forEach(q => (q.rotation.x += b * dt * 4));
      f.material.emissiveIntensity = 0.3 + b * 2;
    };
  }
  if (k === 6) {
    leg(1.5, 1.6);
    mk(g, box(3.3, 0.3, 3.3), STEEL, 0, 1.6, 0);
    mk(g, cyl(0.75, 0.85, 3.2, 24), WHITE, 0.35, 3.4, 0);
    mk(g, new T.ConeGeometry(0.75, 1.3, 24), RUST, 0.35, 5.65, 0);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.09,
        q = mk(g, box(0.1, 1, 0.8), RUST, 0.35 + sin(a) * 0.95, 2.3, cos(a) * 0.95);
      q.rotation.y = a;
    }
    mk(g, sph(0.24), 0x24465c, 0.35, 4.2, 0.62);
    mk(g, box(0.35, 5, 0.35), BLUE, -1.25, 4.1, 0);
    mk(g, box(1, 0.2, 0.25), BLUE, -0.8, 5.6, 0);
    const f = mk(g, cyl(0.5, 0.62, 0.2, 18), hot(0xff9a3c), 0.35, 1.85, 0);
    g.work = b => (f.material.emissiveIntensity = 0.2 + b * 3);
  }
  return g;
}
export function botModel(big) {
  const g = new T.Group();
  mk(g, cyl(0.52, 0.56, 0.24, 28), WHITE, 0, 0.22, 0);
  mk(g, cyl(0.57, 0.57, 0.07, 28), big ? RUST : BLUE, 0, 0.17, 0);
  mk(g, cyl(0.24, 0.3, 0.1, 20), DARK, 0, 0.38, 0.1);
  for (const x of [-0.15, 0.15]) {
    mk(g, sph(0.085), 0xffffff, x, 0.42, -0.32);
    mk(g, sph(0.045), DARK, x, 0.43, -0.39);
  }
  const a = mk(g, cyl(0.012, 0.012, 0.36, 6), STEEL, 0.2, 0.52, 0.25);
  mk(g, sph(0.04), RUST, 0.2, 0.71, 0.25, {
    emissive: 0xff5522,
    emissiveIntensity: 1,
  });
  g.spin = [];
  for (const x of [-0.42, 0.42]) {
    const b = mk(g, cyl(0.2, 0.24, 0.05, 12), YEL, x, 0.05, -0.38);
    mk(b, box(0.5, 0.03, 0.05), DARK);
    mk(b, box(0.05, 0.03, 0.5), DARK);
    g.spin.push(b);
  }
  if (big) {
    mk(g, cyl(0.3, 0.4, 0.4, 20), RUST, 0, 0.55, 0.1);
    mk(g, cyl(0.06, 0.06, 0.5, 10), STEEL, -0.2, 0.85, 0.2);
    g.scale.setScalar(6);
  }
  return g;
}
function hopModel() {
  const g = new T.Group();
  mk(g, cyl(1.15, 0.45, 0.95, 4), BLUE, 0, 1.45, 0).rotation.y = PI / 4;
  mk(g, cyl(1.22, 1.22, 0.12, 4), WHITE, 0, 1.95, 0).rotation.y = PI / 4;
  mk(g, cyl(1, 1, 0.02, 4), DARK, 0, 2.02, 0).rotation.y = PI / 4;
  for (const x of [-0.6, 0.6]) for (const z of [-0.6, 0.6]) mk(g, box(0.12, 1.5, 0.12), STEEL, x, 0.75, z);
  mk(g, box(0.7, 0.5, 0.7), WHITE, 0, 0.9, 0);
  mk(g, cyl(0.03, 0.03, 2, 6), STEEL, 0.75, 2.6, 0.75);
  mk(g, sph(0.12), 0xffffff, 0.75, 3.6, 0.75, GLOW);
  return g;
}
const relicModel = i => {
  const g = new T.Group();
  [
    () => {
      mk(g, cyl(0.13, 0.13, 0.45), WHITE, 0, 0.4, 0);
      const f = mk(g, cyl(0.13, 0.12, 0.35), WHITE, 0, 0.16, -0.14);
      f.rotation.x = PI / 2;
      mk(g, cyl(0.135, 0.135, 0.07), RUST, 0, 0.55, 0);
    },
    () => {
      wheel(g, 0.4, 0.3, 0, 0.4, 0);
    },
    () => mk(g, sph(0.2), 0xffffff, 0, 0.2, 0),
    () => {
      const m = mk(g, box(0.22, 0.1, 0.6), DARK, 0, 0.2, 0);
      for (let k = 0; k < 6; k++)
        mk(g, box(0.05, 0.04, 0.05), k ? STEEL : RUST, k % 2 ? 0.05 : -0.05, 0.26, -0.2 + k * 0.07);
    },
    () => {
      mk(g, sph(0.28), YEL, 0, 0.25, 0.05);
      mk(g, sph(0.18), YEL, 0, 0.58, -0.1);
      mk(g, box(0.14, 0.05, 0.14), 0xe8742c, 0, 0.56, -0.3);
    },
    () => {
      mk(g, cyl(0.17, 0.24, 0.45), BLUE, 0, 0.25, 0);
      mk(g, sph(0.15), 0xf0b898, 0, 0.55, 0);
      mk(g, new T.ConeGeometry(0.17, 0.42, 16), RUST, 0, 0.84, 0);
      mk(g, sph(0.12), WHITE, 0, 0.46, -0.1);
    },
    () => {
      mk(g, sph(0.28), WHITE, 0, 0.3, 0);
      mk(g, sph(0.05), BLUE, 0, 0.6, 0);
      mk(g, tor(0.15, 0.03), BLUE, 0.3, 0.32, 0);
      mk(g, cyl(0.03, 0.06, 0.32), WHITE, -0.35, 0.38, 0).rotation.z = 0.8;
    },
    () => {
      mk(g, box(0.6, 0.05, 0.6), 0xe8642c, 0, 0.03, 0);
      mk(g, new T.ConeGeometry(0.23, 0.8, 20), 0xe8642c, 0, 0.44, 0);
      mk(g, cyl(0.11, 0.15, 0.14), WHITE, 0, 0.48, 0);
    },
    () => {
      mk(g, sph(0.17), WHITE, 0, 0.25, 0).scale.y = 1.4;
      mk(g, sph(0.1), WHITE, 0, 0.62, 0);
      mk(g, cyl(0.075, 0.075, 0.04), RUST, 0, 0.52, 0);
    },
    () => {
      mk(g, cyl(0.02, 0.02, 1), STEEL, 0, 0.5, 0);
      mk(g, box(0.45, 0.28, 0.02), BLUE, 0.23, 0.84, 0);
      mk(g, box(0.12, 0.12, 0.03), WHITE, 0.23, 0.84, 0);
    },
    () => {
      const o = {
        metalness: 0.8,
        roughness: 0.25,
      };
      mk(g, cyl(0.03, 0.03, 0.7), YEL, 0, 0.6, 0, o);
      mk(g, sph(0.25, 0, 6.3, 0, 1.57), YEL, 0, 0.1, 0, o);
    },
    () => {
      mk(g, cyl(0.24, 0.28, 0.14), RUST, 0, 0.07, 0);
      mk(
        g,
        sph(0.25),
        new T.MeshStandardMaterial({
          color: 0xcfeaff,
          transparent: true,
          opacity: 0.45,
          roughness: 0.05,
        }),
        0,
        0.34,
        0,
      );
      mk(g, sph(0.11), BLUE, 0, 0.32, 0);
    },
  ][i]();
  return g;
};
export { relicModel };
