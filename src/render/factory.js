import * as T from 'three';
import { BUILDINGS } from '../data/factory.js';
import { LANDING } from '../data/landing.js';
import { SCENERY } from '../data/scenery.js';
import { neighbours, regionAt } from '../world/grid.js';
import { centre, corners, direction } from '../world/surface.js';
import { factoryGeometry, factoryPaint } from './factory-art.js';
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
      if (name === 'belt') geo.scale(1, 1, 3);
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
const yAxis = new T.Vector3(0, 1, 0);

function placement(world, id, rotation = 0) {
  const ring = neighbours(world, id);
  const up = new T.Vector3(...direction(world, id)).normalize();
  const front = new T.Vector3(...direction(world, ring[rotation % ring.length]));
  const side = new T.Vector3().crossVectors(up, front).normalize();
  front.crossVectors(side, up);
  return new T.Matrix4()
    .makeBasis(side, up, front)
    .setPosition(up.multiplyScalar(world.radius + world.height[id]));
}

function span(a, b, lane) {
  const mid = a.clone().lerp(b, 0.5);
  const forward = b.clone().sub(a);
  const length = forward.length();
  forward.normalize();
  const side = new T.Vector3().crossVectors(mid, forward).normalize();
  const up = new T.Vector3().crossVectors(forward, side);
  mid.addScaledVector(side, lane);
  return new T.Matrix4().makeBasis(side, up, forward.multiplyScalar(length)).setPosition(mid);
}

