import * as T from 'three';
import { BIOMES } from '../data/planet.js';
import { ORBIT } from '../data/scenery.js';
import { noise, hash } from '../world/biomes.js';
import { triangle } from '../world/grid.js';
import { cross, direction, dot } from '../world/surface.js';

// The planet as seen from orbit. True hills are at most a few metres high, which
// is invisible from space, so this model has relief of its own on top of them.
// It is only a picture: walking height and saves never read it.

function randomUnit(seed, i) {
  const y = 2 * hash(seed, i, 1, 7) - 1,
    a = 2 * Math.PI * hash(seed, i, 2, 7),
    r = Math.sqrt(1 - y * y);
  return [r * Math.sin(a), y, r * Math.cos(a)];
}

function placeCraters(world) {
  const { seed, sites } = world;
  const homes = sites.map(site => direction(world, site.id));
  const craters = [];
  for (let i = 0; craters.length < ORBIT.craters && i < ORBIT.craters * 4; i++) {
    const p = randomUnit(seed, i);
    // Many small craters and a few huge ones.
    const size = ORBIT.craterMin + (ORBIT.craterMax - ORBIT.craterMin) * hash(seed, i, 3, 7) ** 4;
    if (homes.some(home => dot(home, p) > Math.cos(size * 1.4 + ORBIT.clearance))) continue;
    craters.push({ p, size, reach: Math.cos(size * 1.7), depth: size * ORBIT.craterDepth });
  }
  return craters;
}

function craterHeight(craters, p) {
  let h = 0;
  for (const { p: c, size, reach, depth } of craters) {
    const cos = c[0] * p[0] + c[1] * p[1] + c[2] * p[2];
    if (cos <= reach) continue;
    const t = Math.acos(Math.min(1, cos)) / size;
    const bowl = t < 1 ? -Math.min(1, 1.35 * (1 - t * t)) : 0;
    const rim = 0.42 * Math.exp(-(((t - 1.03) / 0.17) ** 2));
    const peak = size > 0.09 ? 0.5 * Math.exp(-((t / 0.17) ** 2)) : 0;
    h += depth * (bowl + rim + peak);
  }
  return h;
}

export function globeModel(world) {
  const { seed, F, radius, count } = world;
  const craters = placeCraters(world);

  // Height above the nominal sphere, as a share of the radius.
  function relief(p) {
    let h = craterHeight(craters, p);
    ORBIT.hills.forEach(({ scale, height }, i) => {
      h += height * noise(seed + 31 * i, p[0] * scale + 9, p[1] * scale + 9, p[2] * scale + 9);
    });
    const cap = T.MathUtils.smoothstep(Math.abs(p[1]), 0.78, 0.93);
    return h + cap * ORBIT.capHeight;
  }

  const n = Math.min(F, ORBIT.detail),
    step = F / n,
    tile = F + 1;
  const vertices = 20 * ((n + 1) * (n + 2)) * 0.5;
  const positions = new Float32Array(3 * vertices),
    regions = new Float32Array(2 * vertices),
    lie = new Float32Array(vertices),
    owner = new Uint32Array(vertices);
  const indices = new Uint32Array(20 * n * n * 3);
  const heights = new Float32Array(count).fill(NaN);
  let v = 0,
    k = 0;
  for (let f = 0; f < 20; f++) {
    const base = v;
    const index = (i, j) => base + i * (n + 1) - (i * (i - 1)) / 2 + j;
    const corner = (i, j) => direction(world, triangle(world, f, i, j));
    const reverse = dot(corner(0, 0), cross(corner(F, 0), corner(0, F))) < 0;
    const face = (a, b, c) => {
      indices[k++] = a;
      indices[k++] = reverse ? c : b;
      indices[k++] = reverse ? b : c;
    };
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= n - i; j++, v++) {
        const id = triangle(world, f, i * step, j * step),
          p = direction(world, id);
        if (Number.isNaN(heights[id])) heights[id] = relief(p);
        const r = radius * (1 + heights[id]) + world.height[id];
        owner[v] = id;
        lie[v] = heights[id] / 0.035;
        regions[2 * v] = (f % 5) * tile + i * step;
        regions[2 * v + 1] = Math.floor(f / 5) * tile + j * step;
        for (let d = 0; d < 3; d++) positions[3 * v + d] = p[d] * r;
        if (i + j < n) face(index(i, j), index(i + 1, j), index(i, j + 1));
        if (i + j < n - 1) face(index(i + 1, j), index(i + 1, j + 1), index(i, j + 1));
      }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(positions, 3));
  geometry.setAttribute('region', new T.BufferAttribute(regions, 2));
  geometry.setAttribute('relief', new T.BufferAttribute(lie, 1));
  geometry.setIndex(new T.BufferAttribute(indices, 1));
  geometry.computeVertexNormals();
  // Vertices along face edges are duplicated. Give the copies one shared normal,
  // or the twenty faces of the planet show as creases.
  const sums = new Map();
  const normals = geometry.attributes.normal.array;
  const seam = 12 + 30 * (F - 1);
  for (let pass = 0; pass < 2; pass++)
    for (let i = 0; i < vertices; i++) {
      if (owner[i] >= seam) continue;
      if (!sums.has(owner[i])) sums.set(owner[i], new T.Vector3());
      const sum = sums.get(owner[i]);
      if (pass) sum.normalize().toArray(normals, 3 * i);
      else sum.add(new T.Vector3().fromArray(normals, 3 * i));
    }
  return { geometry, relief };
}

