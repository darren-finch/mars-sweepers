import * as T from 'three';
import { calm } from '../core/util.js';
import { HAMMER, VEHICLES } from '../data/kit.js';
import { climbHeight } from '../sim/collide.js';
import { cargoGeometry, factoryPaint } from './factory-art.js';
import {
  batchModel,
  botModel,
  carModel,
  toolModel,
  mk,
  tor,
  sph,
  cyl,
  box,
  WHITE,
  RUST,
  BLUE,
  GLOW,
} from './models.js';
import { kitFigure } from './kit.js';
import { cam } from './renderer.js';
import { walkingHeight } from './scenery.js';
import { cloth, trim, wearing } from './suits.js';

// The Scuttle and the Dash have an open seat. Keep the contractor in the same white suit
// and striped cuffs seen on the hand tools.
function rider(model) {
  const figure = kitFigure('contractor');
  if (figure) {
    const turn = (joint, x, y = 0, z = 0) => figure.joints[joint].rotation.set(x, y, z);
    turn('torso', 0.1);
    turn('head', -0.06);
    for (const [side, s] of [
      ['L', 1],
      ['R', -1],
    ]) {
      turn('thigh' + side, -1.42, 0, s * 0.12);
      turn('shin' + side, 1.15);
      turn('upperArm' + side, -0.78, 0, -s * 0.2);
      turn('foreArm' + side, -0.72);
    }
    // The kit faces +Z and vehicles face -Z.
    figure.rotation.y = Math.PI;
    figure.position.set(0, 0.52, -0.02);
    model.add(figure);
    return;
  }
  mk(model, sph(0.31), WHITE, 0, 1.59, -0.12).scale.set(1, 1.34, 0.78);
  mk(model, box(0.45, 0.52, 0.22), BLUE, 0, 1.7, 0.1);
  mk(model, cyl(0.22, 0.24, 0.12), RUST, 0, 1.93, -0.12);
  mk(model, sph(0.29), WHITE, 0, 2.17, -0.12);
  mk(model, sph(0.27), 0x183949, 0, 2.17, -0.23, { roughness: 0.18 }).scale.y = 0.77;
  for (const s of [-1, 1]) {
    mk(model, cyl(0.09, 0.09, 0.065), BLUE, s * 0.28, 2.16, -0.12).rotation.z = Math.PI / 2;
    mk(model, cyl(0.092, 0.11, 0.48), WHITE, s * 0.245, 1.61, -0.38).rotation.x = -1.19;
    mk(model, tor(0.091, 0.015), RUST, s * 0.24, 1.55, -0.54);
    mk(model, sph(0.1), WHITE, s * 0.19, 1.5, -0.63);
  }
}

const SHAPES = {
  scuttle: 0,
  dash: 1,
  quad: 2,
  roller: 3,
  hauler: 4,
  crab: 5,
  skimmer: 6,
  titan: 7,
  plow: 8,
};

export function vehicle(kind, driven = true) {
  const model = carModel(SHAPES[kind]);
  if ((kind === 'scuttle' || kind === 'dash') && driven) rider(model);
  const legs = model.legs ?? [];
  for (const leg of legs) {
    leg.removeFromParent();
    batchModel(leg);
  }
  for (const brush of model.spin) {
    brush.removeFromParent();
    if (brush.roll) brush.rotation.order = 'ZXY';
    brush.userData.height = brush.position.y;
    const teeth = new T.Group();
    for (const tooth of brush.children.slice()) teeth.add(tooth);
    brush.add(batchModel(teeth));
  }
  batchModel(model);
  for (const part of [...model.spin, ...legs]) model.add(part);
  return model;
}

// The brushes, the crab's legs and the skimmer's float, for any vehicle being driven.
export function drive(model, { lifted, time, moving, hovers }) {
  for (const brush of model.spin) {
    brush.position.y = brush.userData.height + (lifted && !hovers ? 0.45 : 0);
    if (!calm && !lifted) brush.rotation.y = time * (brush.roll ? 3 : 8);
  }
  if (calm) return;
  if (hovers) model.position.y = 0.12 * Math.sin(time * 2.4);
  // Three feet down, three in the air.
  model.legs?.forEach((leg, i) => {
    const phase = time * 9 + (i % 2) * Math.PI;
    leg.rotation.set(
      0,
      moving ? 0.24 * Math.cos(phase) : 0,
      moving ? leg.s * 0.2 * Math.max(0, Math.sin(phase)) : 0,
    );
  });
}

