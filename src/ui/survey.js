import { BASES } from '../data/colonies.js';
import { BUILDINGS } from '../data/factory.js';
import { DISPLAY } from '../data/interface.js';
import { BIOMES } from '../data/planet.js';
import { neighbours, regionAt } from '../world/grid.js';
import { cellPoint, pathPoints } from '../world/lattice.js';

const colours = BIOMES.map(b => b && `#${b.color.toString(16).padStart(6, '0')}`);
const arrows = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
const dot = (v, c, i) => v[0] * c[i] + v[1] * c[i + 1] + v[2] * c[i + 2];
const arrow = (x, y) => arrows[(Math.round((Math.atan2(x, y) * 4) / Math.PI) + 8) % 8];
export const dustPercent = remaining => Math.round((remaining * 100) / 65535);

// Nearest centre is the one with the largest dot product. Spread a full scan
// across frames and keep showing the last complete set while moving.
export function createLocator() {
  const best = new Float64Array(BIOMES.length);
  const ids = new Int32Array(BIOMES.length);
  const result = new Int32Array(BIOMES.length).fill(-1);
  let origin;
  let cursor = 0;

  function step({ centres, biome, radius, count }, p) {
    if (!cursor) {
      if (
        origin &&
        Math.hypot(origin[0] - p[0], origin[1] - p[1], origin[2] - p[2]) * radius < DISPLAY.rescanMetres
      )
        return;
      origin = [...p];
      best.fill(-Infinity);
      ids.fill(-1);
    }
    const end = Math.min(cursor + DISPLAY.scanBatch, count);
    for (; cursor < end; cursor++) {
      const type = biome[cursor];
      const d = dot(origin, centres, cursor * 3);
      if (d > best[type]) {
        best[type] = d;
        ids[type] = cursor;
      }
    }
    if (cursor === count) {
      result.set(ids);
      cursor = 0;
      return true;
    }
  }
  return { step, result };
}

function distance(world, p, id) {
  const c = world.centres;
  const i = id * 3;
  // Chord length keeps metre precision even at short distances on large Mars.
  const chord = Math.hypot(c[i] - p[0], c[i + 1] - p[1], c[i + 2] - p[2]);
  return 2 * world.radius * Math.asin(Math.min(1, chord / 2));
}

function bearing(world, player, right, id) {
  if (id < 0) return '…';
  const i = id * 3;
  const metres = Math.round(distance(world, player.p, id));
  const direction = arrow(dot(right, world.centres, i), dot(player.forward, world.centres, i));
  return `${direction} ${metres} m`;
}

