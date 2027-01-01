// What the suit modules look like at work: the grapple line, and the Shadow shift hologram.
import * as T from 'three';
import { calm } from '../core/util.js';
import { TOOLS } from '../data/kit.js';
import { walkingHeight } from '../world/surface.js';
import { contractorFigure } from './cast.js';
import { pose } from './pose.js';

const NEAREST = 1.3; // Metres the hologram keeps from whoever casts it.
const AHEAD = 1.2; // How far in front it walks, as a share of that, so they can see it.
const light = new T.MeshBasicMaterial({
  color: 0x7cc8ff,
  transparent: true,
  opacity: 0.34,
  blending: T.AdditiveBlending,
  depthWrite: false,
});
const rope = new T.MeshBasicMaterial({ color: 0xc9b49c });
const hook = new T.MeshBasicMaterial({ color: 0xf2b632 });
const Y = new T.Vector3(0, 1, 0);

// A second contractor made of light. `side` is 1 when +X is their right, and -1 when it
// is their left.
export function createHologram(parent) {
  const whole = new T.Group();
  const figure = contractorFigure();
  const hand = new T.Group();
  whole.add(figure, hand);
  parent.add(whole);
  const member = { figure, hand, tools: new Map() };
  const own = model =>
    model.traverse(part => {
      if (part.isMesh) part.material = light;
    });
  own(whole);
  let models = 0;
  return {
    // `motion` is how its owner moves, from travel() in pose.js.
    update(player, motion, time, side) {
      whole.visible = !!player;
      if (!player) return;
      const { going, turning, rising, altitude } = motion;
      Object.assign(member, { going, turning, rising, altitude });
      pose(member, player, time);
      if (member.tools.size !== models) {
        models = member.tools.size;
        own(hand);
      }
      const width = player.width ?? TOOLS[player.tool]?.width ?? 0;
      const away = Math.max(NEAREST, width);
      whole.position.set(side * away, 0, -side * AHEAD * away);
      whole.rotation.y = side > 0 ? Math.PI : 0;
      light.opacity = calm ? 0.34 : 0.3 + 0.06 * Math.sin(time * 7);
    },
    dispose() {
      whole.removeFromParent();
      whole.traverse(part => part.geometry?.dispose());
    },
  };
}

// The rope from a glove to whatever the hook is in.
export function createLine(root) {
  const cord = new T.Mesh(new T.CylinderGeometry(0.011, 0.011, 1, 6), rope);
  const claw = new T.Mesh(new T.OctahedronGeometry(0.11), hook);
  const group = new T.Group();
  group.add(cord, claw);
  group.visible = false;
  root.add(group);
  const along = new T.Vector3();
  return {
    // Both ends are measured from the middle of the planet, so hang them on one of them.
    show(from, reel, world) {
      group.visible = !!from;
      if (!from) return;
      group.position.copy(from);
      along.fromArray(reel.hook).multiplyScalar(world.radius + walkingHeight(world, reel.hook) + reel.height);
      along.sub(from);
      claw.position.copy(along);
      const length = along.length();
      cord.position.copy(along).multiplyScalar(0.5);
      cord.scale.y = length;
      cord.quaternion.setFromUnitVectors(Y, along.divideScalar(length));
    },
    dispose() {
      group.removeFromParent();
      cord.geometry.dispose();
      claw.geometry.dispose();
    },
  };
}
