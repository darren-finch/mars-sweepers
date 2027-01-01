import * as T from 'three';
import { LANDING } from '../data/landing.js';
import { BUMPS } from '../data/scenery.js';
import { neighbours } from '../world/grid.js';
import { centre, corners } from '../world/surface.js';

// Regions too far away to show brush marks. Each is a flat slab at its average
// dust height, sharing exact corner positions with its neighbours.
// Normal, colour, thickness and survey line data travel with each vertex.
const stride = 14;
function buffer(vertices) {
  const data = new T.InterleavedBuffer(new Float32Array(vertices * stride), stride);
  const geometry = new T.BufferGeometry();
  for (const [name, size, offset] of [
    ['position', 3, 0],
    ['normal', 3, 3],
    ['tint', 4, 6],
    ['border', 1, 10],
    ['own', 3, 11],
  ]) {
    geometry.setAttribute(name, new T.InterleavedBufferAttribute(data, size, offset));
  }
  let cursor = 0;
  let own; // The colour of the region being drawn, before it blends at its edges.
  function vertex(p, h, shade = 1, normal = null, amount = h) {
    const len = Math.sqrt(p[0] * p[0] + p[1] * p[1] + p[2] * p[2]);
    const s = 1 + (LANDING.depth * h) / len;
    const a = data.array;
    for (let k = 0; k < 3; k++) {
      a[cursor + k] = p[k] * s;
      a[cursor + k + 3] = normal ? normal[k] : p[k] / len;
      a[cursor + k + 6] = p[k + 3] * shade;
      // A wall stands on the border itself, so it is all blend.
      a[cursor + k + 11] = (normal ? p[k + 3] : own[k]) * shade;
    }
    a[cursor + 9] = normal ? 1 : amount;
    a[cursor + 10] = normal ? 0 : p[6];
    cursor += stride;
  }
  const wall = new T.Vector3();
  const edge = new T.Vector3();
  const normal = [0, 0, 0];
  function side(a, b, high, low) {
    if (high === low) return;
    // On a vertical face a radial normal makes the bump derivative
    // singular. Use the wall's own normal and keep its base dusty.
    wall.fromArray(a).cross(edge.fromArray(b)).normalize().toArray(normal);
    vertex(a, high, 0.78, normal);
    vertex(b, high, 0.78, normal);
    vertex(a, low, 0.52, normal);
    vertex(a, low, 0.52, normal);
    vertex(b, high, 0.78, normal);
    vertex(b, low, 0.52, normal);
  }
  return {
    region(colour) {
      own = colour;
    },
    vertex,
    side,
    finish() {
      geometry.setDrawRange(0, cursor / stride);
      return geometry;
    },
  };
}

function polygon(world, id, palette) {
  const o = centre(world, id);
  o.push(...palette[world.biome[id] - 1], 0);
  const poly = corners(world, id);
  for (const p of poly) {
    const a = palette[world.biome[p[3]] - 1],
      b = palette[world.biome[p[4]] - 1],
      c = palette[world.biome[p[5]] - 1];
    for (let k = 0; k < 3; k++) p[k + 3] = (a[k] + b[k] + c[k]) / 3;
    p[6] = 1;
  }
  return [o, poly];
}

export function surfaceBatch(world, ids, palette, detailed) {
  const batch = buffer(ids.length * 6 * 9);
  const ring = [];
  for (const id of ids) {
    const [o, poly] = polygon(world, id, palette);
    const h = world.remaining[id] / 65535;
    batch.region(palette[world.biome[id] - 1]);
    neighbours(world, id, ring);
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i],
        b = poly[(i + 1) % poly.length];
      batch.vertex(o, h);
      batch.vertex(a, h);
      batch.vertex(b, h);
      // Side walls run downwards only; their upper edges are coincident
      // with the cap, never raised above it.
      const other = ring[(i + 1) % ring.length];
      if (h && (detailed.has(other) || world.remaining[other] < world.remaining[id])) batch.side(a, b, h, 0);
    }
  }
  return batch.finish();
}

// A dusty sheet just under the deepest hollow in the detailed ground. It backs the hairline gaps where
// fine and coarse meshes meet.
const UNDER = -0.1 - (BUMPS.wideDepth + BUMPS.scoopDepth + BUMPS.gritDepth) / LANDING.depth;
export function underlay(world, ids, palette) {
  const batch = buffer(ids.length * 6 * 3);
  for (const id of ids) {
    const [o, poly] = polygon(world, id, palette);
    const dusty = world.remaining[id] ? 1 : 0;
    batch.region(palette[world.biome[id] - 1]);
    for (let i = 0; i < poly.length; i++)
      for (const p of [o, poly[i], poly[(i + 1) % poly.length]]) batch.vertex(p, UNDER, 0.8, null, dusty);
  }
  return batch.finish();
}
