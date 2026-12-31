// Ledger at Landfall, and the Earth rocket on its pad. He lives on a dock in the hall,
// looks at whoever comes in, and rolls out to meet a new arrival.
import * as T from 'three';
import { calm } from '../core/util.js';
import { LEDGER } from '../data/scenery.js';
import { cellPoint } from '../world/lattice.js';
import { direction, walkingHeight } from '../world/surface.js';
import { LIFE } from '../data/cinema.js';
import { createSprings, ledgerLife } from './life.js';
import { launchPad, ledgerModel, rocketModel, WHEELS } from './cast.js';
import { Form, free, stand } from './form.js';
import { surfaceFrame } from './scenery.js';

const RANGE = 700; // The rocket is 16 m tall, so it shows from a long way off.
const LOOK = 9;
const WHEEL = 0.135;
const { atan2, hypot, max, min, sin } = Math;
const turnTo = (from, to, share) => from + atan2(sin(to - from), Math.cos(to - from)) * share;

export function createHome(world, root) {
  const group = new T.Group();
  root.add(group);
  const { radius } = world;
  const depot = world.height[world.sites[0].id];

  /* Ledger */
  const dock = ledgerModel({ dock: true });
  // The model with a dock carries its own Ledger. Only the dock itself stays behind.
  dock.children[0].inner.children.find(part => !part.isMesh).visible = false;
  const ledger = ledgerModel();
  const upright = new T.Group();
  upright.add(ledger);
  group.add(dock, upright);
  const frame = new T.Matrix4(),
    up = new T.Vector3(),
    spot = new T.Vector3();
  const spin = new T.Matrix4();
  // The depot's own axes: x is west, z is north.
  const pointOf = (x, z) => up.set(-x / radius, z / radius, 1).normalize();
  const local = p => [(-p[0] / p[2]) * radius, (p[1] / p[2]) * radius];
  const place = (model, x, z, height, turn) => {
    surfaceFrame(frame, pointOf(x, z), radius + height);
    model.matrixAutoUpdate = false;
    model.matrix.copy(frame).multiply(spin.makeRotationY(turn));
    model.matrixWorldNeedsUpdate = true;
  };
  const home = [LEDGER.x, LEDGER.z];
  place(dock, ...home, walkingHeight(world, pointOf(...home).toArray()), LEDGER.turn);

  let at = [...home],
    turn = LEDGER.turn,
    route = [], // Places still to drive to.
    stay = 0, // Seconds to wait at the end before going home.
    rolled = 0,
    waving = 0,
    voice = 0,
    before = 0, // How fast he was going.
    last = performance.now();
  const springs = createSprings();
  const toDock = from => [...(from ? [from] : []), ...LEDGER.path.toReversed(), home];
  // He stands on the floor or on top of the dust, on whichever wheel is highest.
  const under = (x, z) => walkingHeight(world, pointOf(x, z).toArray());
  const ground = (x, z, way) => {
    const [c, s] = [Math.cos(way), sin(way)];
    return max(...WHEELS.map(([a, b]) => under(x + a * c + b * s, z - a * s + b * c)));
  };

  function driveOn(dt) {
    if (route.length) {
      const [x, z] = route[0];
      const away = hypot(x - at[0], z - at[1]);
      const step = min(away, LEDGER.speed * dt);
      if (away > 0.02) {
        turn = turnTo(turn, atan2(x - at[0], z - at[1]), min(1, dt * 7));
        at = [at[0] + ((x - at[0]) / away) * step, at[1] + ((z - at[1]) / away) * step];
        rolled += step / WHEEL;
      }
      if (away - step < 0.02) route.shift();
      return true;
    }
    if (hypot(at[0] - home[0], at[1] - home[1]) < 0.05) return false;
    if ((stay -= dt) <= 0) route = toDock();
    return false;
  }

  function updateLedger(player, talking) {
    const now = performance.now();
    const dt = min(0.1, (now - last) / 1000);
    last = now;
    const near = player.p[2] > 0.99;
    upright.visible = dock.visible = near && hypot(...local(player.p)) < 160;
    if (!upright.visible) return;
    if (calm && route.length) {
      at = [...route.at(-1)];
      route = [];
    }
    const moving = driveOn(dt);
    const docked = !moving && hypot(at[0] - home[0], at[1] - home[1]) < 0.05;
    const [px, pz] = local(player.p);
    const [dx, dz] = [px - at[0], pz - at[1]];
    const away = hypot(dx, dz);
    if (!moving) turn = turnTo(turn, away < LOOK ? atan2(dx, dz) : LEDGER.turn, min(1, dt * 4));
    place(upright, at[0], at[1], ground(at[0], at[1], turn) + (docked ? 0.2 : 0), turn);
    waving = max(0, waving - dt);
    const t = calm ? 0 : now / 1000;
    // How far his eyes follow you before the rest of him catches up.
    const lag =
      away < LOOK ? atan2(sin(atan2(dx, dz) - turn), Math.cos(atan2(dx, dz) - turn)) : 0.4 * sin(t * 0.31);
    const pose = {
      eyes: talking || waving ? 'happy' : away > LOOK && !moving ? 'flat' : 'open',
      look: [max(-0.05, min(0.05, lag * 0.08)), 0],
      right: waving
        ? [-0.62, -0.14, 0.78 + 0.08 * sin(t * 10)]
        : talking
          ? [-0.52, -0.34, 0.36 + 0.05 * sin(t * 6)]
          : undefined,
      left: talking ? [0.52, -0.3, 0.26 - 0.04 * sin(t * 5)] : undefined,
      roll: rolled,
    };
    if (calm) return ledger.pose(pose);
    // His lamp breathes while he thinks, and flickers while he talks. He tips when he sets
    // off or pulls up, and the aerial takes a moment longer to agree.
    voice += ((talking === 'aloud' ? 1 : 0) - voice) * (1 - Math.exp(-dt * LIFE.voice));
    const pace = moving ? LEDGER.speed : 0;
    before += (pace - before) * min(1, dt * 5);
    const alive = ledgerLife(pose, t, { voice, heard: 0 });
    const [tilt, nod] = springs.to('body', [alive.tilt, alive.nod + 0.09 * (before - pace)], dt, LIFE.body);
    const [a, b] = springs.to('whip', [nod, tilt], dt, LIFE.whip);
    const whip = [(a - nod) * LIFE.ledger.whip, (b - tilt) * LIFE.ledger.whip];
    ledger.pose({
      ...alive,
      left: springs.to('left', alive.left, dt, LIFE.hands),
      right: springs.to('right', alive.right, dt, LIFE.hands),
      tilt,
      nod,
      whip,
    });
  }

  /* The Earth rocket */
  let rocket = null,
    built;
  function raise(colony) {
    if (built === colony.buildings) return;
    built = colony.buildings;
    const b = built.find(one => one.kind === 'earth');
    if (!b || rocket) return;
    const p = cellPoint(world, b.cell);
    const pad = new Form();
    launchPad(pad);
    rocket = new T.Group();
    const ship = rocketModel({ kind: 'earth', door: true });
    ship.position.y = 0.42;
    rocket.add(stand(pad), ship);
    const base = radius + world.height[b.region];
    surfaceFrame(frame, up.fromArray(p), base);
    // Its hatch looks at the hall.
    const [x, z] = local(p);
    rocket.matrixAutoUpdate = false;
    rocket.matrix.copy(frame).multiply(spin.makeRotationY(atan2(-x, -z)));
    rocket.matrixWorldNeedsUpdate = true;
    rocket.traverse(part => {
      part.frustumCulled = part.isMesh ? part.frustumCulled : true;
    });
    group.add(rocket);
  }

  return {
    // Roll out of the hall to somebody, wave, and go home after a while.
    greet(player, seconds = 16) {
      const [x, z] = local(player.p);
      const out = hypot(x, z) || 1;
      if (player.p[2] < 0.99 || out > 45) return;
      // Stop just short of them, on the side they are facing.
      const [fx, fz] = [-player.forward[0], player.forward[1]];
      const goal = [x + fx * 2.1, z + fz * 2.1];
      route = out < 8.4 ? [goal] : [...LEDGER.path, goal];
      stay = seconds;
      waving = 6;
    },
    // After the opening he is already outside, two metres away, and drives himself in.
    arrive(player) {
      const [x, z] = local(player.p);
      const [fx, fz] = [-player.forward[0], player.forward[1]];
      at = [x + fx * 3.6 + fz * 1.6, z + fz * 3.6 - fx * 1.6];
      route = [];
      stay = 7;
      waving = 2.5;
    },
    wave() {
      waving = 1.6;
    },
    update(state, orbit, talking, staged) {
      const [player] = state.players;
      raise(state.colony);
      group.visible = !orbit && !staged;
      if (orbit) return;
      updateLedger(player, talking);
      if (rocket)
        rocket.visible =
          spot
            .setFromMatrixPosition(rocket.matrix)
            .distanceTo(up.fromArray(player.p).multiplyScalar(radius)) < RANGE;
    },
    dispose() {
      free(group);
      group.removeFromParent();
    },
  };
}

// Where the story stands: at the rocket's hatch, looking at Landfall.
export function hatchFrame(world, colony) {
  const b = colony.buildings.find(one => one.kind === 'earth');
  if (!b) return null;
  const p = cellPoint(world, b.cell);
  const hall = direction(world, world.sites[0].id);
  return { up: p, ahead: hall.map((v, i) => v - p[i]) };
}
// And in the opening: on the ramp, `behind` metres before the spot where play begins.
export function rampFrame({ p, forward }, radius, behind) {
  const at = p.map((v, i) => v - (forward[i] * behind) / radius);
  const long = hypot(...at);
  return { up: at.map(v => v / long), ahead: forward };
}
