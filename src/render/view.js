import * as T from 'three';
import { calm } from '../core/util.js';
import { LANDING } from '../data/landing.js';
import { BIOMES } from '../data/planet.js';
import { DUST, ORBIT } from '../data/scenery.js';
import { aim } from '../sim/commands.js';
import { regionAt } from '../world/grid.js';
import { direction, heightAt, corners, centre, unit } from '../world/surface.js';
import { scene, ren, cam, halo } from './renderer.js';
import { createPlanet } from './planet-lod.js';
import { createScenery, walkingHeight } from './scenery.js';
import { createParcels } from './parcels.js';
import { createOrbitScenery } from './orbit-scenery.js';
import { createFactory } from './factory.js';
import { createEquipment } from './equipment.js';
import { createEffects } from './effects.js';

// The dot marks the spot. The name sits above it, or below for the player.
function marker(text, color, below) {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(43,18,22,.8)';
  ctx.beginPath();
  ctx.roundRect(12, below ? 24 : 8, 360, 64, 28);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(192, below ? 12 : 84, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = 'bold 42px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, 192, below ? 70 : 54, 330);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const sprite = new T.Sprite(new T.SpriteMaterial({ map, depthTest: false, fog: false, toneMapped: false }));
  sprite.center.set(0.5, below ? 0.88 : 0.12);
  sprite.renderOrder = 4;
  return sprite;
}

export function createView(world) {
  const root = new T.Group();
  scene.add(root);
  const planet = createPlanet(world, root);
  const scenery = createScenery(world, root);
  const parcels = createParcels(world, root);
  const models = createOrbitScenery(world, root, planet.relief);
  const factory = createFactory(world, root, planet.relief);
  const equipment = createEquipment(root);
  const effects = createEffects(world, root);
  const markers = world.sites.map(site => marker(site.name, '#fff'));
  const surveys = world.sites.map(({ id }, i) =>
    i > 0 && i < 4 ? marker(BIOMES[world.biome[id]].name, '#7cc8ff', true) : null,
  );
  const you = marker('You', '#7cc8ff', true);
  const ring = new T.Mesh(
    new T.RingGeometry(0.86, 1, 64),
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
  ring.frustumCulled = false;
  root.add(...markers, ...surveys.filter(Boolean), you, ring);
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
    inOrbit = false;
  const flashes = [];
  let longitude = 0,
    latitude = 0.32,
    zoom = 1;
  let floor, floorTime;

  function orbitAt(player) {
    longitude = Math.atan2(player.p[0], player.p[2]);
    latitude = Math.asin(player.p[1]);
    zoom = 1;
  }
  function updateOrbit(player, input, title, marked) {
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
    const normal = up.copy(eye).normalize();
    for (let i = 0; i <= markers.length; i++) {
      const pin = markers[i] ?? you;
      const p = pin === you ? player.p : direction(world, world.sites[i].id);
      pin.position.fromArray(p);
      pin.visible = !title && pin.position.dot(normal) > radius / distance;
      if (pin !== you && pin.position.dot(forward.fromArray(player.p)) > 0.994) pin.visible = false;
      pin.position.multiplyScalar(radius * (1.055 + planet.relief(p)));
      const w = pin.position.distanceTo(eye) * Math.min(0.3, 230 / innerHeight);
      pin.scale.set(w, w / 4, 1);
      const survey = surveys[i];
      if (survey) {
        survey.visible = pin.visible && marked.includes(world.biome[world.sites[i].id]);
        survey.position.copy(pin.position);
        survey.scale.set(w, w / 4, 1);
      }
    }
  }
  function groundCamera(player, kit) {
    const p = player.p;
    const next = walkingHeight(world, p);
    // Ease over the step between dust and bare ground, but jump when travelling.
    const now = performance.now();
    if (floor === undefined || Math.abs(next - floor) > 1.5) floor = next;
    else floor += (next - floor) * (1 - Math.exp((floorTime - now) / DUST.stepMs));
    floorTime = now;
    up.fromArray(p);
    feet.copy(up).multiplyScalar(radius + floor + player.altitude);
    cam.up.copy(up);
    forward.fromArray(player.forward);
    if (kit.kind && !building) {
      const size = kit.kind === 'scuttle' ? 0.68 : 1;
      const lift = size * (6.6 - 2.65 * player.pitch);
      const back = size * 9;
      eye.copy(feet).addScaledVector(up, lift).addScaledVector(forward, -back);
      cam.lookAt(forward.multiplyScalar(back + 3).addScaledVector(up, 1 - lift));
    } else {
      eye.copy(feet).addScaledVector(up, LANDING.eye);
      forward.multiplyScalar(Math.cos(player.pitch));
      cam.lookAt(forward.addScaledVector(up, Math.sin(player.pitch)));
    }
    for (const pin of markers) pin.visible = false;
    for (const pin of surveys) if (pin) pin.visible = false;
    you.visible = false;
    ring.visible = false;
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
    for (const pin of markers) pin.visible = false;
    you.visible = ring.visible = false;
  }
  function showRing(player, kit, sweeping) {
    const point = aim(world, player, kit);
    const id = regionAt(world, ...point);
    const up = unit(point);
    ring.visible = true;
    ring.material.opacity = sweeping ? 0.95 : 0.55;
    ring.position.set(...up).multiplyScalar(world.radius + heightAt(world, id, point) + 0.08);
    east
      .crossVectors(Math.abs(up[1]) > 0.999 ? new T.Vector3(0, 0, 1) : new T.Vector3(0, 1, 0), ring.position)
      .normalize();
    north.crossVectors(ring.position, east).normalize();
    basis.makeBasis(east, north, ring.position.clone().normalize());
    ring.quaternion.setFromRotationMatrix(basis);
    ring.scale.setScalar(kit.width / 2);
  }
  function pick(x, y) {
    if (inOrbit) return null;
    const rect = ren.domElement.getBoundingClientRect();
    x ??= rect.left + rect.width / 2;
    y ??= rect.top + rect.height / 2;
    pointer.set((2 * (x - rect.left)) / rect.width - 1, 1 - (2 * (y - rect.top)) / rect.height);
    if (Math.abs(pointer.x) > 1 || Math.abs(pointer.y) > 1) return null;
    raycaster.setFromCamera(pointer, cam);
    // Landfall's hub is part of the depot, not a factory instance. A level
    // first-person ray into the chute should select it, not the ground beyond.
    const hub = world.sites[0].id;
    const deck = radius + world.height[hub];
    intake.min.set(-1.45, -1.45, deck).add(root.position);
    intake.max.set(1.45, 1.45, deck + 2).add(root.position);
    const intakeDistance = raycaster.ray.intersectBox(intake, sample)?.length() ?? Infinity;
    raycaster.far = Math.min(intakeDistance, LANDING.near);
    const object = factory.hit(raycaster);
    if (object != null) return object;
    // The visible ground is displaced by the dust shader. Intersect the
    // worker's height field, not the bare triangles behind the dust.
    const ray = raycaster.ray.direction;
    let id;
    function above(distance) {
      sample.copy(eye).addScaledVector(ray, distance);
      const altitude = sample.length() - radius;
      sample.normalize();
      id = regionAt(world, sample.x, sample.y, sample.z);
      return altitude > walkingHeight(world, sample.toArray(), id);
    }
    for (let far = 3; far <= LANDING.near; far += 3) {
      if (far >= intakeDistance) return hub;
      if (above(far)) continue;
      let near = far - 3;
      for (let i = 0; i < 10; i++) {
        const mid = (near + far) / 2;
        if (above(mid)) near = mid;
        else far = mid;
      }
      return id;
    }
    return null;
  }
  function flash(id) {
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
    flashes.push({ mesh, start: performance.now() });
  }
  function disposeMesh(mesh) {
    root.remove(mesh);
    mesh.geometry.dispose();
    mesh.material.map?.dispose();
    mesh.material.dispose();
  }
  function draw(state, orbit, input = {}, title = false) {
    const player = state.players[0];
    inOrbit = orbit;
    const far = orbit ? Math.max(6000, radius * (5 + 4 / cam.aspect)) : 3600;
    if (cam.far !== far) {
      cam.far = far;
      cam.near = orbit ? radius * 0.02 : 0.055;
      cam.updateProjectionMatrix();
    }
    if (orbit) {
      updateOrbit(player, input, title, state.progress.markedBiomes);
      ring.visible = false;
    } else if (focus) inspectSite();
    else {
      groundCamera(player, state.kit);
      if (!building && !title && state.kit.width > 0 && !(state.kit.kind && input.run))
        showRing(player, state.kit, state.kit.kind ? !input.run : !!input.sweep);
    }
    root.position.copy(eye).negate();
    observer.p = focus?.p ?? player.p;
    planet.update(observer.p, orbit);
    scenery.update(
      building || focus || state.kit.kind ? observer : player,
      state.colony.time,
      orbit,
      state.storm,
      !!input.sweep,
      !!(input.move || input.strafe),
    );
    equipment.update(state, input, orbit || !!focus, building, feet);
    if (!orbit && !title) effects.update(state, feet);
    parcels.update(orbit ? null : state.colony.packages, observer.p, cam);
    factory.update(state.colony, observer.p, orbit, title);
    models.update(orbit);
    halo.position.copy(root.position);
    for (let i = flashes.length - 1; i >= 0; i--) {
      const { mesh, start } = flashes[i];
      const t = (performance.now() - start) / 720;
      mesh.material.opacity = Math.max(0, 1 - t);
      mesh.scale.setScalar(1 + (0.04 + t * 0.7) / radius);
      if (t >= 1) {
        disposeMesh(mesh);
        flashes.splice(i, 1);
      }
    }
    ren.render(scene, cam);
  }
  return {
    draw,
    pick,
    preview: factory.preview,
    focus(id) {
      focus = id == null ? null : { id, p: unit(direction(world, id)) };
    },
    hammer(enabled) {
      building = enabled;
    },
    orbitAt,
    get orbitAngles() {
      return { longitude, latitude };
    },
    flash,
    // Show something the simulation just did.
    react({ type, regions }) {
      if (['place', 'demolish', 'upgrade'].includes(type)) equipment.strike();
      effects.burst(type, regions);
    },
    changed(id) {
      planet.changed(id);
      parcels.changed(id);
    },
    dispose() {
      for (const { mesh } of flashes) disposeMesh(mesh);
      for (const pin of [...markers, ...surveys.filter(Boolean), you]) disposeMesh(pin);
      disposeMesh(ring);
      equipment.dispose();
      effects.dispose();
      parcels.dispose();
      factory.dispose();
      scenery.dispose();
      models.dispose();
      planet.dispose();
      scene.remove(root);
    },
  };
}
