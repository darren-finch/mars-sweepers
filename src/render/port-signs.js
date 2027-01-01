// A sample of the right goods on a small shelf by each port, so a machine shows how it has
// to be fed. A filter shows what it picks out above the output it leaves by, and a yellow
// arrow marks the output that a filter or priority splitter favours.
import * as T from 'three';
import { PORT_SIGNS as LOOK } from '../data/scenery.js';
import { laneOf, neededIn } from '../sim/flow.js';
import { bake, cargoGeometry } from './factory-art.js';
import { pieceBatch } from './machine-motion.js';
import { box, DARK, mk, STEEL, YEL } from './models.js';

// What belongs on the shelf by one port, or null for no shelf.
export function signFor(b, { output, slot }, report) {
  if (b.planned) return null;
  if (!output) return neededIn(b, slot, report);
  if (b.kind === 'filter') return slot === laneOf(b) ? b.filter : null;
  return b.kind === 'unloader' ? b.filter : null;
}

const favours = ({ b, output, slot }) =>
  output && !b.planned && (b.kind === 'filter' || b.kind === 'priority') && slot === laneOf(b);

function arrow() {
  const g = new T.Group();
  const points = [
    [0, -0.24],
    [0.3, 0.04],
    [0.11, 0.04],
    [0.11, 0.24],
    [-0.11, 0.24],
    [-0.11, 0.04],
    [-0.3, 0.04],
  ];
  const outline = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
  const geometry = new T.ExtrudeGeometry(outline, { depth: 0.07, bevelEnabled: false });
  mk(g, geometry, YEL, 0, 0, 0, { emissive: 0xffb300, emissiveIntensity: 0.45 });
  return bake(g);
}

function shelf() {
  const g = new T.Group();
  mk(g, box(1, 0.1, 1), DARK, 0, -0.05);
  mk(g, box(1.08, 0.05, 1.08), STEEL, 0, -0.1);
  return bake(g);
}

const PARTS = { shelf, arrow };

export function portSigns(site, paint) {
  const batches = new Map();
  const spot = new T.Matrix4(),
    pose = new T.Object3D();
  let ports = [],
    shown;
  function batch(item) {
    if (!batches.has(item)) batches.set(item, pieceBatch(site, paint, (PARTS[item] ?? cargoGeometry)(item)));
    return batches.get(item);
  }
  function put(item, matrix, { x, y, z, lean = 0 }, scale) {
    const pieces = batch(item);
    pose.position.set(x, y, z);
    pose.rotation.x = lean; // Tipped towards whoever is looking.
    pose.scale.setScalar(scale);
    pose.updateMatrix();
    pieces.set(pieces.next(), spot.multiplyMatrices(matrix, pose.matrix));
  }

  return {
    // `list` holds the ports near the player: { b, matrix, output, slot, stacked }.
    rebuild(list) {
      ports = list;
      shown = undefined;
    },
    // A machine on Auto changes its mind about what it makes, so look again each time.
    update(reports) {
      const live = new Map(reports.map(report => [report.id, report]));
      const wanted = ports.map(port => signFor(port.b, port, live.get(port.b.id)));
      const key = wanted.join() + ports.map(favours).join();
      if (key === shown) return;
      shown = key;
      for (const pieces of batches.values()) pieces.begin();
      ports.forEach((port, i) => {
        if (favours(port)) put('arrow', port.matrix, LOOK.marker, 1);
        if (!wanted[i]) return;
        // Slots stand on top of each other, so their shelves go at the side.
        const at = port.stacked ? LOOK.beside : LOOK.above;
        put('shelf', port.matrix, at, LOOK.size);
        put(wanted[i], port.matrix, at, LOOK.size);
      });
      for (const pieces of batches.values()) pieces.end();
    },
    dispose() {
      for (const pieces of batches.values()) pieces.dispose();
    },
  };
}
