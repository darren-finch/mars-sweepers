import * as T from 'three';
import { calm } from '../core/util.js';
import { LANDING } from '../data/landing.js';
import { DEPOT, DUST, HALL, ORBIT, STATIONS, WALL } from '../data/scenery.js';
import { HAMMER, VEHICLES } from '../data/kit.js';
import { FLOW, STREAK } from '../data/skill.js';
import { BASE, BASE_STATIONS, LANDFALL_POD, LAST_REGIONS, ROCKET } from '../data/colonies.js';
import { baseDocks, baseNear, baseSpot } from '../world/bases.js';
import { clearAhead, climbHeight } from '../sim/collide.js';
import { OUTSIDE, OVERHEAD } from '../data/interface.js';
import { EMOTES, momentOf } from '../data/emotes.js';
import { createBases } from './bases.js';
import { createHome } from './home.js';
import { createRide } from './ride.js';
import { createSkyWorks } from './sky-works.js';
import { depotDocks } from '../world/depot.js';
import { aim } from '../sim/commands.js';
import { BUILDINGS, DECKS } from '../data/factory.js';
import { beltAt, buildingAt } from '../sim/layout.js';
import { regionAt } from '../world/grid.js';
import { cellAt, cellGround, cellOf } from '../world/lattice.js';
import { direction, heightAt, corners, centre, dot, unit, walkingHeight } from '../world/surface.js';
import { cam, halo, present, scene, sun, display } from './renderer.js';
import { createPlanet } from './planet-lod.js';
import { globePins } from './globe.js';
import { createScenery } from './scenery.js';
import { moveSuit, outfitOf, paintDepot } from './suits.js';
import { createParcels } from './parcels.js';
import { createOrbitScenery } from './orbit-scenery.js';
import { createFactory } from './factory.js';
import { createEquipment } from './equipment.js';
import { createBlasts } from './blasts.js';
import { createEffects } from './effects.js';
import { createLocalWeather } from './local-weather.js';
import { createStorm } from './storm.js';
import { createWake } from './wake.js';
import { createFinds } from './finds.js';
import { createCrew } from './crew.js';
import { createHandling } from './handling.js';
import { createSelf } from './self.js';
import { DUSK, LENS, SHOTS } from './emote-dev-camera.js';
import { createCrewLines } from './crew-lines.js';
import { createRobots } from './robots.js';

// How far apart to look along the line of sight, and how tall things are.
const RING = 48; // Sides of the brush ring.
const WARM = new T.Color(0xffb35c); // The brush ring at full flow.
const CROUCH = 13; // How quickly the eyes go down into a crouch.
const PICK = {
  step: 0.3,
  detail: 48,
  tallest: 13,
  height: {
    silo: 6.2,
    kiln: 4.2,
    crate: 2.4,
    hopper: 3,
    bridge: 3,
    ramp: 2.6,
    belt: 1,
    splitter: 2.1,
    merger: 1.9,
    filter: 2,
    priority: 2.3,
    unloader: 2.2,
    dock: 2.9,
    beacon: 2.8,
    fence: 4,
    solar: 1.5,
    array: 2,
    battery: 2.5,
    pylon: 6.1,
    tower: 12.8,
    launcher: 3.6,
    receiver: 3.1,
    pad: 3.1,
    rocket: 12,
    earth: 12,
  },
};

