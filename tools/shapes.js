// Measures the solid parts of every building, landmark and yard prop from the models the
// game draws, and writes them to src/data/shapes.js. Collision reads that file, so people
// stand on and bump into what they see. Run it after changing one of those models.
//   npm run shapes
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { startServer } from './serve.js';
import { hullOf, pieceFrom, topAt } from '../src/world/hull.js';

const three = fileURLToPath(new URL('../node_modules/three/build/three.module.js', import.meta.url));
const server = await startServer(0);
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] });
const page = await browser.newPage();
page.on('pageerror', e => console.log(e.stack || e.message));
await page.route('https://cdn.jsdelivr.net/**', route =>
  route.fulfill({
    path: three,
    contentType: 'text/javascript',
    headers: { 'Access-Control-Allow-Origin': '*' },
  }),
);
await page.goto(`http://localhost:${server.address().port}/`);
await page.waitForFunction(() => !!window.marsSweepers);

// Every closed piece of every model, as a list of corners.
const models = await page.evaluate(async () => {
  const T = await import('three');
  const { BUILDINGS, isFixed } = await import('/src/data/factory.js');
  const { factoryGeometry, depositGeometry } = await import('/src/render/factory-art.js');
  const { baseCamp } = await import('/src/render/base-camp.js');
  const { baseHall, outdoorPod } = await import('/src/render/base-hall.js');
  const landmarks = await import('/src/render/landmarks.js');
  const { launchPad, rocketModel } = await import('/src/render/cast.js');
  const { Form, stand } = await import('/src/render/form.js');
  const { generate } = await import('/src/world/generate.js');

  function pieces(model) {
    const out = [];
    const read = (geometry, matrix) => {
      const { position } = geometry.attributes;
      const index = geometry.index?.array ?? Array.from({ length: position.count }, (_, i) => i);
      const corners = [],
        known = new Map(),
        same = [];
      const v = new T.Vector3();
      for (let i = 0; i < position.count; i++) {
        v.fromBufferAttribute(position, i).applyMatrix4(matrix);
        const key = v
          .toArray()
          .map(n => Math.round(n * 2000))
          .join();
        if (!known.has(key)) known.set(key, corners.push(v.toArray()) - 1);
        same.push(known.get(key));
      }
      const parent = corners.map((_, i) => i);
      const root = i => (parent[i] === i ? i : (parent[i] = root(parent[i])));
      for (let i = 0; i < index.length; i += 3)
        for (const k of [1, 2]) parent[root(same[index[i + k]])] = root(same[index[i]]);
      const groups = new Map();
      corners.forEach((p, i) => {
        if (!groups.has(root(i))) groups.set(root(i), { points: [], faces: 0, edges: new Map() });
        groups.get(root(i)).points.push(p);
      });
      for (let i = 0; i < index.length; i += 3) {
        const [a, b, c] = [0, 1, 2].map(k => same[index[i + k]]);
        if (a === b || b === c || a === c) continue;
        const group = groups.get(root(a));
        group.faces++;
        for (const [p, q] of [
          [a, b],
          [b, c],
          [c, a],
        ]) {
          const key = p < q ? `${p}:${q}` : `${q}:${p}`;
          group.edges.set(key, (group.edges.get(key) ?? 0) + 1);
        }
      }
      for (const { points, faces, edges } of groups.values()) {
        // A closed ring has a hole through it. Filling that in would put a floor across it.
        const ring = points.length - edges.size + faces === 0 && [...edges.values()].every(n => n > 1);
        if (!ring) out.push(points);
      }
    };
    if (model.isBufferGeometry) read(model, new T.Matrix4());
    else {
      model.updateMatrixWorld(true);
      model.traverse(mesh => mesh.isMesh && !mesh.isInstancedMesh && read(mesh.geometry, mesh.matrixWorld));
    }
    return out;
  }

  const found = {};
  for (const [kind, { tier, max = 5 }] of Object.entries(BUILDINGS)) {
    if (kind === 'belt' || isFixed(kind)) continue;
    for (let mk = tier; mk <= max; mk++) found[`${kind}:${mk}`] = pieces(factoryGeometry(kind, mk, true));
  }
  found.cabinet = pieces(depositGeometry());
  // On a planet this wide the yard is flat, so everything is measured from its own ground.
  found.camp = pieces(baseCamp({ ...generate(0), radius: 1e9 }));
  found.pod = pieces(outdoorPod());
  for (const site of [1, 2, 3]) found[`hall${site}`] = pieces(baseHall(site));
  found.marker = pieces(landmarks.surveyMarker());
  found.station = pieces(landmarks.weatherStation());
  found.drop = pieces(landmarks.supplyDrop());
  found.ruin = pieces(landmarks.ruin(0xb4481f, true));
  found.annex = pieces(landmarks.ruin(0xb4481f, false));
  const pad = new Form();
  launchPad(pad);
  const ship = rocketModel({ kind: 'earth', door: true });
  ship.position.y = 0.42;
  const earth = new T.Group();
  earth.add(stand(pad), ship);
  found.earth = pieces(earth);
  return found;
});
await browser.close();
server.close();

