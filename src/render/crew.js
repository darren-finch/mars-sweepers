// The other contractors in a co-op world: walking, sweeping or driving, with their
// names above them and a pin on the globe.
import * as T from 'three';
import { calm } from '../core/util.js';
import { TOOLS, VEHICLES } from '../data/kit.js';
import { tagOf } from '../data/skins.js';
import { climbHeight } from '../sim/collide.js';
import { walkingHeight } from '../world/surface.js';
import { drive, vehicle } from './equipment.js';
import { contractorFigure, jetFlames } from './cast.js';
import { besideOf } from './emotes.js';
import { waypointOf } from './globe.js';
import { choose, hookHand, pose, travel } from './pose.js';
import { createHologram, createLine } from './suit-art.js';
import { outfitOf, wearing } from './suits.js';

const NAME_COLOUR = '#ffd9a0';
const DEV_COLOUR = '#b9f24a';
const TESTER_COLOUR = '#7cc8ff';
const LAMPLIT = 'superSenior'; // The one skin with a lamp on its name.
const LAMP = 1.3; // The lamp's glow, compared with the height of a tag.
const EASE = 14; // How quickly a contractor glides to where the server put them.
const JUMP = 12; // Metres. Further than this is travel, not walking.

const markOf = ({ dev, tester }) => tagOf({ developer: dev, tester });
const colourOf = ({ dev, tester }) => (dev ? DEV_COLOUR : tester ? TESTER_COLOUR : NAME_COLOUR);

// A soft gold lamp at the left end of a name. It shares the tag's place in the world and
// is pushed aside on the screen, so it stays put from every side.
function tagLamp() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const light = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  light.addColorStop(0, '#fffbe8');
  light.addColorStop(0.3, '#ffd257');
  light.addColorStop(0.42, 'rgba(255,178,46,.55)');
  light.addColorStop(1, 'rgba(255,150,30,0)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, 64, 64);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const lamp = new T.Sprite(new T.SpriteMaterial({ map, fog: false, toneMapped: false, depthWrite: false }));
  lamp.renderOrder = 1;
  return lamp;
}

// A special account shows its name at the end of a few emotes. Nobody else has those.
export function labelOf(player) {
  const mark = markOf(player).trim();
  return mark && { mark, words: player.name || 'Contractor', color: colourOf(player) };
}
export function nameTag(name, { dev = false, tester = false, lamp = false } = {}) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const font = '700 44px "Barlow Condensed", sans-serif';
  ctx.font = font;
  const mark = markOf({ dev, tester });
  const start = 22 + (lamp ? 44 : 0);
  const long = ctx.measureText(mark).width;
  canvas.width = Math.ceil(start + long + ctx.measureText(name).width) + 22;
  canvas.height = 64;
  ctx.font = font;
  ctx.fillStyle = 'rgba(43,18,22,.8)';
  ctx.beginPath();
  ctx.roundRect(0, 0, canvas.width, canvas.height, 28);
  ctx.fill();
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colourOf({ dev, tester });
  ctx.fillText(mark, start, 34);
  ctx.fillStyle = NAME_COLOUR;
  ctx.fillText(name, start + long, 34);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const tag = new T.Sprite(new T.SpriteMaterial({ map, fog: false, toneMapped: false, depthWrite: false }));
  tag.userData.width = canvas.width / canvas.height;
  tag.userData.lamp = lamp ? tagLamp() : null;
  return tag;
}

// Everything that needs a new model or a new tag when it changes.
const dressOf = player => [outfitOf(player), markOf(player), player.name, !!player.jets].join('\n');