function tidyDrone() {
  const drone = botModel(false);
  for (const x of [-0.57, 0.57]) {
    mk(drone, tor(0.19, 0.045), RUST, x, 0.25, 0.12).rotation.x = Math.PI / 2;
    mk(drone, cyl(0.15, 0.13, 0.055, 16), BLUE, x, 0.25, 0.12, GLOW);
    mk(drone, box(0.28, 0.07, 0.07), WHITE, x, 0.29, 0.12);
  }
  batchModel(drone);
  drone.scale.setScalar(0.4);
  return drone;
}

export function held(id, hands = true) {
  const tool = toolModel(id, hands);
  if (tool.disc) {
    tool.disc.removeFromParent();
    batchModel(tool.disc);
  }
  batchModel(tool);
  if (tool.disc) tool.add(tool.disc);
  tool.traverse(part => {
    part.castShadow = part.receiveShadow = false;
  });
  return tool;
}

// A capsule or part carried in one glove, painted like the same goods on a belt.
function carriedGoods(item, paint) {
  const model = new T.Group();
  mk(model, sph(0.17), cloth(WHITE), 0.3, 0.13, 0.12).scale.set(0.75, 1.2, 1.1);
  mk(model, cyl(0.15, 0.2, 0.9, 14), cloth(WHITE), 0.38, -0.03, 0.62).rotation.x = Math.PI / 2 - 0.15;
  mk(model, tor(0.17, 0.035), trim(BLUE), 0.35, 0.05, 0.3);
  mk(model, tor(0.17, 0.018), RUST, 0.35, 0.04, 0.38);
  batchModel(model);
  model.add(new T.Mesh(cargoGeometry(item), paint));
  model.traverse(part => {
    part.castShadow = part.receiveShadow = false;
  });
  return model;
}

const STRIKE = 300; // Milliseconds from lifting the hammer to resting again.

