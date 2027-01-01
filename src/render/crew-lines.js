// Seen from above with the robot controller: a mark over every robot, and lines from the
// picked dock to each robot that belongs to it.
import * as T from 'three';
import { CREW_LINES } from '../data/scenery.js';
import { LANDING } from '../data/landing.js';
import { ROBOT, ROBOTS } from '../data/robots.js';
import { robotSpot } from '../sim/robot-motion.js';
import { groundMetres } from '../sim/power.js';
import { regionAt } from '../world/grid.js';
import { siteOf } from '../world/lattice.js';
import { cross, mix, slerp, unit } from '../world/surface.js';

const KINDS = { crumb: 0x7cc8ff, mop: 0xffb35c, orbital: 0xffffff };
const WORKING = new T.Color(0x7cc8ff),
  WAITING = new T.Color(0xffb03a),
  AREA = new T.Color(0xf4efe9);

// A round dot with a dark rim, so it shows on bright sand and on dark rock.
function dotPicture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#2b1216';
  ctx.beginPath();
  ctx.arc(32, 32, 30, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(32, 32, 21, 0, 7);
  ctx.fill();
  return new T.CanvasTexture(canvas);
}

export function createCrewLines(world, root) {
  const over = { transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false };
  const lines = new T.Mesh(
    new T.BufferGeometry(),
    new T.MeshBasicMaterial({ ...over, vertexColors: true, side: T.DoubleSide }),
  );
  const marks = new T.Points(
    new T.BufferGeometry(),
    new T.PointsMaterial({
      ...over,
      vertexColors: true,
      map: dotPicture(),
      size: CREW_LINES.mark,
      sizeAttenuation: false,
    }),
  );
  lines.name = 'crew lines';
  marks.name = 'robot marks';
  lines.frustumCulled = marks.frustumCulled = false;
  lines.renderOrder = 20;
  marks.renderOrder = 21;
  lines.visible = marks.visible = false;
  root.add(lines, marks);
  const shade = new T.Color();
  const groundAt = p => world.radius + world.height[regionAt(world, ...p)];

  // A flat ribbon along some points, each a direction and metres from the middle of Mars.
  function ribbon(out, points, wide, color, opacity) {
    const first = out.position.length / 3;
    points.forEach(([p, r], i) => {
      const [a] = points[Math.max(0, i - 1)],
        [b] = points[Math.min(points.length - 1, i + 1)];
      const side = unit(cross(p, mix(b, a, 1, -1)));
      for (const way of [-wide / 2, wide / 2]) out.position.push(...p.map((n, k) => n * r + side[k] * way));
      for (let k = 0; k < 2; k++) out.color.push(color.r, color.g, color.b, opacity);
      if (!i) return;
      const at = first + 2 * i;
      out.index.push(at - 2, at - 1, at, at, at - 1, at + 1);
    });
  }
  function circle(out, p, metres, wide) {
    const north = Math.abs(p[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0];
    const east = unit(cross(north, p));
    const ahead = cross(p, east);
    const a = metres / world.radius;
    if (a > 1.4) return;
    const points = Array.from({ length: CREW_LINES.sides + 1 }, (_, i) => {
      const t = (i / CREW_LINES.sides) * 2 * Math.PI;
      const way = mix(east, ahead, Math.cos(t), Math.sin(t));
      const q = unit(mix(p, way, Math.cos(a), Math.sin(a)));
      return [q, groundAt(q) + 1];
    });
    ribbon(out, points, wide, AREA, CREW_LINES.area);
  }
  function fill(mesh, { position, color, index }) {
    mesh.visible = position.length > 0;
    mesh.geometry.dispose();
    mesh.geometry = new T.BufferGeometry();
    mesh.geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3));
    mesh.geometry.setAttribute('color', new T.Float32BufferAttribute(color, index ? 4 : 3));
    if (index) mesh.geometry.setIndex(index);
  }

  return {
    // `spot` is where the camera looks, or null when nobody is looking.
    update(state, spot) {
      lines.visible = marks.visible = false;
      if (!spot?.crew) return;
      const { colony, nearRobots } = state;
      const ticks = colony.playTicks ?? colony.time * LANDING.hz;
      const dock = colony.buildings.find(b => b.id === spot.crew.dock);
      const home = dock && siteOf(world, dock);
      const wide = spot.height * CREW_LINES.wide;
      const ribbons = { position: [], color: [], index: [] };
      const dots = { position: [], color: [] };
      if (dock) circle(ribbons, home, ROBOT.radius[dock.mk], wide);
      for (const robot of nearRobots.values()) {
        const p = robotSpot(world, robot, ticks);
        const r = groundAt(p) + ROBOTS[robot.kind].size;
        dots.position.push(...p.map(n => n * r));
        const own = !dock || robot.dock === dock.id;
        shade.setHex(KINDS[robot.kind] ?? KINDS.crumb).multiplyScalar(own ? 1 : CREW_LINES.others);
        dots.color.push(shade.r, shade.g, shade.b);
        if (!dock || !own) continue;
        const metres = groundMetres(world, home, p);
        if (metres < 2) continue;
        const steps = Math.max(4, Math.min(48, Math.ceil(metres / 15)));
        const from = groundAt(home) + 3;
        const high = Math.min(CREW_LINES.archMost, metres * CREW_LINES.arch);
        const points = Array.from({ length: steps + 1 }, (_, i) => {
          const t = i / steps;
          return [slerp(home, p, t), from + (r - from) * t + 4 * t * (1 - t) * high];
        });
        ribbon(ribbons, points, wide, robot.job.type === 'idle' ? WAITING : WORKING, CREW_LINES.opacity);
      }
      fill(lines, ribbons);
      fill(marks, dots);
    },
    dispose() {
      for (const mesh of [lines, marks]) {
        mesh.geometry.dispose();
        mesh.material.map?.dispose();
        mesh.material.dispose();
        mesh.removeFromParent();
      }
    },
  };
}