export function createCrew(world, root, pins) {
  const group = new T.Group();
  root.add(group);
  const crew = new Map();
  const up = new T.Vector3(),
    ahead = new T.Vector3(),
    side = new T.Vector3(),
    goal = new T.Vector3(),
    basis = new T.Matrix4();
  let before = performance.now();

  function enter(player) {
    const body = new T.Group();
    const outfit = outfitOf(player);
    const figure = wearing(outfit, () => contractorFigure({ jets: !!player.jets }));
    const hand = new T.Group();
    const flames = player.jets ? jetFlames() : null;
    if (flames) figure.joints.torso.add(flames);
    body.add(figure, hand);
    const tag = nameTag(player.name, { dev: player.dev, tester: player.tester, lamp: outfit === LAMPLIT });
    const whole = new T.Group();
    whole.add(body, tag);
    const { lamp } = tag.userData;
    if (lamp) whole.add(lamp);
    group.add(whole);
    const id = player.id;
    const now = state => state.players.find((p, i) => i && p.id === id);
    const colour = colourOf(player);
    const unpins = [
      pins.add(markOf(player) + player.name, state => now(state)?.p ?? null, colour, true),
      pins.add(
        `${player.name}’s waypoint`,
        state => waypointOf(world, now(state) ?? {}),
        colour,
        false,
        true,
      ),
    ];
    const member = {
      dress: dressOf(player),
      outfit,
      whole,
      body,
      figure,
      flames,
      hand,
      tag,
      lamp,
      unpins,
      line: createLine(root),
      tools: new Map(),
      cars: new Map(),
      p: new T.Vector3().fromArray(player.p),
      forward: new T.Vector3().fromArray(player.forward),
      altitude: player.altitude,
      speed: 0,
    };
    crew.set(id, member);
    return member;
  }

  function dropModel(model) {
    model.removeFromParent();
    model.traverse(part => part.geometry?.dispose());
  }
  function exit(id) {
    const member = crew.get(id);
    for (const unpin of member.unpins) unpin();
    for (const sprite of [member.tag, member.lamp]) {
      sprite?.material.map.dispose();
      sprite?.material.dispose();
    }
    member.line.dispose();
    member.shadow?.dispose();
    dropModel(member.whole);
    crew.delete(id);
  }

  function update(state, orbit) {
    const now = performance.now();
    const dt = Math.min(0.1, (now - before) / 1000);
    before = now;
    const others = state.players.slice(1);
    for (const id of crew.keys()) if (!others.some(p => p.id === id)) exit(id);
    group.visible = !orbit;
    for (const player of others) {
      let member = crew.get(player.id);
      if (member && member.dress !== dressOf(player)) {
        exit(player.id);
        member = null;
      }
      member ??= enter(player);
      const { p, forward, whole, body, tag } = member;
      // Already smoothed between two messages, or eased here when it is not.
      const seen = player.shown ?? player;
      goal.fromArray(seen.p);
      const gap = goal.distanceTo(p) * world.radius;
      const share = player.shown || gap > JUMP ? 1 : 1 - Math.exp(-dt * EASE);
      p.lerp(goal, share).normalize();
      forward.lerp(goal.fromArray(seen.forward), share);
      const climb = (seen.altitude - member.altitude) * share;
      member.altitude += climb;
      if (dt)
        member.rising = (member.rising ?? 0) + (climb / dt - (member.rising ?? 0)) * Math.min(1, dt * 20);
      const step = gap > JUMP ? 0 : gap * share;
      member.speed += ((dt ? step / dt : 0) - member.speed) * 0.2;
      // Someone watching a story scene isn't really here.
      whole.visible = !player.away;
      member.line.show(null);
      if (orbit || player.away) continue;

      // Models face +Z, and the planet's surface is their floor.
      up.copy(p);
      ahead.copy(forward).addScaledVector(up, -forward.dot(up)).normalize();
      side.crossVectors(up, ahead);
      travel(member, { up, ahead, left: side, radius: world.radius, dt, leap: JUMP });
      const kind = player.vehicle != null ? player.vehicleKind : null;
      const lift = kind && VEHICLES[kind].climbs ? climbHeight(world, p.toArray()) : 0;
      whole.position
        .copy(up)
        .multiplyScalar(world.radius + walkingHeight(world, p.toArray()) + member.altitude + lift);
      whole.quaternion.setFromRotationMatrix(basis.makeBasis(side, up, ahead));
      const driving = player.vehicle != null;
      const car = choose(
        member.cars,
        driving ? player.vehicleKind : null,
        () => {
          const model = wearing(member.outfit, () => vehicle(player.vehicleKind));
          model.rotation.y = Math.PI;
          return model;
        },
        whole,
      );
      body.visible = !driving;
      if (car)
        drive(car, {
          lifted: player.lifted,
          time: state.colony.time,
          moving: member.speed > 0.4,
          hovers: VEHICLES[kind].floats,
          p: up,
          ahead,
          radius: world.radius,
        });
      else {
        besideOf(member, player, state.players, world, { up, ahead, left: side });
        pose(member, player, state.colony.time);
      }
      const shadow = player.shadow && !driving && player.sweeping && !TOOLS[player.tool]?.special;
      if (shadow) member.shadow ??= createHologram(whole);
      member.shadow?.update(shadow ? player : null, member, state.colony.time, -1);
      if (player.reel && !driving)
        member.line.show(hookHand(goal.copy(whole.position), up, ahead, side), player.reel, world);
      const height = 0.24;
      tag.position.set(0, driving ? 2.6 + VEHICLES[kind].size : 2.25, 0);
      // Stay readable a long way off without filling the screen up close.
      const away = Math.max(1, whole.position.distanceTo(goal.copy(root.position).negate()) / 14);
      tag.scale.set(height * away * tag.userData.width, height * away, 1);
      const { lamp } = member;
      if (!lamp) continue;
      lamp.position.copy(tag.position);
      lamp.scale.set(height * away * LAMP, height * away * LAMP, 1);
      lamp.center.x = 0.5 + (tag.userData.width / 2 - 0.62) / LAMP;
      lamp.material.opacity = calm ? 0.9 : 0.68 + 0.32 * Math.sin(state.colony.time * 1.7);
    }
  }

  return {
    update,
    dispose() {
      for (const id of [...crew.keys()]) exit(id);
      group.removeFromParent();
    },
  };
}
