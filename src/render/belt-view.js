import * as T from 'three';
import { calm } from '../core/util.js';
import { LANDING } from '../data/landing.js';
import { FACTORY } from '../data/factory.js';
import { cargoGeometry, moveTreads, treadTop } from './factory-art.js';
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

export function beltView(site, paint, world) {
  const batches = new Map();
  const treads = new Set();
  const position = new T.Vector3();
  const matrix = new T.Matrix4();
  const scale = new T.Vector3();
  const rotation = new T.Quaternion();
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

  function add(belt, segment, transform) {
    const key = belt.id * world.count + segment;
    const previous = segment && spans.get(key - 1);
    const delta = new T.Vector3().setFromMatrixColumn(transform, 2);
    const up = new T.Vector3().setFromMatrixColumn(transform, 1);
    const length = delta.length();
    const origin = new T.Vector3()
      .setFromMatrixPosition(transform)
      .addScaledVector(delta, -0.5)
      .addScaledVector(up, treadTop);
    const orientation = new T.Quaternion().setFromRotationMatrix(matrix.extractRotation(transform));
    // Both halves of a turn meet at the same heading, including on ramps.
    let entry;
    if (previous) {
      entry = previous.orientation.clone().slerp(orientation, 0.5);
      previous.exit = entry;
    }
    spans.set(key, {
      origin,
      delta,
      orientation,
      length,
      entry,
      track: old.get(key)?.track ?? createTrack(),
      offset: previous ? previous.offset + 1 : 0,
      first: segment === 0,
      last: segment === belt.path.length - 2,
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
        const span = spans.get(activeBelts[i] * world.count + activeBelts[i + 1]);
        if (span) span.mask = activeBelts[i + 2];
      }
      for (const span of spans.values()) recordCargo(span.track, tick, span.offset, span.mask);
    }
    for (const { track, origin, delta, orientation, entry, exit, first, last, length } of spans.values()) {
      if (!track.history) continue;
      let parked = 0;
      for (let s = 0; s < slots; s++) {
        const item = slotItem(track, whole, s);
        if (!item) continue;
        const t = calm ? (slots - 0.5 - parked++) / slots : (s + (track.stopped ? 0.5 : phase)) / slots;
        position.copy(origin).addScaledVector(delta, t);
        rotation.copy(orientation);
        if (entry && t * length < 0.7) rotation.slerp(entry, 1 - (t * length) / 0.7);
        if (exit && (1 - t) * length < 0.7) rotation.slerp(exit, 1 - ((1 - t) * length) / 0.7);
        matrix.makeRotationFromQuaternion(rotation).setPosition(position);
        // Retract into small open ports. Never shrink at intermediate joints.
        const end = Math.min(first ? t : 1, last ? 1 - t : 1) * length;
        if (end < 0.8) matrix.scale(scale.setScalar(T.MathUtils.smoothstep(end, 0, 0.8)));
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
