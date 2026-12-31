import * as T from 'three';
import { RAW_DUST } from '../data/kit.js';
import { SCENERY } from '../data/scenery.js';
import { regionAt } from '../world/grid.js';
import { walkingHeight } from '../world/surface.js';
import { cargoGeometry } from './factory-art.js';
import { paintedMaterial } from './kit.js';
import { surface } from './look.js';
import { BLUE, DARK, RUST, STEEL, WHITE, YEL } from './models.js';
import { surfaceFrame } from './scenery.js';

// A reusable shipping case, with wraparound straps, clasp plates and a
// raised lid grip. Both ends carry the same waybill for either approach.
function caseParts() {
  const parts = [];
  function block(color, w, h, d, x, y, z = 0) {
    const shape = new T.Matrix4().makeScale(w, h, d).setPosition(x, y, z);
    parts.push({ shape, color: new T.Color(color) });
  }
  block(YEL, 0.86, 0.44, 0.64, 0, 0.31);
  block(DARK, 0.88, 0.055, 0.66, 0, 0.535);
  block(YEL, 0.89, 0.12, 0.67, 0, 0.62);
  block(WHITE, 0.83, 0.026, 0.61, 0, 0.69);
  block(DARK, 0.36, 0.018, 0.16, 0, 0.708);
  block(BLUE, 0.31, 0.055, 0.065, 0, 0.8);
  for (const side of [-1, 1]) {
    block(STEEL, 0.04, 0.09, 0.06, side * 0.13, 0.75);
    block(DARK, 0.14, 0.12, 0.67, side * 0.31, 0.06);
    block(RUST, 0.094, 0.63, 0.7, side * 0.28, 0.404);
    block(DARK, 0.036, 0.12, 0.35, side * 0.43, 0.37);
    block(STEEL, 0.05, 0.032, 0.28, side * 0.44, 0.39);
    block(WHITE, 0.34, 0.19, 0.018, 0, 0.33, side * 0.325);
    block(BLUE, 0.34, 0.047, 0.02, 0, 0.407, side * 0.326);
    for (let i = 0; i < 9; i++)
      block(DARK, i % 3 ? 0.012 : 0.025, 0.09, 0.012, (i - 4) * 0.033, 0.31, side * 0.334);
    for (const x of [-0.28, 0.28]) {
      block(DARK, 0.134, 0.165, 0.036, x, 0.534, side * 0.35);
      block(STEEL, 0.082, 0.11, 0.044, x, 0.534, side * 0.36);
    }
  }
  return parts;
}

function parcelLabel() {
  const canvas = new OffscreenCanvas(256, 128);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#2b1216';
  ctx.strokeStyle = '#f2b632';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(5, 5, 246, 88, 23);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f2b632';
  ctx.beginPath();
  ctx.moveTo(96, 92);
  ctx.lineTo(128, 127);
  ctx.lineTo(160, 92);
  ctx.fill();
  ctx.fillStyle = '#f4efe9';
  ctx.font = '700 68px "Barlow Condensed","Arial Narrow",sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Parcel', 128, 50, 212);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshBasicMaterial({ map, alphaTest: 0.5, toneMapped: false, fog: false });
}

// Loose capsules lie in a tight cluster: one in the middle, six around it, three on top.
const DRUM = 0.62;
const cluster = Array.from({ length: 10 }, (_, i) => {
  const angle = i < 7 ? (i * Math.PI) / 3 : ((i - 7) * Math.PI * 2) / 3 + 0.5;
  const reach = !i ? 0 : i < 7 ? 0.44 : 0.26;
  return new T.Matrix4()
    .makeRotationY(i * 1.7)
    .scale(new T.Vector3(DRUM, DRUM, DRUM))
    .setPosition(Math.cos(angle) * reach, i < 7 ? 0 : 0.6 * DRUM, Math.sin(angle) * reach);
});

// The dust in a dropped stack, one entry per drum. Mixed goods travel in a case instead.
function drumsOf(contents) {
  const items = Object.keys(contents).filter(item => contents[item] > 0);
  if (!items.every(item => RAW_DUST.includes(item))) return null;
  return items.flatMap(item => Array(Math.ceil(contents[item])).fill(item)).slice(0, cluster.length);
}

