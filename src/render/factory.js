import * as T from 'three';
import { BUILDINGS } from '../data/factory.js';
import { LANDING } from '../data/landing.js';
import { SCENERY } from '../data/scenery.js';
import { endsOf } from '../sim/layout.js';
import { cellGround, cellPoint, cellRing, facing, pathPoints, regionOf, spacing } from '../world/lattice.js';
import {
  BEND,
  beltGeometry,
  factoryGeometry,
  factoryPaint,
  gantryGeometry,
  slotGeometry,
} from './factory-art.js';
import { beltView } from './belt-view.js';
import { createFactoryMap } from './factory-map.js';
import { ren } from './renderer.js';

const pictures = new Map();

// Photograph the same kit used on the surface. One small atlas means one GPU
// readback, no second WebGL context and no changes to the visible canvas.
export function buildingPicture(kind) {
  if (pictures.size) return pictures.get(kind);
  const kinds = Object.keys(BUILDINGS);
  const tile = 128,
    columns = Math.ceil(Math.sqrt(kinds.length));
  const size = columns * tile;
  const target = new T.WebGLRenderTarget(size, size, { colorSpace: T.SRGBColorSpace });
  const previous = ren.getRenderTarget();
  const alpha = ren.getClearAlpha();
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(0, columns, columns, 0, 0.1, 10);
  camera.position.z = 5;
  const key = new T.DirectionalLight(0xffead0, 2.35);
  key.position.set(-3, 5, 4);
  scene.add(key, new T.HemisphereLight(0xfff4e5, 0xc28a78, 1.65));
  const paint = factoryPaint();
  const pixels = new Uint8Array(size * size * 4);
  try {
    kinds.forEach((name, i) => {
      const geo = factoryGeometry(name, BUILDINGS[name].tier);
      if (name === 'belt') geo.scale(1, 1, 2);
      geo.rotateY(-0.62).rotateX(0.37).center();
      const bounds = geo.boundingBox.getSize(new T.Vector3());
      const model = new T.Mesh(geo, paint);
      model.scale.setScalar(0.9 / Math.max(bounds.x, bounds.y));
      model.position.set((i % columns) + 0.5, Math.floor(i / columns) + 0.5, 0);
      scene.add(model);
    });
    ren.setRenderTarget(target);
    ren.setClearAlpha(0);
    ren.render(scene, camera);
    ren.readRenderTargetPixels(target, 0, 0, size, size, pixels);
  } finally {
    ren.setClearAlpha(alpha);
    ren.setRenderTarget(previous);
    target.dispose();
    paint.dispose();
    for (const child of scene.children) child.geometry?.dispose();
  }
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = tile;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(tile, tile);
  kinds.forEach((name, i) => {
    for (let row = 0; row < tile; row++) {
      const y = Math.floor(i / columns) * tile + row;
      const offset = (y * size + (i % columns) * tile) * 4;
      image.data.set(pixels.subarray(offset, offset + tile * 4), (tile - row - 1) * tile * 4);
    }
    ctx.putImageData(image, 0, 0);
    pictures.set(name, canvas.toDataURL());
  });
  return pictures.get(kind);
}

const tint = { green: 0x5effac, yellow: 0xffcf44, red: 0xff483e, planned: 0x7cc8ff };
const LANE = Math.sin(BEND) / 2; // How far a corner's exit is to the side.
const HOP = 0.78; // A belt on a bridge climbs this far over the one below.
const POSTS = 3; // Metres between gantry legs.

