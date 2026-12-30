// Parts baked from the model packs and the Blender scripts. See tools/import-kit.js.
// Everything here has a plainer stand-in, so the game still runs without the files.
import * as T from 'three';
import { surface, tone } from './look.js';
import { dyeSuit } from './suits.js';

const STRIDE = 20;
const GLOW = 1.6;
let parts = null;
let corners, order;

// Bytes hold sRGB. Lighting needs linear colour.
const toned = new Map();
const linear = Float32Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

export async function loadKit() {
  try {
    const at = name => new URL(`../../media/models/${name}`, import.meta.url);
    const [list, data] = await Promise.all(
      ['kit.json', 'kit.bin'].map(async name => {
        const response = await fetch(at(name));
        if (!response.ok) throw new Error(`${name}: ${response.status}`);
        return name.endsWith('json') ? response.json() : response.arrayBuffer();
      }),
    );
    useKit(list, data);
  } catch (error) {
    console.warn('Detailed models are missing, so plainer ones are in use.', error.message);
  }
}

export function useKit(list, data) {
  corners = new DataView(data, 0, list.vertices * STRIDE);
  order = new Uint16Array(data, list.vertices * STRIDE);
  parts = list.parts;
}

export const hasKit = () => !!parts;

// A fresh geometry each time: the machines merge and dispose of what they are given.
export function kitGeometry(name) {
  const part = parts?.[name];
  if (!part?.vertices) throw new Error(`Unknown kit part: ${name}`);
  const [start, count] = part.vertices;
  const position = new Float32Array(3 * count),
    normal = new Float32Array(3 * count),
    color = new Float32Array(3 * count),
    glow = new Float32Array(3 * count);
  for (let i = 0; i < count; i++) {
    const at = (start + i) * STRIDE;
    const lit = corners.getUint8(at + 19) ? GLOW : 0;
    const written =
      (corners.getUint8(at + 16) << 16) | (corners.getUint8(at + 17) << 8) | corners.getUint8(at + 18);
    if (!toned.has(written)) toned.set(written, tone(written));
    const paint = toned.get(written);
    for (let k = 0; k < 3; k++) {
      position[3 * i + k] = corners.getFloat32(at + 4 * k, true);
      normal[3 * i + k] = corners.getInt8(at + 12 + k) / 127;
      const c = linear[(paint >> (16 - 8 * k)) & 255];
      color[3 * i + k] = c;
      glow[3 * i + k] = c * lit;
    }
  }
  if (name.startsWith('contractor/')) dyeSuit(color);
  const geometry = new T.BufferGeometry();
  for (const [key, array] of Object.entries({ position, normal, color, glow }))
    geometry.setAttribute(key, new T.BufferAttribute(array, 3));
  const [first, length] = part.indices;
  geometry.setIndex(new T.BufferAttribute(order.slice(first, first + length), 1));
  return geometry;
}

// Vertex colours, plus lamps that shine by themselves. One material serves every
// machine and every kit part.
export const paintedMaterial = (dust = 0.9) =>
  surface(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }), { dust, painted: true });

let paint;
export const kitPaint = () => (paint ??= paintedMaterial(0));

// Add a part to a model. Returns null when the kit is missing, so callers can say
// `kit(g, 'pipe', …)` for extra detail and never check.
export function kit(group, name, x = 0, y = 0, z = 0, scale = 1, turn = 0) {
  if (!parts) return null;
  const mesh = new T.Mesh(kitGeometry(name), kitPaint());
  mesh.position.set(x, y, z);
  if (typeof scale === 'number') mesh.scale.setScalar(scale);
  else mesh.scale.set(...scale);
  mesh.rotation.y = turn;
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

// A jointed model. `joints` holds every piece by name, ready to be turned.
export function kitFigure(name) {
  if (!parts) return null;
  const figure = new T.Group();
  figure.joints = {};
  for (const { name: piece, parent, at } of parts[name].pieces) {
    const joint = new T.Group();
    joint.position.set(...at);
    kit(joint, `${name}/${piece}`);
    (figure.joints[parent] ?? figure).add(joint);
    figure.joints[piece] = joint;
  }
  return figure;
}
