// How a contractor seen from outside stands, walks, flies and holds a tool. The crew in a
// co-op world and the Shadow shift hologram are both posed here.
import { calm } from '../core/util.js';
import { HAMMER, MONITOR } from '../data/kit.js';
import { held } from './equipment.js';
import { chop, SWUNG } from './hand-tools.js';
import { wearing } from './suits.js';

const STRIDE = 2.1; // Radians of leg swing for each metre walked.
const GRIP = { x: -0.14, y: 0.92, z: 0.42 }; // Where the gloves meet, in metres.

// Build a model the first time it is needed, then only show or hide it.
export function choose(models, key, make, parent) {
  for (const [other, model] of models) model.visible = other === key;
  if (key == null || models.has(key)) return models.get(key);
  const model = make();
  models.set(key, model);
  parent.add(model);
  return model;
}

function limbs(member, player, time) {
  const { figure, hand } = member;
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

export function pose(member, player, time) {
  limbs(member, player, time);
  // Last, because hair and the like follow the body.
  if (!calm) member.figure.tick?.(time, performance.now() / 1000);
}