// Stage 1 continues to pose the original four brushes in scenery.js. Everything
// else is created lazily, so an unopened tool never consumes a GPU buffer.
export function createEquipment(root, world) {
  const hand = new T.Group(),
    convoy = new T.Group(),
    lot = new T.Group();
  cam.add(hand);
  root.add(convoy, lot);
  const parked = new Map();
  const tools = new Map(),
    cars = new Map();
  const axis = new T.Vector3(0, 0, 1),
    reach = new T.Vector3();
  const right = new T.Vector3(),
    rear = new T.Vector3();
  const frame = new T.Matrix4();
  const paint = factoryPaint();
  let tool, car, drone;
  let suit;
  let struck = -Infinity;

  // Lift, fall fast, then settle. Returns how far the head has dropped.
  function strike() {
    const t = (performance.now() - struck) / STRIKE;
    if (calm || t >= 1) return 0;
    return t < 0.25 ? -1.3 * t : t < 0.5 ? -0.325 + 3.7 * (t - 0.25) : 0.6 * (2 - 2 * t);
  }

  function carry(item, moving, time) {
    const key = `goods:${item}`;
    if (!tools.has(key)) {
      const model = wearing(suit, () => carriedGoods(item, paint));
      tools.set(key, model);
      hand.add(model);
    }
    if (tool) tool.visible = false;
    tool = tools.get(key);
    tool.visible = true;
    const bob = !calm && moving ? Math.sin(time * 10) * 0.012 : 0;
    tool.position.set(0.27 * Math.min(1, cam.aspect), -0.37 + bob, -0.72);
    tool.rotation.set(0.2, -0.35, 0);
    tool.scale.setScalar(0.36);
  }

  function pose(id, sweeping, moving, time) {
    if (!tools.has(id)) {
      const model = wearing(suit, () => held(id));
      tools.set(id, model);
      hand.add(model);
    }
    if (tool) tool.visible = false;
    tool = tools.get(id);
    tool.visible = true;
    const hammer = id === 'hammer';
    const width = Math.min(1, cam.aspect);
    const scale = hammer ? 0.83 * width : tool.grip > 2 ? 0.47 : id === 21 || id === 25 ? 0.68 : 0.83;
    const swing = !calm && sweeping ? Math.sin(time * 15) : 0;
    const bob = !calm && moving ? Math.sin(time * 10) * 0.012 : 0;
    // Keep the hammer clear of the centre of the construction site.
    tool.position.set((hammer ? 0.38 : 0.25) * width, -0.27 + bob, -0.48);
    reach
      .set((hammer ? 0.12 : 0.16 - swing * 0.1) * width, hammer ? -0.3 + strike() : sweeping ? -0.1 : 0.05, 1)
      .normalize();
    tool.quaternion.setFromUnitVectors(axis, reach);
    if (hammer) tool.rotateZ(-0.1);
    tool.scale.setScalar(scale);
    tool.position.addScaledVector(reach, -tool.grip * scale);
    if (tool.disc && !calm) tool.disc.rotation.y = time * 8;
  }

  // Vehicles nobody is driving stand where they were left, brushes raised.
  function updateParked(vehicles, hidden) {
    lot.visible = !hidden;
    if (hidden) return;
    for (const [id, entry] of parked) {
      const v = vehicles.find(v => v.id === id);
      entry.model.visible = !!v?.p && v.driver == null;
    }
    for (const v of vehicles) {
      if (!v.p || v.driver != null) continue;
      if (!parked.has(v.id)) {
        const model = vehicle(v.kind, false);
        for (const brush of model.spin) brush.position.y = brush.userData.height + 0.45;
        parked.set(v.id, { model });
        lot.add(model);
      }
      const entry = parked.get(v.id);
      const key = v.p.join();
      if (entry.key === key) continue;
      entry.key = key;
      const up = new T.Vector3().fromArray(v.p);
      const back = new T.Vector3().fromArray(v.forward).negate();
      const side = new T.Vector3().crossVectors(up, back).normalize();
      const lift = VEHICLES[v.kind].climbs ? climbHeight(world, v.p) : 0;
      entry.model.position.copy(up).multiplyScalar(world.radius + walkingHeight(world, v.p) + lift);
      entry.model.quaternion.setFromRotationMatrix(frame.makeBasis(side, up, back));
    }
  }

  function update(state, input, hidden, building, feet) {
    updateParked(state.colony.vehicles, hidden);
    const { colony, kit } = state,
      player = state.players[0];
    const kind = building ? null : kit.kind;
    const id = building || player.tool === HAMMER ? 'hammer' : player.tool;
    const stack = kind ? null : player.hotbar[player.slot]?.item;
    const moving = input.move || input.strafe;
    hand.visible = !hidden && !kind && (!!stack || id === 'hammer' || id >= 4);
    if (hand.visible && stack) carry(stack, moving, colony.time);
    else if (hand.visible) pose(id, input.sweep, moving, colony.time);
    const active = player.modules.includes('drone');
    convoy.visible = !hidden && !!(kind || active);
    if (!convoy.visible) return;
    const up = reach.fromArray(player.p);
    rear.fromArray(player.forward).negate();
    right.crossVectors(up, rear).normalize();
    convoy.position.copy(feet);
    convoy.quaternion.setFromRotationMatrix(frame.makeBasis(right, up, rear));
    if (car) car.visible = false;
    if (kind) {
      if (!cars.has(kind)) {
        cars.set(
          kind,
          wearing(suit, () => vehicle(kind)),
        );
        convoy.add(cars.get(kind));
      }
      car = cars.get(kind);
      car.visible = true;
      drive(car, { lifted: input.run, time: colony.time, moving, hovers: VEHICLES[kind].floats });
    }
    if (active && !drone) {
      drone = tidyDrone();
      convoy.add(drone);
    }
    if (drone) {
      drone.visible = active;
      const float = calm ? 0 : Math.sin(colony.time * 3) * 0.055;
      if (kind) drone.position.set(-1.4 - 0.55 * VEHICLES[kind].size, 2.7 + float, 1.5);
      else drone.position.set(-1.12 * Math.min(cam.aspect, 1), 1.29 + float, -1.87);
      drone.rotation.y = 0.54;
    }
  }
  return {
    update,
    // Gloves are part of the tools, so a new suit means new models.
    dress(key) {
      suit = key;
      for (const models of [tools, cars]) {
        for (const model of models.values()) {
          model.removeFromParent();
          model.traverse(part => part.geometry?.dispose());
        }
        models.clear();
      }
      tool = car = undefined;
    },
    strike() {
      struck = performance.now();
    },
    dispose() {
      paint.dispose();
      for (const group of [hand, convoy, lot]) {
        group.removeFromParent();
        group.traverse(part => part.geometry?.dispose());
      }
    },
  };
}
