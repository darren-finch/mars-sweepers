import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { contractorFigure } from '../src/render/cast.js';
import { kitFigure } from '../src/render/kit.js';
import { finish } from '../src/render/look.js';
import { FIGURES, partGeometry, partNames, SIZE } from '../src/render/parts.js';
import { softBox, softDrum } from '../src/render/soft-shapes.js';

// Signed volume: right only if the surface is closed and every face looks outward.
function volume({ index, attributes: { position } }) {
  let sum = 0;
  const at = i => [position.getX(i), position.getY(i), position.getZ(i)];
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => at(index.getX(i + k)));
    sum +=
      a[0] * (b[1] * c[2] - b[2] * c[1]) +
      a[1] * (b[2] * c[0] - b[0] * c[2]) +
      a[2] * (b[0] * c[1] - b[1] * c[0]);
  }
  return sum / 6;
}

test('every shared part is sound, painted and fits the room it is given', () => {
  for (const name of partNames()) {
    const geometry = partGeometry(name);
    const { position, normal, color, glow } = geometry.attributes;
    assert.ok(position.count && position.count % 3 === 0, name);
    for (const attribute of [normal, color, glow]) assert.equal(attribute.count, position.count);
    for (let i = 0; i < position.count; i++) {
      assert.ok(Number.isFinite(position.getX(i) + position.getY(i) + position.getZ(i)), name);
      const long = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i));
      assert.ok(Math.abs(long - 1) < 0.01, `${name} normal`);
    }
    if (!SIZE[name]) continue;
    // Models place these by size, so one that grows would poke through its neighbours.
    const [w, h, d] = SIZE[name];
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox;
    const slack = 0.045;
    const room = Math.max(w, d) + slack;
    assert.ok(min.y > -0.02, `${name} sinks to ${min.y}`);
    assert.ok(max.y < h * 1.06 + slack, `${name} is ${max.y} m tall, not ${h}`);
    for (const v of [-min.x, max.x, -min.z, max.z]) assert.ok(v < room, `${name} reaches ${v} of ${room}`);
  }
});

test('jointed parts hang together', () => {
  for (const name of Object.keys(FIGURES)) {
    const { joints } = kitFigure(name);
    for (const [piece, parent] of FIGURES[name])
      assert.equal(joints[piece].parent, joints[parent] ?? joints[piece].parent);
  }
});

test('the contractor stands 1.8 m tall with both boots on the ground', () => {
  const figure = contractorFigure();
  for (const joint of ['hips', 'torso', 'head', 'thighL', 'thighR', 'shinL', 'shinR', 'foreArmL', 'foreArmR'])
    assert.ok(figure.joints[joint], `${joint} is missing`);
  figure.updateMatrixWorld(true);
  const feet = [];
  let top = 0;
  figure.traverse(mesh => {
    if (!mesh.isMesh) return;
    mesh.geometry.applyMatrix4(mesh.matrixWorld).computeBoundingBox();
    const { min, max } = mesh.geometry.boundingBox;
    top = Math.max(top, max.y);
    if (min.y < 0.1) feet.push(min.y);
  });
  assert.equal(feet.length, 2);
  for (const y of feet) assert.ok(Math.abs(y) < 0.01);
  assert.ok(top > 1.75 && top < 1.9, `${top} m tall`);
});

test('soft shapes are closed, keep their size and lose only their edges', () => {
  for (const [w, h, d] of [
    [1, 1, 1],
    [3, 0.2, 2],
    [0.12, 2, 0.4],
    [0.05, 1, 1],
  ]) {
    const box = softBox(w, h, d);
    const share = volume(box) / (w * h * d);
    assert.ok(share > 0.9 && share < 1.0001, `box ${w}×${h}×${d} kept ${share}`);
    box.computeBoundingBox();
    const { min, max } = box.boundingBox;
    [max.x - min.x, max.y - min.y, max.z - min.z].forEach((v, i) =>
      assert.ok(Math.abs(v - [w, h, d][i]) < 1e-6),
    );
    assert.equal(box.attributes.position.count, 24);
  }
  for (const [top, bottom, h] of [
    [1, 1, 1],
    [0.4, 1.35, 0.8],
    [1.42, 1, 1.92],
  ]) {
    const drum = softDrum(top, bottom, h, 24);
    const exact = (Math.PI * h * (top * top + top * bottom + bottom * bottom)) / 3;
    const share = volume(drum) / exact;
    assert.ok(share > 0.88 && share < 1.0001, `drum kept ${share}`);
  }
});

test('iron, copper, glass, rubber and paint keep different finishes', () => {
  assert.ok(finish(0xb0c5d8).metalness > 0.8 && finish(0xb0c5d8).roughness < 0.35, 'iron plate');
  assert.ok(finish(0xcad6e5).metalness > 0.8, 'iron ingot');
  assert.ok(finish(0xe97c39).metalness > 0.7, 'copper');
  assert.ok(finish(0x71e0eb).roughness < 0.12, 'glass');
  assert.ok(finish(0x33272e).roughness > 0.9 && finish(0x33272e).metalness === 0, 'rubber');
  assert.ok(finish(0xf4efe9).metalness < 0.1 && finish(0xf4efe9).roughness > 0.5, 'cream paint');
});

test('the game never loads the source packs', async () => {
  const root = new URL('../src/', import.meta.url);
  for (const file of await readdir(root, { recursive: true })) {
    if (!file.endsWith('.js')) continue;
    const text = await readFile(new URL(file.replaceAll('\\', '/'), root), 'utf8');
    assert.ok(!/['"`][^'"`]*\bassets\//.test(text), `${file} reads assets/`);
  }
});
