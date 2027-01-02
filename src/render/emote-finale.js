// What happens once every box is ticked. Each tick climbs out of the form, the three become one,
// and the contractor is lifted into a beam of gold light. It is all light: nothing here casts a
// shadow or is solid. Its times are in TICKED in data/emotes.js.
import * as T from 'three';
import { TICKED } from '../data/emotes.js';
import { clamp, ease, mix } from './emote-moves.js';

const { PI, abs, cos, exp, max, sin } = Math;
const GOLD = 0xffc23a;
const GREEN = 0x39d98a;
const SPARKS = 150;
const ARC = [
  [-0.62, 2.15, 0.1],
  [0, 2.5, 0.1],
  [0.62, 2.15, 0.1],
];
const CROWN = [0, 2.6, 0];
const chance = (i, k) => abs(sin(i * k) * 43758.5453) % 1;
// Overshoots a little, then settles.
const pop = k => (k <= 0 ? 0 : 1 - exp(-7 * k) * cos(11 * k));

const glow = (color, more) =>
  new T.MeshBasicMaterial({
    color,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    fog: false,
    ...more,
  });

function tickShape() {
  const shape = new T.Shape();
  const line = [
    [-0.5, 0.02],
    [-0.34, 0.18],
    [-0.13, -0.05],
    [0.34, 0.47],
    [0.5, 0.31],
    [-0.13, -0.38],
  ];
  line.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  const geometry = new T.ExtrudeGeometry(shape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelSize: 0.02,
    bevelThickness: 0.02,
    bevelSegments: 1,
  });
  return geometry.translate(0, 0, -0.07);
}

// A sheet of light that fades towards one end, drawn into the colours of its corners.
function fading(geometry, strength) {
  const at = geometry.getAttribute('uv');
  const colors = Array.from({ length: at.count }, (_, i) => Array(3).fill(strength(at.getX(i), at.getY(i))));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors.flat(), 3));
  return geometry;
}

