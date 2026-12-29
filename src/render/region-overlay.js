import * as T from 'three';
import { triangle } from '../world/grid.js';
import { ORBIT } from '../data/scenery.js';

// The biome texture rounds small brush marks back to full dust. Classify the
// original 16-bit amounts instead, before packing a single channel for orbit.
const status = dust => (dust === 0 ? 0 : dust === 65535 ? 255 : 128);

export function regionOverlay(world) {
  const tile = world.F + 1;
  const width = 5 * tile;
  const pixels = new Uint8Array(width * 4 * tile);
  const address = new Int32Array(world.count).fill(-1);
  const copies = new Map();
  // Use the globe's existing face coordinates. A shared edge belongs to two
  // tiles, and the pentagons at the original vertices belong to five.
  for (let f = 0; f < 20; f++) {
    const base = ((f % 5) + Math.floor(f / 5) * width) * tile;
    for (let x = 0; x < tile; x++)
      for (let y = 0; y < tile - x; y++) {
        const id = triangle(world, f, x, y);
        const offset = base + x + y * width;
        pixels[offset] = status(world.remaining[id]);
        if (address[id] < 0) address[id] = offset;
        else {
          if (!copies.has(id)) copies.set(id, []);
          copies.get(id).push(offset);
        }
      }
  }
  const texture = new T.DataTexture(pixels, width, 4 * tile, T.RedFormat);
  texture.needsUpdate = true;
  const material = new T.ShaderMaterial({
    toneMapped: false,
    uniforms: {
      statusMap: { value: texture },
      lightDir: { value: new T.Vector3(...ORBIT.sun).normalize() },
      uncleared: { value: new T.Color(0xc96142) },
      partial: { value: new T.Color(0xffda74) },
      finished: { value: new T.Color(0x7cc8ff) },
    },
    vertexShader: `
      attribute vec2 region;
      varying vec2 lattice;
      varying vec3 slope;
      void main() {
        lattice = region;
        slope = normalMatrix * normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform sampler2D statusMap;
      uniform vec3 uncleared, partial, finished, lightDir;
      varying vec2 lattice;
      varying vec3 slope;
      void main() {
        // Pick the largest triangle weight rather than blending across regions.
        vec2 cell = floor(lattice), q = fract(lattice);
        float dir = 1.;
        if (q.x + q.y > 1.) { cell += 1.; q = 1. - q; dir = -1.; }
        float w = 1. - q.x - q.y;
        float high = max(q.x, q.y);
        if (high > w) cell += q.x > q.y ? vec2(dir, 0.) : vec2(0., dir);
        float dust = texelFetch(statusMap, ivec2(cell), 0).r;
        vec3 color = dust == 0. ? finished : dust == 1. ? uncleared : partial;
        // Fade the survey lines before cells become too small to resolve.
        float gap = max(w, high) - max(min(w, high), min(q.x, q.y));
        float px = length(fwidth(lattice));
        float edge = (1. - smoothstep(.08, .32, px)) * (1. - smoothstep(0., px * 1.4, gap));
        float light = .57 + .51 * dot(normalize(slope), lightDir);
        gl_FragColor = vec4(color * max(.38, light) * (1. - .55 * edge), 1.);
        #include <colorspace_fragment>
      }`,
  });
  return {
    material,
    refresh(ids) {
      let changed = false;
      for (const id of ids) {
        const value = status(world.remaining[id]);
        if (pixels[address[id]] === value) continue;
        pixels[address[id]] = value;
        if (copies.has(id)) for (const offset of copies.get(id)) pixels[offset] = value;
        changed = true;
      }
      if (changed) texture.needsUpdate = true;
    },
    dispose() {
      texture.dispose();
      material.dispose();
    },
  };
}
