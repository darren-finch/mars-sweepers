import * as T from 'three';
import { CELLS, pathPoints, siteOf } from '../world/lattice.js';
import { gridsOf } from '../sim/power.js';
import { direction, slerp } from '../world/surface.js';
import { arcPoints, linksOf } from './power-lines.js';

// Fixed pixel sizes keep the symbols legible at either end of the zoom range.
function symbol(regrown) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#2b1216';
  ctx.strokeStyle = regrown ? '#ffce60' : '#a7e0ff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(32, 32, 28, 0, 2 * Math.PI);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = ctx.strokeStyle;
  if (regrown) {
    ctx.beginPath();
    ctx.arc(32, 32, 15, -0.6, 4.55);
    ctx.stroke();
    ctx.fill(new Path2D('M 23 10 L 40 17 L 23 25 Z'));
  } else {
    ctx.fill(new Path2D('M 14 46 V 20 H 22 V 31 L 35 22 V 31 L 48 22 V 46 Z'));
    ctx.fillStyle = '#2b1216';
    for (const x of [19, 29, 39]) ctx.fillRect(x, 36, 5, 5);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.PointsMaterial({
    map,
    size: regrown ? 11 : 16,
    sizeAttenuation: false,
    alphaTest: 0.4,
    fog: false,
    toneMapped: false,
  });
}

export function createFactoryMap(world, root, relief) {
  const group = new T.Group();
  const buildings = symbol(false),
    patches = symbol(true);
  const line = new T.LineBasicMaterial({ color: 0xb5e4ff, toneMapped: false });
  const wire = new T.LineBasicMaterial({ color: 0xffce60, toneMapped: false });
  const arc = new T.LineBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.75,
    toneMapped: false,
  });
  root.add(group);
  let version;

  function position(p, lift) {
    const r = world.radius * (1 + relief(p) + lift);
    return [r * p[0], r * p[1], r * p[2]];
  }
  function clear() {
    for (const mesh of group.children) mesh.geometry.dispose();
    group.clear();
  }
  function add(vertices, material) {
    if (!vertices.length) return;
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    const Draw = material.isLineBasicMaterial ? T.LineSegments : T.Points;
    group.add(new Draw(geometry, material));
  }
  return {
    update(colony, visible) {
      group.visible = visible;
      if (!visible || version === colony.layoutVersion) return;
      version = colony.layoutVersion;
      clear();
      const pins = [],
        routes = [],
        regrown = [];
      for (const b of colony.buildings) pins.push(...position(siteOf(world, b), 0.038));
      for (const { path } of colony.belts) {
        let last;
        const points = pathPoints(world, path);
        // One point for each region's width is plenty from orbit.
        for (
          let i = 0;
          i < path.length;
          i = i + CELLS < path.length ? i + CELLS : Math.max(i + 1, path.length - 1)
        ) {
          const next = position(points.subarray(3 * i, 3 * i + 3), 0.016);
          if (last) routes.push(...last, ...next);
          last = next;
        }
      }
      // Tower links in yellow, and launcher arcs in white well above the ground.
      const wires = [],
        arcs = [];
      function trace(list, points) {
        points.reduce((last, next) => (list.push(...last, ...next), next));
      }
      for (const { a, b, metres } of gridsOf(world, colony).cables) {
        if (metres < 60) continue;
        const from = siteOf(world, a),
          to = siteOf(world, b);
        const steps = Math.ceil(metres / 60);
        trace(
          wires,
          Array.from({ length: steps + 1 }, (_, i) => position(slerp(from, to, i / steps), 0.02)),
        );
      }
      for (const [a, b] of linksOf(colony))
        trace(
          arcs,
          arcPoints(world, a, b).map(([p, up]) => position(p, 0.02 + up / world.radius)),
        );
      // A shortage can refill tens of thousands of regions in contiguous patches.
      const sectors = new Set();
      for (const id of colony.regrown) {
        if (sectors.has(world.sector[id])) continue;
        sectors.add(world.sector[id]);
        regrown.push(...position(direction(world, id), 0.024));
      }
      add(routes, line);
      add(wires, wire);
      add(arcs, arc);
      add(regrown, patches);
      add(pins, buildings);
    },
    dispose() {
      clear();
      group.removeFromParent();
      for (const resource of [buildings.map, patches.map, buildings, patches, line, wire, arc])
        resource.dispose();
    },
  };
}
