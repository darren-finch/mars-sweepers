import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { kitGeometry, kitFigure, useKit } from '../src/render/kit.js';
import { softBox, softDrum } from '../src/render/soft-shapes.js';
import { PARTS } from '../tools/kit-manifest.js';

const media = new URL('../media/models/', import.meta.url);
const list = JSON.parse(await readFile(new URL('kit.json', media)));
const bytes = await readFile(new URL('kit.bin', media));
useKit(list, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));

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

test('imported models match the manifest and stay small', () => {
  assert.deepEqual(
    Object.keys(list.parts)
      .filter(name => !name.includes('/'))
      .sort(),
    Object.keys(PARTS).sort(),
  );
  assert.ok(bytes.length < 2 * 1024 * 1024, `kit.bin is ${bytes.length} bytes`);
});

test('every imported part has sound geometry and stands on the ground', () => {
  for (const [name, part] of Object.entries(list.parts)) {
    if (part.pieces) {
      for (const { name: piece, parent } of part.pieces) {
        assert.ok(list.parts[`${name}/${piece}`], `${name}/${piece} was not baked`);
        assert.ok(parent === null || part.pieces.some(p => p.name === parent), `${piece} hangs from nothing`);
      }
      continue;
    }
    const geometry = kitGeometry(name);
    const { position, normal, color } = geometry.attributes;
    assert.ok(geometry.index.count % 3 === 0 && geometry.index.count > 0);
    assert.ok(Math.max(...geometry.index.array) < position.count, `${name} points past its corners`);
    for (let i = 0; i < position.count; i++) {
      assert.ok(
        Math.abs(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)) - 1) < 0.03,
        `${name} normal`,
      );
      assert.ok(color.getX(i) >= 0 && color.getX(i) <= 1);
    }
    geometry.computeBoundingBox();
    if (!name.includes('/') && !name.endsWith('Rod')) {
      const { min, max } = geometry.boundingBox;
      assert.ok(Math.abs(min.y) < 0.02, `${name} floats at ${min.y}`);
      assert.ok(Math.abs(min.x + max.x) < 0.02 && Math.abs(min.z + max.z) < 0.02, `${name} is off centre`);
    }
  }
});

test('the contractor stands 1.8 m tall with both boots on the ground', () => {
  const figure = kitFigure('contractor');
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

test('the game never loads the source packs', async () => {
  const root = new URL('../src/', import.meta.url);
  for (const file of await readdir(root, { recursive: true })) {
    if (!file.endsWith('.js')) continue;
    const text = await readFile(new URL(file.replaceAll('\\', '/'), root), 'utf8');
    assert.ok(!/['"`][^'"`]*\bassets\//.test(text), `${file} reads assets/`);
  }
});