// Site names go above the point and the player below it. Both stay readable
// when the player opens the map inside Landfall.
function marker(text, color, below) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const font = 'bold 42px "Barlow Condensed", sans-serif';
  ctx.font = font;
  const width = Math.ceil(ctx.measureText(text).width) + 60;
  canvas.width = width;
  canvas.height = 112;
  ctx.font = font;
  ctx.fillStyle = 'rgba(43,18,22,.88)';
  ctx.beginPath();
  ctx.roundRect(2, below ? 44 : 4, width - 4, 64, 28);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  // A hollow pin leaves even a single partly swept region visible.
  ctx.arc(width / 2, below ? 12 : 100, 8, 0, Math.PI * 2);
  ctx.strokeStyle = '#2b1216';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillText(text, width / 2, below ? 90 : 50);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const sprite = new T.Sprite(new T.SpriteMaterial({ map, depthTest: false, fog: false, toneMapped: false }));
  sprite.center.set(0.5, below ? 1 - 12 / canvas.height : 12 / canvas.height);
  sprite.renderOrder = below ? 5 : 4;
  return sprite;
}

export const waypointOf = (world, { waypoint }) => (waypoint == null ? null : direction(world, waypoint));
const WAYPOINT = '#ffda74';

export function globePins(world, root, relief) {
  const group = new T.Group();
  root.add(group);
  const pins = new Map();
  // A find, crew or other player can supply its current unit direction from
  // the snapshot (null hides the pin), and unregister when it leaves the map.
  function add(text, locate, color = '#fff', below = false, low = false) {
    const pin = place(text, locate, color, below, low);
    return () => remove(pin);
  }
  function place(text, locate, color, below, low) {
    const pin = marker(text, color, below);
    group.add(pin);
    pins.set(pin, { locate, low });
    return pin;
  }
  function remove(pin) {
    pins.delete(pin);
    group.remove(pin);
    pin.material.map.dispose();
    pin.material.dispose();
  }
  world.sites.forEach(({ id, name }, i) => {
    const p = direction(world, id);
    add(name, () => p);
    if (i < 1 || i > 3) return;
    const biome = world.biome[id];
    const surveyed = state =>
      state.progress.markedBiomes.includes(biome) && dot(state.players[0].p, p) < 0.994;
    add(BIOMES[biome].name, state => (surveyed(state) ? p : null), '#7cc8ff', true);
  });
  add('You', state => state.players[0].p, '#7cc8ff', true);
  const waypoint = place('Waypoint', state => waypointOf(world, state.players[0]), WAYPOINT, false, true);
  return {
    add,
    // Is the ray on the player's own waypoint? Only its name and its point count, so the
    // ground beside the point can still be picked.
    onWaypoint(raycaster) {
      const uv = waypoint.visible && raycaster.intersectObject(waypoint, false)[0]?.uv;
      if (!uv) return false;
      const { width, height } = waypoint.material.map.image;
      return (1 - uv.y) * height < 68 || Math.abs(uv.x - 0.5) * width < 26;
    },
    update(state, eye, regions) {
      group.visible = !!state;
      if (!state) return;
      for (const [pin, { locate, low }] of pins) {
        const p = locate(state);
        pin.visible = !!p && pin.position.fromArray(p).dot(eye) > world.radius;
        if (!pin.visible) continue;
        // Lift pins above the oversized models only on the biome globe. A waypoint
        // stays low, so that it is exactly where the player clicked.
        pin.position.multiplyScalar(world.radius * ((regions || low ? 1 : 1.055) + relief(p)));
        const scale = pin.position.distanceTo(eye) * Math.min(0.001, 0.6 / innerHeight);
        const { width, height } = pin.material.map.image;
        pin.scale.set(width * scale, height * scale, 1);
      }
    },
    dispose() {
      for (const pin of pins.keys()) remove(pin);
      group.removeFromParent();
    },
  };
}