export function createFinale() {
  const object = new T.Group();
  const add = (geometry, material, home = object) => {
    const mesh = new T.Mesh(geometry, material);
    mesh.frustumCulled = false;
    home.add(mesh);
    return mesh;
  };
  const shape = tickShape();
  const solid = color => new T.MeshBasicMaterial({ color, fog: false });
  const ticks = ARC.map(() => add(shape, solid(GREEN)));
  const great = add(shape, solid(GOLD));
  // Rays that turn slowly behind the great tick.
  const rays = new T.Group();
  object.add(rays);
  const ray = new T.BufferGeometry();
  ray.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, -0.09, 1, 0, 0.09, 1, 0], 3));
  ray.setAttribute('color', new T.Float32BufferAttribute([1, 1, 1, 0, 0, 0, 0, 0, 0], 3));
  const rayGlow = glow(GOLD, { vertexColors: true });
  for (let i = 0; i < 12; i++) add(ray, rayGlow, rays).rotation.z = (i * PI) / 6;
  const open = [32, 1, true];
  const beam = add(
    fading(new T.CylinderGeometry(0.72, 0.62, 5, ...open).translate(0, 2.5, 0), (_, y) => (1 - y) ** 1.4),
    glow(GOLD, { vertexColors: true }),
  );
  const core = add(
    fading(new T.CylinderGeometry(0.42, 0.36, 5, ...open).translate(0, 2.5, 0), (_, y) => (1 - y) ** 1.4),
    glow(0xfff0c0, { vertexColors: true }),
  );
  const rings = [0, 1, 2].map(() => {
    const ring = add(new T.RingGeometry(0.9, 1, 48), glow(GOLD));
    ring.rotation.x = -PI / 2;
    return ring;
  });
  const sparks = new T.InstancedMesh(new T.OctahedronGeometry(1, 0), glow(0xff9d1c), SPARKS);
  sparks.frustumCulled = false;
  object.add(sparks);
  const spot = new T.Object3D();
  const { rise, glory, down } = TICKED;

  return {
    object,
    show(t) {
      object.visible = t > rise[0] && t < down + 1;
      if (!object.visible) return;
      const merge = ease(t, glory - 0.25, glory);
      ticks.forEach((tick, i) => {
        const k = t - rise[i];
        tick.visible = k > 0 && merge < 1;
        if (!tick.visible) return;
        // From its box on the form, which is held up on his left, to its place overhead.
        const from = [0.37, 1.57 - 0.075 * i, 0.36];
        tick.position.fromArray(mix(mix(from, ARC[i], ease(k, 0, 0.3)), CROWN, merge));
        tick.position.y += 0.02 * sin(t * 6 + i);
        tick.scale.setScalar(max(0.01, 0.34 * pop(k)));
        tick.rotation.y = (1 - ease(k, 0, 0.35)) * PI * 2 + merge * PI;
      });
      const since = t - glory;
      const leave = 1 - ease(t, down - 0.25, down + 0.3);
      const light = ease(since, 0, 0.18) * leave;
      const flash = since > 0 ? exp(-since * 5) : 0;
      great.visible = rays.visible = since > 0 && leave > 0.01;
      great.position.fromArray(CROWN);
      great.position.y += 0.25 * ease(since, 0, 0.7) + 0.03 * sin(t * 3);
      great.rotation.y = since * 1.6;
      great.scale.setScalar(max(0.01, 0.7 * pop(since * 0.9) * leave));
      rays.position.copy(great.position);
      rays.rotation.z = since * 0.4;
      rays.scale.setScalar(max(0.01, 1.25 * light * (1 + 0.08 * sin(t * 7))));
      rayGlow.opacity = clamp(0.35 * light + 0.5 * flash);
      beam.visible = core.visible = light > 0.01;
      beam.scale.set(1 + 0.03 * sin(t * 9), 1, 1 + 0.03 * sin(t * 9));
      beam.material.opacity = clamp(0.12 * light + 0.25 * flash);
      core.material.opacity = clamp(0.05 * light + 0.3 * flash);
      rings.forEach((ring, i) => {
        // Two as the light arrives and one as he lands.
        const k = i < 2 ? since - i * 0.16 : t - down;
        ring.visible = k > 0 && k < 1.1;
        ring.position.y = 0.03 + 0.01 * i;
        ring.scale.setScalar(0.3 + (i < 2 ? 2.6 : 1.4) * (1 - exp(-k * 3.2)));
        ring.material.opacity = clamp(1 - k / 1.1) ** 1.5;
      });
      // A burst, then motes that climb the beam for as long as it shines.
      for (let i = 0; i < SPARKS; i++) {
        const [a, b, c] = [12.9898, 78.233, 37.719].map(k => chance(i + 1, k));
        let size = 0;
        if (i < 90) {
          const go = (1 - exp(-max(0, since) * 2.4)) / 2.4;
          const speed = 1.6 + 2.6 * b;
          const way = a * 2 * PI;
          const lift = 1.2 + 4.2 * c;
          spot.position.set(
            cos(way) * speed * go,
            max(0.02, 1.2 + lift * go - 1.5 * max(0, since) ** 2),
            sin(way) * speed * go,
          );
          size = since > 0 ? 0.03 * (0.5 + c) * clamp((1.5 - since) * 1.5) : 0;
        } else {
          const climb = (b + since * (0.3 + 0.3 * c)) % 1;
          const way = a * 2 * PI + t * 1.5;
          spot.position.set(cos(way) * (0.35 + 0.35 * c), climb * 3.4, sin(way) * (0.35 + 0.35 * c));
          size = 0.02 * light * sin(climb * PI) * (0.6 + 0.4 * sin(t * 12 + i));
        }
        spot.rotation.set(t * 4 + i, t * 3, 0);
        spot.scale.setScalar(max(0.0001, size));
        spot.updateMatrix();
        sparks.setMatrixAt(i, spot.matrix);
      }
      sparks.instanceMatrix.needsUpdate = true;
      sparks.visible = since > 0;
    },
  };
}
