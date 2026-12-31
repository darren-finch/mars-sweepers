// Robots near the player, the capsules they fire, and dots for all of them from orbit.
// Each robot's movement is worked out here from its job, then smoothed.
import * as T from 'three';
import { calm } from '../core/util.js';
import { LANDING } from '../data/landing.js';
import { ROBOT, ROBOTS } from '../data/robots.js';
import { robotSpot } from '../sim/robot-motion.js';
import { siteOf } from '../world/lattice.js';
import { regionAt } from '../world/grid.js';
import { direction, slerp } from '../world/surface.js';
import { cargoGeometry, factoryPaint } from './factory-art.js';
import { robotBrush, robotGeometry } from './robot-art.js';
import { walkingHeight } from './scenery.js';

const EASE = 12; // The path is already continuous. This only rounds off its corners.
const JUMP = 45; // Metres. Further than this is a new arrival, not a movement.
const FLIGHT = 2.1; // Seconds a capsule spends in the air.
const DOT = [0x7cc8ff, 0xffb35c, 0xffffff];

function batch(group, geometry, material, name) {
  let mesh = null;
  let count = 0;
  return {
    begin() {
      count = 0;
    },
    add(matrix) {
      if (!mesh || count === mesh.instanceMatrix.count) {
        const next = new T.InstancedMesh(geometry, material, mesh ? count * 2 : 16);
        next.name = name;
        next.frustumCulled = false;
        next.castShadow = next.receiveShadow = true;
        next.instanceMatrix.setUsage(T.DynamicDrawUsage);
        if (mesh) {
          next.instanceMatrix.array.set(mesh.instanceMatrix.array);
          mesh.removeFromParent();
          mesh.dispose();
        }
        group.add(next);
        mesh = next;
      }
      mesh.setMatrixAt(count++, matrix);
    },
    end() {
      if (!mesh) return;
      mesh.count = count;
      mesh.visible = count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      mesh?.dispose();
      geometry.dispose();
    },
  };
}

function warningSign() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f2b632';
  ctx.strokeStyle = '#2b1216';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(32, 5);
  ctx.lineTo(60, 57);
  ctx.lineTo(4, 57);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#2b1216';
  ctx.fillRect(28, 22, 8, 19);
  ctx.fillRect(28, 45, 8, 7);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.PointsMaterial({
    map,
    size: 26,
    sizeAttenuation: false,
    alphaTest: 0.4,
    fog: false,
    toneMapped: false,
  });
}

