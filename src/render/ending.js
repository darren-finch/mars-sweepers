// Founding Day at the Vault: the door opens, the colonists walk out, and the sun comes
// up over a pole where it never does. Only the picture is staged; nothing is simulated.
import * as T from 'three';
import { BASE } from '../data/colonies.js';
import { baseFrame } from '../world/bases.js';
import { colonist, walk, wave } from './colonists.js';
import { cam } from './renderer.js';

const CROWD = 14;
const PACE = 1.15; // Metres a second.
const DAWN = 11; // Seconds until the sun is up.

export function createEnding(world, root) {
  const { up: top, north, west, cell } = baseFrame(world, 3);
  const group = new T.Group();
  const up = new T.Vector3(...top),
    ahead = new T.Vector3(...north),
    right = new T.Vector3(...west);
  const ground = world.radius + world.height[world.sites[3].id] + 0.05;
  group.matrixAutoUpdate = false;
  group.matrix.makeBasis(right, up, ahead).setPosition(up.clone().multiplyScalar(ground));
  root.add(group);
  const people = Array.from({ length: CROWD }, (_, n) => {
    const model = colonist(n);
    model.traverse(part => (part.castShadow = true));
    group.add(model);
    // They fan out in three loose rows, facing the new day.
    const row = n % 3;
    const across = ((n * 0.618) % 1) * 9 - 4.5;
    return {
      model,
      wait: 1.2 + n * 0.95,
      goal: { x: across + (row - 1) * 0.6, z: BASE.hall + 3.6 + row * 2 + ((n * 0.37) % 1) },
      waves: n % 4 === 1,
      walked: 0,
    };
  });
  const sun = new T.Vector3(),
    eye = new T.Vector3(),
    look = new T.Vector3();

  function person({ model, wait, goal, waves }, seconds) {
    const door = { x: 0, z: BASE.hall + 0.9 };
    const start = { x: goal.x * 0.12, z: 1.4 };
    const first = Math.hypot(door.x - start.x, door.z - start.z),
      second = Math.hypot(goal.x - door.x, goal.z - door.z);
    const metres = Math.max(0, (seconds - wait) * PACE);
    const inside = metres < first;
    const [from, to, t] = inside
      ? [start, door, metres / first]
      : [door, goal, Math.min(1, (metres - first) / second)];
    model.position.set(from.x + (to.x - from.x) * t, 0, from.z + (to.z - from.z) * t);
    const there = metres >= first + second;
    const facing = Math.atan2(to.x - from.x, to.z - from.z);
    model.rotation.y = there ? facing * Math.max(0, 1 - (metres - first - second)) : facing;
    walk(model, metres, metres > 0 && !there ? 1 : 0, seconds + wait);
    if (there && waves && seconds % 9 < 3) wave(model, seconds);
  }

  return {
    p: top,
    cell,
    player: { p: top, forward: north },
    // Where confetti should fall from.
    floor: up
      .clone()
      .multiplyScalar(ground)
      .addScaledVector(ahead, BASE.hall + 5),
    show(seconds) {
      group.visible = true;
      for (const one of people) person(one, seconds);
      const rise = Math.min(1, seconds / DAWN);
      sun
        .copy(ahead)
        .multiplyScalar(0.8)
        .addScaledVector(right, 0.62)
        .addScaledVector(up, -0.1 + 0.52 * rise * (2 - rise))
        .normalize();
      // Start close to the door, then ease back until everyone is in the picture.
      const t = Math.min(1, seconds / 26);
      const ease = t * t * (3 - 2 * t);
      const narrow = Math.max(1, 1.5 / cam.aspect);
      const away = (9 + 9.5 * ease) * narrow;
      eye
        .copy(up)
        .multiplyScalar(ground + 1.5 + 2.1 * ease)
        .addScaledVector(ahead, BASE.hall + away)
        .addScaledVector(right, 3.4 + 2.6 * ease);
      look
        .copy(up)
        .multiplyScalar(ground + 1.75)
        .addScaledVector(ahead, BASE.hall + 1);
      return { eye, look, sun, up };
    },
    hide() {
      group.visible = false;
    },
    dispose() {
      group.removeFromParent();
      const geometries = new Set();
      group.traverse(part => part.geometry && geometries.add(part.geometry));
      for (const geometry of geometries) geometry.dispose();
    },
  };
}