// All visible cases share two draws. Only rebuild the cargo matrices when a
// parcel appears, leaves or the dust directly under it changes.
export function createParcels(world, root) {
  const up = new T.Vector3(),
    observer = new T.Vector3(),
    point = new T.Vector3(),
    scale = new T.Vector3(),
    matrix = new T.Matrix4();
  const nearby = [];
  const drums = new Map();
  let paint;

  function drawDrums() {
    const matrices = new Map();
    for (const { frame, goods } of nearby)
      goods?.forEach((item, i) => {
        if (!matrices.has(item)) matrices.set(item, []);
        matrices.get(item).push(new T.Matrix4().multiplyMatrices(frame, cluster[i]));
      });
    for (const mesh of drums.values()) mesh.visible = false;
    for (const [item, list] of matrices) {
      let mesh = drums.get(item);
      if (!mesh || mesh.instanceMatrix.count < list.length) {
        paint ??= paintedMaterial(0);
        const next = new T.InstancedMesh(mesh?.geometry ?? cargoGeometry(item), paint, list.length + 10);
        next.castShadow = next.receiveShadow = true;
        next.frustumCulled = false;
        mesh?.removeFromParent();
        mesh?.dispose();
        root.add(next);
        drums.set(item, (mesh = next));
      }
      list.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
      mesh.count = list.length;
      mesh.visible = true;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  let parts, cases, labels;

  function reserve(count) {
    if (labels && labels.instanceMatrix.count >= count) return;
    const capacity = Math.max(count, (labels?.instanceMatrix.count ?? 2) * 2);
    parts ??= caseParts();
    function batch(old, geometry, material, n) {
      old?.removeFromParent();
      old?.dispose();
      const mesh = new T.InstancedMesh(old?.geometry ?? geometry(), old?.material ?? material(), n);
      root.add(mesh);
      return mesh;
    }
    cases = batch(
      cases,
      () => new T.BoxGeometry(),
      () => surface(new T.MeshStandardMaterial({ roughness: 0.58, metalness: 0.04 })),
      capacity * parts.length,
    );
    cases.castShadow = cases.receiveShadow = true;
    labels = batch(labels, () => new T.PlaneGeometry(1, 0.5), parcelLabel, capacity);
    labels.instanceMatrix.setUsage(T.DynamicDrawUsage);
    labels.frustumCulled = false;
  }

  function update(packages, p, camera) {
    if (!packages?.length) {
      if (cases) cases.visible = labels.visible = false;
      for (const mesh of drums.values()) mesh.visible = false;
      nearby.length = 0;
      return;
    }
    observer.fromArray(p);
    let n = 0;
    let dirty = false;
    for (const parcel of packages) {
      up.fromArray(parcel.p);
      const distance = observer.distanceTo(up) * world.radius;
      if (distance > SCENERY.smallRange) continue;
      let entry = nearby[n];
      const load = JSON.stringify(parcel.contents);
      if (!entry || entry.id !== parcel.id || entry.dirty || entry.load !== load || !entry.up.equals(up)) {
        const cell = regionAt(world, ...parcel.p);
        const r = world.radius + walkingHeight(world, parcel.p, cell);
        const frame = new T.Matrix4();
        surfaceFrame(frame, up, r);
        entry = nearby[n] = {
          id: parcel.id,
          up: up.clone(),
          cell,
          r,
          frame,
          load,
          goods: drumsOf(parcel.contents),
        };
        dirty = true;
      }
      entry.distance = distance;
      n++;
    }
    dirty ||= nearby.length !== n;
    nearby.length = n;
    if (dirty) drawDrums();
    const boxed = nearby.filter(entry => !entry.goods);
    if (boxed.length) reserve(boxed.length);
    if (!cases) return;
    cases.visible = labels.visible = boxed.length > 0;
    if (!boxed.length) return;
    if (dirty || labels.count !== boxed.length) {
      cases.count = 0;
      for (const entry of boxed) {
        for (const { shape, color } of parts) {
          cases.setMatrixAt(cases.count, matrix.multiplyMatrices(entry.frame, shape));
          cases.setColorAt(cases.count++, color);
        }
      }
      cases.instanceMatrix.needsUpdate = cases.instanceColor.needsUpdate = true;
      cases.computeBoundingSphere();
    }
    labels.count = boxed.length;
    for (let i = 0; i < boxed.length; i++) {
      const { up, r, distance } = boxed[i];
      const width = Math.max(0.54, distance * 0.11);
      point.copy(up).multiplyScalar(r + 1.1 + width * 0.25);
      labels.setMatrixAt(i, matrix.compose(point, camera.quaternion, scale.setScalar(width)));
    }
    labels.instanceMatrix.needsUpdate = true;
  }
  return {
    update,
    changed(id) {
      for (const entry of nearby) if (entry.cell === id) entry.dirty = true;
    },
    dispose() {
      for (const mesh of drums.values()) {
        mesh.removeFromParent();
        mesh.dispose();
        mesh.geometry.dispose();
      }
      paint?.dispose();
      for (const mesh of [cases, labels]) {
        if (!mesh) continue;
        mesh.removeFromParent();
        mesh.dispose();
        mesh.geometry.dispose();
        mesh.material.map?.dispose();
        mesh.material.dispose();
      }
    },
  };
}
