// Bakes the parts listed in kit-manifest.js into media/models/kit.bin and kit.json.
// This is an authoring tool: its output is committed, so only someone changing the
// list needs the packs in assets/. PowerShell: npm run import-kit
//
// Each corner takes 20 bytes: three floats of position, a normal, and a colour with
// a flag for lit paint. src/render/kit.js reads the same layout.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';
import { COLORS, LIT, PAINT, PARTS, SWATCHES } from './kit-manifest.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = path.join(root, 'media/models');
export const STRIDE = 20;

// Enough of PNG for the kit's one swatch picture: 8-bit RGBA, not interlaced.
function decodePng(file) {
  const data = [];
  let width, height;
  for (let at = 8; at < file.length; ) {
    const length = file.readUInt32BE(at);
    const type = file.toString('latin1', at + 4, at + 8);
    const chunk = file.subarray(at + 8, at + 8 + length);
    if (type === 'IHDR') {
      [width, height] = [chunk.readUInt32BE(0), chunk.readUInt32BE(4)];
      if (chunk[8] !== 8 || chunk[9] !== 6 || chunk[12]) throw new Error('Expected a plain RGBA picture');
    }
    if (type === 'IDAT') data.push(chunk);
    at += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(data));
  const row = width * 4;
  const pixels = new Uint8Array(row * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (row + 1)];
    for (let x = 0; x < row; x++) {
      const left = x < 4 ? 0 : pixels[y * row + x - 4];
      const up = y ? pixels[(y - 1) * row + x] : 0;
      const corner = y && x >= 4 ? pixels[(y - 1) * row + x - 4] : 0;
      let guess = [0, left, up, (left + up) >> 1][filter];
      if (filter === 4) {
        const p = left + up - corner;
        const [a, b, c] = [left, up, corner].map(v => Math.abs(p - v));
        guess = a <= b && a <= c ? left : b <= c ? up : corner;
      }
      pixels[y * row + x] = raw[y * (row + 1) + 1 + x] + guess;
    }
  }
  return { width, height, pixels };
}

const toLinear = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toByte = c => Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055));
const clamp = (v, low, high) => Math.min(high, Math.max(low, v));

// Keep the picture's light-to-dark gradients as a shade of the game's own colour.
function swatchReader({ width, height, pixels }) {
  const luminance = (x, y) => {
    const i = 4 * (Math.min(height - 1, y) * width + Math.min(width - 1, x));
    return (
      0.2126 * toLinear(pixels[i] / 255) +
      0.7152 * toLinear(pixels[i + 1] / 255) +
      0.0722 * toLinear(pixels[i + 2] / 255)
    );
  };
  const cell = width / 16;
  return (u, v) => {
    const x = Math.floor(clamp(u, 0, 0.9999) * width);
    const y = Math.floor(clamp(v, 0, 0.9999) * height);
    const pair = Math.floor(x / cell / 2);
    const row = Math.floor(y / (height / 4));
    const flat = luminance(Math.round((pair * 2 + 0.5) * cell), Math.round((row + 0.5) * (height / 4)));
    return { key: `${pair},${row}`, shade: clamp((luminance(x, y) / flat) ** 0.6, 0.62, 1.12) };
  };
}

function multiply(a, b) {
  const m = new Array(16).fill(0);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) m[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return m;
}
const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
function local({
  matrix,
  translation: t = [0, 0, 0],
  rotation: [x, y, z, w] = [0, 0, 0, 1],
  scale: s = [1, 1, 1],
}) {
  if (matrix) return matrix;
  return [
    (1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0,
    2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0,
    2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0,
    ...t, 1,
  ]; // prettier-ignore
}

async function readGlb(file) {
  const bytes = await readFile(path.join(root, file));
  const length = bytes.readUInt32LE(12);
  const json = JSON.parse(bytes.toString('utf8', 20, 20 + length));
  const data = bytes.subarray(28 + length);
  const sizes = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 };
  const read = { 5121: 'readUInt8', 5123: 'readUInt16LE', 5125: 'readUInt32LE', 5126: 'readFloatLE' };
  function accessor(index) {
    const { bufferView, byteOffset = 0, componentType: type, count, type: shape } = json.accessors[index];
    const view = json.bufferViews[bufferView];
    const width = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[shape];
    const stride = view.byteStride ?? width * sizes[type];
    const start = (view.byteOffset ?? 0) + byteOffset;
    return Array.from({ length: count }, (_, i) =>
      Array.from({ length: width }, (_, k) => data[read[type]](start + i * stride + k * sizes[type])),
    );
  }
  return { json, accessor };
}