export function createRobots(world, root, relief) {
  const group = new T.Group();
  root.add(group);
  const paint = factoryPaint();
  const batches = new Map();
  const bodies = new Map();
  const flying = [];
  const signs = new T.Points(new T.BufferGeometry(), warningSign());
  signs.frustumCulled = false;
  const dots = new T.Points(
    new T.BufferGeometry(),
    new T.PointsMaterial({
      size: 5,
      sizeAttenuation: false,
      vertexColors: true,
      fog: false,
      toneMapped: false,
    }),
  );
  dots.frustumCulled = false;
  group.add(signs);
  root.add(dots);
  const up = new T.Vector3(),
    ahead = new T.Vector3(),
    side = new T.Vector3(),
    goal = new T.Vector3(),
    matrix = new T.Matrix4(),
    part = new T.Matrix4(),
    whole = new T.Matrix4();
  let before = performance.now(),
    shownDots = null,
    layout = null,
    sites = new Map();

  function batchFor(key, make) {
    if (!batches.has(key)) batches.set(key, batch(group, make(), paint, key));
    return batches.get(key);
  }

  // Robots waiting in a save from before jobs said where: around their dock, or a base.
  const homes = new Set(world.sites.slice(0, 4).map(site => site.id));
  function parked(robot) {
    const dock = sites.get(robot.dock);
    const home = dock?.region === robot.at ? siteOf(world, dock) : direction(world, robot.at);
    const angle = robot.id * 2.4;
    const atHub = homes.has(robot.at);
    const metres =
      (dock?.region === robot.at ? ROBOT.park[robot.kind] : atHub ? ROBOT.hubPark : 0) + (robot.id % 3) * 0.5;
    up.fromArray(home);
    side.set(0, 1, 0).cross(up);
    if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
    side.normalize();
    ahead.crossVectors(up, side);
    return goal
      .copy(up)
      .addScaledVector(side, (Math.cos(angle) * metres) / world.radius)
      .addScaledVector(ahead, (Math.sin(angle) * metres) / world.radius)
      .normalize();
  }

  function place(robot, ticks, dt) {
    const { kind, mk } = robot;
    const { size, hover = 0 } = ROBOTS[kind];
    // In co-op the next job arrives before it begins. Finish the one on screen first.
    const shown = bodies.get(robot.id)?.shown;
    if (shown && robot.job.start > ticks) robot = shown;
    const { job } = robot;
    const placed = job.type === 'drive' || job.type === 'sweep' || job.p;
    if (placed) goal.fromArray(robotSpot(world, robot, ticks));
    else parked(robot);
    let body = bodies.get(robot.id);
    const fresh = !body;
    if (fresh) {
      body = { p: goal.clone(), forward: new T.Vector3(0, 1, 0), height: 0, spin: robot.id, wait: 0 };
      bodies.set(robot.id, body);
    }
    body.shown = robot;
    const { p, forward } = body;
    const gap = p.distanceTo(goal) * world.radius;
    const share = gap > JUMP ? 1 : 1 - Math.exp(-dt * EASE);
    ahead.subVectors(goal, p);
    if (gap > 0.04 && gap < JUMP) {
      ahead.normalize();
      forward.lerp(ahead, 1 - Math.exp(-dt * 6)).normalize();
    }
    p.lerp(goal, share).normalize();
    // Looking up the ground is the slow part, so robots take turns.
    if (fresh || --body.wait <= 0) {
      body.wait = 3;
      body.floor = walkingHeight(world, p.toArray());
    }
    const height = body.floor + hover + (hover && !calm ? 0.15 * Math.sin(ticks / 40 + robot.id) : 0);
    body.height += (height - body.height) * (fresh || gap > JUMP ? 1 : 1 - Math.exp(-dt * 9));

    up.copy(p);
    ahead.copy(forward).addScaledVector(up, -forward.dot(up));
    if (ahead.lengthSq() < 1e-6)
      ahead.set(up.z, up.x, up.y).addScaledVector(up, -(up.z * up.x + up.x * up.y + up.y * up.z));
    ahead.normalize();
    side.crossVectors(up, ahead);
    const radius = world.radius + body.height;
    whole
      .makeBasis(side.multiplyScalar(size), goal.copy(up).multiplyScalar(size), ahead.multiplyScalar(size))
      .setPosition(up.x * radius, up.y * radius, up.z * radius);
    batchFor(`${kind}:${mk}`, () => robotGeometry(kind, mk)).add(whole);
    if (job.type === 'sweep' && !calm) body.spin += dt * 9;
    const brush = robotBrush(kind);
    const brushes = batchFor(`${kind}:brush`, brush.make);
    for (const [x, y, z, way] of brush.at) {
      part.makeRotationY(way * body.spin).setPosition(x, y, z);
      brushes.add(matrix.multiplyMatrices(whole, part));
    }
    return body;
  }

  function fly(ticks) {
    for (let i = flying.length - 1; i >= 0; i--) {
      const shot = flying[i];
      const t = (ticks - shot.start) / (FLIGHT * LANDING.hz * shot.slow);
      if (t >= 1) {
        flying.splice(i, 1);
        continue;
      }
      up.fromArray(slerp(shot.start3, shot.end3, t));
      const metres = shot.metres;
      const height = shot.base + 4 * t * (1 - t) * Math.min(shot.high || metres * 0.24, 900);
      up.multiplyScalar(world.radius + height);
      goal.copy(up).normalize();
      ahead.fromArray(slerp(shot.start3, shot.end3, Math.min(1, t + 0.02))).sub(goal);
      if (ahead.lengthSq() < 1e-12) ahead.subVectors(shot.to, shot.from);
      side.crossVectors(goal, ahead).normalize();
      ahead.crossVectors(side, goal);
      const size = 2.2;
      whole.makeBasis(side.multiplyScalar(size), goal.multiplyScalar(size), ahead.multiplyScalar(size));
      whole.multiply(part.makeRotationX(calm ? 0 : t * 9)).setPosition(up);
      batchFor(`shot:${shot.item}`, () => cargoGeometry(shot.item)).add(whole);
    }
  }

  function drawDots(list) {
    if (shownDots === list) return;
    shownDots = list;
    const position = new Float32Array(3 * list.length),
      color = new Float32Array(3 * list.length);
    const shade = new T.Color();
    list.forEach((code, i) => {
      const id = Math.floor(code / 4);
      const p = direction(world, id);
      const r = world.radius * (1 + relief(p) + 0.012);
      for (let k = 0; k < 3; k++) position[3 * i + k] = p[k] * r;
      shade.setHex(DOT[code % 4] ?? DOT[0]).toArray(color, 3 * i);
    });
    dots.geometry.dispose();
    dots.geometry = new T.BufferGeometry();
    dots.geometry.setAttribute('position', new T.BufferAttribute(position, 3));
    dots.geometry.setAttribute('color', new T.BufferAttribute(color, 3));
  }

  function update(state, orbit, regions) {
    const now = performance.now();
    const dt = Math.min(0.1, (now - before) / 1000);
    before = now;
    group.visible = !orbit;
    dots.visible = orbit && !regions;
    if (orbit) return drawDots(state.robotDots ?? []);
    const { nearRobots, colony } = state;
    const ticks = colony.playTicks ?? colony.time * LANDING.hz;
    if (layout !== colony.buildings) {
      layout = colony.buildings;
      sites = new Map(layout.map(b => [b.id, b]));
    }
    for (const id of bodies.keys()) if (!nearRobots.has(id)) bodies.delete(id);
    for (const b of batches.values()) b.begin();
    const warned = [];
    for (const robot of nearRobots.values()) {
      const body = place(robot, ticks, dt);
      if (robot.kind === 'crumb' || !robot.note || robot.note.startsWith('Nothing')) continue;
      const r = world.radius + body.height + ROBOTS[robot.kind].size * 1.5;
      warned.push(body.p.x * r, body.p.y * r, body.p.z * r);
    }
    fly(ticks);
    for (const b of batches.values()) b.end();
    signs.visible = warned.length > 0;
    if (warned.length) signs.geometry.setAttribute('position', new T.Float32BufferAttribute(warned, 3));
  }

  return {
    update,
    // A capsule left a robot or a launcher.
    launch({ from, to, item, high, by }, time) {
      const shot = { from: new T.Vector3(...from), to: new T.Vector3(...to), item, high };
      shot.start3 = from;
      shot.end3 = to;
      shot.metres = shot.from.distanceTo(shot.to) * world.radius;
      // A launcher's barrel is taller than a robot's, and its capsules go much further.
      shot.base = by == null ? 2 : 3.4 + world.height[regionAt(world, ...from)];
      shot.slow = by == null ? 1 : Math.max(1, Math.min(5, shot.metres / 260));
      shot.start = time * LANDING.hz;
      flying.push(shot);
      if (flying.length > 160) flying.shift();
    },
    dispose() {
      for (const b of batches.values()) b.dispose();
      for (const points of [signs, dots]) {
        points.geometry.dispose();
        points.material.map?.dispose();
        points.material.dispose();
        points.removeFromParent();
      }
      paint.dispose();
      group.removeFromParent();
    },
  };
}
