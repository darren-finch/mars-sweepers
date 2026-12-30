// The other contractors in a co-op world: walking, sweeping or driving, with their
// names above them and a pin on the globe.
import * as T from 'three';
import { calm } from '../core/util.js';
import { HAMMER, MONITOR, VEHICLES } from '../data/kit.js';
import { climbHeight } from '../sim/collide.js';
import { drive, held, vehicle } from './equipment.js';
import { kitFigure } from './kit.js';
import { BLUE, box, cyl, mk, RUST, sph, WHITE } from './models.js';
import { walkingHeight } from './scenery.js';
import { wearing } from './suits.js';

const NAME_COLOUR = '#ffd9a0';
const EASE = 14; // How quickly a contractor glides to where the server put them.
const JUMP = 12; // Metres. Further than this is travel, not walking.
const STRIDE = 2.1; // Radians of leg swing for each metre walked.
const GRIP = { x: -0.14, y: 0.92, z: 0.42 }; // Where the gloves meet, in metres.

function plainFigure() {
  const figure = new T.Group();
  mk(figure, sph(0.31), WHITE, 0, 1.12, 0).scale.set(1, 1.34, 0.78);
  mk(figure, box(0.45, 0.52, 0.22), BLUE, 0, 1.2, -0.24);
  mk(figure, cyl(0.22, 0.24, 0.12), RUST, 0, 1.45, 0);
  mk(figure, sph(0.27), WHITE, 0, 1.66, 0);
  for (const s of [-1, 1]) mk(figure, cyl(0.11, 0.12, 0.75), WHITE, s * 0.14, 0.4, 0);
  return figure;
}

function nameTag(name) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const font = '700 44px "Barlow Condensed", sans-serif';
  ctx.font = font;
  canvas.width = Math.ceil(ctx.measureText(name).width) + 44;
  canvas.height = 64;
  ctx.font = font;
  ctx.fillStyle = 'rgba(43,18,22,.8)';
  ctx.beginPath();
  ctx.roundRect(0, 0, canvas.width, canvas.height, 28);
  ctx.fill();
  ctx.fillStyle = NAME_COLOUR;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, canvas.width / 2, 34);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const tag = new T.Sprite(new T.SpriteMaterial({ map, fog: false, toneMapped: false, depthWrite: false }));
  tag.userData.width = canvas.width / canvas.height;
  return tag;
}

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
    const { suit } = player;
    const figure = wearing(suit, () => kitFigure('contractor') ?? plainFigure());
    const hand = new T.Group();
    body.add(figure, hand);
    const tag = nameTag(player.name);
    const whole = new T.Group();
    whole.add(body, tag);
    group.add(whole);
    const id = player.id;
    const unpin = pins.add(
      player.name,
      state => state.players.find((p, i) => i && p.id === id)?.p ?? null,
      NAME_COLOUR,
      true,
    );
    const member = {
      name: player.name,
      suit,
      whole,
      body,
      figure,
      hand,
      tag,
      unpin,
      tools: new Map(),
      cars: new Map(),
      p: new T.Vector3().fromArray(player.p),
      forward: new T.Vector3().fromArray(player.forward),
      altitude: player.altitude,
      walked: 0,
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
    member.unpin();
    member.tag.material.map.dispose();
    member.tag.material.dispose();
    dropModel(member.whole);
    crew.delete(id);
  }

  // Build a model the first time it is needed, then only show or hide it.
  function choose(models, key, make, parent) {
    for (const [other, model] of models) model.visible = other === key;
    if (key == null || models.has(key)) return models.get(key);
    const model = make();
    models.set(key, model);
    parent.add(model);
    return model;
  }

  function pose(member, player, time) {
    const { figure, hand } = member;
    const swing = calm ? 0 : Math.sin(member.walked * STRIDE) * Math.min(1, member.speed / 3);
    const scrub = !calm && player.sweeping ? Math.sin(time * 15) : 0;
    const id = player.tool === HAMMER ? 'hammer' : player.tool;
    const tool = choose(
      member.tools,
      player.tool === MONITOR ? null : id,
      () => wearing(member.suit, () => held(id, false)),
      hand,
    );
    if (tool) {
      // The head of a tool is its origin and the handle runs back along +Z to the
      // grip. Hold the grip at the gloves, and lean it until the head is on the dust.
      const reach = tool.grip ?? 0.8;
      const lean = player.sweeping ? Math.asin(Math.min(0.94, GRIP.y / reach)) : 0.35;
      hand.rotation.set(lean, Math.PI, 0);
      hand.position.set(
        GRIP.x + scrub * 0.09,
        Math.max(0.03, GRIP.y - Math.sin(lean) * reach),
        GRIP.z + Math.cos(lean) * reach,
      );
      if (tool.disc && !calm) tool.disc.rotation.y = time * 8;
    }
    const { joints } = figure;
    if (!joints) return;
    const turn = (name, x, y = 0, z = 0) => joints[name].rotation.set(x, y, z);
    turn('torso', 0.05 + (player.sweeping ? 0.2 : 0), scrub * 0.07);
    turn('head', -player.pitch * 0.5);
    turn('thighL', -swing * 0.6);
    turn('thighR', swing * 0.6);
    turn('shinL', Math.max(0, swing) * 0.7);
    turn('shinR', Math.max(0, -swing) * 0.7);
    turn('upperArmL', tool ? -0.75 : swing * 0.5, 0, tool ? -0.45 : 0.08);
    turn('foreArmL', tool ? -0.6 : -0.2);
    turn('upperArmR', tool ? -0.55 + scrub * 0.12 : -swing * 0.5, 0, tool ? 0.15 : -0.08);
    turn('foreArmR', tool ? -0.75 : -0.2);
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
      if (member && (member.name !== player.name || member.suit !== player.suit)) {
        exit(player.id);
        member = null;
      }
      member ??= enter(player);
      const { p, forward, whole, body, tag } = member;
      goal.fromArray(player.p);
      const gap = goal.distanceTo(p) * world.radius;
      const share = gap > JUMP ? 1 : 1 - Math.exp(-dt * EASE);
      p.lerp(goal, share).normalize();
      forward.lerp(goal.fromArray(player.forward), share);
      member.altitude += (player.altitude - member.altitude) * share;
      const step = gap > JUMP ? 0 : gap * share;
      member.walked += step;
      member.speed += ((dt ? step / dt : 0) - member.speed) * 0.2;
      if (orbit) continue;

      // Models face +Z, and the planet's surface is their floor.
      up.copy(p);
      ahead.copy(forward).addScaledVector(up, -forward.dot(up)).normalize();
      side.crossVectors(up, ahead);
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
          const model = wearing(member.suit, () => vehicle(player.vehicleKind));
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
        });
      else pose(member, player, state.colony.time);
      const height = 0.24;
      tag.position.set(0, driving ? 2.6 + VEHICLES[kind].size : 2.25, 0);
      // Stay readable a long way off without filling the screen up close.
      const away = Math.max(1, whole.position.distanceTo(goal.copy(root.position).negate()) / 14);
      tag.scale.set(height * away * tag.userData.width, height * away, 1);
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
