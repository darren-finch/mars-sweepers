// The other contractors in a co-op world: walking, sweeping or driving, with their
// names above them and a pin on the globe.
import * as T from 'three';
import { calm } from '../core/util.js';
import { HAMMER, MONITOR, VEHICLES } from '../data/kit.js';
import { climbHeight } from '../sim/collide.js';
import { walkingHeight } from '../world/surface.js';
import { drive, held, vehicle } from './equipment.js';
import { chop, SWUNG } from './hand-tools.js';
import { contractorFigure, jetFlames } from './cast.js';
import { outfitOf, wearing } from './suits.js';

const NAME_COLOUR = '#ffd9a0';
const DEV = '[DEV] ';
const DEV_COLOUR = '#b9f24a';
const LAMPLIT = 'superSenior'; // The one skin with a lamp on its name.
const LAMP = 1.3; // The lamp's glow, compared with the height of a tag.
const EASE = 14; // How quickly a contractor glides to where the server put them.
const JUMP = 12; // Metres. Further than this is travel, not walking.
const STRIDE = 2.1; // Radians of leg swing for each metre walked.
const GRIP = { x: -0.14, y: 0.92, z: 0.42 }; // Where the gloves meet, in metres.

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

export function nameTag(name, { dev = false, lamp = false } = {}) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const font = '700 44px "Barlow Condensed", sans-serif';
  ctx.font = font;
  const mark = dev ? DEV : '';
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
  ctx.fillStyle = DEV_COLOUR;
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
const dressOf = player => [outfitOf(player), player.name, !!player.dev, !!player.jets].join('\n');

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
    const tag = nameTag(player.name, { dev: player.dev, lamp: outfit === LAMPLIT });
    const whole = new T.Group();
    whole.add(body, tag);
    const { lamp } = tag.userData;
    if (lamp) whole.add(lamp);
    group.add(whole);
    const id = player.id;
    const unpin = pins.add(
      (player.dev ? DEV : '') + player.name,
      state => state.players.find((p, i) => i && p.id === id)?.p ?? null,
      player.dev ? DEV_COLOUR : NAME_COLOUR,
      true,
    );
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
    for (const sprite of [member.tag, member.lamp]) {
      sprite?.material.map.dispose();
      sprite?.material.dispose();
    }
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
    if (!calm) figure.tick?.(time);
    const swing = calm ? 0 : Math.sin(member.walked * STRIDE) * Math.min(1, member.speed / 3);
    const scrub = !calm && player.sweeping ? Math.sin(time * 15) : 0;
    const id = player.tool === HAMMER ? 'hammer' : player.tool;
    const tool = choose(
      member.tools,
      player.tool === MONITOR ? null : id,
      () => wearing(member.outfit, () => held(id, false)),
      hand,
    );
    if (tool) {
      // The head of a tool is its origin and the handle runs back along +Z to the
      // grip. Hold the grip at the gloves, and lean it until the head is on the dust.
      const reach = tool.grip ?? 0.8;
      const swung = SWUNG.has(id);
      const down = Math.asin(Math.min(0.94, GRIP.y / reach));
      let lean = player.sweeping ? down : 0.35;
      // A pick stops with its handle still well off the ground, where the point meets the dust.
      if (swung) lean = player.sweeping ? 0.5 - (calm ? 0.5 : 1.4 * chop(time)) : -0.5;
      hand.rotation.set(lean, Math.PI, 0);
      hand.position.set(
        GRIP.x + (swung ? 0 : scrub * 0.09),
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
    // In the air the legs trail, and nobody walks on nothing.
    const flying = member.altitude > 0.25;
    turn('thighL', flying ? 0.1 : -swing * 0.6);
    turn('thighR', flying ? -0.28 : swing * 0.6);
    turn('shinL', flying ? 0.35 : Math.max(0, swing) * 0.7);
    turn('shinR', flying ? 0.75 : Math.max(0, -swing) * 0.7);
    if (flying) turn('torso', 0.12 + Math.min(0.3, member.speed * 0.03));
    if (member.flames) {
      member.flames.visible = !!player.burning;
      const flicker = calm ? 1 : 1 + 0.18 * Math.sin(time * 61 + player.id);
      member.flames.scale.set(1, flicker, 1);
    }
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
      member.altitude += (seen.altitude - member.altitude) * share;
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
        });
      else pose(member, player, state.colony.time);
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
