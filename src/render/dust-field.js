import * as T from 'three';
import { LANDING } from '../data/landing.js';
import { BUMPS, DUST } from '../data/scenery.js';
import { dip } from '../world/bumps.js';
import { bankOf, coverOf } from '../world/cover.js';
import { dustDepth } from '../world/drifts.js';
import { centre, corners, maskPoints, tiles, cross, unit } from '../world/surface.js';
import { ren } from './renderer.js';

// Dust near the player is one continuous surface. Every brush cell is drawn as a
// soft round spot into a top-down picture of the area, and the ground reads its
// height from that picture. Cells, tiles and regions blend into each other, so no
// grid shows through, and a brush stroke only redraws the spots around it.
const cells = LANDING.maskSize ** 2;
const coarse = matchMedia('(pointer: coarse)').matches;
const size = coarse ? DUST.touchTexels : DUST.texels;
const steps = coarse ? DUST.touchSteps : DUST.steps;

export const dustGLSL = `
  uniform sampler2D dustMap;
  float dustAt(vec2 uv) {
    vec2 t=texture2D(dustMap,uv).rg;
    return t.g>.0001?t.r/t.g:1.;
  }
  float dustHeight(float s) { return smoothstep(${DUST.bare.toFixed(3)},${DUST.full.toFixed(3)},s); }
`;

// The bumps in the ground flatten out before the plain slabs beyond begin.
export const bumpGLSL = `(1.-smoothstep(${BUMPS.near.toFixed(1)},${BUMPS.far.toFixed(1)},length(dustUv-.5)*2.*dustHalf))`;

const stride = 13;
function patch(world, id, n, palette) {
  const own = palette[world.biome[id] - 1];
  const o = centre(world, id);
  o.push(...palette[world.biome[id] - 1], 1, 0);
  const poly = corners(world, id).map(p => {
    const [a, b, c] = [p[3], p[4], p[5]].map(owner => palette[world.biome[owner] - 1]);
    return [p[0], p[1], p[2], ...a.map((v, k) => (v + b[k] + c[k]) / 3), 1, 1];
  });
  const data = new Float32Array(6 * (n + 1) ** 2 * stride);
  let i = 0;
  tiles(o, poly, (origin, a, b, c) => {
    for (let y = 0; y <= n; y++)
      for (let x = 0; x <= n; x++, i += stride) {
        const d = x > y ? a : c,
          w = Math.min(x, y) / n,
          k = Math.abs(x - y) / n;
        for (let j = 0; j < 7; j++) data[i + j] = origin[j] + (d[j] - origin[j]) * k + (b[j] - origin[j]) * w;
        data[i + 7] = Math.max(x, y) / n;
        // How high the dust stands here when nobody has swept it.
        const long = Math.hypot(data[i], data[i + 1], data[i + 2]);
        const up = [data[i] / long, data[i + 1] / long, data[i + 2] / long];
        data[i + 8] = dustDepth(world, id, up);
        data[i + 9] = dip(world, id, up);
        data.set(own, i + 10);
      }
  });
  return data;
}

