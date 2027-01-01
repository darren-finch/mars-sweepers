import * as T from 'three';
import { BUILDINGS, isFixed } from '../data/factory.js';
import { LANDING } from '../data/landing.js';
import { BUMPS, SCENERY } from '../data/scenery.js';
import { laneOf } from '../sim/flow.js';
import { docksOf, endsOf, STILTS } from '../sim/layout.js';
import { cellGround, cellPoint, cellRing, facing, pathPoints, regionOf, spacing } from '../world/lattice.js';
import {
  BEND,
  beltGeometry,
  depositGeometry,
  factoryGeometry,
  factoryPaint,
  footingGeometry,
  gantryGeometry,
  mouthGeometry,
  slotGeometry,
} from './factory-art.js';
import { beltView } from './belt-view.js';
import { createFactoryMap } from './factory-map.js';
import { machineMotion } from './machine-motion.js';
import { portSigns } from './port-signs.js';
import { powerLines } from './power-lines.js';
import { slerp } from '../world/surface.js';
import { ren } from './renderer.js';

const pictures = new Map();

// Photograph the same kit used on the surface. One small atlas means one GPU
// readback, no second WebGL context and no changes to the visible canvas.
export function buildingPicture(kind) {
  if (pictures.size) return pictures.get(kind);
  const kinds = Object.keys(BUILDINGS).filter(kind => kind !== 'earth');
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
      const geo = factoryGeometry(name, BUILDINGS[name].tier, true);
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
const frameIn = new T.Color(0xff9258),
  frameOut = new T.Color(0x67caff),
  frameLit = new T.Color(tint.green),
  framePick = new T.Color(0xffda61); // The output a filter or priority splitter favours.
const LIT = new T.Vector3(1.22, 1.22, 1.6);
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
  // Keep the flow markings legible through the placement tint.
  ghosts.port = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    toneMapped: false,
  });
  const framePaint = new T.MeshBasicMaterial({ toneMapped: false });
  const builtPorts = [],
    previewPorts = [];
  let frames, focus;
  const overlay = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: T.DoubleSide,
    toneMapped: false,
  });
  const conveyor = beltView(site);
  const motion = machineMotion(site, paint);
  const lines = powerLines(site);
  const signs = portSigns(site, paint);
  const lit = new T.Matrix4();
  const last = new T.Vector3(),
    point = new T.Vector3();
  let version,
    ghost,
    dirty = true;

  const makers = {
    gantry: gantryGeometry,
    footing: footingGeometry,
    deposit: () => depositGeometry(false),
    depositOut: () => depositGeometry(true),
    input: () => mouthGeometry(false),
    output: () => mouthGeometry(true),
    slot: slotGeometry,
    belt: mk => beltGeometry(mk),
    left: mk => beltGeometry(mk, 1),
    right: mk => beltGeometry(mk, -1),
    farbelt: mk => beltGeometry(mk, 0, true),
    farleft: mk => beltGeometry(mk, 1, true),
    farright: mk => beltGeometry(mk, -1, true),
  };
  // Far machines are plain and still. Previews are detailed, but hold their pose.
  const variants = { far: { still: true, plain: true }, still: { still: true } };
  function geometry(kind, mk, variant) {
    const key = `${kind}:${mk}:${variant}`;
    if (!cache.has(key))
      cache.set(key, makers[kind]?.(mk) ?? factoryGeometry(kind, mk, false, variants[variant]));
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

  // How far a launcher must turn from its front to face its target.
  function aimOf(colony, { cell, link }, matrix) {
    const target = link != null && colony.buildings.find(b => b.id === link);
    if (!target) return 0;
    const from = cellPoint(world, cell);
    const p = new T.Vector3(...slerp(from, cellPoint(world, target.cell), 0.01)).sub(new T.Vector3(...from));
    const side = new T.Vector3().setFromMatrixColumn(matrix, 0),
      front = new T.Vector3().setFromMatrixColumn(matrix, 2);
    return Math.atan2(p.dot(side), p.dot(front));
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
    const ports = preview ? previewPorts : builtPorts;
    const nearby = [];
    ports.length = 0;
    function put(kind, mk, shade, matrix, variant = '') {
      const key = `${kind}:${mk}:${shade}:${variant}`;
      if (!batches.has(key)) {
        const geo = geometry(kind, mk, variant);
        if (!shade && geo.userData.treads) conveyor.treads.add(geo);
        batches.set(key, { kind, geo, material: ghosts[shade] ?? paint, matrices: [] });
      }
      batches.get(key).matrices.push(matrix);
    }
    function legs(cell, heading, top, shade) {
      // One more below, into whatever hollow the ground has here.
      for (let level = shade ? 0 : -1; level < top; level++)
        put('gantry', 1, shade, stand(cell, heading, level));
    }
    function port(b, dock, output, shade, near) {
      const { cell, deck, inward } = dock;
      const behind = cellRing(world, cell)[inward];
      // Fit both the mouth and its frame to the exact edge used by piece().
      const matrix = stand(behind, cellRing(world, behind).indexOf(cell));
      if (b.kind === 'hub') {
        // One cabinet per mouth. Hub belts can still leave at any deck.
        if (deck === 1) put(output ? 'depositOut' : 'deposit', 1, null, matrix.clone());
        matrix.scale(new T.Vector3(0.8, 1, 1));
      }
      matrix.setPosition(edge(cell, behind, deck));
      put(output ? 'output' : 'input', 1, shade ? 'port' : null, matrix);
      if (!near) return;
      const { inputs, outputs } = docksOf(world, b);
      const slot = output ? outputs.indexOf(dock) : dock.slot;
      const favoured = output && (b.kind === 'filter' || b.kind === 'priority') && slot === laneOf(b);
      const color = favoured ? framePick : output ? frameOut : frameIn;
      const stacked = !output && inputs.length > 1 && inputs[0].cell === inputs.at(-1).cell;
      ports.push({ id: b.id, b, dock, matrix, color, output, slot, stacked });
    }
    // A finished building never uses the placement ghost, even if a stale flag arrives.
    const shadeOf = (obj, fallback) => (preview ? fallback : obj.planned === true ? 'planned' : null);

    for (const b of buildings) {
      const distance = awayFrom(cellPoint(world, b.cell));
      if (distance > SCENERY.largeRange) continue;
      const worst = ['red', 'yellow', 'planned', 'green'].find(c => b.colors?.includes(c));
      const shade = shadeOf(b, worst);
      // A selection tint repeats an existing building, not its ports.
      if (!preview || !(b.id > 0)) {
        const { inputs, outputs } = docksOf(world, b);
        const near = distance <= SCENERY.beltDetail;
        for (const dock of inputs) port(b, dock, false, shade, near);
        for (const dock of outputs) port(b, dock, true, shade, near);
      }
      if (isFixed(b.kind)) continue; // The hall and the Earth rocket have models of their own.
      const raised = (b.deck ?? 1) - 1;
      const matrix = stand(b.cell, b.rotation, raised);
      const live = !shade && distance <= SCENERY.beltDetail;
      put(b.kind, b.mk, shade, matrix, live ? '' : shade ? 'still' : 'far');
      if (live) nearby.push({ id: b.id, kind: b.kind, matrix, aim: aimOf(colony, b, matrix) });
      if (raised) legs(b.cell, b.rotation, raised, shade);
      else if (!preview) {
        const wide = STILTS.includes(b.kind) ? 0.36 : BUILDINGS[b.kind].size / 2 - 0.08;
        put('footing', 1, shade, matrix.clone().scale(new T.Vector3(wide, BUMPS.footing, wide)));
      }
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
        // An open end continues straight, including a single cell at an input.
        const nextEdge = i + 1 < path.length ? ring.indexOf(path[i + 1]) : ends.to;
        const enter = i ? ring.indexOf(path[i - 1]) : (ends.from ?? ((nextEdge ?? 0) + 3) % 6);
        const exit = nextEdge ?? (enter + 3) % 6;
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
    for (const { kind, geo, material, matrices } of batches.values()) {
      const mesh = new T.InstancedMesh(geo, material, matrices.length);
      mesh.name = kind;
      mesh.castShadow = mesh.receiveShadow = !material.transparent && material === paint;
      matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
      group.add(mesh);
    }
    if (!preview) {
      motion.rebuild(nearby);
      signs.rebuild([...builtPorts]);
    }
  }

  // Focus and aiming change much more often than the layout. Only rewrite the
  // nearby outlines, never the machines, belts or moving cargo beneath them.
  const markPaint = {
    from: new T.MeshBasicMaterial({
      color: 0x7cc8ff,
      toneMapped: false,
      depthTest: false,
      transparent: true,
    }),
    to: new T.MeshBasicMaterial({
      color: 0xffda61,
      toneMapped: false,
      depthTest: false,
      transparent: true,
    }),
  };
  // A ring on the deck stays in view when looking down, unlike a tall post.
  const markGeo = new T.TorusGeometry(0.22, 0.045, 8, 24);
  markGeo.rotateX(Math.PI / 2);
  const marks = {
    from: new T.Mesh(markGeo, markPaint.from),
    to: new T.Mesh(markGeo, markPaint.to),
  };
  marks.from.name = marks.to.name = 'belt-mark';
  marks.from.frustumCulled = marks.to.frustumCulled = false;
  marks.from.renderOrder = marks.to.renderOrder = 8;
  marks.from.visible = marks.to.visible = false;
  site.add(marks.from, marks.to);
  function showMarks(list) {
    marks.from.visible = marks.to.visible = false;
    for (const mark of list) {
      const mesh = mark.role === 'from' ? marks.from : marks.to;
      mesh.matrixAutoUpdate = false;
      mesh.matrix.copy(stand(mark.cell, 0, (mark.deck ?? 1) + 0.18));
      mesh.matrixWorldNeedsUpdate = true;
      mesh.visible = true;
    }
  }
  function hideMarks() {
    marks.from.visible = marks.to.visible = false;
  }

  function showFrames(hammer, lookId) {
    const capacity = builtPorts.length + previewPorts.length;
    if (capacity && (!frames || capacity > frames.instanceMatrix.count)) {
      frames?.removeFromParent();
      frames?.dispose();
      frames = new T.InstancedMesh(geometry('slot', 1, ''), framePaint, capacity * 2);
      frames.name = 'slot';
      frames.frustumCulled = false;
      site.add(frames);
    }
    if (!frames) return;
    let count = 0;
    for (const ports of [builtPorts, previewPorts]) {
      for (const { id, dock, matrix, color } of ports) {
        const selected = ghost?.docks?.some(
          d =>
            d.lit && d.cell === dock.cell && d.deck === dock.deck && (d.heading ?? d.inward) === dock.inward,
        );
        if (!hammer && ports === builtPorts && id !== lookId && !selected) continue;
        // The port a belt would use stands out from its neighbours.
        frames.setMatrixAt(count, selected ? lit.copy(matrix).scale(LIT) : matrix);
        frames.setColorAt(count++, selected ? frameLit : color);
      }
    }
    frames.count = count;
    frames.visible = count > 0;
    if (count) {
      frames.instanceMatrix.needsUpdate = true;
      frames.instanceColor.needsUpdate = true;
    }
  }

  function update(colony, p, orbit, title, hammer = false, lookId = null, sites = [], gridId = null) {
    site.visible = !orbit;
    map.update(colony, orbit && !title);
    if (orbit) return;
    // The hammer ghost belongs to the local builder. Putting the hammer away clears it
    // even if the build window forgot to.
    if (!hammer && ghost) {
      ghost = null;
      dirty = true;
    }
    point.fromArray(p);
    if (
      version !== colony.layoutVersion ||
      point.distanceToSquared(last) * world.radius ** 2 > SCENERY.rebuildDistance ** 2
    ) {
      last.copy(point);
      version = colony.layoutVersion;
      conveyor.rebuild();
      lines.rebuild(world, colony, awayFrom);
      populate(built, colony, colony.buildings, colony.belts, false);
      dirty = true;
    }
    if (dirty) {
      if (!ghost) {
        clear(previewGroup);
        previewPorts.length = 0;
        hideMarks();
      } else if (ghost.path) {
        populate(
          previewGroup,
          colony,
          ghost.buildings ?? [],
          [ghost, ...(ghost.belts ?? []).filter(belt => belt.id !== ghost.id)],
          true,
        );
      } else if (ghost.buildings)
        populate(previewGroup, ghost.colony ?? colony, ghost.buildings, ghost.belts ?? [], true);
      else populate(previewGroup, colony, [ghost], [], true);
      if (ghost?.marks?.length) showMarks(ghost.marks);
      else hideMarks();
    }
    const nextFocus = hammer ? 'all' : lookId;
    if (dirty || nextFocus !== focus) {
      showFrames(hammer, lookId);
      focus = nextFocus;
      dirty = false;
    }
    lines.showFeeds(world, colony, gridId, p, ghost?.links);
    conveyor.update(colony);
    motion.update(sites, colony.time);
    signs.update(sites);
  }
  return {
    update,
    fired: motion.fired,
    launched: motion.launched,
    preview(value) {
      ghost = value;
      dirty = true;
    },
    dispose() {
      clear(built);
      clear(previewGroup);
      frames?.dispose();
      markGeo.dispose();
      markPaint.from.dispose();
      markPaint.to.dispose();
      framePaint.dispose();
      site.removeFromParent();
      map.dispose();
      conveyor.dispose();
      motion.dispose();
      signs.dispose();
      lines.dispose();
      for (const resource of [paint, ...Object.values(ghosts), overlay, ...cache.values()])
        resource.dispose();
    },
  };
}
