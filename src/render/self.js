// The player's own contractor, seen from outside. Nobody sees themselves in first person,
// so the model is only built the first time the camera steps out of the helmet.
import * as T from 'three';
import { jetFlames, contractorFigure } from './cast.js';
import { pose } from './pose.js';
import { outfitOf, wearing } from './suits.js';

const LEAP = 4; // Metres. Further than this in one picture is travel, not walking.

export function createSelf(root, world) {
  const basis = new T.Matrix4(),
    side = new T.Vector3(),
    last = new T.Vector3();
  let member = null,
    dress = '',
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
    return { outfit, whole, figure, hand, flames, tools: new Map(), walked: 0, speed: 0, altitude: 0 };
  }

  return {
    // `feet` is measured from the middle of the planet, and `ahead` lies along the ground.
    show(player, { feet, up, ahead, sweeping, time }) {
      const jets = player.modules.includes('jets');
      const key = `${outfitOf(player)}\n${jets}`;
      if (key !== dress) drop();
      dress = key;
      member ??= build(player, jets);
      const now = performance.now();
      const dt = Math.min(0.1, (now - before) / 1000);
      const step = last.distanceTo(up) * world.radius;
      if (member.whole.visible && step < LEAP) {
        member.walked += step;
        member.speed += ((dt ? step / dt : 0) - member.speed) * 0.2;
      } else member.speed = 0;
      last.copy(up);
      before = now;
      // Standing on a roof is also some way up, but the legs only trail in the air.
      member.altitude = player.velocity || player.hovering || player.reel ? player.altitude : 0;
      member.whole.visible = true;
      member.whole.position.copy(feet);
      side.crossVectors(up, ahead);
      member.whole.quaternion.setFromRotationMatrix(basis.makeBasis(side, up, ahead));
      pose(member, { ...player, sweeping }, time);
    },
    hide() {
      if (member) member.whole.visible = false;
    },
    dispose: drop,
  };
}
