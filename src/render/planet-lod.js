import * as T from 'three';
import { triangle } from '../world/grid.js';
import { direction, dot, mix, cross, unit, midpoint } from '../world/surface.js';
import { LANDING } from '../data/landing.js';
import { DUST, SCENERY } from '../data/scenery.js';
import { createDustField } from './dust-field.js';
import { surfaceBatch, underlay } from './dust-slabs.js';
import { globeModel } from './globe.js';
import { groundMaterials } from './ground.js';
import { regionOverlay } from './region-overlay.js';

// Subdivide face space, not a latitude/longitude rectangle. The three
// levels are a coarse globe, regional fans, and continuous brushed dust.
function visibleRegions(world, p) {
  const { F, radius } = world;
  const inner = [],
    outer = [],
    seen = new Set();
  const nearLimit = Math.cos((LANDING.near + 25) / radius);
  const detailLimit = Math.cos(DUST.range / radius);
  for (let f = 0; f < 20; f++) {
    const at = (i, j) => triangle(world, f, i, j);
    const a = direction(world, at(F, 0)),
      b = direction(world, at(0, F)),
      c = direction(world, at(0, 0));
    function visit(x, y, z, span) {
      const i = (x[0] + y[0] + z[0]) / 3,
        j = (x[1] + y[1] + z[1]) / 3;
      const axis = unit(mix(mix(a, b, i, j), c, 1, F - i - j));
      if (dot(axis, p) < Math.cos(Math.min(Math.PI, (LANDING.near + 30) / radius + (span * 1.6) / F))) return;
      if (span > 8) {
        const xy = midpoint(x, y),
          yz = midpoint(y, z),
          zx = midpoint(z, x);
        visit(x, xy, zx, span / 2);
        visit(xy, y, yz, span / 2);
        visit(zx, yz, z, span / 2);
        visit(xy, yz, zx, span / 2);
        return;
      }
      const lo = Math.ceil(Math.min(x[0], y[0], z[0])),
        hi = Math.floor(Math.max(x[0], y[0], z[0]));
      const bottom = Math.ceil(Math.min(x[1], y[1], z[1])),
        top = Math.floor(Math.max(x[1], y[1], z[1]));
      for (let u = lo; u <= hi; u++)
        for (let v = bottom; v <= top && u + v <= F; v++) {
          const id = at(u, v);
          if (seen.has(id)) continue;
          seen.add(id);
          const cos = dot(direction(world, id), p);
          if (cos >= nearLimit) (cos >= detailLimit ? inner : outer).push(id);
        }
    }
    visit([0, 0], [F, 0], [0, F], F);
  }
  return { inner, outer };
}

function globeGeometry(world) {
  const n = SCENERY.horizon,
    step = world.F / n;
  const positions = [],
    normals = [],
    ids = [],
    indices = [];
  for (let f = 0; f < 20; f++) {
    const base = ids.length / 2;
    const tile = world.F + 1;
    const index = (i, j) => base + i * (n + 1) - (i * (i - 1)) / 2 + j;
    const sample = (i, j) => triangle(world, f, i * step, j * step);
    const axis = (i, j) => direction(world, sample(i, j));
    const reverse = dot(axis(0, 0), cross(axis(n, 0), axis(0, n))) < 0;
    const face = (a, b, c) => (reverse ? indices.push(a, c, b) : indices.push(a, b, c));
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= n - i; j++) {
        const id = sample(i, j),
          p = direction(world, id),
          r = world.radius + world.height[id];
        ids.push((f % 5) * tile + i * step, Math.floor(f / 5) * tile + j * step);
        normals.push(...p);
        positions.push(p[0] * r, p[1] * r, p[2] * r);
        if (i + j < n) face(index(i, j), index(i + 1, j), index(i, j + 1));
        if (i + j < n - 1) face(index(i + 1, j), index(i + 1, j + 1), index(i, j + 1));
      }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('region', new T.Float32BufferAttribute(ids, 2));
  geometry.setIndex(indices);
  return geometry;
}

export function createPlanet(world, root) {
  const materials = groundMaterials(world);
  const field = createDustField(world, materials.palette);
  const layers = new T.Group();
  root.add(layers);
  const far = new T.Mesh(globeGeometry(world), materials.far);
  // Outside walking range the coarse shell is below the near surface.
  // Its triangles never compete with it for the depth buffer.
  far.scale.setScalar(1 - 12 / world.radius);
  root.add(far);
  const model = globeModel(world);
  const globe = new T.Mesh(model.geometry, materials.globe);
  globe.castShadow = globe.receiveShadow = true;
  root.add(globe);
  const dirty = new Set();
  const atlasChanges = new Set();
  let overlay;
  let previous, inner, outer, detailed, ground, base, distance;
  function replace(old, geometry, material = materials.near) {
    if (old) {
      layers.remove(old);
      old.geometry.dispose();
    }
    const mesh = new T.Mesh(geometry, material);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    layers.add(mesh);
    return mesh;
  }
  function update(p, orbit, regions) {
    layers.visible = far.visible = !orbit;
    globe.visible = orbit;
    if (orbit) {
      if (atlasChanges.size) {
        materials.refresh(atlasChanges);
        overlay?.refresh(atlasChanges);
        atlasChanges.clear();
      }
      if (regions) overlay ??= regionOverlay(world);
      globe.material = regions ? overlay.material : materials.globe;
      return;
    }
    const moved = !previous || dot(previous, p) < Math.cos(DUST.rebuildDistance / world.radius);
    if (moved) {
      previous = p.slice();
      ({ inner, outer } = visibleRegions(world, p));
      detailed = new Set(inner);
      ground = replace(ground, field.rebuild(p, inner), materials.field(field.uniforms));
      base = replace(base, underlay(world, inner, materials.palette));
    } else field.flush();
    if (moved || outer.some(id => dirty.has(id)))
      distance = replace(distance, surfaceBatch(world, outer, materials.palette, detailed));
    dirty.clear();
  }
  return {
    update,
    relief: model.relief,
    // Where a ray meets the globe, or undefined when it goes past.
    meet: raycaster => raycaster.intersectObject(globe, false)[0]?.point,
    // Light up what is left.
    glow(value) {
      materials.last.value = value;
    },
    // Show or hide the survey lines, as a share.
    scan(value) {
      materials.scan.value = value;
    },
    changed(id) {
      dirty.add(id);
      atlasChanges.add(id);
      field.changed(id);
    },
    dispose() {
      root.remove(layers, far, globe);
      for (const mesh of layers.children) mesh.geometry.dispose();
      far.geometry.dispose();
      globe.geometry.dispose();
      field.dispose();
      overlay?.dispose();
      materials.dispose();
    },
  };
}
