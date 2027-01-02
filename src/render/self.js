// The player's own contractor, seen from outside. Nobody sees themselves in first person,
// so the model is only built the first time the camera steps out of the helmet.
import * as T from 'three';
import { jetFlames, contractorFigure } from './cast.js';
import { labelOf } from './crew.js';
import { besideOf } from './emotes.js';
import { pose, travel } from './pose.js';
import { outfitOf, wearing } from './suits.js';

const LEAP = 4; // Metres. Further than this in one picture is travel, not walking.

export function createSelf(root, world) {
  const basis = new T.Matrix4(),
    side = new T.Vector3();
  let member = null,
    dress = '',
    called = null,
    before = 0;

  function drop() {
    member?.whole.removeFromParent();
    member?.whole.traverse(part => part.geometry?.dispose());
    member = null;
  }
  function build(player, jets) {
    const outfit = outfitOf(player);
    const figure = wearing(outfit, () => contractorFigure({ jets }));
    const hand = new T.Group();
    const flames = jets ? jetFlames() : null;
    if (flames) figure.joints.torso.add(flames);
    const whole = new T.Group();
    whole.add(figure, hand);
    root.add(whole);
    return { outfit, whole, figure, hand, flames, tools: new Map(), altitude: 0 };
  }

  return {
    // `feet` is measured from the middle of the planet, and `ahead` lies along the ground.
    show(player, { feet, up, ahead, sweeping, time, players = [] }) {
      const jets = player.modules.includes('jets');
      const key = `${outfitOf(player)}\n${jets}`;
      if (key !== dress) drop();
      dress = key;
      member ??= build(player, jets);
      const now = performance.now();
      const dt = Math.min(0.1, (now - before) / 1000);
      before = now;
      side.crossVectors(up, ahead);
      travel(member, { up, ahead, left: side, radius: world.radius, dt, leap: LEAP });
      member.rising = player.velocity || 0;
      // Standing on a roof is also some way up, but the legs only trail in the air.
      member.altitude = player.velocity || player.hovering || player.reel ? player.altitude : 0;
      member.whole.visible = true;
      member.whole.position.copy(feet);
      member.whole.quaternion.setFromRotationMatrix(basis.makeBasis(side, up, ahead));
      member.label = labelOf({ ...player, name: player.name || called });
      besideOf(member, player, players, world, { up, ahead, left: side });
      pose(member, { ...player, sweeping }, time);
    },
    call(name) {
      called = name;
    },
    // How far an emote shakes the camera, in metres.
    get shake() {
      return member?.act?.shake ?? 0;
    },
    // Where the business end of the tool is, from the middle of the planet.
    nozzle: at => (member?.whole.visible ? member.hand.getWorldPosition(at).sub(root.position) : null),
    hide() {
      if (member) member.whole.visible = false;
    },
    dispose: drop,
  };
}