function hex(color) {
  return [16, 8, 0].map(shift => toLinear(((color >> shift) & 255) / 255));
}

async function main() {
  const swatch = swatchReader(
    decodePng(
      await readFile(
        path.join(root, 'assets/kenney_factory-kit_3.0/Models/GLB format/Textures/colormap.png'),
      ),
    ),
  );
  const vertices = [];
  const indices = [];
  const parts = {};

  function painter(name, material, paint = {}) {
    const look = key => {
      let color = paint[key] ?? PAINT[key] ?? key;
      color = paint[color] ?? color;
      if (!(color in COLORS)) throw new Error(`${name}: no paint for "${key}"`);
      return color;
    };
    if (material !== 'colormap') {
      const color = look(material);
      return () => ({ color, shade: 1 });
    }
    return uv => {
      const { key, shade } = swatch(...uv);
      if (!SWATCHES[key]) throw new Error(`${name}: unknown swatch ${key}`);
      return { color: look(SWATCHES[key]), shade };
    };
  }

  // One piece: these nodes' meshes, moved by their matrices.
  function bake(name, { json, accessor }, meshes, paint) {
    const start = vertices.length;
    const first = indices.length;
    for (const { mesh, matrix: m } of meshes) {
      for (const { attributes, indices: list, material } of json.meshes[mesh].primitives) {
        const position = accessor(attributes.POSITION);
        const normal = accessor(attributes.NORMAL);
        const uv = attributes.TEXCOORD_0 === undefined ? [] : accessor(attributes.TEXCOORD_0);
        const color = painter(name, json.materials[material].name, paint);
        const offset = vertices.length - start;
        position.forEach(([x, y, z], i) => {
          const at = [0, 1, 2].map(k => m[k] * x + m[4 + k] * y + m[8 + k] * z + m[12 + k]);
          const n = [0, 1, 2].map(
            k => m[k] * normal[i][0] + m[4 + k] * normal[i][1] + m[8 + k] * normal[i][2],
          );
          const size = Math.hypot(...n) || 1;
          const { color: key, shade } = color(uv[i]);
          vertices.push({
            at,
            normal: n.map(v => v / size),
            color: hex(COLORS[key]).map(c => toByte(clamp(c * shade, 0, 1))),
            lit: LIT.includes(key),
          });
        });
        for (const [i] of accessor(list)) indices.push(offset + i);
      }
    }
    const corners = vertices.slice(start);
    if (!corners.length) throw new Error(`${name}: nothing to bake`);
    if (corners.length > 65535) throw new Error(`${name}: too many corners`);
    parts[name] = { vertices: [start, corners.length], indices: [first, indices.length - first] };
    return corners;
  }

  function bounds(corners) {
    return [Math.min, Math.max].map(pick =>
      [0, 1, 2].map(k => corners.reduce((v, c) => pick(v, c.at[k]), corners[0].at[k])),
    );
  }

  for (const [name, { file, split, joints, only, without, paint }] of Object.entries(PARTS)) {
    const glb = await readGlb(file);
    const { nodes, scenes } = glb.json;
    const found = [];
    const visit = (index, matrix, parent) => {
      const node = nodes[index];
      const here = multiply(matrix, local(node));
      const own = { name: node.name, mesh: node.mesh, matrix: here, parent };
      found.push(own);
      for (const child of node.children ?? []) visit(child, here, own);
    };
    for (const index of scenes[0].nodes) visit(index, identity, null);

    if (joints) {
      // The chain runs from the first group to the last, each turning at its first node.
      let base = [0, 0, 0];
      let parent = null;
      const pieces = [];
      for (const [joint, members] of Object.entries(joints)) {
        const nodes = members.map(id => found.find(node => node.name === id));
        const pivot = nodes[0].matrix.slice(12, 15);
        const meshes = nodes.map(({ mesh, matrix }) => ({
          mesh,
          matrix: [...matrix.slice(0, 12), ...[12, 13, 14].map((k, i) => matrix[k] - pivot[i]), 1],
        }));
        bake(`${name}/${joint}`, glb, meshes, paint);
        pieces.push({ name: joint, parent, at: pivot.map((v, k) => +(v - base[k]).toFixed(4)) });
        [base, parent] = [pivot, joint];
      }
      parts[name] = { pieces };
      continue;
    }

    if (split) {
      // Joints stay where the kit put them; the first piece is the root.
      const pieces = found.filter(node => node.mesh !== undefined);
      const children = [];
      for (const piece of pieces) {
        const at = piece.matrix.slice(12, 15);
        const matrix = [...piece.matrix.slice(0, 12), 0, 0, 0, 1];
        let above = piece.parent;
        while (above && above.mesh === undefined) above = above.parent;
        const base = above ? above.matrix.slice(12, 15) : [0, 0, 0];
        const key = `${name}/${piece.name}`;
        bake(key, glb, [{ mesh: piece.mesh, matrix }], paint);
        children.push({
          name: piece.name,
          parent: above?.name ?? null,
          at: at.map((v, k) => +(v - base[k]).toFixed(4)),
        });
      }
      parts[name] = { pieces: children };
      continue;
    }

    const chosen = found.filter(
      node =>
        node.mesh !== undefined &&
        (!only || only.includes(node.name)) &&
        !(without && without.includes(node.name)),
    );
    const corners = bake(name, glb, chosen, paint);
    // Centre on the whole model, so a rod still lines up with the body it slides in.
    const whole = found
      .filter(node => node.mesh !== undefined)
      .flatMap(({ mesh, matrix: m }) =>
        glb.json.meshes[mesh].primitives.flatMap(({ attributes }) => {
          const { min, max } = glb.json.accessors[attributes.POSITION];
          return [0, 1, 2, 3, 4, 5, 6, 7].map(c => {
            const p = [0, 1, 2].map(k => (c & (1 << k) ? max[k] : min[k]));
            return { at: [0, 1, 2].map(k => m[k] * p[0] + m[4 + k] * p[1] + m[8 + k] * p[2] + m[12 + k]) };
          });
        }),
      );
    const [low, high] = bounds(whole);
    const shift = [(low[0] + high[0]) / 2, low[1], (low[2] + high[2]) / 2];
    for (const corner of corners) corner.at = corner.at.map((v, k) => v - shift[k]);
    const [a, b] = bounds(corners);
    parts[name].size = b.map((v, k) => +(v - a[k]).toFixed(3));
  }

  const bytes = Buffer.alloc(vertices.length * STRIDE + indices.length * 2);
  vertices.forEach(({ at, normal, color, lit }, i) => {
    const o = i * STRIDE;
    at.forEach((v, k) => bytes.writeFloatLE(v, o + 4 * k));
    normal.forEach((v, k) => bytes.writeInt8(Math.round(v * 127), o + 12 + k));
    color.forEach((v, k) => bytes.writeUInt8(v, o + 16 + k));
    bytes.writeUInt8(lit ? 255 : 0, o + 19);
  });
  indices.forEach((v, i) => bytes.writeUInt16LE(v, vertices.length * STRIDE + i * 2));
  await mkdir(out, { recursive: true });
  await writeFile(path.join(out, 'kit.bin'), bytes);
  await writeFile(path.join(out, 'kit.json'), `${JSON.stringify({ vertices: vertices.length, parts })}\n`);
  console.log(
    `${Object.keys(PARTS).length} parts, ${indices.length / 3} triangles, ${(bytes.length / 1024).toFixed(0)} KB in media/models/`,
  );
}

await main();
