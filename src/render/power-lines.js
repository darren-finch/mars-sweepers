// What joins far-apart buildings: power cables, and the arcs capsules fly along.
import * as T from 'three';
import { SCENERY } from '../data/scenery.js';
import { arcHeight } from '../sim/launchers.js';
import { gridsOf, groundMetres } from '../sim/power.js';
import { cellGround, cellPoint } from '../world/lattice.js';
import { slerp } from '../world/surface.js';
import { surface } from './look.js';
import { cable, tieHeight } from './power-art.js';

const ARC_STEPS = 56;

export const linksOf = colony => {
  const byId = new Map(colony.buildings.map(b => [b.id, b]));
  return colony.buildings
    .filter(b => b.link != null && !b.planned && byId.has(b.link))
    .map(b => [b, byId.get(b.link)]);
};

// Points of a capsule's path from one building to another, as [direction, metres up].
export function arcPoints(world, a, b, steps = ARC_STEPS) {
  const from = cellPoint(world, a.cell),
    to = cellPoint(world, b.cell);
  const high = arcHeight(world, groundMetres(world, from, to));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    return [slerp(from, to, t), 3 + 4 * t * (1 - t) * Math.min(high, 900)];
  });
}

export function powerLines(site) {
  const group = new T.Group();
  site.add(group);
  const wire = surface(new T.MeshStandardMaterial({ color: 0x33272e, roughness: 0.94, metalness: 0 }));
  const arc = new T.LineBasicMaterial({
    color: 0x7cc8ff,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
    toneMapped: false,
  });
  function clear() {
    for (const child of group.children) child.geometry.dispose();
    group.clear();
  }

  // A cable hangs between its two ends. A long one between towers follows the planet.
  function hang(world, { a, b, metres }, out) {
    const high = a.kind === 'tower' && b.kind === 'tower';
    let from = cellPoint(world, a.cell),
      to = cellPoint(world, b.cell);
    // Cables stop at the edge of the hall, not inside it.
    const edge = hub => Math.min(0.9, (hub.site ? 5.6 : 12.5) / metres);
    if (a.kind === 'hub') from = slerp(from, to, edge(a));
    if (b.kind === 'hub') to = slerp(to, from, edge(b));
    const h0 = cellGround(world, a.cell) + tieHeight(a.kind, high),
      h1 = cellGround(world, b.cell) + tieHeight(b.kind, high);
    const steps = Math.max(8, Math.ceil(metres / 22));
    const sag = high ? 2.5 : Math.min(1.6, metres * 0.045);
    const points = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const p = slerp(from, to, t);
      const r = world.radius + h0 + (h1 - h0) * t - 4 * sag * t * (1 - t);
      points.push(new T.Vector3(...p).multiplyScalar(r));
    }
    cable(out, points, high ? 0.05 : 0.028);
  }

  return {
    rebuild(world, colony, away) {
      clear();
      const out = { position: [], normal: [], index: [] };
      for (const line of gridsOf(world, colony).cables) {
        const { a, b, metres } = line;
        // Landfall's own cables run underground.
        const buried = (hub, other) => hub.kind === 'hub' && !hub.site && other.kind !== 'pylon';
        if (buried(a, b) || buried(b, a)) continue;
        const near = Math.min(away(cellPoint(world, a.cell)), away(cellPoint(world, b.cell)));
        if (near < SCENERY.largeRange + metres) hang(world, line, out);
      }
      if (out.index.length) {
        const geometry = new T.BufferGeometry();
        geometry.setAttribute('position', new T.Float32BufferAttribute(out.position, 3));
        geometry.setAttribute('normal', new T.Float32BufferAttribute(out.normal, 3));
        geometry.setIndex(out.index);
        const mesh = new T.Mesh(geometry, wire);
        mesh.name = 'cables';
        mesh.frustumCulled = false;
        group.add(mesh);
      }
      const arcs = [];
      for (const [a, b] of linksOf(colony)) {
        let last;
        for (const [p, up] of arcPoints(world, a, b)) {
          const r = world.radius + cellGround(world, a.cell) + up;
          const next = [p[0] * r, p[1] * r, p[2] * r];
          if (last) arcs.push(...last, ...next);
          last = next;
        }
      }
      if (!arcs.length) return;
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position', new T.Float32BufferAttribute(arcs, 3));
      const lines = new T.LineSegments(geometry, arc);
      lines.name = 'arcs';
      lines.frustumCulled = false;
      group.add(lines);
    },
    dispose() {
      clear();
      wire.dispose();
      arc.dispose();
    },
  };
}