const { BASE } = await import('../src/data/colonies.js');
const WHOLE = new Set(['pylon', 'fence', 'ramp']); // Lattices, which nobody walks into.
const LOW = 0.42; // Lower than this is stepped over.
const THIN = 0.2; // Poles, wires and trim stop nobody.
const SMALL = 0.4;
const WELD = 0.1; // Bevels are rounded off, corners closer than this become one.

const bounds = points =>
  [0, 1, 2].map(k => [Math.min(...points.map(p => p[k])), Math.max(...points.map(p => p[k]))]);
function weld(points, far) {
  const kept = [];
  for (const p of points) {
    const near = kept.find(q => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < far);
    if (near) for (let k = 0; k < 3; k++) near[k] = (near[k] * near.n + p[k]) / (near.n + 1);
    if (near) near.n++;
    else kept.push(Object.assign([...p], { n: 1 }));
  }
  return kept;
}
// The narrowest a piece looks from above, trying a dozen ways round.
function width(points) {
  let least = Infinity;
  for (let i = 0; i < 12; i++) {
    const [c, s] = [Math.cos((i * Math.PI) / 12), Math.sin((i * Math.PI) / 12)];
    const across = points.map(p => p[0] * c + p[2] * s);
    least = Math.min(least, Math.max(...across) - Math.min(...across));
  }
  return least;
}

function solidParts(list, { skip = () => false, whole = false } = {}) {
  if (whole) list = [list.flat()];
  const solid = [];
  for (const points of list) {
    const [x, y, z] = bounds(points);
    const size = Math.max(x[1] - x[0], y[1] - y[0], z[1] - z[0]);
    if (y[1] < LOW || size < SMALL || width(points) < THIN) continue;
    if (skip({ x: (x[0] + x[1]) / 2, y: (y[0] + y[1]) / 2, z: (z[0] + z[1]) / 2, wide: x[1] - x[0] }))
      continue;
    // Only the corners that stick out matter.
    let hull;
    for (const far of [WELD, WELD / 4]) {
      let corners = weld(points, far);
      if (corners.length > 70) corners = extremes(corners);
      hull = hullOf(corners, 0.012);
      if (hull.planes.length > 3) break; // Otherwise a thin sheet was welded flat.
    }
    if (hull.planes.length < 4) continue;
    const used = new Set(hull.edges.flat());
    solid.push({ points: hull.points.filter((_, i) => used.has(i)), planes: hull.planes, size });
  }
  solid.sort((a, b) => b.size - a.size);
  const kept = [];
  for (const piece of solid) {
    const inside = kept.some(({ planes }) =>
      piece.points.every(p => planes.every(([a, b, c, d]) => a * p[0] + b * p[1] + c * p[2] < d + 0.05)),
    );
    if (!inside) kept.push(piece);
  }
  return kept
    .map(({ points }) => points.map(p => p.slice(0, 3).map(v => Math.round(v * 100) / 100)))
    .filter(points => {
      // Slivers a few centimetres thick do not survive rounding.
      const piece = pieceFrom(points);
      return (
        piece.over.length && piece.under.length && points.every(([x, y, z]) => y < topAt(piece, x, z) + 0.03)
      );
    })
    .map(points => points.flat().map(v => Math.round(v * 100)));
}
// The corners furthest out in many directions, for round things with hundreds of corners.
function extremes(points) {
  const keep = new Set();
  for (let i = 0; i < 90; i++) {
    const y = 1 - (2 * i + 1) / 90,
      r = Math.sqrt(1 - y * y),
      a = i * 2.399963;
    const n = [Math.cos(a) * r, y, Math.sin(a) * r];
    let best = 0,
      most = -Infinity;
    points.forEach((p, k) => {
      const d = p[0] * n[0] + p[1] * n[1] + p[2] * n[2];
      if (d > most) [most, best] = [d, k];
    });
    keep.add(best);
  }
  return [...keep].map(i => points[i]);
}

