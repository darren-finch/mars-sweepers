// The skins that move: lamps that take turns, things that go round, and loose parts such
// as foam, brooms and hair. Lamps share the suit's own paint and only their glow changes.
//
// Loose parts of one body part are drawn as a single mesh, and their corners are moved
// here. A skin can have forty drops of water and still take one draw.
import * as T from 'three';

const { PI, max, sin } = Math;
const UP = new T.Vector3(0, 0, 1);
const turned = new T.Quaternion();
const spot = [0, 0, 0];
const part = value => value - Math.floor(value);

const ramp = (t, from, to) => {
  const k = Math.max(0, Math.min(1, (t - from) / (to - from)));
  return k * k * (3 - 2 * k);
};
// How far a skin joins in with an emote, from 0 to 1: up from `a` to `b`, down from `c` to
// `d`, in seconds. `spans` may hold several. 0 during anything else.
export const joins = (act, key, ...spans) =>
  act?.key !== key
    ? 0
    : act.out * spans.reduce((n, [a, b, c, d]) => n + ramp(act.t, a, b) - ramp(act.t, c, d), 0);

// Every skin repeats after this many seconds.
export const LOOP = 6;
// Seconds into the loop. Pictures, and players who asked for less motion, see this moment.
export const STILL = 1.2;

// How bright lamp `i` of `n` is, from 0 to 1.
const BEATS = {
  // A light that runs along the row and fades behind itself.
  run: (time, i, n) => 0.14 + 0.86 * max(0, 1 - part(time * 0.45 - i / n) * 2.4),
  breathe: time => 0.62 + 0.38 * sin(time * 1.7),
  // Two short blinks and a rest, like a machine that is quietly pleased.
  badge: time => (part(time * 0.4) < 0.12 || (part(time * 0.4) > 0.2 && part(time * 0.4) < 0.32) ? 1 : 0.3),
};

const cornersOf = form => form.store.painted.length / 12;

export class Motion {
  rows = [];
  spins = [];
  sets = new Map(); // The loose parts of each body part, by the store of its form.
  runs = [];
  joiners = [];

  // Draws `n` lamps that take turns, in the same mesh as the body part they are on.
  lamps(f, beat, n, draw) {
    const ends = [cornersOf(f)];
    for (let i = 0; i < n; i++) {
      draw(f, i);
      ends.push(cornersOf(f));
    }
    this.rows.push({ object: f.object, beat: BEATS[beat], ends });
  }
  // A part that turns about its own upright axis, in turns a second.
  spin(f, at, turn, speed) {
    const g = f.joint(at, turn);
    this.spins.push({ object: g.object, speed, start: g.object.quaternion.clone() });
    return g;
  }

  setOf(f) {
    if (!this.sets.has(f.store)) this.sets.set(f.store, { form: f.joint(), parts: [], bends: [] });
    return this.sets.get(f.store);
  }
  // A loose part. Returns an object to move, turn, scale or hide, which is never drawn
  // itself. `turnBy` turns it from where it started. `under` is a part that carries it.
  loose(f, draw, { at = [0, 0, 0], turn = [0, 0, 0], under = null } = {}) {
    const set = this.setOf(f);
    const from = cornersOf(set.form);
    draw(set.form);
    const object = new T.Object3D();
    object.position.set(...at);
    object.rotation.set(...turn, 'ZYX');
    const start = object.quaternion.clone();
    object.rotation.order = 'XYZ';
    object.quaternion.copy(start); // Changing the order spoils the turn.
    object.turnBy = (axis, angle) =>
      object.quaternion.copy(start).multiply(turned.setFromAxisAngle(axis, angle));
    set.parts.push({ object, under, from, to: cornersOf(set.form) });
    return object;
  }
  swarm(f, n, draw) {
    return Array.from({ length: n }, (_, i) => this.loose(f, g => draw(g, i)));
  }
  // Something soft. `shape(p)` returns a function that puts each corner where it belongs:
  // it takes the corner as it was drawn and a place to write the answer.
  bend(f, draw, shape) {
    const set = this.setOf(f);
    const from = cornersOf(set.form);
    draw(set.form);
    set.bends.push({ shape, from, to: cornersOf(set.form) });
  }
  // Called for every picture, with how far through the loop it is, from 0 to 1, and with a
  // clock in seconds for things that don't repeat. The third is the emote being played, if any.
  each(run) {
    this.runs.push(run);
  }

  // Called with the emote being played, and once more with null when it is over. A skin with
  // nothing else that moves costs nothing the rest of the time.
  join(run) {
    this.joiners.push(run);
  }

  // Call once the model is finished. It gives every loose corner its first place.
  settle() {
    for (const set of this.sets.values()) {
      const [mesh] = set.form.object.children;
      // The parts wander, so the outline three.js measured once would be wrong.
      mesh.frustumCulled = false;
      set.position = mesh.geometry.attributes.position;
      set.drawn = set.position.array.slice();
    }
    this.place(0);
  }
  place(p) {
    for (const { position, drawn, parts, bends } of this.sets.values()) {
      const { array } = position;
      for (const { object, under, from, to } of parts) {
        object.updateMatrix();
        if (under) object.matrix.premultiply(under.matrix);
        if (!object.visible || (under && !under.visible)) {
          array.fill(0, from * 3, to * 3);
          continue;
        }
        const m = object.matrix.elements;
        for (let i = from * 3; i < to * 3; i += 3) {
          const [x, y, z] = [drawn[i], drawn[i + 1], drawn[i + 2]];
          array[i] = m[0] * x + m[4] * y + m[8] * z + m[12];
          array[i + 1] = m[1] * x + m[5] * y + m[9] * z + m[13];
          array[i + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
        }
      }
      for (const { shape, from, to } of bends) {
        const put = shape(p);
        for (let i = from * 3; i < to * 3; i += 3) {
          put(drawn[i], drawn[i + 1], drawn[i + 2], spot);
          array[i] = spot[0];
          array[i + 1] = spot[1];
          array[i + 2] = spot[2];
        }
      }
      position.needsUpdate = true;
    }
  }

  // Null when nothing moves, so still skins cost nothing.
  ticker() {
    const quiet = !this.rows.length && !this.spins.length && !this.runs.length;
    if (quiet && !this.sets.size) return null;
    let joined = false;
    const rows = this.rows.map(({ object, beat, ends }) => {
      const mesh = object.children.find(child => child.isMesh && child.material.vertexColors);
      const { glow } = mesh.geometry.attributes;
      return { glow, full: glow.array.slice(), beat, ends };
    });
    const tick = (time, clock, act = null) => {
      if (quiet && !act && !joined) return;
      if (act || joined) for (const run of this.joiners) run(act);
      joined = !!act;
      const p = part(time / LOOP);
      for (const { glow, full, beat, ends } of rows) {
        const n = ends.length - 1;
        for (let i = 0; i < n; i++) {
          const bright = beat(time, i, n);
          for (let k = ends[i] * 3; k < ends[i + 1] * 3; k++) glow.array[k] = full[k] * bright;
        }
        // Only the lamps are sent again, not the whole body part.
        glow.clearUpdateRanges();
        glow.addUpdateRange(ends[0] * 3, (ends[n] - ends[0]) * 3);
        glow.needsUpdate = true;
      }
      for (const { object, speed, start } of this.spins)
        object.quaternion.copy(start).multiply(turned.setFromAxisAngle(UP, time * speed * 2 * PI));
      for (const run of this.runs) run(p, clock, act);
      this.place(p);
    };
    return Object.assign(tick, { quiet });
  }
}