export function createView(world) {
  const root = new T.Group();
  root.userData.ground = true; // Hair and the like measure their own movement from here.
  scene.add(root);
  const planet = createPlanet(world, root);
  const scenery = createScenery(world, root);
  const parcels = createParcels(world, root);
  const models = createOrbitScenery(world, root, planet.relief);
  const factory = createFactory(world, root, planet.relief);
  const { cabinets } = depotDocks(world);
  let lookId, gridId;
  const equipment = createEquipment(root, world);
  const effects = createEffects(world, root);
  const blasts = createBlasts(world, root);
  const localWeather = createLocalWeather(world, root);
  const storm = createStorm(world, root);
  const wake = createWake(world, root);
  const finds = createFinds(world, root);
  const pins = globePins(world, root, planet.relief);
  const crew = createCrew(world, root, pins);
  const self = createSelf(root, world);
  const robots = createRobots(world, root, planet.relief);
  const crewLines = createCrewLines(world, root);
  const bases = createBases(world, root);
  const skyWorks = createSkyWorks(world, root);
  const home = createHome(world, root);
  const ride = createRide();
  let staged = null, // A story scene that has borrowed the camera.
    talking = false; // 'here' while Ledger waits for you, 'aloud' while he speaks.
  let covered = []; // What hung on the helmet before the pod door closed.
  let showRegions = false;
  let scanning = false,
    lines = 0;
  let suit; // What the contractor on this screen is wearing.
  const ring = new T.Mesh(
    new T.RingGeometry(0.86, 1, RING),
    new T.MeshBasicMaterial({
      color: 0xf4efe9,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      fog: false,
    }),
  );
  ring.renderOrder = 2;
  const lift = new Float32Array(RING + 1); // How high the ground is around it.
  ring.frustumCulled = false;
  root.add(ring);
  const east = new T.Vector3(),
    north = new T.Vector3(),
    basis = new T.Matrix4();
  const { radius } = world;
  const eye = new T.Vector3(),
    feet = new T.Vector3(),
    forward = new T.Vector3(),
    up = new T.Vector3();
  const raycaster = new T.Raycaster();
  const intake = new T.Box3();
  const pointer = new T.Vector2(),
    sample = new T.Vector3();
  const observer = { p: null, tool: -1 };
  let building = false,
    focus = null,
    over = null, // Where the overhead camera is: a spot, the way up the picture and a height.
    inOrbit = false;
  let nightVision = false,
    seeing = 0; // How far it has warmed up.
  const flashes = [];
  let longitude = 0,
    latitude = 0.32,
    zoom = 1;
  let floor, floorTime, lastPlayer;
  let perch = 0,
    lag = 0;
  const handling = createHandling(radius);
  const nozzle = new T.Vector3();
  let ducked = 0, // Metres the eyes are down in a crouch.
    crouchTime = 0;
  let angle = 'own', // One of VIEWS: where the player wants the camera.
    boom = null, // How far out it is, or null while it is in the helmet.
    boomTime = 0,
    swung = 0; // Radians the front view has gone round to find room.
  let showing = true, // Should the camera step out for an emote?
    seen = 'own', // Where it is now: `angle`, or the front for as long as an emote lasts.
    shot = null, // What the emote asks of it.
    filming = false, // Is it one with a camera of its own?
    dusk = 0, // How far it has fallen for one of those.
    duskTime = 0;
  const lowSun = new T.Vector3(0, 1, 0);
  const meeting = new T.Vector3(); // From the contractor to the middle of the picture.
  const ahead = new T.Vector3(),
    gaze = new T.Vector3(),
    arm = new T.Vector3(),
    along = new T.Vector3();

  function orbitAt(player) {
    longitude = Math.atan2(player.p[0], player.p[2]);
    latitude = Math.asin(player.p[1]);
    zoom = 1;
  }
  function updateOrbit(input, title) {
    zoom = T.MathUtils.clamp(zoom * Math.exp(input.zoom || 0), ORBIT.zoomMin, ORBIT.zoomMax);
    const scale = Math.max(1, 1 / cam.aspect);
    const distance = radius * (1 + scale * zoom * (title ? 1.25 : 1.1));
    // Dragging grabs the ground: the point under the cursor stays under it.
    const perPixel = (2 * Math.tan((cam.fov * Math.PI) / 360) * (distance / radius - 1)) / innerHeight;
    latitude += (input.pitch || 0) + (input.dragY || 0) * perPixel;
    latitude = T.MathUtils.clamp(latitude, -1.5, 1.5);
    longitude += (input.yaw || 0) - ((input.dragX || 0) * perPixel) / Math.max(0.25, Math.cos(latitude));
    eye.setFromSphericalCoords(distance, Math.PI / 2 - latitude, longitude);
    cam.up.set(0, 1, 0);
    cam.lookAt(forward.copy(eye).negate());
    if (title && cam.aspect > 1) cam.rotateY(0.3);
    if (title && cam.aspect <= 1) cam.rotateX(-0.2);
  }
  // An emote is seen from the front, from a little further out if it needs room. Two people
  // meeting are seen from the side, and a conga line by everybody from where it goes round.
  function frameEmote(player, players) {
    const { emote } = player;
    const before = shot;
    shot = emote && showing ? { key: emote.key, away: EMOTES[emote.key].wide ?? 1, turn: 0 } : null;
    meeting.set(0, 0, 0);
    const other = shot && emote.with != null && players.find(p => p.id === emote.with);
    if (other) {
      const meets = emote.key === 'highFive';
      const spot = (other.shown ?? other).p;
      meeting.set(...spot.map((v, i) => (v - player.p[i]) * radius * (meets ? 0.5 : 1)));
      if (meets) Object.assign(shot, { turn: OUTSIDE.aside, away: 1.15 });
    }
    const next = shot ? 'front' : angle;
    if (next !== seen || shot?.key !== before?.key || shot?.turn !== before?.turn) {
      boom = null;
      swung = 0;
    }
    seen = next;
  }
  // An emote that is filmed like a scene: see emote-dev-camera.js. The camera comes closer
  // and opens its lens rather than go through a wall.
  function film(player, time) {
    const { key, tick } = player.emote;
    const t = calm ? EMOTES[key].still : momentOf(key, Math.max(0, time - tick / LANDING.hz));
    const { side, away, high, look } = SHOTS[key](t);
    along.crossVectors(up, ahead); // To their left.
    const place = (x, y, z, to) =>
      to.copy(feet).addScaledVector(along, x).addScaledVector(up, y).addScaledVector(ahead, z);
    place(...look, gaze);
    const reach = turn => {
      const a = side + turn;
      place(look[0] + away * Math.sin(a), high, look[2] + away * Math.cos(a), eye);
      arm.subVectors(eye, gaze);
      const far = arm.length();
      arm.divideScalar(far);
      return { turn, far, clear: clearAhead(world, gaze.toArray(), arm.toArray(), far, OUTSIDE.clear) };
    };
    // Where there is room is decided once, so that the picture does not jump about.
    if (boom === null) {
      const found = OUTSIDE.turns.map(reach);
      const roomy = found.find(({ clear, far }) => clear > far * 0.9);
      swung = (roomy ?? found.sort((a, b) => b.clear - a.clear)[0]).turn;
    }
    // The light is set up beside the camera.
    const [left, above, front] = DUSK.from;
    const c = Math.cos(swung),
      s = Math.sin(swung);
    lowSun
      .set(0, 0, 0)
      .addScaledVector(along, left * c + front * s)
      .addScaledVector(up, above)
      .addScaledVector(ahead, front * c - left * s)
      .normalize();
    const { far, clear } = reach(swung);
    boom = Math.max(clear, OUTSIDE.nearest + 0.1);
    const half = Math.tan((LENS.field * Math.PI) / 360) * Math.max(1, LENS.shape / cam.aspect);
    cam.fov = Math.min(LENS.widest, (360 / Math.PI) * Math.atan((half * far) / boom));
    cam.updateProjectionMatrix();
    eye.copy(gaze).addScaledVector(arm, boom);
    cam.lookAt(arm.negate());
    if (self.shake) {
      eye.addScaledVector(up, self.shake * Math.sin(t * 71));
      eye.addScaledVector(along, self.shake * 0.7 * Math.sin(t * 57 + 1));
    }
    ring.visible = false;
  }
  function groundCamera(player, kit, players, time) {
    const p = player.p;
    if (filming) {
      cam.fov = display.fov;
      cam.updateProjectionMatrix();
      filming = false;
    }
    // Ease over the step between dust and bare ground, or up onto a roof or a rock, but
    // jump when travelling. A jump or a fall is smooth already.
    const next = walkingHeight(world, p);
    const now = performance.now();
    const step = player.velocity ? next - floor : next + player.altitude - floor - perch;
    lag = Math.abs(lag - step) < 1.5 ? (lag - step) * Math.exp((floorTime - now) / DUST.stepMs) : 0;
    [floor, perch, floorTime] = [next, player.altitude, now];
    up.fromArray(p);
    feet.copy(up).multiplyScalar(radius + floor + player.altitude + lag);
    cam.up.copy(up);
    forward.fromArray(player.forward);
    // Positive is to the right, the same as turning on foot.
    if (player.glance) forward.applyAxisAngle(up, -player.glance);
    if (kit.kind && VEHICLES[kit.kind].climbs) feet.addScaledVector(up, climbHeight(world, p));
    frameEmote(player, players);
    if (kit.kind && !building) {
      const size = VEHICLES[kit.kind].camera;
      const lift = size * (6.6 - 2.65 * player.pitch);
      const back = size * 9;
      eye.copy(feet).addScaledVector(up, lift).addScaledVector(forward, -back);
      cam.lookAt(
        forward
          .clone()
          .multiplyScalar(back + 3)
          .addScaledVector(up, 1 - lift),
      );
    } else {
      // Down into a crouch and up again, without a jolt.
      const low = player.crouching ? LANDING.eye - LANDING.crouchEye : 0;
      const share = calm ? 1 : 1 - Math.exp((-CROUCH * Math.min(100, now - crouchTime)) / 1000);
      crouchTime = now;
      ducked += (low - ducked) * share;
      eye.copy(feet).addScaledVector(up, LANDING.eye - ducked);
      ahead.copy(forward);
      forward.multiplyScalar(Math.cos(player.pitch));
      cam.lookAt(forward.addScaledVector(up, Math.sin(player.pitch)));
      filming = !!SHOTS[shot?.key] && !building && !staged;
      if (filming) return film(player, time);
      if (seen !== 'own' && !building && !staged) return stepOut(now, player.pitch);
    }
    boom = null;
    ring.visible = false;
  }
  // Move the camera from the helmet to behind the contractor, or round to the front. It
  // comes in close rather than go through a wall, and drifts out again afterwards.
  function stepOut(now, pitch) {
    const { from, away, side, up: lift } = OUTSIDE[seen];
    const tilt = seen === 'front' ? Math.max(OUTSIDE.lowest, pitch) : pitch;
    gaze.copy(ahead).multiplyScalar(Math.cos(tilt)).addScaledVector(up, Math.sin(tilt));
    arm
      .crossVectors(ahead, up)
      .multiplyScalar(side)
      .addScaledVector(gaze, away * (shot?.away ?? 1))
      .addScaledVector(up, lift);
    const aside = shot?.turn ?? 0;
    const far = arm.length();
    arm.divideScalar(far);
    eye
      .copy(feet)
      .add(meeting)
      .addScaledVector(up, from - ducked * OUTSIDE.duck);
    const reach = turn =>
      clearAhead(
        world,
        eye.toArray(),
        along
          .copy(arm)
          .applyAxisAngle(up, turn + aside)
          .toArray(),
        far,
        OUTSIDE.clear,
      );
    let clear = reach(seen === 'front' ? swung : 0);
    if (seen === 'front') {
      // Stay put while there is some room, so that the picture does not jump about.
      if (clear < OUTSIDE.room * (swung ? 1 : 0.8) || (swung && reach(0) > OUTSIDE.room * 1.2)) {
        const found = OUTSIDE.turns.map(turn => ({ turn, clear: reach(turn) }));
        const best = found.find(f => f.clear > OUTSIDE.room) ?? found.sort((a, b) => b.clear - a.clear)[0];
        if (best.turn !== swung) boom = null;
        ({ turn: swung, clear } = best);
      }
      arm.applyAxisAngle(up, swung + aside);
      gaze.applyAxisAngle(up, swung + aside);
    }
    const share = 1 - Math.exp((-OUTSIDE.ease * Math.min(100, now - boomTime)) / 1000);
    boomTime = now;
    boom = Math.min(clear, boom === null || calm ? clear : boom + (clear - boom) * share);
    eye.addScaledVector(arm, boom);
    if (seen === 'front') cam.lookAt(gaze.negate());
    ring.visible = false;
  }
  // Where the line of sight starts. From behind it passes the contractor first, so that
  // nothing at their back is ever in reach. From the front they look out of their own eyes.
  function sight() {
    const ray = raycaster.ray;
    raycaster.setFromCamera(pointer.set(0, 0), cam);
    if (boom === null) return ray.direction;
    if (seen === 'front') {
      ray.direction.copy(forward).normalize();
      ray.origin.copy(feet).addScaledVector(up, LANDING.eye).sub(eye);
    } else ray.origin.addScaledVector(ray.direction, Math.max(0, -arm.dot(ray.direction) * boom));
    return ray.direction;
  }
  function inspectSite() {
    up.fromArray(focus.p);
    east.set(0, 1, 0);
    if (Math.abs(up.y) > 0.99) east.set(0, 0, 1);
    east.cross(up).normalize();
    north.crossVectors(up, east);
    eye.copy(up).multiplyScalar(radius + world.height[focus.id] + 10);
    eye.addScaledVector(east, 7).addScaledVector(north, -9);
    cam.up.copy(up);
    cam.lookAt(forward.copy(up).multiplyScalar(-8.5).addScaledVector(east, -7).addScaledVector(north, 9));
    ring.visible = false;
  }
  function lookDown() {
    const ground = radius + world.height[regionAt(world, ...over.p)];
    up.fromArray(over.p);
    north.fromArray(over.north);
    eye
      .copy(up)
      .multiplyScalar(ground + over.height)
      .addScaledVector(north, -OVERHEAD.tilt * over.height);
    cam.up.copy(north);
    cam.lookAt(forward.copy(up).multiplyScalar(ground).sub(eye));
    ring.visible = false;
  }
  // Where a spot above the ground is on the screen, in pixels, or null when it is not.
  function onScreen(p, height) {
    sample.fromArray(p).multiplyScalar(radius + world.height[regionAt(world, ...p)] + height);
    // The planet hides whatever is over the horizon.
    const gap = along.copy(sample).sub(eye);
    if (gap.dot(up.fromArray(p)) > 0) return null;
    sample.add(root.position).project(cam);
    if (sample.z > 1 || Math.abs(sample.x) > 1.05 || Math.abs(sample.y) > 1.05) return null;
    return [((sample.x + 1) / 2) * innerWidth, ((1 - sample.y) / 2) * innerHeight];
  }
  // What is at this point of the window on the globe: the player's waypoint, a region,
  // or nothing when it is only sky.
  function globeAt(x, y) {
    pointer.set((2 * x) / innerWidth - 1, 1 - (2 * y) / innerHeight);
    raycaster.setFromCamera(pointer, cam);
    if (pins.onWaypoint(raycaster)) return { waypoint: true };
    const spot = planet.meet(raycaster);
    return spot ? { region: regionAt(world, ...spot.sub(root.position).normalize().toArray()) } : null;
  }
  function showRing(player, kit, sweeping) {
    const point = aim(world, player, kit);
    const id = regionAt(world, ...point);
    const up = unit(point);
    ring.visible = true;
    // The ring warms up as flow builds. There is no meter for it.
    const flow = kit.kind ? 0 : Math.max(0, ((player.flow ?? 0) - FLOW.shown) / (1 - FLOW.shown));
    ring.material.color.setHex(0xf4efe9).lerp(WARM, flow);
    ring.material.opacity = sweeping ? 0.95 : 0.55;
    ring.position.set(...up).multiplyScalar(world.radius + heightAt(world, id, point) + 0.08);
    east
      .crossVectors(Math.abs(up[1]) > 0.999 ? new T.Vector3(0, 0, 1) : new T.Vector3(0, 1, 0), ring.position)
      .normalize();
    north.crossVectors(ring.position, east).normalize();
    basis.makeBasis(east, north, ring.position.clone().normalize());
    ring.quaternion.setFromRotationMatrix(basis);
    // It lies over the bumps in the ground, so that none of it is buried.
    const reach = kit.width / 2;
    const base = world.radius + heightAt(world, id, point);
    for (let i = 0; i < RING; i++) {
      const angle = (2 * Math.PI * i) / RING;
      const [x, y] = [Math.cos(angle) * reach, Math.sin(angle) * reach];
      const p = unit([0, 1, 2].map(k => base * up[k] + x * east.getComponent(k) + y * north.getComponent(k)));
      const high = world.radius + heightAt(world, regionAt(world, ...p), p);
      // Measured from the flat of the ring, which the planet curves away from.
      lift[i] = high * dot(p, up) - base;
    }
    const places = ring.geometry.attributes.position;
    // Ride over the highest ground nearby, then even it out. The edge of a path is ragged.
    const beside = (from, i, n) => from[(i + n + RING) % RING];
    const over = lift.map((_, i) => Math.max(...[-2, -1, 0, 1, 2].map(n => beside(lift, i, n))));
    for (let i = 0; i <= RING; i++)
      lift[i] = [-3, -2, -1, 0, 1, 2, 3].reduce((sum, n) => sum + beside(over, i, n) / 7, 0);
    for (let i = 0; i < places.count; i++) places.setZ(i, lift[i % (RING + 1)]);
    places.needsUpdate = true;
    ring.scale.set(reach, reach, 1);
  }
  // What the player is looking at: a cell, and the building or belt on it. This
  // walks along the line of sight and looks things up on the build grid, which
  // costs the same however large the factory is.
  function pick(colony, reach = LANDING.near, { throughGantries = false } = {}) {
    if (inOrbit || over) return null;
    const hub = cellOf(world, world.sites[0].id);
    const deck = radius + world.height[world.sites[0].id];
    const ray = sight();
    // Landfall's hub is part of the depot, not a factory instance. A level
    // first-person ray into the chute should select it, not the ground beyond.
    intake.min.set(-1.45, -1.45, deck).add(root.position);
    intake.max.set(1.45, 1.45, deck + 2).add(root.position);
    const chute = raycaster.ray.intersectBox(intake, sample)?.length() ?? Infinity;
    let p, altitude;
    function look(distance) {
      sample.copy(eye).add(raycaster.ray.origin).addScaledVector(ray, distance);
      altitude = sample.length() - radius;
      p = sample.normalize().toArray();
    }
    function above(distance) {
      look(distance);
      return altitude > walkingHeight(world, p);
    }
    // The control room of an outlying base: its controls while it is dark, and its
    // stations, ports and walls once it has power.
    const near = lastPlayer ? baseNear(world, lastPlayer.p, 60) : 0;
    const open = near && colony.buildings.find(b => b.kind === 'hub' && b.site === near);
    function inBase(cell) {
      if (!near) return null;
      const spot = baseSpot(world, near, p);
      const region = world.sites[near].id;
      const height = altitude - world.height[region];
      if (!spot) return null;
      const away = Math.hypot(spot.x, spot.z);
      if (!open)
        return !world.remaining[region] && height < 4.4 && away < 4.2
          ? { cell, id: null, station: 'controls', site: near }
          : null;
      const dock = baseDocks(world, near).cabinets.get(cell);
      if (dock && height <= DEPOT.dockHeight) return { cell: dock.cell, id: open.id, deck: dock.deck };
      const station = BASE_STATIONS.find(s => height < s.h && Math.hypot(spot.x - s.x, spot.z - s.z) < s.r);
      if (station) return { cell, id: null, station: station.id, site: near };
      const door = spot.z > 0 && Math.abs(spot.x) < BASE.door;
      if (!door && height < BASE.height && Math.abs(away - BASE.hall) < 0.35) return { cell, id: null };
      return null;
    }
    const away = colony.buildings.some(b => (b.kind === 'hub' && b.site) || (b.kind === 'pad' && !b.planned));
    // The depot's stations, in its own axes. Its walls stop the eye.
    function inDepot(cell) {
      if (p[2] < 0.99) return inBase(cell);
      const x = -p[0] * radius,
        z = p[1] * radius,
        height = altitude - world.height[world.sites[0].id];
      const dock = cabinets.get(cell);
      if (dock && height <= DEPOT.dockHeight) return { cell: dock.cell, id: 1, deck: dock.deck };
      const at = s => height < s.h && Math.hypot(x - s.x, z - s.z) < s.r;
      const station = STATIONS.find(at) ?? (away && at(LANDFALL_POD) ? LANDFALL_POD : null);
      if (station) return { cell, id: null, station: station.id };
      const door = (z > 0 && Math.abs(x) < DEPOT.door + 0.5) || Math.abs(z) < DEPOT.door + 0.5;
      if (!door && height < WALL && Math.abs(Math.hypot(x, z) - HALL) < 0.35) return { cell, id: null };
      return null;
    }
    function parked(cell) {
      for (const v of colony.vehicles) {
        if (!v.p || v.driver != null) continue;
        const away = Math.hypot(p[0] - v.p[0], p[1] - v.p[1], p[2] - v.p[2]) * radius;
        if (away < VEHICLES[v.kind].size) return { cell, id: null, vehicle: v.id };
      }
      return null;
    }
    function standing() {
      const cell = cellAt(world, p);
      const other = inDepot(cell) ?? (altitude - cellGround(world, cell) < 2.8 ? parked(cell) : null);
      if (other) return other;
      const height = altitude - cellGround(world, cell);
      if (height > PICK.tallest) return null;
      const beltDeck = Math.round(height - 0.15);
      // Belts on a bridge or ramp win over the frame, so a look at the deck
      // can start or finish a run without dropping the aim back to the ground.
      const belt = beltDeck > 0 && Math.abs(height - 0.15 - beltDeck) < 0.4 && beltAt(colony, cell, beltDeck);
      if (belt) return { cell, id: belt.id, deck: beltDeck };
      const b = buildingAt(colony, cell, Math.min(DECKS, Math.max(1, Math.floor(height + 0.3))));
      // Ramps and bridges are gantries. While laying a belt or placing a
      // building, aim at the ground cell the same way a ramp is placed, so the
      // frame does not steal the cell in front or the ground beyond.
      const gantry = b && (b.kind === 'ramp' || b.kind === 'bridge');
      if (
        b &&
        b.kind !== 'hub' &&
        !(throughGantries && gantry) &&
        height < (PICK.height[b.kind] ?? BUILDINGS[b.kind].size) + (b.deck ?? 1) - 1
      )
        return {
          cell,
          id: b.id,
          deck:
            b.kind === 'ramp' || b.kind === 'bridge'
              ? Math.min(DECKS, Math.max(1, beltDeck || 1))
              : undefined,
        };
      return null;
    }
    const close = Math.min(PICK.detail, reach);
    let clear = 0;
    for (let d = PICK.step; d <= close; d += PICK.step) {
      if (d >= chute) return { cell: hub, id: 1 };
      if (!above(d)) return ground(clear, d);
      const found = standing();
      // Which side of a building the eye landed on, for picking one of its ports.
      if (found) return { ...found, p };
      clear = d;
    }
    for (let d = close + 3; d <= reach; d += 3) {
      if (d >= chute) return { cell: hub, id: 1 };
      if (!above(d)) return ground(clear, d);
      clear = d;
    }
    return null;
    function ground(near, far) {
      for (let i = 0; i < 10; i++) {
        const mid = (near + far) / 2;
        if (above(mid)) near = mid;
        else far = mid;
      }
      look(far);
      const cell = cellAt(world, p);
      const b = buildingAt(colony, cell);
      return { cell, id: b?.id ?? null, p };
    }
  }
  // `step` is how many were finished in a row. The light spreads further each time.
  function flash(id, step = 0) {
    if (calm) return;
    const positions = [],
      o = new T.Vector3(...centre(world, id));
    const points = corners(world, id).map(p => new T.Vector3(...p));
    for (let i = 0; i < points.length; i++) {
      const a = points[i],
        b = points[(i + 1) % points.length];
      const c = a.clone().lerp(o, 0.07),
        d = b.clone().lerp(o, 0.07);
      for (const v of [a, b, c, c, b, d]) positions.push(...v.toArray());
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    const mesh = new T.Mesh(
      geometry,
      new T.MeshBasicMaterial({
        color: 0x7cc8ff,
        side: T.DoubleSide,
        transparent: true,
        depthWrite: false,
      }),
    );
    root.add(mesh);
    const grow = 0.7 * (1 + STREAK.spread * Math.min(step, STREAK.steps.length - 1));
    flashes.push({ mesh, grow, start: performance.now() });
  }
  function disposeMesh(mesh) {
    root.remove(mesh);
    mesh.geometry.dispose();
    mesh.material.map?.dispose();
    mesh.material.dispose();
  }
  // Put away what hangs in front of the player's eyes, or bring it back.
  function cover(hide) {
    if (!hide) {
      for (const child of covered) child.visible = true;
      covered = [];
      return;
    }
    const seen = cam.children.filter(c => !c.isLight && c.visible && c !== ride.group);
    covered = [...new Set([...covered, ...seen])];
    for (const child of covered) child.visible = false;
  }
  // Inside a pod there is only the tunnel.
  function rideAlong(player) {
    const inside = !inOrbit && ride.update(staged ? null : player.ride);
    root.visible = !inside;
    if (!inside) {
      cover(false);
      return false;
    }
    cover(true);
    floor = undefined;
    present();
    return true;
  }
  function draw(state, orbit, input = {}, title = false) {
    const player = state.players[0];
    lastPlayer = player;
    inOrbit = orbit;
    const far = orbit ? Math.max(6000, radius * (5 + 4 / cam.aspect)) : 3600;
    if (cam.far !== far) {
      cam.far = far;
      cam.near = orbit ? radius * 0.02 : 0.055;
      cam.updateProjectionMatrix();
    }
    // Dusk falls for it, so that the light shows.
    const now = performance.now() / 1000;
    const fade = calm ? 1 : 1 - Math.exp(-Math.min(0.1, now - duskTime) / (DUSK.fade / 3));
    duskTime = now;
    dusk += ((filming && !orbit ? 1 : 0) - dusk) * fade;
    if (rideAlong(player)) return;
    if (orbit) {
      updateOrbit(input, title);
      ring.visible = false;
    } else if (focus) inspectSite();
    else if (over) lookDown();
    else {
      groundCamera(player, state.kit, state.players, state.colony.time);
      if (!building && !title && !filming && state.kit.width > 0 && !(state.kit.kind && input.run))
        showRing(player, state.kit, state.kit.kind ? !input.run : !!input.sweep);
    }
    if (outfitOf(player) !== suit) {
      suit = outfitOf(player);
      scenery.dress(suit);
      equipment.dress(suit);
    }
    paintDepot(state.colony.paint);
    root.position.copy(eye).negate();
    observer.p = focus?.p ?? over?.p ?? player.p;
    const afar = focus || over;
    // A scene was staged for one. The crew would walk through the shot.
    crew.update(state, orbit || !!staged);
    const outside = !orbit && !afar && boom !== null;
    if (outside && boom > OUTSIDE.nearest)
      self.show(player, {
        feet,
        up,
        ahead,
        sweeping: !!input.sweep,
        time: state.colony.time,
        players: state.players,
      });
    else self.hide();
    bases.update(state, orbit, observer);
    home.update(state, orbit, talking, !!staged);
    const share = state.colony.finished / world.count;
    const pulse = calm ? 1 : 0.8 + 0.2 * Math.sin(performance.now() / 500);
    planet.glow(share >= LAST_REGIONS && share < 1 ? pulse : 0);
    const regions = orbit && !title && showRegions;
    robots.update(state, orbit, title || regions);
    crewLines.update(state, orbit ? null : over);
    lines = calm ? +scanning : lines + (+scanning - lines) * 0.16;
    planet.scan(lines);
    planet.update(observer.p, orbit, regions);
    pins.update(orbit && !title ? state : null, eye, regions);
    if (!calm) moveSuit(suit, state.colony.time);
    // Hands first: both the brushes and everything else are held by them.
    handling.update(player, {
      up: up.fromArray(player.p),
      ahead: ahead.fromArray(player.forward),
      time: state.colony.time,
    });
    const see = over || nightVision ? 1 : 0;
    seeing = calm || over ? see : seeing + (see - seeing) * 0.14;
    scenery.update(
      building || afar || outside || state.kit.kind ? observer : player,
      state.colony.time,
      orbit,
      storm.update(state, orbit),
      !!input.sweep,
      handling,
      {
        skyOffset: state.colony.skyOffset,
        restored: bases.online,
        built: state.colony.buildings,
        seeing,
        dusk,
        lowSun,
        high: over?.height ?? 0,
      },
    );
    equipment.update(state, input, orbit || !!afar, building, feet, handling, outside);
    if (!orbit && !title) {
      effects.update(state, feet, outside ? self.nozzle(nozzle) : equipment.nozzle(nozzle), !!input.sweep);
      blasts.update();
      wake.update(state);
    } else wake.show(false);
    const aiming = state.kit.special === 'strike' && !orbit && !afar && player.vehicle == null;
    if (!orbit) skyWorks.update(aiming ? aim(world, player, state.kit) : null);
    localWeather.update(state, orbit);
    finds.update(state, orbit);
    parcels.update(orbit ? null : state.colony.packages, observer.p, cam);
    const hammer = player.tool === HAMMER && player.vehicle == null;
    // The factory icons and enlarged landmarks would cover entire regions.
    const looked = over ? over.id : lookId;
    const grid = over ? over.id : gridId;
    factory.update(state.colony, observer.p, orbit, title || regions, hammer, looked, state.sites, grid);
    models.update(orbit && !regions, state, bases.online);
    halo.position.copy(root.position);
    for (let i = flashes.length - 1; i >= 0; i--) {
      const { mesh, grow, start } = flashes[i];
      const t = (performance.now() - start) / 720;
      mesh.material.opacity = Math.max(0, 1 - t);
      mesh.scale.setScalar(1 + (0.04 + t * grow) / radius);
      if (t >= 1) {
        disposeMesh(mesh);
        flashes.splice(i, 1);
      }
    }
    if (!staged) return present();
    cover(true);
    ring.visible = false;
    staged({ root, show: present });
  }
  return {
    draw,
    // Lend the camera to a story scene, or take it back with null.
    stage(show) {
      if (!show && staged) {
        cover(false);
        cam.position.set(0, 0, 0);
        cam.fov = display.fov;
        cam.updateProjectionMatrix();
        sun.shadow.needsUpdate = true;
      }
      staged = show;
    },
    greet: home.greet,
    arrive: home.arrive,
    talk(on, aloud = false) {
      if (on && !talking) home.wave();
      talking = on && (aloud ? 'aloud' : 'here');
    },
    pick,
    highlightPorts(id) {
      lookId = id;
    },
    // Draw what feeds this building, or what it feeds. Null puts the lines away.
    showGrid(id) {
      gridId = id ?? null;
    },
    preview: factory.preview,
    focus(id) {
      focus = id == null ? null : { id, p: unit(direction(world, id)) };
    },
    // Look down on the factory: { p, north, height, id }, or null to come back. The caller
    // keeps the object and moves the camera by changing it.
    overhead(spot) {
      over = spot;
      floor = undefined;
      boom = null;
    },
    onScreen,
    nightVision(enabled) {
      nightVision = enabled;
    },
    // Where the player wants to see from: one of VIEWS.
    watch(from) {
      angle = from;
      boom = null;
      swung = 0;
    },
    // The name over their own head. A world on this computer does not know it.
    call(name) {
      self.call(name);
    },
    showEmotes(enabled) {
      showing = enabled;
    },
    // Is an emote being filmed, with the whole picture to itself?
    get filming() {
      return filming;
    },
    hammer(enabled) {
      building = enabled;
    },
    orbitAt,
    globeAt,
    addMapPin: pins.add,
    // Survey lines on the ground, while the scanner is on.
    scan(enabled) {
      scanning = enabled;
    },
    setRegions(enabled) {
      showRegions = enabled;
    },
    get orbitAngles() {
      return { longitude, latitude };
    },
    flash,
    launch(shot, time) {
      robots.launch(shot, time);
      if (shot.by != null) factory.fired(shot.by);
    },
    // Show something the simulation just did.
    react(event) {
      const { type, cells, cell, id, p } = event;
      const mine = event.by != null && event.by === lastPlayer?.id;
      if (type === 'cave')
        return blasts.cave(
          event,
          mine ? feet.clone().addScaledVector(up.fromArray(lastPlayer.p), 0.9) : null,
        );
      if (type === 'throw')
        return blasts.throwBomb(event, mine ? at => self.nozzle(at) ?? equipment.nozzle(at) : null);
      if (type === 'blast') return blasts.blast(event);
      if (type === 'pulsed') {
        if (mine) handling.knock(0.4);
        return blasts.pulse(event);
      }
      if (type === 'celebrate') return effects.celebrate(lastPlayer, feet);
      if (type === 'strike') return skyWorks.strike(p);
      if (type === 'liftoff') {
        skyWorks.liftoff(cell);
        return factory.launched(id, ROCKET.liftoffSeconds);
      }
      if (['place', 'demolish', 'upgrade'].includes(type)) {
        equipment.strike();
        handling.knock(0.3);
      }
      effects.burst(type, cells);
    },
    changed(id) {
      planet.changed(id);
      parcels.changed(id);
    },
    dispose() {
      for (const { mesh } of flashes) disposeMesh(mesh);
      crew.dispose();
      self.dispose();
      robots.dispose();
      crewLines.dispose();
      bases.dispose();
      skyWorks.dispose();
      for (const child of covered) child.visible = true;
      home.dispose();
      ride.dispose();
      pins.dispose();
      disposeMesh(ring);
      equipment.dispose();
      effects.dispose();
      blasts.dispose();
      localWeather.dispose();
      storm.dispose();
      wake.dispose();
      finds.dispose();
      parcels.dispose();
      factory.dispose();
      scenery.dispose();
      models.dispose();
      planet.dispose();
      scene.remove(root);
    },
  };
}
