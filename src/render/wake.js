// The dust that people and machines leave behind them: jump jet exhaust and the ring it
// blows off the ground, the thump of a landing, and the trail behind a vehicle.
import * as T from 'three';
import { calm } from '../core/util.js';
import { VEHICLES } from '../data/kit.js';
import { BIOMES } from '../data/planet.js';
import { WAKE } from '../data/scenery.js';
import { regionAt } from '../world/grid.js';
import { walkingHeight } from '../world/surface.js';
import { createPuffs } from './clouds.js';

const { cos, max, min, PI, random, sin } = Math;
const EXHAUST = 0xf3d9bd;

export function createWake(world, root) {
  const puffs = createPuffs(WAKE.pool, { opacity: 0.5, glow: 0.32, near: 1.2 });
  root.add(puffs.mesh);
  const live = [];
  const known = new Map(); // What each contractor was doing a frame ago.
  const up = new T.Vector3(),
    ahead = new T.Vector3(),
    side = new T.Vector3(),
    at = new T.Vector3();
  let before = performance.now();

  const dustAt = p => BIOMES[world.biome[regionAt(world, ...p)]]?.color ?? EXHAUST;
  function add(p, v, more) {
    if (live.length >= WAKE.pool) live.shift();
    live.push({
      p: p.clone(),
      v,
      up: up.clone(),
      age: 0,
      turn: random() * 6,
      size: 0.3,
      grow: 1,
      seconds: 1,
      seen: 1,
      ...more,
    });
  }
  // A direction along the ground, and a little way up.
  const outward = (angle, out, rise) =>
    side
      .clone()
      .multiplyScalar(cos(angle) * out)
      .addScaledVector(ahead, sin(angle) * out)
      .addScaledVector(up, rise);

  function ring(feet, tint, count, speed, size) {
    for (let i = 0; i < count; i++) {
      const angle = ((i + random() * 0.6) / count) * 2 * PI;
      const v = outward(angle, speed * (0.7 + random() * 0.5), 0.5 + random() * 0.7);
      at.copy(feet).addScaledVector(v, 0.5 / speed);
      add(at, v, {
        tint,
        size: size * (0.7 + random() * 0.6),
        grow: size * 2.4,
        seconds: 0.8 + random() * 0.5,
        drag: 2.6,
      });
    }
  }

  function follow(player, own, seconds) {
    const past = known.get(player.id) ?? { altitude: 0, owed: 0, p: null, speed: 0 };
    known.set(player.id, past);
    up.fromArray(player.p);
    ahead.fromArray(player.forward).addScaledVector(up, -ahead.dot(up)).normalize();
    side.crossVectors(ahead, up);
    const ground = world.radius + walkingHeight(world, player.p);
    const feet = up.clone().multiplyScalar(ground);
    const moved = past.p ? at.fromArray(past.p).distanceTo(up) * world.radius : 0;
    const pace = moved < 8 && seconds ? moved / seconds : 0;
    past.speed += (pace - past.speed) * min(1, seconds * 6);
    past.p = [...player.p];
    past.owed += seconds;
    if (player.vehicle != null) {
      const kind = player.vehicleKind;
      const { size = 2, floats } = VEHICLES[kind] ?? {};
      const every = WAKE.trail / max(2, past.speed);
      while (past.speed > 2.5 && past.owed > every) {
        past.owed -= every;
        const s = random() < 0.5 ? -1 : 1;
        at.copy(feet)
          .addScaledVector(ahead, -size * (0.8 + random() * 0.4))
          .addScaledVector(side, s * size * (floats ? random() : 0.42))
          .addScaledVector(up, 0.25);
        const v = ahead
          .clone()
          .multiplyScalar(-0.8 - random())
          .addScaledVector(up, 0.7 + random() * 0.8)
          .addScaledVector(side, s * 0.5);
        const big = 0.22 + 0.05 * size + 0.012 * past.speed;
        add(at, v, {
          tint: dustAt(player.p),
          size: big,
          grow: big * 3.4,
          seconds: 1 + random() * 0.7,
          drag: 1.4,
          seen: 0.85,
        });
      }
      if (past.owed > every) past.owed = 0;
    } else {
      const height = player.altitude || 0;
      if (past.altitude > 1.2 && !height)
        ring(feet, dustAt(player.p), 13, 2.6 + min(3, past.fall * 0.25), 0.32);
      const falling = seconds ? max(0, (past.altitude - height) / seconds) : 0;
      if (height) past.fall = falling;
      past.altitude = height;
      if (!player.burning) past.owed = 0;
      while (past.owed > WAKE.exhaust) {
        past.owed -= WAKE.exhaust;
        const s = random() < 0.5 ? -1 : 1;
        at.copy(feet)
          .addScaledVector(up, height + (own ? 0.55 : 0.85))
          .addScaledVector(ahead, -0.32)
          .addScaledVector(side, s * 0.13);
        const v = up
          .clone()
          .multiplyScalar(-6.5 - random() * 2)
          .addScaledVector(side, (random() - 0.5) * 1.2)
          .addScaledVector(ahead, -0.6 - random() * 0.5);
        add(at, v, {
          tint: EXHAUST,
          size: 0.09,
          grow: 0.85,
          seconds: 0.5 + random() * 0.3,
          drag: 2.4,
          floor: ground,
          seen: 0.8,
        });
        // Close to the ground the exhaust blows the dust away in a widening ring.
        if (height < WAKE.wash && random() < 1 - height / WAKE.wash)
          ring(feet, dustAt(player.p), 1, 4.2, 0.26);
      }
    }
  }

  return {
    update({ players }) {
      const now = performance.now();
      const seconds = min(0.05, (now - before) / 1000);
      before = now;
      if (calm) return;
      players.forEach((player, i) => player.p && !player.ride && follow(player, !i, seconds));
      if (known.size > players.length)
        for (const id of known.keys()) if (!players.some(p => p.id === id)) known.delete(id);
      puffs.mesh.visible = live.length > 0;
      if (!live.length) return;
      for (let i = live.length - 1; i >= 0; i--)
        if ((live[i].age += seconds) >= live[i].seconds) live.splice(i, 1);
      for (let i = 0; i < puffs.count; i++) {
        const one = live[i];
        if (!one) {
          puffs.set(i, null);
          continue;
        }
        one.v.multiplyScalar(Math.exp(-(one.drag ?? 1) * seconds));
        one.p.addScaledVector(one.v, seconds);
        const low = one.floor && one.p.length() - one.floor;
        if (low < 0.1) one.p.setLength(one.floor + 0.1);
        const share = one.age / one.seconds;
        const size = one.size + one.grow * share ** 0.7;
        puffs.set(
          i,
          one.p.toArray(),
          size,
          one.turn + one.age * 1.2,
          one.tint,
          one.seen * (1 - share) ** 1.3,
        );
      }
      puffs.done();
    },
    show(on) {
      if (!on) puffs.mesh.visible = false;
    },
    dispose: puffs.dispose,
  };
}
