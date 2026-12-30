import * as T from 'three';
import { LOCAL_WEATHER as rules, WEATHERS } from '../data/local-weather.js';
import { regionAt } from '../world/grid.js';
import { heightAt } from '../world/surface.js';

const { sin, cos, PI } = Math;
const tau = 2 * PI;

// Local weather is drawn in a frame where Y is up and Z follows the wind.
// One grain batch serves all five biomes. The red plains also get a soft cone.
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
  const funnel = new T.Mesh(
    new T.ConeGeometry(1, 1, 20, 1, true),
    new T.MeshBasicMaterial({
      color: 0xd98a5c,
      transparent: true,
      opacity: 0.28,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  );
  grains.frustumCulled = false;
  grains.instanceMatrix.setUsage(T.DynamicDrawUsage);
  group.add(grains, funnel);
  const piece = new T.Object3D();
  const color = new T.Color();
  const up = new T.Vector3(),
    across = new T.Vector3(),
    wind = new T.Vector3();
  const point = new T.Vector3();
  let last, caught, burst;

  function whirl(t, twist) {
    funnel.position.set(sin(t * 1.4) * 0.15, 4.6, cos(t * 1.1) * 0.15);
    funnel.scale.set(2.4, 9.2, 2.4);
    funnel.rotation.set(0.08 * sin(t), twist, 0.06 * cos(t * 0.8));
  }

  function blow(event, age, flash) {
    const { colors, period } = WEATHERS[event.biome];
    const t = reduced?.matches ? 0 : age;
    const phase = event.phase + (t * tau) / period;
    funnel.visible = event.kind === 'whirl' && !burst;
    if (funnel.visible) whirl(t, t * 2.4);
    for (let i = 0; i < grains.count; i++) {
      const offset = (i * 0.618034) % 1;
      const a = i * 2.4;
      const f = (offset + t * (0.4 + (i % 5) * 0.05)) % 1;
      const s = 0.045 + 0.07 * sin(PI * f);
      let tint = colors[i % colors.length];
      piece.rotation.set(0, 0, 0);
      if (burst) {
        const r = flash * (1 + 3 * offset);
        piece.position.set(r * sin(a), 0.5 + 8 * flash * (1 - flash) * offset, r * cos(a));
        piece.scale.setScalar(0.14 * (1 - flash));
        tint = i % 2 ? 0xffcc56 : 0xf4efe9;
      } else if (event.kind === 'whirl') {
        // Dense at the ground, thinner at the top, with grit orbiting the column.
        const climb = f;
        const radius = 0.35 + climb * 1.7 + (i % 5) * 0.08;
        const angle = a + t * (4.2 - climb);
        piece.position.set(sin(angle) * radius, climb * 9.2, cos(angle) * radius);
        const grit = 0.05 + (1 - climb) * 0.08;
        piece.scale.set(grit * 1.4, grit, grit * 1.4);
        piece.rotation.y = angle;
      } else if (event.kind === 'iron') {
        // A low sheet of iron sand, pulled along the magnetic streaks.
        const lane = (i % 9) - 4;
        piece.position.set(lane * 0.42 + sin(t + i) * 0.08, 0.12 + (i % 3) * 0.08, 8 * (f - 0.5));
        piece.scale.set(0.08, 0.03, 0.55 + offset * 0.4);
        tint = colors[i % colors.length];
      } else if (event.kind === 'static') {
        if (i % 7 === 0) {
          const bolt = ((i % 3) * tau) / 3 + t * 3;
          const y = 0.4 + ((i / grains.count) * 3.2);
          piece.position.set(cos(bolt) * 1.1, y, sin(bolt) * 1.1);
          piece.scale.set(0.03, 0.18, 0.03);
          tint = 0xe7f3ff;
        } else {
          piece.position.set(cos(a + t * 1.4) * (1.2 + f), 0.4 + f * 2.4, sin(a + t) * (1.2 + f));
          piece.scale.setScalar(s * 1.8);
          tint = colors[i % 2];
        }
      } else if (event.kind === 'glass') {
        piece.position.set(1.6 * cos(a), 0.4 + 2.6 * f, 7 * (f - 0.5) + sin(a + t));
        piece.scale.set(0.04, 0.02, 0.28 + offset * 0.2);
        piece.rotation.set(-0.4, a, t * 5);
        tint = i % 2 ? 0xe8ffff : 0x53abc5;
      } else {
        const r = 0.12 + f * (1.4 + 0.4 * cos(a * 3));
        piece.position.set(r * cos(a), 0.2 + f * (5.4 - 1.4 * sin(phase)), r * sin(a));
        piece.scale.set(s * 1.3, s * 2.2, s * 1.3);
        tint = i % 3 ? 0xf4ffff : 0x9fe5ff;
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
    const size = burst ? 1 : 1 - (0.6 * event.swept) / rules.catchSeconds;
    group.matrix.scale(point.setScalar(size));
    blow(event, colony.time - event.start, flash);
  }

  return {
    update,
    dispose() {
      group.removeFromParent();
      grains.dispose();
      grains.geometry.dispose();
      grains.material.dispose();
      funnel.geometry.dispose();
      funnel.material.dispose();
    },
  };
}