export function createSurvey() {
  const canvas = document.getElementById('mm');
  const ctx = canvas.getContext('2d');
  const half = canvas.width / 2;
  ctx.translate(half, half);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const nearby = new Set();
  const ring = [];
  const right = [0, 0, 0];
  const rows = BIOMES.map((biome, index) => {
    if (!biome) return null;
    const row = document.createElement('div');
    const swatch = document.createElement('i');
    swatch.style.background = colours[index];
    const reading = document.createElement('b');
    row.append(swatch, biome.name, reading);
    document.getElementById('bearings').append(row);
    return reading;
  });
  let locator = createLocator();
  let previous;

  function draw(world, player, scanning, colony, crew = []) {
    const { p, forward } = player;
    const { centres, biome, remaining } = world;
    // Skip rasterising the map when idle. A storm or brush may still change
    // dust without the contractor moving, so include visible dust in the key.
    const where = crew.map(({ p }) => p.map(n => n.toFixed(5))).join();
    if (
      previous &&
      previous.where === where &&
      previous.layout === colony?.layoutVersion &&
      previous.scanning === scanning &&
      previous.waypoint === player.waypoint &&
      p.every((n, i) => n === previous.p[i] && forward[i] === previous.forward[i])
    ) {
      let dust = 0;
      for (const id of nearby) dust += remaining[id];
      if (dust === previous.dust) return;
    }
    previous = {
      p: [...p],
      forward: [...forward],
      scanning,
      dust: 0,
      layout: colony?.layoutVersion,
      where,
      waypoint: player.waypoint,
    };
    const here = regionAt(world, ...p);
    // Landfall, and every other base once it has been uncovered.
    const bases = [0, ...(colony?.basesFound ?? [])].map(site => ({
      id: world.sites[site].id,
      name: BASES[site].name,
    }));
    // Heading up, right = forward cross local up. Works at both poles.
    right[0] = forward[1] * p[2] - forward[2] * p[1];
    right[1] = forward[2] * p[0] - forward[0] * p[2];
    right[2] = forward[0] * p[1] - forward[1] * p[0];
    const radius = scanning ? DISPLAY.scanRadius : DISPLAY.miniRadius;
    const scale = (half * world.radius) / (radius + (scanning ? 5 : 0));
    const x = id => dot(right, centres, id * 3) * scale;
    const y = id => -dot(forward, centres, id * 3) * scale;
    ctx.clearRect(-half, -half, canvas.width, canvas.height);

    // Grow only the visible patch, plus a border for partially visible cells.
    // Each corner is shared by three region centres, including at pentagons.
    const cutoff = Math.cos((radius + 16) / world.radius);
    nearby.clear();
    nearby.add(here);
    for (const id of nearby) {
      previous.dust += remaining[id];
      neighbours(world, id, ring);
      const cx = x(id),
        cy = y(id);
      ctx.beginPath();
      let prev = ring[ring.length - 1];
      for (const next of ring) {
        if (dot(p, centres, 3 * next) >= cutoff) nearby.add(next);
        ctx.lineTo((cx + x(prev) + x(next)) / 3, (cy + y(prev) + y(next)) / 3);
        prev = next;
      }
      ctx.closePath();
      const clean = remaining[id] === 0;
      ctx.fillStyle = scanning || !clean ? colours[biome[id]] : '#543b3b';
      ctx.fill();
      ctx.lineWidth = clean ? 3 : 1.5;
      ctx.strokeStyle = clean ? '#7cc8ff' : '#50232988';
      ctx.stroke();
    }
    if (scanning) {
      for (const id of nearby) {
        if (id !== here && distance(world, p, id) <= radius) {
          label(String(dustPercent(remaining[id])), x(id), y(id), 30);
        }
      }
      const type = biome[here];
      document.getElementById('range').textContent =
        `Dust left within ${radius} m. This region has ${dustPercent(remaining[here])}% left.`;
      for (let n = 1; n < rows.length; n++) {
        rows[n].textContent = n === type ? 'Here' : bearing(world, player, right, locator.result[n]);
      }
    } else {
      ctx.strokeStyle = '#f4efe9';
      ctx.lineWidth = 4;
      for (const { path } of colony?.belts ?? []) {
        ctx.beginPath();
        let drawing = false;
        const points = pathPoints(world, path);
        for (let i = 0; i < points.length; i += 3) {
          if (dot(p, points, i) < cutoff) {
            drawing = false;
            continue;
          }
          const px = dot(right, points, i) * scale,
            py = -dot(forward, points, i) * scale;
          if (drawing) ctx.lineTo(px, py);
          else ctx.moveTo(px, py);
          drawing = true;
        }
        ctx.stroke();
      }
      for (const b of colony?.buildings ?? []) {
        if (b.kind === 'hub' || !nearby.has(b.region)) continue;
        ctx.fillStyle = b.planned ? '#fff8' : ['hopper', 'crate'].includes(b.kind) ? '#7cc8ff' : '#f4efe9';
        const at = cellPoint(world, b.cell);
        const half = Math.max(5, (BUILDINGS[b.kind].size * scale) / world.radius / 2);
        ctx.fillRect(
          dot(right, at, 0) * scale - half,
          -dot(forward, at, 0) * scale - half,
          2 * half,
          2 * half,
        );
      }
      for (const { id, name } of bases)
        if (nearby.has(id) && distance(world, p, id) > 6)
          label(name.replace('The ', '')[0], x(id), y(id), 42);
      const north = Math.atan2(right[1], forward[1]);
      // Stay inside the hexagonal frame at every heading.
      label('N', Math.sin(north) * half * 0.74, -Math.cos(north) * half * 0.74, 40);
    }
    document.getElementById('soil').textContent = BIOMES[biome[here]].name;
    const base = bases.reduce((best, b) =>
      distance(world, p, b.id) < distance(world, p, best.id) ? b : best,
    );
    document.getElementById('home').textContent =
      here === base.id ? base.name : `${base.name} ${bearing(world, player, right, base.id)}`;
    drawWaypoint(world, player, here, scale);
    // The others, or an arrow-side dot at the rim when they are further away.
    for (const { p: at, name } of crew) {
      if (dot(p, at, 0) < 0) continue;
      let mx = dot(right, at, 0) * scale,
        my = -dot(forward, at, 0) * scale;
      const rim = (half * 0.8) / Math.max(half * 0.8, Math.hypot(mx, my));
      mx *= rim;
      my *= rim;
      ctx.beginPath();
      ctx.arc(mx, my, 13, 0, 2 * Math.PI);
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#2b1216';
      ctx.stroke();
      ctx.fillStyle = '#ffd9a0';
      ctx.fill();
      label(name, mx, my - 32, 30);
    }
    ctx.beginPath();
    ctx.moveTo(0, -25);
    ctx.lineTo(18, 19);
    ctx.lineTo(0, 11);
    ctx.lineTo(-18, 19);
    ctx.closePath();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#2b1216';
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.fill();
  }

  // How far the waypoint is, and a diamond on the map. It waits at the rim while the
  // place itself is off the map.
  function drawWaypoint(world, { p, forward, waypoint }, here, scale) {
    const row = document.getElementById('waypoint');
    row.hidden = waypoint == null;
    if (row.hidden) return;
    row.textContent =
      waypoint === here ? 'Waypoint here' : `Waypoint ${bearing(world, { p, forward }, right, waypoint)}`;
    const i = 3 * waypoint;
    let x = dot(right, world.centres, i) * scale,
      y = -dot(forward, world.centres, i) * scale;
    const rim = half * 0.8;
    const away = Math.hypot(x, y);
    const behind = dot(p, world.centres, i) < 0; // On the other side of the planet.
    if (away && (behind || away > rim)) {
      x *= rim / away;
      y *= rim / away;
    }
    ctx.beginPath();
    ctx.moveTo(x, y - 22);
    ctx.lineTo(x + 16, y);
    ctx.lineTo(x, y + 22);
    ctx.lineTo(x - 16, y);
    ctx.closePath();
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#2b1216';
    ctx.stroke();
    ctx.fillStyle = '#ffda74';
    ctx.fill();
  }

  function label(text, x, y, size) {
    ctx.font = `700 ${size}px "Barlow Condensed", sans-serif`;
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#2b1216';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = '#fff';
    ctx.fillText(text, x, y);
  }

  return {
    draw,
    reset() {
      locator = createLocator();
      previous = null;
    },
    locate(world, p) {
      if (locator.step(world, p)) previous = null;
    },
  };
}