function footprint(world, cells, colors) {
  const pos = [],
    rgb = [];
  const color = new T.Color();
  cells.forEach((cell, i) => {
    color.setHex(tint[colors[i]]);
    const middle = new T.Vector3(...cellPoint(world, cell));
    const height = world.radius + cellGround(world, cell) + 0.13;
    const lift = height + (world.remaining[regionOf(world, cell)] ? LANDING.depth : 0);
    const ring = cellRing(world, cell).map(id => new T.Vector3(...cellPoint(world, id)));
    const edge = ring.map((p, k) =>
      p
        .clone()
        .add(ring[(k + 1) % ring.length])
        .add(middle)
        .normalize(),
    );
    for (let j = 0; j < edge.length; j++)
      for (const point of [middle, edge[j], edge[(j + 1) % edge.length]]) {
        pos.push(point.x * lift, point.y * lift, point.z * lift);
        rgb.push(color.r, color.g, color.b);
      }
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
  return geo;
}

export function createFactory(world, root, relief) {
  const site = new T.Group(),
    built = new T.Group(),
    previewGroup = new T.Group();
  root.add(site);
  site.add(built, previewGroup);
  const map = createFactoryMap(world, root, relief);
  const cache = new Map();
  const paint = factoryPaint();
  const ghosts = {};
  for (const [key, color] of Object.entries(tint))
    ghosts[key] = new T.MeshBasicMaterial({
      color,
      opacity: 0.36,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    });
  ghosts.lit = new T.MeshBasicMaterial({ color: tint.green, toneMapped: false });
  const overlay = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: T.DoubleSide,
    toneMapped: false,
  });
  const conveyor = beltView(site, paint);
  const last = new T.Vector3(),
    point = new T.Vector3();
  let version,
    ghost,
    dirty = true;

  const makers = {
    gantry: gantryGeometry,
    slot: slotGeometry,
    belt: mk => beltGeometry(mk),
    left: mk => beltGeometry(mk, 1),
    right: mk => beltGeometry(mk, -1),
    farbelt: mk => beltGeometry(mk, 0, true),
    farleft: mk => beltGeometry(mk, 1, true),
    farright: mk => beltGeometry(mk, -1, true),
  };
  function geometry(kind, mk) {
    const key = `${kind}:${mk}`;
    if (!cache.has(key)) cache.set(key, makers[kind]?.(mk) ?? factoryGeometry(kind, mk));
    return cache.get(key);
  }
  const awayFrom = p => point.set(p[0], p[1], p[2]).distanceTo(last) * world.radius;
  function clear(group) {
    for (const mesh of group.children) {
      if (mesh.isInstancedMesh) mesh.dispose();
      else mesh.geometry.dispose();
    }
    group.clear();
  }

  // Stand something on a cell, facing one of its six headings. The cells are not
  // quite a metre everywhere, so models stretch with them and still meet belts.
  function stand(cell, heading, height = 0) {
    const up = new T.Vector3(...cellPoint(world, cell));
    const front = new T.Vector3(...facing(world, cell, heading));
    const side = new T.Vector3().crossVectors(up, front);
    const size = spacing(world, cell);
    const at = up.clone().multiplyScalar(world.radius + cellGround(world, cell) + height);
    return new T.Matrix4()
      .makeBasis(side.multiplyScalar(size), up, front.multiplyScalar(size))
      .setPosition(at);
  }

  // The middle of the edge between two cells, at belt height.
  function edge(a, b, height) {
    const p = new T.Vector3(...cellPoint(world, a)).add(new T.Vector3(...cellPoint(world, b))).normalize();
    return p.multiplyScalar(world.radius + (cellGround(world, a) + cellGround(world, b)) / 2 + height);
  }

  // Fit one metre of belt between the edges where it enters and leaves its cell.
  function piece(cell, enter, exit, from, to) {
    const ring = cellRing(world, cell);
    const start = edge(cell, ring[enter], from),
      end = edge(cell, ring[exit], to);
    const up = new T.Vector3(...cellPoint(world, cell));
    const turn = { 3: 0, 4: 1, 2: -1 }[(exit - enter + 6) % 6] ?? 0;
    const forward = new T.Vector3(),
      side = new T.Vector3(),
      middle = new T.Vector3();
    if (turn) {
      middle.copy(up).multiplyScalar(world.radius + cellGround(world, cell) + (from + to) / 2);
      forward.subVectors(middle, start).multiplyScalar(2);
      side
        .subVectors(end, middle)
        .addScaledVector(forward, -0.25)
        .multiplyScalar(turn / LANE);
    } else {
      middle.lerpVectors(start, end, 0.5);
      forward.subVectors(end, start);
      side.crossVectors(up, forward).normalize().multiplyScalar(spacing(world, cell));
      up.crossVectors(forward, side).normalize();
    }
    return { matrix: new T.Matrix4().makeBasis(side, up, forward).setPosition(middle), turn };
  }

  // Rebuild only on edits or when leaving the current neighbourhood.
  function populate(group, colony, buildings, belts, preview) {
    clear(group);
    const batches = new Map();
    function put(kind, mk, shade, matrix) {
      const key = `${kind}:${mk}:${shade}`;
      if (!batches.has(key)) {
        const geo = geometry(kind, mk);
        if (!shade && geo.userData.treads) conveyor.treads.add(geo);
        batches.set(key, { kind, geo, material: ghosts[shade] ?? paint, matrices: [] });
      }
      batches.get(key).matrices.push(matrix);
    }
    function legs(cell, heading, top, shade) {
      for (let level = 0; level < top; level++) put('gantry', 1, shade, stand(cell, heading, level));
    }
    const shadeOf = (obj, fallback) => (preview ? fallback : obj.planned ? 'planned' : null);

    for (const b of buildings) {
      if (b.kind === 'hub' || awayFrom(cellPoint(world, b.cell)) > SCENERY.largeRange) continue;
      const worst = ['red', 'yellow', 'planned', 'green'].find(c => b.colors?.includes(c));
      const shade = shadeOf(b, worst);
      const raised = (b.deck ?? 1) - 1;
      put(b.kind, b.mk, shade, stand(b.cell, b.rotation, raised));
      if (raised) legs(b.cell, b.rotation, raised, shade);
      if (!preview) continue;
      group.add(new T.Mesh(footprint(world, b.cells, b.colors), overlay));
    }

    // Stacked belts share legs, so work out how high each cell goes first.
    const top = new Map(),
      posts = new Set(),
      crossed = new Set();
    for (const { path, decks } of belts)
      path.forEach((cell, i) => top.set(cell, Math.max(top.get(cell) ?? 0, decks[i])));
    const bridges = new Set();
    for (const b of colony.buildings) if (b.kind === 'bridge') for (const cell of b.cells) bridges.add(cell);
    const ramps = new Set(colony.buildings.filter(b => b.kind === 'ramp').map(b => b.cell));
    for (const belt of [...belts].sort((a, b) => a.decks[0] - b.decks[0])) {
      const { path, decks, mk } = belt;
      const shade = shadeOf(belt, belt.shade ?? 'green');
      const ends = endsOf(world, colony, belt);
      const points = pathPoints(world, path);
      // The second belt through a bridge goes over the top of the first.
      const over = path.map((cell, i) => bridges.has(cell) && crossed.has(`${cell}:${decks[i]}`));
      path.forEach((cell, i) => bridges.has(cell) && crossed.add(`${cell}:${decks[i]}`));
      let since = POSTS;
      for (let i = 0; i < path.length; i++) {
        const cell = path[i];
        const away = awayFrom([points[3 * i], points[3 * i + 1], points[3 * i + 2]]);
        if (away > SCENERY.largeRange) continue;
        const ring = cellRing(world, cell);
        const enter = i ? ring.indexOf(path[i - 1]) : (ends.from ?? (ring.indexOf(path[1]) + 3) % 6);
        const exit = i + 1 < path.length ? ring.indexOf(path[i + 1]) : (ends.to ?? (enter + 3) % 6);
        if (enter < 0 || exit < 0) continue;
        const rise = over[i] && (i ? over[i - 1] : false) ? HOP : over[i] && !over[i + 1] ? HOP / 2 : 0;
        const next = over[i] && over[i + 1] ? HOP : over[i] && !over[i - 1] ? HOP / 2 : 0;
        const level = decks[i + 1] ?? decks[i];
        const { matrix, turn } = piece(cell, enter, exit, decks[i] + rise, level + next);
        const far = !preview && away > SCENERY.beltDetail ? 'far' : '';
        put(far + (turn ? (turn > 0 ? 'left' : 'right') : 'belt'), mk, shade, matrix);
        if (!shade && !far) conveyor.add(belt, i, matrix, turn);
        if (posts.has(cell)) since = 0;
        else if (since++ >= POSTS && !turn && !bridges.has(cell) && !ramps.has(cell)) {
          posts.add(cell);
          legs(cell, exit, top.get(cell), shade);
          since = 1;
        }
      }
    }
    for (const { cell, deck, heading, lit } of (preview && ghost?.docks) || [])
      put('slot', 1, lit ? 'lit' : 'planned', dockMatrix(cell, heading, deck));
    for (const { kind, geo, material, matrices } of batches.values()) {
      const mesh = new T.InstancedMesh(geo, material, matrices.length);
      mesh.name = kind;
      mesh.castShadow = mesh.receiveShadow = !material.transparent && material === paint;
      matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
      group.add(mesh);
    }
  }
  // On the edge between a dock cell and its building.
  function dockMatrix(cell, heading, deck) {
    const matrix = stand(cell, heading, deck);
    const forward = new T.Vector3().setFromMatrixColumn(matrix, 2);
    return matrix.setPosition(new T.Vector3().setFromMatrixPosition(matrix).addScaledVector(forward, 0.5));
  }

  function update(colony, p, orbit, title) {
    site.visible = !orbit;
    map.update(colony, orbit && !title);
    if (orbit) return;
    point.fromArray(p);
    if (
      version !== colony.layoutVersion ||
      point.distanceToSquared(last) * world.radius ** 2 > SCENERY.rebuildDistance ** 2
    ) {
      last.copy(point);
      version = colony.layoutVersion;
      conveyor.rebuild();
      populate(built, colony, colony.buildings, colony.belts, false);
      dirty = true;
    }
    if (dirty) {
      if (!ghost) clear(previewGroup);
      else if (ghost.buildings)
        populate(previewGroup, ghost.colony ?? colony, ghost.buildings, ghost.belts, true);
      else populate(previewGroup, colony, ghost.path ? [] : [ghost], ghost.path ? [ghost] : [], true);
      dirty = false;
    }
    conveyor.update(colony);
  }
  return {
    update,
    preview(value) {
      ghost = value;
      dirty = true;
    },
    dispose() {
      clear(built);
      clear(previewGroup);
      site.removeFromParent();
      map.dispose();
      conveyor.dispose();
      for (const resource of [paint, ...Object.values(ghosts), overlay, ...cache.values()])
        resource.dispose();
    },
  };
}
