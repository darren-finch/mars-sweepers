import * as T from 'three';
import { LOCAL_WEATHER as rules, WEATHERS } from '../data/local-weather.js';
import { regionAt } from '../world/grid.js';
import { heightAt } from '../world/surface.js';

const { sin, cos, PI } = Math;
const tau = 2 * PI;

// Local Y is up and Z follows the wind. All five effects reuse one grain
// batch; only the red plains add the translucent, swaying funnel.
export function createLocalWeather(world, root) {
  const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const group = new T.Group();
  group.visible = group.matrixAutoUpdate = false;
  root.add(group);
  const grains = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({ toneMapped: false }),
    rules.particles,
  );
  const funnel = new T.InstancedMesh(
    new T.CylinderGeometry(1.05, 0.9, 1.1, 18, 1, true),
    new T.MeshBasicMaterial({
      color: 0xd98a5c,
      transparent: true,
      opacity: 0.2,
      side: T.DoubleSide,
      depthWrite: false,
    }),
    9,
  );
  for (const mesh of [grains, funnel]) {
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    group.add(mesh);
  }
  const piece = new T.Object3D();
  const color = new T.Color();
  const up = new T.Vector3(),
    across = new T.Vector3(),
    wind = new T.Vector3();
  const point = new T.Vector3();
  let last, caught, burst;

  function whirl(t) {
    for (let i = 0; i < funnel.count; i++) {
      const r = 0.4 + i * 0.31;
      piece.position.set(sin(t * 3 + i * 0.6) * 0.12 * i, i + 0.5, cos(t * 2.6 + i * 0.6) * 0.12 * i);
      piece.scale.set(r, 1, r);
      piece.rotation.set(0, t * 5, 0);
      piece.updateMatrix();
      funnel.setMatrixAt(i, piece.matrix);
    }
    funnel.instanceMatrix.needsUpdate = true;
  }

  function blow(event, age, flash) {
    const { colors, period } = WEATHERS[event.biome];
    const t = reduced?.matches ? 0 : age;
    const phase = event.phase + (t * tau) / period;
    funnel.visible = event.kind === 'whirl' && !burst;
    if (funnel.visible) whirl(t);
    for (let i = 0; i < grains.count; i++) {
      // Stagger each stream so there is no point at which the whole cloud resets.
      const offset = (i * 0.618034) % 1;
      const a = i * 2.4;
      const f = (offset + t * (0.4 + (i % 5) * 0.05)) % 1;
      const s = 0.04 + 0.06 * sin(PI * f);
      let tint = colors[i % colors.length];
      piece.rotation.set(0, 0, 0);
      if (burst) {
        const r = flash * (1 + 3 * offset);
        piece.position.set(r * sin(a), 0.5 + 8 * flash * (1 - flash) * offset, r * cos(a));
        piece.scale.setScalar(0.14 * (1 - flash));
        tint = i % 2 ? 0xffcc56 : 0xf4efe9;
      } else if (event.kind === 'whirl') {
        const angle = a + t * 5;
        const r = 0.38 + f * 3;
        piece.position.set(sin(angle) * r, f * 9, cos(angle) * r);
        piece.scale.set(s * 2.6, s, s);
        piece.rotation.y = angle;
      } else if (event.kind === 'iron') {
        // Flat parallel ribbons, pulled along the magnetic streaks.
        const lane = i % 7;
        piece.position.set((lane - 3) * 0.52, 0.2 + (1 + sin(a)) * sin(f * PI), 9 * (f - 0.5));
        piece.scale.set(s, s * 0.7, 0.3 + offset * 0.6);
        piece.rotation.x = (f - 0.5) * 0.5;
      } else if (event.kind === 'static') {
        // Three crooked filaments of charge in a churning cloud of basalt.
        if (i % 4 === 0) {
          const bolt = ((i % 3) * tau) / 3 + t;
          const y = (i / grains.count) * 4;
          piece.position.set(cos(bolt) + 0.16 * sin(y * 5 + t * 4), y, sin(bolt));
          piece.scale.set(0.045, 0.24, 0.045);
          piece.rotation.z = -0.65 * cos(y * 5 + t * 4);
          tint = 0xd9ccff;
        } else {
          piece.position.set(cos(a + t) * 2 * f, 0.3 + f * 3, sin(a + t) * 2 * f);
          piece.scale.setScalar(s * 1.6);
          tint = colors[i % 2];
        }
      } else if (event.kind === 'glass') {
        piece.position.set(2 * cos(a), 0.3 + 3.8 * f, 6 * (f - 0.5) + sin(a));
        piece.scale.set(s, s * 0.45, s * 3.8);
        piece.rotation.set(-0.55 + sin(a + t) * 0.2, 0, a + t * 4);
      } else {
        // Frost fans out from a narrow jet; its plume rises as the gust slows.
        const r = 0.14 + f * (1.7 + 0.5 * cos(a * 3));
        piece.position.set(r * cos(a), f * (6 - 2 * sin(phase)), r * sin(a) - f * f * 2);
        piece.scale.set(s * 1.6, s * 2.7, s * 1.6);
      }
      piece.updateMatrix();
      grains.setMatrixAt(i, piece.matrix);
      grains.setColorAt(i, color.setHex(tint));
    }
    grains.instanceMatrix.needsUpdate = grains.instanceColor.needsUpdate = true;
  }

  function update({ colony, players: [player] }, orbit) {
    group.visible = false;
    const current = colony.localWeather;
    if (current || orbit || reduced?.matches) burst = null;
    else if (last && player.weatherCaught > caught) burst = { event: last, time: colony.time };
    last = current;
    caught = player.weatherCaught ?? 0;
    const flash = burst ? (colony.time - burst.time) / rules.burstSeconds : 0;
    if (flash >= 1) burst = null;
    const event = current ?? burst?.event;
    if (!event || orbit) return;
    up.fromArray(event.p);
    if (point.fromArray(player.p).distanceTo(up) * world.radius > rules.drawRange) return;
    wind.fromArray(event.forward);
    across.crossVectors(up, wind);
    const height = heightAt(world, regionAt(world, ...event.p), event.p);
    group.matrix
      .makeBasis(across, up, wind)
      .setPosition(point.copy(up).multiplyScalar(world.radius + height));
    group.matrixWorldNeedsUpdate = true;
    group.visible = true;
    // A shrinking funnel or plume shows how much is left to catch.
    const size = burst ? 1 : 1 - (0.6 * event.swept) / rules.catchSeconds;
    group.matrix.scale(point.setScalar(size));
    blow(event, colony.time - event.start, flash);
  }

  return {
    update,
    dispose() {
      group.removeFromParent();
      for (const mesh of [grains, funnel]) {
        mesh.dispose();
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}
