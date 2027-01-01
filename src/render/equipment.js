import * as T from 'three';
import { calm } from '../core/util.js';
import { HAMMER, VEHICLES } from '../data/kit.js';
import { climbHeight } from '../sim/collide.js';
import { walkingHeight } from '../world/surface.js';
import { cargoGeometry, factoryPaint } from './factory-art.js';
import { batchModel, mk, tor, sph, cyl, box, WHITE, RUST, BLUE, GLOW } from './models.js';
import { hand } from './cast.js';
import { createDriver } from './driver.js';
import { axes, Form, stand } from './form.js';
import { finishCrewTool, isScreen, SWUNG, toolModel, viewScale } from './hand-tools.js';
import { weatherModel } from './look.js';
import { paintedMaterial } from './kit.js';
import { robotGeometry } from './robot-art.js';
import { vehicleModel } from './vehicles.js';
import { cam } from './renderer.js';
import { polishHands, wearing } from './suits.js';
import { createHologram, createLine } from './suit-art.js';
import { castsShadow, putBack, takeApart } from './tool-motion.js';
import { hookHand, travel } from './pose.js';

export function vehicle(kind, driven = true) {
  const model = vehicleModel(kind);
  // The Scuttle and the Dash have an open seat. The contractor in it wears the same suit as
  // the hands on the tools, and keeps their own joints.
  if (driven && (kind === 'scuttle' || kind === 'dash')) model.driver = createDriver(model.helm);
  const legs = model.legs ?? [];
  const turning = [...legs, ...model.wheels];
  for (const leg of turning) {
    leg.removeFromParent();
    // Batching bakes in where a group stands, so do it at the origin.
    const at = leg.position.clone();
    leg.position.set(0, 0, 0);
    batchModel(leg);
    leg.position.copy(at);
  }
  for (const brush of model.spin) {
    brush.removeFromParent();
    if (brush.roll) brush.rotation.order = 'ZXY';
    brush.userData.height = brush.position.y;
    const teeth = new T.Group();
    for (const tooth of brush.children.slice()) teeth.add(tooth);
    brush.add(batchModel(teeth));
  }
  for (const track of model.tracks) track.removeFromParent();
  batchModel(model);
  weatherModel(model, 1);
  for (const brush of model.spin) weatherModel(brush, 0.15);
  for (const leg of legs) weatherModel(leg, 0.15);
  for (const part of [...model.wheels, ...model.tracks]) weatherModel(part, 0.4);
  for (const part of [...model.spin, ...turning, ...model.tracks]) model.add(part);
  if (model.driver) model.add(model.driver.figure);
  return model;
}

// How far the ground has passed under each side of a vehicle since the last picture, in
// metres. Turning on the spot runs one side forward and the other back.
const LEAP = 4; // Further than this in one picture is travel by some other means.
const moved = new T.Vector3();
const across = new T.Vector3();
function roll(model, p, ahead, radius, time) {
  const last = (model.userData.last ??= { p: p.clone(), ahead: ahead.clone() });
  moved.subVectors(p, last.p).multiplyScalar(radius);
  across.crossVectors(last.ahead, last.p);
  const forward = moved.dot(last.ahead);
  const turn = Math.atan2(ahead.dot(across), ahead.dot(last.ahead));
  const leapt = moved.length() > LEAP;
  last.p.copy(p);
  last.ahead.copy(ahead);
  model.driver?.drive(leapt ? 0 : forward, leapt ? 0 : turn, time);
  if (leapt || (!forward && !turn)) return;
  const under = x => forward - turn * x;
  for (const wheel of model.wheels) wheel.rotation.x -= under(wheel.position.x) / wheel.r;
  for (const track of model.tracks) track.run((track.ran = (track.ran ?? 0) + under(track.x)));
  for (const brush of model.spin) if (brush.rolls) brush.rotation.y += forward / brush.rolls;
}