const shapes = {};
for (const [key, list] of Object.entries(models)) {
  const [kind, mk] = key.split(':');
  if (key === 'camp') {
    // The walls, the dome and its ribs have rules of their own. See src/data/domes.js.
    const parts = list.map(points => ({ points, at: bounds(points).map(([a, b]) => (a + b) / 2) }));
    // The deck is flat. The yard beyond it follows the curve of the planet.
    const indoors = ({ at }) => Math.hypot(at[0], at[2]) < 10.4;
    shapes.hall0 = solidParts(
      parts.filter(indoors).map(p => p.points),
      { skip: ({ x, y, z, wide }) => wide > 14 || (Math.hypot(x, z) > 8.4 && y < 4.4) },
    );
    shapes.yard = solidParts(parts.filter(p => !indoors(p)).map(p => p.points));
  } else if (key.startsWith('hall')) {
    shapes[key] = solidParts(list, {
      skip: ({ x, z, wide }) => wide > BASE.hall || Math.hypot(x, z) > BASE.hall - 0.55,
    });
  } else {
    // People walk between the posts of a belt bridge and stand on the frame across them.
    const own = kind === 'bridge' ? [list.flat().filter(p => p[1] > 2.7)] : list;
    const parts = solidParts(own, { whole: WHOLE.has(kind) });
    // Most grades only change the trim.
    if (mk && JSON.stringify(shapes[kind]) === JSON.stringify(parts)) continue;
    shapes[mk && shapes[kind] ? key : kind] = parts;
  }
}

const rows = Object.entries(shapes).map(
  ([key, parts]) =>
    `  ${/^\w+$/.test(key) ? key : `'${key}'`}: [\n${parts.map(p => `    '${p.join(' ')}',`).join('\n')}\n  ],`,
);
const text = `// Made by tools/shapes.js from the models. Do not edit by hand: run npm run shapes.
// The solid parts of each thing, as the corners of convex shapes in centimetres: x, y, z.
// A name with a number is a grade that looks different from the ones below it.
export const SOLIDS = {
${rows.join('\n')}
};
`;
await writeFile(new URL('../src/data/shapes.js', import.meta.url), text);
let total = 0;
for (const [key, parts] of Object.entries(shapes)) {
  total += parts.length;
  const top = Math.max(0, ...parts.map(p => Math.max(...p.filter((_, i) => i % 3 === 1)))) / 100;
  console.log(key.padEnd(16), String(parts.length).padStart(3), 'parts', top.toFixed(2), 'm tall');
}
console.log(`${total} parts, ${(text.length / 1024).toFixed(0)} KB`);