export function createDustField(world, palette) {
  const target = new T.WebGLRenderTarget(size, size, {
    type: T.HalfFloatType,
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
    depthBuffer: false,
  });
  target.scissorTest = true;
  const half = DUST.range + DUST.margin;
  const uniforms = {
    dustMap: { value: target.texture },
    dustEast: { value: new T.Vector3() },
    dustNorth: { value: new T.Vector3() },
    dustHalf: { value: half },
  };
  const material = new T.ShaderMaterial({
    uniforms: { east: uniforms.dustEast, north: uniforms.dustNorth },
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneFactor,
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      uniform vec3 east,north;
      attribute float amount;
      varying float dust;
      void main() {
        dust=amount;
        gl_Position=vec4(dot(position,east)/${half.toFixed(1)},dot(position,north)/${half.toFixed(1)},0.,1.);
        gl_PointSize=${((DUST.spot * size) / half).toFixed(2)};
      }`,
    fragmentShader: `
      varying float dust;
      void main() {
        vec2 d=gl_PointCoord*2.-1.;
        float r=dot(d,d);
        if(r>1.) discard;
        float w=exp(-${((DUST.spot / DUST.blur) ** 2 / 2).toFixed(2)}*r);
        gl_FragColor=vec4(w*dust,w,0.,1.);
      }`,
  });
  const scene = new T.Scene();
  const camera = new T.Camera();
  const spots = new T.Points(new T.BufferGeometry(), material);
  spots.frustumCulled = false;
  scene.add(spots);

  let points = new Map(),
    patches = new Map();
  let slots = new Map();
  let amounts;
  const dirty = new Set();

  function fill(id) {
    const at = slots.get(id) * cells;
    const mask = world.masks.get(id);
    const bank = bankOf(world, id);
    if (mask) {
      amounts.array.set(mask, at);
      if (bank) for (let n = 0; n < bank.length; n += 2) amounts.array[at + bank[n]] = mask[bank[n + 1]];
      return;
    }
    amounts.array.fill(Math.ceil(world.remaining[id] / 257), at, at + cells);
    const covered = !bank && coverOf(world, id)?.covered;
    if (covered) for (let i = 0; i < cells; i++) if (covered[i]) amounts.array[at + i] = 0;
  }
  function paint(x, y, w, h) {
    target.scissor.set(x, y, w, h);
    ren.setRenderTarget(target);
    ren.render(scene, camera);
    ren.setRenderTarget(null);
  }

  // Ground that never changes while it is in range: fine near the player, coarser farther out.
  function mesh(ids, p) {
    const near = Math.cos(DUST.fineRange / world.radius);
    const next = new Map();
    let vertices = 0,
      triangles = 0;
    for (const id of ids) {
      const c = 3 * id;
      const cos = world.centres[c] * p[0] + world.centres[c + 1] * p[1] + world.centres[c + 2] * p[2];
      const n = cos > near ? steps : DUST.farSteps;
      const old = patches.get(id);
      const entry = old?.n === n ? old : { n, data: patch(world, id, n, palette) };
      next.set(id, entry);
      vertices += 6 * (n + 1) ** 2;
      triangles += 12 * n * n;
    }
    patches = next;
    const data = new Float32Array(vertices * stride);
    const index = new Uint32Array(triangles * 3);
    let v = 0,
      k = 0;
    for (const { n, data: part } of patches.values()) {
      data.set(part, v * stride);
      for (let t = 0; t < 6; t++, v += (n + 1) ** 2)
        for (let y = 0; y < n; y++)
          for (let x = 0; x < n; x++) {
            const a = v + y * (n + 1) + x,
              c = a + n + 2;
            index[k++] = a;
            index[k++] = a + 1;
            index[k++] = c;
            index[k++] = a;
            index[k++] = c;
            index[k++] = c - 1;
          }
    }
    const buffer = new T.InterleavedBuffer(data, stride);
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.InterleavedBufferAttribute(buffer, 3, 0));
    geometry.setAttribute('tint', new T.InterleavedBufferAttribute(buffer, 4, 3));
    geometry.setAttribute('border', new T.InterleavedBufferAttribute(buffer, 1, 7));
    geometry.setAttribute('lift', new T.InterleavedBufferAttribute(buffer, 1, 8));
    geometry.setAttribute('sunk', new T.InterleavedBufferAttribute(buffer, 1, 9));
    geometry.setAttribute('own', new T.InterleavedBufferAttribute(buffer, 3, 10));
    geometry.setIndex(new T.BufferAttribute(index, 1));
    return geometry;
  }

  function rebuild(p, ids) {
    const east = unit(cross(Math.abs(p[1]) > 0.99 ? [0, 0, 1] : [0, 1, 0], p));
    uniforms.dustEast.value.fromArray(east);
    uniforms.dustNorth.value.fromArray(cross(p, east));
    const next = new Map();
    slots = new Map();
    const positions = new Float32Array(ids.length * cells * 3);
    ids.forEach((id, i) => {
      const part = points.get(id) ?? maskPoints(world, id);
      next.set(id, part);
      slots.set(id, i);
      positions.set(part, i * cells * 3);
    });
    points = next;
    spots.geometry.dispose();
    spots.geometry = new T.BufferGeometry();
    spots.geometry.setAttribute('position', new T.BufferAttribute(positions, 3));
    amounts = new T.BufferAttribute(new Uint8Array(ids.length * cells), 1, true);
    amounts.setUsage(T.DynamicDrawUsage);
    spots.geometry.setAttribute('amount', amounts);
    ids.forEach(fill);
    dirty.clear();
    paint(0, 0, size, size);
    return mesh(ids, p);
  }

  function flush() {
    if (!dirty.size) return;
    let x0 = Infinity,
      y0 = Infinity,
      x1 = -Infinity,
      y1 = -Infinity;
    const p = new T.Vector3();
    amounts.clearUpdateRanges();
    for (const id of dirty) {
      fill(id);
      amounts.addUpdateRange(slots.get(id) * cells, cells);
      p.fromArray(world.centres, 3 * id).multiplyScalar(world.radius);
      const x = p.dot(uniforms.dustEast.value),
        y = p.dot(uniforms.dustNorth.value);
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
    amounts.needsUpdate = true;
    dirty.clear();
    const texel = v => Math.min(size, Math.max(0, Math.round(((v / half + 1) * size) / 2)));
    const [left, bottom] = [texel(x0 - DUST.margin), texel(y0 - DUST.margin)];
    paint(left, bottom, texel(x1 + DUST.margin) - left, texel(y1 + DUST.margin) - bottom);
  }

  return {
    uniforms,
    rebuild,
    flush,
    changed(id) {
      if (slots.has(id)) dirty.add(id);
    },
    dispose() {
      target.dispose();
      material.dispose();
      spots.geometry.dispose();
    },
  };
}
