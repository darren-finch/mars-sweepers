import * as T from 'three';
import { calm } from '../core/util.js';
import { LANDING } from '../data/landing.js';
import { FACTORY } from '../data/factory.js';
import { BEND, bendPoint, cargoGeometry, moveTreads, treadTop } from './factory-art.js';
import { createTrack, recordCargo, slotItem, slots, slotsPerSecond } from './belt-stream.js';

// One growing batch per visible product. Reuse the painted geometry and only
// upload matrices for the occupied prefix, even after a large delivery.
function cargoBatch(site, paint, item) {
  const geometry = cargoGeometry(item);
  let mesh;
  function resize(count) {
    const next = new T.InstancedMesh(geometry, paint, count);
    next.name = item;
    next.frustumCulled = false;
    next.receiveShadow = true;
    next.instanceMatrix.setUsage(T.DynamicDrawUsage);
    if (mesh) {
      next.instanceMatrix.array.set(mesh.instanceMatrix.array);
      mesh.removeFromParent();
      mesh.dispose();
    }
    site.add(next);
    mesh = next;
  }
  resize(8);
  let count = 0;
  return {
    put(matrix) {
      if (count === mesh.instanceMatrix.count) resize(count * 2);
      mesh.setMatrixAt(count++, matrix);
    },
    finish() {
      mesh.count = count;
      mesh.visible = count > 0;
      if (count) {
        mesh.instanceMatrix.clearUpdateRanges();
        mesh.instanceMatrix.addUpdateRange(0, count * 16);
        mesh.instanceMatrix.needsUpdate = true;
      }
      count = 0;
    },
    dispose() {
      mesh.dispose();
      geometry.dispose();
    },
  };
}

const SCALE = 0.82; // Goods are a little narrower than the belt.
const PORT = 0.45; // Metres over which goods shrink into a building.

export function beltView(site, paint) {
  const batches = new Map();
  const treads = new Set();
  const position = new T.Vector3();
  const matrix = new T.Matrix4();
  const scale = new T.Vector3();
  const rotation = new T.Quaternion(),
    spin = new T.Quaternion(),
    up = new T.Vector3(0, 1, 0);
  let spans = new Map(),
    old,
    lastReport,
    lastTime;

  function rebuild() {
    old = spans;
    spans = new Map();
    treads.clear();
    lastReport = lastTime = undefined;
  }

  // One metre of belt: where it lies, and which way it turns.
  const keyOf = (id, segment) => `${id}:${segment}`;
  function add(belt, segment, transform, turn) {
    const key = keyOf(belt.id, segment);
    spans.set(key, {
      transform,
      turn,
      orientation: new T.Quaternion().setFromRotationMatrix(matrix.extractRotation(transform)),
      track: old.get(key)?.track ?? createTrack(),
      offset: segment,
      first: segment === 0,
      last: segment === belt.path.length - 1,
    });
  }

  function update({ time, ticks, activeBelts }) {
    old = null;
    if (lastReport === activeBelts && lastTime === time) return;
    lastTime = time;
    const progress = time * slotsPerSecond;
    const whole = Math.floor(progress);
    const phase = calm ? 0.5 : progress - whole;
    if (!calm) for (const geometry of treads) moveTreads(geometry, phase);
    if (lastReport !== activeBelts) {
      lastReport = activeBelts;
      const tick = Math.floor(ticks / (LANDING.hz / FACTORY.hz));
      for (const span of spans.values()) span.mask = 0;
      for (let i = 0; i < activeBelts.length; i += 3) {
        const span = spans.get(keyOf(activeBelts[i], activeBelts[i + 1]));
        if (span) span.mask = activeBelts[i + 2];
      }
      for (const span of spans.values()) recordCargo(span.track, tick, span.offset, span.mask);
    }
    for (const { track, transform, turn, orientation, first, last } of spans.values()) {
      if (!track.history) continue;
      let parked = 0;
      for (let s = 0; s < slots; s++) {
        const item = slotItem(track, whole, s);
        if (!item) continue;
        const t = calm ? (slots - 0.5 - parked++) / slots : (s + (track.stopped ? 0.5 : phase)) / slots;
        const [x, z] = bendPoint(turn, 0, t - 0.5);
        position.set(x, treadTop, z).applyMatrix4(transform);
        rotation.copy(orientation);
        if (turn) rotation.multiply(spin.setFromAxisAngle(up, turn * t * BEND));
        // Retract into small open ports. Never shrink at intermediate joints.
        const end = Math.min(first ? t : 1, last ? 1 - t : 1);
        const size = SCALE * (end < PORT ? T.MathUtils.smoothstep(end, 0, PORT) : 1);
        matrix.compose(position, rotation, scale.setScalar(size));
        if (!batches.has(item)) batches.set(item, cargoBatch(site, paint, item));
        batches.get(item).put(matrix);
      }
    }
    for (const batch of batches.values()) batch.finish();
  }
  return {
    rebuild,
    add,
    update,
    treads,
    dispose() {
      for (const batch of batches.values()) batch.dispose();
    },
  };
}
