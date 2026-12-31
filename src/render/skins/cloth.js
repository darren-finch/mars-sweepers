// Patterned cloth. A pattern cuts each facet along straight lines and paints the pieces,
// so stripes stay crisp without a texture.
import * as T from 'three';
import { Form } from '../form.js';

const { abs, floor, max, min, PI, cos, sin } = Math;
const EDGE = 1e-5;

// A steady number from 0 to 1 for each facet, so a suit looks the same on every screen.
function chance(...seeds) {
  let n = 2166136261;
  for (const seed of seeds) n = Math.imul(n ^ (floor(seed * 1000) + 97), 16777619);
  n ^= n >>> 13;
  return ((Math.imul(n, 1274126177) >>> 0) % 10007) / 10007;
}

/* A corner is { at, on }: where it is in the shape's axes, and on the body part. */

const between = (a, b, t) => ({ at: a.at.clone().lerp(b.at, t), on: a.on.clone().lerp(b.on, t) });
const middle = corners =>
  corners.reduce((sum, { on }) => sum.add(on), new T.Vector3()).divideScalar(corners.length);

function halve(corners, measure, line) {
  const low = [],
    high = [];
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % corners.length];
    const [x, y] = [measure(a.on) - line, measure(b.on) - line];
    (x < 0 ? low : high).push(a);
    if (x < 0 === y < 0 || abs(x - y) < 1e-9) return;
    const cut = between(a, b, x / (x - y));
    low.push(cut);
    high.push(cut);
  });
  return [low, high].filter(part => part.length > 2);
}

function slice(pieces, measure, lines) {
  for (const line of lines)
    pieces = pieces.flatMap(piece => {
      const values = piece.map(({ on }) => measure(on));
      const inside = line > min(...values) + EDGE && line < max(...values) - EDGE;
      return inside ? halve(piece, measure, line) : [piece];
    });
  return pieces;
}

// Every line of a repeat that crosses a facet. `steps` are where the lines are in one repeat.
function repeats(corners, measure, period, steps) {
  const values = corners.map(({ on }) => measure(on));
  const lines = [];
  for (let k = floor(min(...values) / period); k * period <= max(...values); k++)
    for (const step of steps) lines.push(k * period + step);
  return lines;
}
const phase = (value, period) => value - floor(value / period) * period;

const KINDS = {
  // Bands of [colour, width] that repeat along a direction.
  stripes({ way, bands, shift = 0 }) {
    const along = new T.Vector3(...way).normalize();
    const measure = p => p.dot(along) + shift;
    let period = 0;
    const steps = bands.map(([, width]) => (period += width) - width);
    return corners =>
      slice([corners], measure, repeats(corners, measure, period, steps)).map(piece => {
        const at = phase(measure(middle(piece)), period);
        return [piece, bands[steps.findLastIndex(step => at >= step)][0]];
      });
  },
  // Two sets of lines, one across the body and one up it. `share` is how thick they are.
  // Colours are for no line, one line and a crossing.
  check({ every, share, colors }) {
    const up = p => p.z;
    return (corners, facing) => {
      const across = abs(facing.y) > abs(facing.x) ? p => p.x + every * (0.5 + share / 2) : p => p.y;
      let pieces = [corners];
      for (const measure of [up, across])
        pieces = slice(pieces, measure, repeats(corners, measure, every, [0, every * share]));
      return pieces.map(piece => {
        const spot = middle(piece);
        const lines = [up, across].filter(measure => phase(measure(spot), every) < every * share);
        return [piece, colors[lines.length]];
      });
    };
  },
  // Every facet its own colour, like chipped stone.
  facets({ colors }) {
    return (corners, _, seed) => [[corners, colors[floor(chance(seed, 3) * colors.length)]]];
  },
  // Colours by height above the ground. `jag` makes the edges ragged.
  rise({ bands, jag = 0 }) {
    const tops = bands.slice(0, -1).map(([, top]) => top);
    return (corners, _, seed) => {
      const shift = (chance(seed, 5) - 0.5) * jag;
      const measure = p => p.z + shift;
      return slice([corners], measure, tops).map(piece => {
        const height = measure(middle(piece));
        return [piece, (bands.find(([, top]) => height < top) ?? bands.at(-1))[0]];
      });
    };
  },
};

