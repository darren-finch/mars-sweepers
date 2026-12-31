// Procedural models for tools, vehicles, machines, robots and relics.
import * as T from 'three';
import { M_ } from './renderer.js';
import { softBox, softDrum } from './soft-shapes.js';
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