function footprint(world, cells, colors) {
  const pos = [],
    rgb = [];
  const color = new T.Color();
  for (let i = 0; i < cells.length; i++) {
    const id = cells[i];
    color.setHex(tint[colors[i]]);
    const lift = 1 + (0.13 + (world.remaining[id] ? LANDING.depth : 0)) / world.radius;
    const mid = centre(world, id),
      ring = corners(world, id);
    for (let j = 0; j < ring.length; j++) {
      for (const point of [mid, ring[j], ring[(j + 1) % ring.length]]) {
        pos.push(point[0] * lift, point[1] * lift, point[2] * lift);
        rgb.push(color.r, color.g, color.b);
      }
    }
  }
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
  const overlay = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: T.DoubleSide,
    toneMapped: false,
  });
  const supports = new T.MeshStandardMaterial({ color: 0x989fab });
  const post = new T.CylinderGeometry(0.095, 0.15, 1, 8).translate(0, 0.5, 0);
  const conveyor = beltView(site, paint, world);
  const last = new T.Vector3(),
    point = new T.Vector3();
  const direct = new Set(),
    bridges = new Set(),
    upper = new Set();
  let version,
    ghost,
    dirty = true;

  function geometry(kind, mk, shade) {
    if (kind === 'post') return post;
    const key = kind === 'belt' && shade ? 'ghost:belt' : `${kind}:${mk}`;
    if (!cache.has(key)) cache.set(key, factoryGeometry(kind, mk));
    return cache.get(key);
  }
  function nearby(id) {
    point.fromArray(world.centres, id * 3);
    return point.distanceToSquared(last) * world.radius ** 2 < SCENERY.largeRange ** 2;
  }
  function clear(group) {
    for (const mesh of group.children) {
      if (mesh.isInstancedMesh) mesh.dispose();
      else mesh.geometry.dispose();
    }
    group.clear();
  }
  // Rebuild only on edits or when leaving the current neighbourhood.
  function populate(group, buildings, belts, preview) {
    clear(group);
    const batches = new Map();
    function put(kind, mk, shade, matrix, id) {
      const key = `${kind}:${mk}:${shade}`;
      if (!batches.has(key)) {
        const material = ghosts[shade] ?? (kind === 'post' ? supports : paint);
        const geo = geometry(kind, mk, shade);
        if (kind === 'belt' && !shade) conveyor.treads.add(geo);
        batches.set(key, { kind, geo, material, matrices: [], ids: [] });
      }
      const batch = batches.get(key);
      batch.matrices.push(matrix);
      batch.ids.push(id);
    }
    for (const b of buildings) {
      if (b.kind === 'hub' || !nearby(b.region)) continue;
      for (let i = 0; i < b.cells.length; i++) {
        const id = b.cells[i];
        const shade = preview ? b.colors[i] : b.planned ? 'planned' : null;
        // Large workshops have separate feed and product pods, each seated
        // on its own patch of ground instead of floating on a tangent plane.
        const kind = i === 0 ? b.kind : i % 2 ? 'crate' : 'silo';
        put(kind, b.mk, shade, placement(world, id, b.rotation), id);
      }
      if (preview) group.add(new T.Mesh(footprint(world, b.cells, b.colors), overlay));
    }
    for (const belt of belts) {
      const { path, mk } = belt;
      const shade = preview ? (belt.shade ?? 'green') : belt.planned ? 'planned' : null;
      // Intermediate regions are reserved by routing. Adjacent machines
      // can share a direct edge in both directions: give each its own lane.
      const paired = path.length === 2 && direct.has(path[1] * world.count + path[0]);
      const lane = paired ? (preview ? 1.18 : 0.59) : 0;
      let a = null;
      for (let i = 0; i < path.length; i++) {
        const id = path[i];
        if (!nearby(id)) {
          a = null;
          continue;
        }
        const bridge = bridges.has(id);
        const high = bridge && !upper.has(id);
        if (high && !preview) upper.add(id);
        const height = high ? 4.78 : world.remaining[id] ? 3.15 : 0.93;
        const up = new T.Vector3(...direction(world, id)).normalize();
        const ground = up.clone().multiplyScalar(world.radius + world.height[id]);
        const b = ground.clone().addScaledVector(up, height);
        if (!bridge && i && i < path.length - 1) {
          const pillar = new T.Matrix4().makeRotationFromQuaternion(
            new T.Quaternion().setFromUnitVectors(yAxis, up),
          );
          pillar.scale(new T.Vector3(1, height, 1)).setPosition(ground);
          put('post', 1, shade, pillar, id);
        }
        if (a) {
          const matrix = span(a, b, lane);
          put('belt', mk, shade, matrix, id);
          if (!shade && point.distanceToSquared(last) * world.radius ** 2 < SCENERY.smallRange ** 2)
            conveyor.add(belt, i - 1, matrix);
        }
        a = b;
      }
    }
    for (const { kind, geo, material, matrices, ids } of batches.values()) {
      const mesh = new T.InstancedMesh(geo, material, matrices.length);
      mesh.name = kind;
      mesh.castShadow = mesh.receiveShadow = !material.transparent;
      matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
      mesh.userData.ids = ids;
      group.add(mesh);
    }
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
      direct.clear();
      for (const { path } of colony.belts) if (path.length === 2) direct.add(path[0] * world.count + path[1]);
      upper.clear();
      bridges.clear();
      for (const b of colony.buildings) if (b.kind === 'bridge') bridges.add(b.region);
      populate(built, colony.buildings, colony.belts, false);
      dirty = true;
    }
    if (dirty) {
      if (ghost?.buildings) populate(previewGroup, ghost.buildings, ghost.belts, true);
      else if (ghost)
        populate(previewGroup, ghost.path.length ? [] : [ghost], ghost.path.length ? [ghost] : [], true);
      else clear(previewGroup);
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
    hit(raycaster) {
      if (!site.visible) return null;
      const hit = raycaster.intersectObjects(built.children, false)[0];
      if (!hit) return null;
      // A belt spans two regions. Use the point on the belt, not its end.
      if (hit.object.name === 'belt') {
        point.copy(hit.point).sub(root.position).normalize();
        return regionAt(world, point.x, point.y, point.z);
      }
      return hit.object.userData.ids[hit.instanceId];
    },
    dispose() {
      clear(built);
      clear(previewGroup);
      site.removeFromParent();
      map.dispose();
      conveyor.dispose();
      for (const resource of [paint, ...Object.values(ghosts), overlay, supports, post, ...cache.values()])
        resource.dispose();
    },
  };
}