// Small six-sided dots that sit on the cloth.
function dots(corners, facing, seed, { color, size, share }) {
  if (chance(seed, 7) > share) return null;
  const centre = corners.reduce((sum, { at }) => sum.add(at), new T.Vector3()).divideScalar(corners.length);
  const side = corners[1].at.clone().sub(corners[0].at).normalize();
  const up = facing.clone().cross(side);
  const spread = corners[0].at.distanceTo(centre) * 0.35;
  centre
    .addScaledVector(side, (chance(seed, 11) - 0.5) * spread)
    .addScaledVector(up, (chance(seed, 13) - 0.5) * spread)
    .addScaledVector(facing, 0.0025);
  const radius = size * (0.7 + 0.6 * chance(seed, 17));
  const points = Array.from({ length: 6 }, (_, i) =>
    centre
      .clone()
      .addScaledVector(side, cos((i * PI) / 3) * radius)
      .addScaledVector(up, sin((i * PI) / 3) * radius),
  );
  return { color, points };
}

const matches = (on, joint) => !on || on.includes(joint) || on.includes(joint.replace(/[LR]$/, ''));

// A Form whose cloth can carry a pattern. `height` is how far the body part is from the
// ground, so that colours can run from one part into the next.
export class ClothForm extends Form {
  constructor({ dress = { painters: [], spots: [], cloth: [], height: 0, count: 0 }, ...form } = {}) {
    super(form);
    this.dress = dress;
  }
  static wearing(joint, patterns, cloth, height) {
    const mine = patterns.filter(({ on }) => matches(on, joint));
    const spots = mine.filter(({ kind }) => kind === 'spots');
    const painters = mine.filter(({ kind }) => kind !== 'spots').map(p => KINDS[p.kind](p));
    return new ClothForm({ dress: { painters, spots, cloth, height, joint, count: 0 } });
  }
  at(where, turn) {
    const { matrix, store, object } = super.at(where, turn);
    return new ClothForm({ matrix, store, object, dress: this.dress });
  }
  // Parts added over the cloth are plain.
  plain() {
    this.dress = { ...this.dress, painters: [], spots: [] };
    return this;
  }

  mesh(color, points, faces, options = {}) {
    const { painters, spots, cloth, height, joint } = this.dress;
    if (!(painters.length || spots.length) || !cloth.includes(color))
      return super.mesh(color, points, faces, options);
    const place = joint.charCodeAt(0) + joint.charCodeAt(joint.length - 1) * 7;
    const corners = points.map(p => {
      const at = p.isVector3 ? p.clone() : new T.Vector3(...p);
      const on = at.clone().applyMatrix4(this.matrix);
      on.z += height;
      return { at, on };
    });
    const { out } = options;
    const made = { points: [], faces: [], from: [], colors: [] };
    const dotted = [];
    faces.forEach((face, i) => {
      const flat = face.map(k => corners[k]);
      const middleAt = flat.reduce((sum, { at }) => sum.add(at), new T.Vector3()).divideScalar(flat.length);
      const facing = flat[1].at.clone().sub(flat[0].at).cross(flat[2].at.clone().sub(flat[0].at)).normalize();
      const inside = typeof out === 'function' ? out(face, i) : out;
      if (inside && facing.dot(middleAt.sub(new T.Vector3(...inside))) < 0) facing.negate();
      const seed = place + this.dress.count++;
      const pieces = painters.length ? painters[0](flat, facing, seed) : [[flat, color]];
      for (const [piece, paint] of pieces) {
        made.faces.push(piece.map((_, k) => made.points.length + k));
        made.points.push(...piece.map(({ at }) => at));
        made.from.push(i);
        made.colors.push(paint);
      }
      if (face.length !== 4) return;
      for (const spot of spots) {
        const dot = dots(flat, facing, seed, spot);
        if (dot) dotted.push({ ...dot, facing });
      }
    });
    super.mesh(color, made.points, made.faces, {
      ...options,
      out: typeof out === 'function' ? (_, i) => out(faces[made.from[i]], made.from[i]) : out,
      pick: (_, i) => made.colors[i],
    });
    for (const { color: paint, points: rim, facing } of dotted)
      super.mesh(paint, rim, [rim.map((_, k) => k)], { out: rim[0].clone().sub(facing) });
    return this;
  }
}
