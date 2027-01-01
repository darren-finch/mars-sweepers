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
    // Moving skins carry more there, and every part in one material has the same.
    const painted = {};
    if (parts[0].geometry.hasAttribute('glow'))
      for (const key of ['color', 'glow', 'bodyAt', 'limbAt', 'faceAt', 'zoneAt'])
        if (parts[0].geometry.hasAttribute(key)) painted[key] = [];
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
    for (const key in painted)
      geo.setAttribute(key, new T.Float32BufferAttribute(painted[key], key === 'zoneAt' ? 1 : 3));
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
