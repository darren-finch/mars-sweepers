import * as T from 'three';
import { calm } from '../core/util.js';
import { BRUSHES, LANDING } from '../data/landing.js';
import { DUST, ORBIT } from '../data/scenery.js';
import { aim } from '../sim/commands.js';
import { regionAt } from '../world/grid.js';
import { direction, heightAt, corners, centre, unit } from '../world/surface.js';
import { scene, ren, cam, halo } from './renderer.js';
import { createPlanet } from './planet-lod.js';
import { createScenery } from './scenery.js';
import { createOrbitScenery } from './orbit-scenery.js';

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
  const models = createOrbitScenery(world, root, planet.relief);
  const markers = world.sites.map(site => marker(site.name, '#fff'));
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
  root.add(...markers, you, ring);
  const east = new T.Vector3(),
    north = new T.Vector3(),
    basis = new T.Matrix4();
  const { radius } = world;
  const eye = new T.Vector3(),
    forward = new T.Vector3(),
    up = new T.Vector3();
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
  function updateOrbit(player, input, title) {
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
    }
  }
  function firstPerson(player) {
    const p = player.p;
    const id = regionAt(world, ...p);
    const ground = heightAt(world, id, p);
    const next =
      p[2] > 0.99 && Math.hypot(p[0], p[1]) * radius < 10.6 ? (radius + 0.06) / p[2] - radius : ground;
    // Ease over the step between dust and bare ground, but jump when travelling.
    const now = performance.now();
    if (floor === undefined || Math.abs(next - floor) > 1.5) floor = next;
    else floor += (next - floor) * (1 - Math.exp((floorTime - now) / DUST.stepMs));
    floorTime = now;
    up.fromArray(p);
    eye.copy(up).multiplyScalar(radius + floor + LANDING.eye + player.altitude);
    cam.up.copy(up);
    forward.fromArray(player.forward).multiplyScalar(Math.cos(player.pitch));
    cam.lookAt(forward.addScaledVector(up, Math.sin(player.pitch)));
    for (const pin of markers) pin.visible = false;
    you.visible = false;
    ring.visible = false;
  }
  function showRing(player, sweeping) {
    const point = aim(world, player);
    const id = regionAt(world, ...point);
    const up = unit(point);
    ring.visible = true;
    ring.material.opacity = sweeping ? 0.95 : 0.55;
    ring.position.set(...up).multiplyScalar(world.radius + heightAt(world, id, point) + 0.08);
    east
      .crossVectors(up[1] > 0.999 ? new T.Vector3(0, 0, 1) : new T.Vector3(0, 1, 0), ring.position)
      .normalize();
    north.crossVectors(ring.position, east).normalize();
    basis.makeBasis(east, north, ring.position.clone().normalize());
    ring.quaternion.setFromRotationMatrix(basis);
    ring.scale.setScalar(BRUSHES[player.tool].width / 2);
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
    const far = orbit ? Math.max(6000, radius * (5 + 4 / cam.aspect)) : 3600;
    if (cam.far !== far) {
      cam.far = far;
      cam.near = orbit ? radius * 0.02 : 0.055;
      cam.updateProjectionMatrix();
    }
    if (orbit) {
      updateOrbit(player, input, title);
      ring.visible = false;
    } else {
      firstPerson(player);
      if (!title) showRing(player, !!input.sweep);
    }
    root.position.copy(eye).negate();
    planet.update(player.p, orbit);
    scenery.update(
      player,
      state.colony.time,
      orbit,
      state.storm,
      !!input.sweep,
      !!(input.move || input.strafe),
    );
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
    orbitAt,
    get orbitAngles() {
      return { longitude, latitude };
    },
    flash,
    changed: planet.changed,
    dispose() {
      for (const { mesh } of flashes) disposeMesh(mesh);
      for (const pin of [...markers, you]) disposeMesh(pin);
      disposeMesh(ring);
      scenery.dispose();
      models.dispose();
      planet.dispose();
      scene.remove(root);
    },
  };
}
