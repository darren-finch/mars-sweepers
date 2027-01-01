import * as T from 'three';
import { calm } from '../core/util.js';
import { DRINKS, FUMES, RAW_DUST, SWEEP_DUST } from '../data/kit.js';
import { LANDING } from '../data/landing.js';
import { FLOW } from '../data/skill.js';
import { BIOMES } from '../data/planet.js';
import { aim } from '../sim/commands.js';
import { depositSpot } from '../sim/colony.js';
import { regionAt } from '../world/grid.js';
import { cellGround, cellPoint, regionOf, siteOf } from '../world/lattice.js';
import { heightAt } from '../world/surface.js';
import { BLUE, RUST, STEEL, WHITE, YEL } from './models.js';

const POOL = 320;
const FASTEST = 20; // Metres a second. Anything faster is travel by some other means.
const SITES = 6; // A pasted layout or a long belt only bursts at its first few regions.
const looks = {
  place: { count: 26, up: 1.1, out: 3.6, size: 0.2, seconds: 0.7, from: 1.7 },
  demolish: { count: 34, up: 5.2, out: 3.4, size: 0.24, seconds: 1.05, from: 0.7 },
  upgrade: { count: 22, up: 5.8, out: 0.9, size: 0.12, seconds: 0.8, from: 1.4 },
};
const CONFETTI = { count: 1100, radius: 6, low: 2.2, high: 4, spread: 2.2, seconds: 5.2 };
const scraps = [STEEL, RUST, WHITE, YEL];
const spread = () => Math.random() - 0.5;

