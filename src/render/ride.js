// The inside of a transit pod: a dark tube rushing past a round window. The planet
// is not drawn at all, so nobody sees it change halfway.
import * as T from 'three';
import { calm } from '../core/util.js';
import { BLUE, box, DARK, GLOW, mk, STEEL, tor, WHITE } from './models.js';
import { cam } from './renderer.js';

const RINGS = 26;
const GAP = 5;
const RADIUS = 2.6;

export function createRide() {
  let group, rings, glow;
  const matrix = new T.Matrix4();

  function build() {
    group = new T.Group();
    const lamp = (color, side) => new T.MeshBasicMaterial({ color, side, fog: false, toneMapped: false });
    const tube = new T.Mesh(
      new T.CylinderGeometry(RADIUS + 0.3, RADIUS + 0.3, 170, 24, 1, true),
      lamp(0x140b10, T.BackSide),
    );
    tube.rotation.x = Math.PI / 2;
    tube.position.z = -70;
    rings = new T.InstancedMesh(new T.TorusGeometry(RADIUS, 0.05, 6, 40), lamp(0x7cc8ff), RINGS);
    rings.frustumCulled = false;
    glow = new T.Mesh(new T.CircleGeometry(RADIUS + 0.3, 24), lamp(0xffc27a));
    glow.position.z = -150;
    // The rim of the window and the console under it.
    const frame = new T.Group();
    const rim = mk(frame, tor(0.92, 0.12), WHITE, 0, 0, -1.05);
    rim.scale.x = 1.5;
    const lit = mk(frame, tor(0.8, 0.02), BLUE, 0, 0, -0.98, GLOW);
    lit.scale.x = 1.52;
    mk(frame, box(3.4, 0.5, 0.4), DARK, 0, -1.12, -1);
    mk(frame, box(1.1, 0.07, 0.3), STEEL, 0, -0.84, -0.98);
    group.add(tube, rings, glow, frame);
    // It fills the view, so nothing outside it may be drawn in front.
    group.traverse(part => {
      part.renderOrder = 6;
      part.castShadow = part.receiveShadow = false;
    });
    cam.add(group);
  }

  return {
    get group() {
      return group;
    },
    update(ride) {
      if (!ride) {
        if (group) group.visible = false;
        return false;
      }
      if (!group) build();
      group.visible = true;
      const done = 1 - ride.left / ride.ticks;
      // Speed up out of the station and slow down into the next one.
      const metres = 900 * (done < 0.5 ? 2 * done * done : 1 - 2 * (1 - done) ** 2);
      const slide = calm ? 0 : metres % GAP;
      for (let i = 0; i < RINGS; i++) rings.setMatrixAt(i, matrix.makeTranslation(0, 0, slide - i * GAP - 2));
      rings.instanceMatrix.needsUpdate = true;
      const near = Math.abs(done - 0.5) * 2;
      glow.position.z = -150 + 120 * Math.max(0, near - 0.8) * 5;
      return true;
    },
    dispose() {
      if (!group) return;
      group.removeFromParent();
      group.traverse(part => part.geometry?.dispose());
    },
  };
}