// The wheels, the brushes, the crab's legs and the skimmer's float, for any vehicle being
// driven. `p` and `ahead` are directions from the middle of the planet.
export function drive(model, { lifted, time, moving, hovers, p, ahead, radius }) {
  if (!calm) roll(model, p, ahead, radius, time);
  for (const brush of model.spin) {
    brush.position.y = brush.userData.height + (lifted && !hovers ? 0.45 : 0);
    if (!calm && !lifted && !brush.rolls) brush.rotation.y = time * (brush.roll ? 3 : 8);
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

// A Crumb with fans instead of brushes.
export function tidyDrone() {
  const drone = new T.Group();
  drone.add(new T.Mesh(robotGeometry('crumb', 1), factoryPaint()));
  const fans = new T.Group();
  for (const x of [-0.62, 0.62]) {
    mk(fans, tor(0.21, 0.05), RUST, x, 0.25, 0.1).rotation.x = Math.PI / 2;
    mk(fans, cyl(0.16, 0.14, 0.055), 0xffffff, x, 0.24, 0.1, GLOW);
    mk(fans, box(0.24, 0.06, 0.07), WHITE, x * 0.8, 0.27, 0.1);
  }
  drone.add(batchModel(fans));
  drone.rotation.y = Math.PI;
  const whole = new T.Group();
  whole.add(drone);
  whole.scale.setScalar(0.4);
  return whole;
}

export function held(id, hands = true) {
  const crew = hands === 'crew';
  const tool = toolModel(id, hands);
  const { disc, level } = tool;
  // Parts that move by themselves are not joined to the rest.
  for (const part of [disc, level]) {
    if (!part) continue;
    part.userData.at = part.position.clone();
    part.removeFromParent();
    part.position.set(0, 0, 0);
    batchModel(part);
    part.position.copy(part.userData.at);
  }
  if (!crew) polishHands(tool);
  const moving = takeApart(tool);
  batchModel(tool);
  if (level) tool.add(level);
  if (disc) (level ?? tool).add(disc);
  if (crew) {
    tool.body = [...tool.children];
    finishCrewTool(tool, id);
    polishHands(tool);
  }
  if (moving) putBack(tool, id, moving, tool.floor?.head);
  tool.traverse(part => {
    part.castShadow = crew && castsShadow(part);
    part.receiveShadow = false;
  });
  return tool;
}

// A capsule or part carried in one glove, painted like the same goods on a belt.
function carriedGoods(item, paint) {
  const model = new T.Group();
  const goods = cargoGeometry(item);
  goods.computeBoundingBox();
  const { min, max } = goods.boundingBox;
  // A hand flat against its side, thumb over the top. Form axes: x right, y ahead, z up.
  const f = new Form();
  const wrist = [max.x + 0.035, -0.3, min.y + (max.y - min.y) * 0.62];
  hand(f, axes(wrist, [0, 0.1, -1], [-0.18, 1, 0.1], [1, 0.18, 0]), {
    curl: [12, 20, 16],
    thumb: [0.03, 0.05, -0.05],
    elbow: [wrist[0] + 0.3, -1.6, -0.5],
    scale: 2.3,
  });
  const arm = stand(f);
  arm.userData.hand = true;
  model.add(arm, new T.Mesh(goods, paint));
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
  const up = new T.Vector3(),
    right = new T.Vector3(),
    rear = new T.Vector3();
  const frame = new T.Matrix4();
  const paint = paintedMaterial(0);
  let tool, car, drone, shadow;
  const line = createLine(root);
  const glove = new T.Vector3();
  const stroll = { going: [0, 0], turning: 0, rising: 0, altitude: 0 };
  const ahead = new T.Vector3();
  const aside = new T.Vector3();
  let strolled = 0;
  let suit;
  let struck = -Infinity;

  // Lift, fall fast, then settle. Returns how far the head has dropped.
  function strike() {
    const t = (performance.now() - struck) / STRIKE;
    if (calm || t >= 1) return 0;
    return t < 0.25 ? -1.3 * t : t < 0.5 ? -0.325 + 3.7 * (t - 0.25) : 0.6 * (2 - 2 * t);
  }

  function carry(item, handling) {
    const key = `goods:${item}`;
    if (!tools.has(key)) {
      const model = wearing(suit, () => polishHands(carriedGoods(item, paint)));
      tools.set(key, model);
      hand.add(model);
    }
    if (tool) tool.visible = false;
    tool = tools.get(key);
    tool.visible = true;
    const now = handling.hold(key, false);
    tool.position.set(0.27 * Math.min(1, cam.aspect) + now.x, -0.37 + now.y, -0.72 + now.z);
    tool.rotation.set(0.2 + now.ty * 0.6, -0.35 + now.tx * 0.8, now.roll);
    tool.scale.setScalar(0.36);
  }

  function pose(id, sweeping, handling, player, time, moving) {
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
    const scale = viewScale(id, tool.grip) * (hammer ? width : 1);
    const now = handling.hold(id, sweeping);
    const own = tool.works?.tick(player, !!sweeping && !player.packing, time, moving ? 1 : 0).hand;
    // Keep the hammer clear of the centre of the construction site.
    if (hammer) {
      tool.position.set(0.36 * width, -0.25, -0.52);
      reach.set(0.12 * width, -0.3 + strike(), 1);
    } else if (SWUNG.has(id)) {
      // Upright like the hammer, and brought down on the dust again and again.
      const lift = 0.62 + ((calm ? 0.35 : now.raise) - 0.62) * now.work;
      tool.position.set(0.31 * width, -0.27, -0.5);
      reach.set(0.15 * width, 0.12 - 0.62 * lift, 1);
    } else if (isScreen(id)) {
      // In both hands, low in the middle.
      tool.position.set(0, -0.36, -0.62);
      reach.set(0, 0.05, 1);
    } else {
      tool.position.set(0.25 * width, -0.25, -0.52);
      reach.set(0.16 * width, 0.05 - 0.15 * now.work, 1);
    }
    tool.position.x += now.x;
    tool.position.y += now.y;
    tool.position.z += now.z;
    reach.x += now.tx * width;
    reach.y += now.ty;
    if (own) {
      tool.position.x += own.x * width;
      tool.position.y += own.y;
      tool.position.z += own.z;
      reach.y -= own.tip;
    }
    reach.normalize();
    tool.quaternion.setFromUnitVectors(axis, reach);
    tool.rotateZ((hammer || SWUNG.has(id) ? -0.1 : 0) + now.roll * (tool.disc ? 0.12 : 1));
    tool.scale.setScalar(scale);
    tool.position.addScaledVector(reach, -tool.grip * scale);
    if (tool.disc && !calm) tool.disc.rotation.y += now.turn;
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

  // `outside` means the camera has left the helmet, so the hands are on the whole contractor.
  function update(state, input, hidden, building, feet, handling, outside = false) {
    updateParked(state.colony.vehicles, hidden);
    const { colony, kit } = state,
      player = state.players[0];
    const kind = building ? null : kit.kind;
    const id = building || player.tool === HAMMER ? 'hammer' : player.tool;
    const stack = kind ? null : player.hotbar[player.slot]?.item;
    const moving = input.move || input.strafe;
    hand.visible = !hidden && !outside && !kind && (!!stack || id === 'hammer' || id >= 4);
    if (hand.visible && stack) carry(stack, handling);
    else if (hand.visible) pose(id, input.sweep, handling, player, colony.time, moving);
    const active = player.modules.includes('drone');
    const lit =
      player.modules.includes('shadow') &&
      !kind &&
      !building &&
      id !== 'hammer' &&
      id != null &&
      !kit.special;
    line.show(null);
    convoy.visible = !hidden && !!(kind || active || lit);
    if (!hidden && player.reel) {
      if (outside) {
        up.fromArray(player.p);
        ahead.fromArray(player.forward);
        hookHand(glove.copy(feet), up, ahead, aside.crossVectors(up, ahead));
      } else {
        glove.set(0.3 * Math.min(1, cam.aspect), -0.35, -0.6).applyQuaternion(cam.quaternion);
        glove.sub(root.position);
      }
      line.show(glove, player.reel, world);
    }
    if (!convoy.visible) return;
    up.fromArray(player.p);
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
      drive(car, {
        lifted: input.run,
        time: colony.time,
        moving,
        hovers: VEHICLES[kind].floats,
        p: up,
        ahead: rear.clone().negate(),
        radius: world.radius,
      });
    }
    // The hologram walks in step, and only takes up its tool when the real one is at work.
    const clock = performance.now();
    ahead.copy(rear).negate();
    travel(stroll, {
      up,
      ahead,
      left: aside.crossVectors(up, ahead),
      radius: world.radius,
      dt: Math.min(0.1, (clock - strolled) / 1000),
      leap: LEAP,
    });
    strolled = clock;
    stroll.altitude = player.altitude;
    stroll.rising = player.velocity || 0;
    if (lit) shadow ??= createHologram(convoy);
    shadow?.update(
      lit ? { ...player, sweeping: !!input.sweep, width: kit.width } : null,
      stroll,
      colony.time,
      1,
    );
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
    // Where the business end of the tool in hand is, from the middle of the planet.
    nozzle: at => (hand.visible && tool ? tool.getWorldPosition(at).sub(root.position) : null),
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