// Dust kicked up by the hammer, scraps from a demolition and the stream into a
// deposit chute all share one small pool and one draw call.
export function createEffects(world, root) {
  const mesh = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshStandardMaterial({ roughness: 0.9 }),
    POOL,
  );
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  root.add(mesh);
  const live = [];
  const up = new T.Vector3(),
    side = new T.Vector3(),
    front = new T.Vector3(),
    point = new T.Vector3(),
    size = new T.Vector3();
  const matrix = new T.Matrix4(),
    turn = new T.Quaternion(),
    axis = new T.Vector3(1, 2, 3).normalize(),
    color = new T.Color();
  let previous = performance.now(),
    owed = 0,
    flicked = 0;

  function frame(cell) {
    up.fromArray(cellPoint(world, cell));
    side.set(0, Math.abs(up.y) > 0.9 ? 0 : 1, Math.abs(up.y) > 0.9 ? 1 : 0);
    side.cross(up).normalize();
    front.crossVectors(up, side);
  }

  function add(particle) {
    if (live.length === POOL) live.shift();
    live.push({ age: 0, spin: Math.random() * 6, ...particle });
  }

  function burst(type, cells = []) {
    const look = looks[type];
    if (calm || !look) return;
    // Spread the few bursts along a long belt instead of bunching them at one end.
    const step = Math.max(1, Math.ceil(cells.length / SITES));
    for (let n = 0; n < cells.length; n += step) {
      const cell = cells[n];
      frame(cell);
      const ground = world.radius + cellGround(world, cell) + 0.15;
      const dust = BIOMES[world.biome[regionOf(world, cell)]].color;
      for (let i = 0; i < look.count; i++) {
        const angle = (i / look.count) * Math.PI * 2 + spread() * 0.4;
        const out = side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(front, Math.sin(angle));
        const paint = { place: dust, demolish: scraps[i % 4], upgrade: i % 3 ? BLUE : WHITE }[type];
        add({
          p: up.clone().multiplyScalar(ground).addScaledVector(out, look.from),
          v: out
            .multiplyScalar(look.out * (0.6 + Math.random() * 0.6))
            .addScaledVector(up, look.up * (0.5 + Math.random() * 0.7)),
          up: up.clone(),
          color: paint,
          size: look.size * (0.55 + Math.random() * 0.8),
          seconds: look.seconds * (0.7 + Math.random() * 0.5),
        });
      }
    }
  }

  // Paper squares falling slowly all around the player, wherever they are.
  const paper = [RUST, BLUE, YEL, WHITE, 0x7cc8ff];
  const shower = new T.InstancedMesh(
    new T.PlaneGeometry(1, 0.62),
    new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false }),
    CONFETTI.count,
  );
  shower.frustumCulled = false;
  shower.visible = false;
  root.add(shower);
  let pieces = [];
  const sideways = new T.Vector3(),
    ahead = new T.Vector3();
  function celebrate(player, feet) {
    if (calm || !player || !feet) return;
    up.fromArray(player.p);
    ahead.fromArray(player.forward);
    sideways.crossVectors(ahead, up);
    pieces = Array.from({ length: CONFETTI.count }, (_, i) => {
      const angle = Math.random() * Math.PI * 2;
      // Most of it ahead of the player, where it can be seen.
      const away = 1.7 + Math.sqrt(Math.random()) * CONFETTI.radius;
      const forward = Math.sin(angle) * away + CONFETTI.radius * 0.35;
      shower.setColorAt(i, color.setHex(paper[i % paper.length]));
      return {
        up: up.clone(),
        p: feet
          .clone()
          .addScaledVector(up, CONFETTI.low + Math.random() * CONFETTI.high)
          .addScaledVector(sideways, Math.cos(angle) * away)
          .addScaledVector(ahead, forward),
        side: sideways.clone(),
        axis: new T.Vector3(spread(), spread(), spread()).normalize(),
        fall: 0.75 + Math.random() * 0.75,
        sway: Math.random() * 6,
        spin: 2 + Math.random() * 6,
        size: 0.075 + Math.random() * 0.075,
        wait: Math.random() * CONFETTI.spread,
        age: 0,
      };
    });
    shower.instanceColor.needsUpdate = true;
  }
  function updateConfetti(seconds) {
    shower.visible = pieces.length > 0;
    if (!pieces.length) return;
    let flying = 0;
    pieces.forEach((piece, i) => {
      piece.age += seconds;
      const t = piece.age - piece.wait;
      const live = t > 0 && t < CONFETTI.seconds;
      if (t < CONFETTI.seconds) flying++;
      if (live)
        piece.p
          .addScaledVector(piece.up, -piece.fall * seconds)
          .addScaledVector(piece.side, Math.sin(piece.sway + t * 2.6) * 0.5 * seconds);
      const fade = live ? Math.min(1, (CONFETTI.seconds - t) * 1.5) : 0;
      turn.setFromAxisAngle(piece.axis, piece.sway + t * piece.spin);
      shower.setMatrixAt(i, matrix.compose(piece.p, turn, size.setScalar(piece.size * fade)));
    });
    shower.instanceMatrix.needsUpdate = true;
    if (!flying) pieces = [];
  }

  // Throw dust from the hands into the chute while the deposit key is held.
  function pour(player, feet, cell, item, seconds) {
    owed += seconds * 110;
    frame(cell);
    const chute = up.clone().multiplyScalar(world.radius + cellGround(world, cell) + 2);
    const dust = BIOMES[RAW_DUST.indexOf(item)]?.color ?? STEEL;
    up.fromArray(player.p);
    for (; owed >= 1; owed--) {
      const flight = 0.45 + Math.random() * 0.15;
      const p = feet
        .clone()
        .addScaledVector(up, LANDING.eye * 0.76)
        .addScaledVector(front.fromArray(player.forward), 0.7);
      p.x += spread() * 0.25;
      p.y += spread() * 0.25;
      p.z += spread() * 0.25;
      point.copy(chute).addScaledVector(side, spread() * 0.8);
      add({
        v: point
          .sub(p)
          .divideScalar(flight)
          .addScaledVector(up, (LANDING.gravity * flight) / 2)
          .clone(),
        p,
        up: up.clone(),
        color: dust,
        size: 0.014 + Math.random() * 0.026,
        seconds: flight,
      });
    }
  }

  // Dust leaves the blower and drops into the hopper or hub it is aimed toward.
  let blown = 0;
  function blow(state, seconds) {
    const { kit } = state;
    const player = state.players[0];
    if (calm || kit.special !== 'blower' || !state.swept || player.gust?.tank) {
      blown = 0;
      return;
    }
    const dest = depositSpot(state, player, kit.range, { noCrate: true, forwardOnly: true });
    if (!dest) {
      blown = 0;
      return;
    }
    blown = Math.min(14, blown + seconds * 130);
    if (blown < 1) return;
    const spot = aim(world, player, kit);
    const region = regionAt(world, ...spot);
    const dust = BIOMES[world.biome[region]].color;
    up.fromArray(player.p);
    front.fromArray(player.forward);
    const mouth = new T.Vector3().fromArray(siteOf(world, dest));
    const rise = dest.cell == null ? 2 : cellGround(world, dest.cell) + (dest.kind === 'hub' ? 2 : 1.9);
    mouth.multiplyScalar(world.radius + rise);
    for (; blown >= 1; blown--) {
      const flight = 0.48 + Math.random() * 0.28;
      // Start at the nozzle so the stream reads in first person, even at hopper range.
      const p = up
        .clone()
        .multiplyScalar(world.radius + LANDING.eye * 0.72)
        .addScaledVector(front, 0.7);
      p.x += spread() * 0.22;
      p.y += spread() * 0.22;
      p.z += spread() * 0.22;
      add({
        p,
        v: mouth
          .clone()
          .sub(p)
          .divideScalar(flight)
          .addScaledVector(up, (LANDING.gravity * flight) / 2),
        up: up.clone(),
        color: dust,
        size: 0.038 + Math.random() * 0.034,
        seconds: flight,
      });
    }
  }

  // Only when dust really came up, so a brush on bare ground stays clean.
  function flick(state, seconds, nozzle) {
    const { kit } = state;
    const player = state.players[0];
    if (kit.special === 'blower') {
      flicked = 0;
      blow(state, seconds);
      return;
    }
    if (calm || !state.swept || !kit.width) {
      flicked = 0;
      return;
    }
    const mouth = !kit.kind && DRINKS.has(player.tool) ? nozzle : null;
    const sweep = kit.kind ? SWEEP_DUST.vehicle : mouth ? SWEEP_DUST.vac : SWEEP_DUST.hand;
    // With flow the dust no longer scatters. It rolls ahead of the brush in a wave.
    const flow = kit.kind ? 0 : Math.max(0, ((player.flow ?? 0) - FLOW.shown) / (1 - FLOW.shown));
    const more = 1 + FLOW.dust * flow;
    flicked = Math.min(
      sweep.burst * more,
      flicked + seconds * more * Math.min(sweep.most, sweep.rate * (1 + kit.width)),
    );
    if (flicked < 1) return;
    const spot = aim(world, player, kit);
    const region = regionAt(world, ...spot);
    const dust = BIOMES[world.biome[region]].color;
    up.fromArray(spot).normalize();
    front.fromArray(player.forward).addScaledVector(up, -front.dot(up)).normalize();
    side.crossVectors(front, up);
    const ground = world.radius + heightAt(world, region, up.toArray()) + 0.04;
    for (; flicked >= 1; flicked--) {
      const angle = Math.random() * Math.PI * 2;
      const from = Math.sqrt(Math.random()) * 0.5 * kit.width;
      const out = side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(front, Math.sin(angle));
      if (mouth && Math.random() < SWEEP_DUST.vac.drunk) {
        drink(mouth, {
          from: up.clone().multiplyScalar(ground).addScaledVector(out, from),
          up,
          color: dust,
        });
        continue;
      }
      const back = kit.kind ? front.clone().multiplyScalar(-0.4 - Math.random() * 0.8) : out;
      add({
        p: up
          .clone()
          .multiplyScalar(ground)
          .addScaledVector(out, from)
          .addScaledVector(back, kit.kind ? 1 : 0),
        v: (kit.kind ? back : out)
          .clone()
          .multiplyScalar(sweep.out * (0.3 + Math.random()))
          .addScaledVector(front, FLOW.roll * flow * (0.6 + Math.random() * 0.8))
          .addScaledVector(up, sweep.up * (1 + 0.5 * flow) * (0.4 + Math.random() * 0.9)),
        up: up.clone(),
        color: dust,
        size: sweep.size * (1 + 0.6 * flow) * (0.5 + Math.random() * 1.1),
        seconds: sweep.seconds * (0.7 + Math.random() * 0.6),
      });
    }
  }

  // A vac drinks it. What comes up streams to the nozzle from all over the ring.
  function drink(mouth, { from, up, color }) {
    const flight = 0.22 + Math.random() * 0.26;
    add({
      v: mouth
        .clone()
        .sub(from)
        .divideScalar(flight)
        .add(pace)
        .addScaledVector(up, (LANDING.gravity * flight) / 2),
      p: from,
      up: up.clone(),
      color,
      size: 0.012 + 0.04 * Math.random() ** 2,
      seconds: flight,
    });
  }

  // Steam or sparks, straight out of the nozzle. They weigh nothing.
  const weightless = new T.Vector3();
  // How fast the player is moving, as whatever leaves or enters a nozzle goes along with it.
  const pace = new T.Vector3(),
    stood = new T.Vector3();
  let fumed = 0;
  function fume({ players: [player], kit }, sweeping, seconds, mouth) {
    const row = kit.kind ? null : FUMES[player.tool];
    if (calm || !row || !sweeping || !mouth) return void (fumed = 0);
    up.fromArray(player.p);
    front.fromArray(player.forward).addScaledVector(up, Math.tan(Math.min(0, player.pitch)) * 0.8);
    front.normalize();
    fumed = Math.min(6, fumed + seconds * row.rate);
    for (; fumed >= 1; fumed--) {
      const wide = new T.Vector3(spread(), spread(), spread()).multiplyScalar(0.34);
      add({
        p: mouth.clone().addScaledVector(front, 0.1),
        v: front
          .clone()
          .add(wide)
          .multiplyScalar(row.speed * (0.6 + 0.6 * Math.random()))
          .add(pace),
        up: weightless,
        color: row.color,
        size: row.size * (0.5 + Math.random()),
        seconds: row.seconds * (0.6 + 0.6 * Math.random()),
      });
    }
  }

  function update(state, feet, nozzle, sweeping) {
    const now = performance.now();
    const seconds = Math.min(0.05, (now - previous) / 1000);
    previous = now;
    pace.subVectors(feet, stood).divideScalar(Math.max(seconds, 0.001));
    if (pace.length() > FASTEST) pace.set(0, 0, 0);
    stood.copy(feet);
    const { action, hold } = state.inventory ?? {};
    const player = state.players[0];
    if (!calm && action && hold > 0 && hold < 1) {
      const vehicle = state.colony.vehicles.find(v => v.id === player.vehicle);
      const stack = [...player.hotbar, ...player.backpack].find(entry => entry?.item);
      const item = Object.keys((vehicle ?? player).cargo)[0] ?? stack?.item;
      pour(player, feet, action.cell, item, seconds);
    } else owed = 0;
    updateConfetti(seconds);
    flick(state, seconds, nozzle);
    fume(state, sweeping, seconds, nozzle);
    if (!live.length) {
      mesh.visible = false;
      return;
    }
    for (let i = live.length - 1; i >= 0; i--) {
      const particle = live[i];
      particle.age += seconds;
      if (particle.age >= particle.seconds) {
        live.splice(i, 1);
        continue;
      }
      particle.v.addScaledVector(particle.up, -LANDING.gravity * seconds);
      particle.p.addScaledVector(particle.v, seconds);
    }
    live.forEach((particle, i) => {
      const fade = 1 - (particle.age / particle.seconds) ** 3;
      turn.setFromAxisAngle(axis, particle.spin + particle.age * 7);
      mesh.setMatrixAt(i, matrix.compose(particle.p, turn, size.setScalar(particle.size * fade)));
      mesh.setColorAt(i, color.setHex(particle.color));
    });
    mesh.visible = live.length > 0;
    mesh.count = live.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  return {
    burst,
    celebrate,
    update,
    dispose() {
      shower.removeFromParent();
      shower.dispose();
      shower.geometry.dispose();
      shower.material.dispose();
      mesh.removeFromParent();
      mesh.dispose();
      mesh.geometry.dispose();
      mesh.material.dispose();
    },
  };
}
