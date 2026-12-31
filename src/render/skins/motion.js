// The skins that move: lamps that take turns, and things that go round. Lamps share the
// suit's own paint and only their glow changes, so nothing here needs a new material.
import * as T from 'three';

const { PI, max, sin } = Math;
const UP = new T.Vector3(0, 0, 1);
const turned = new T.Quaternion();
const part = value => value - Math.floor(value);

// How bright lamp `i` of `n` is, from 0 to 1.
const BEATS = {
  // A light that runs along the row and fades behind itself.
  run: (time, i, n) => 0.14 + 0.86 * max(0, 1 - part(time * 0.45 - i / n) * 2.4),
  breathe: time => 0.62 + 0.38 * sin(time * 1.7),
  // Two short blinks and a rest, like a machine that is quietly pleased.
  badge: time => (part(time * 0.4) < 0.12 || (part(time * 0.4) > 0.2 && part(time * 0.4) < 0.32) ? 1 : 0.3),
};

export class Motion {
  rows = [];
  spins = [];

  // Draws `n` lamps as one mesh. `f` must be the axes of a whole body part.
  lamps(f, beat, n, draw) {
    const g = f.joint();
    const ends = [0];
    for (let i = 0; i < n; i++) {
      draw(g, i);
      ends.push(g.store.painted.length / 12);
    }
    this.rows.push({ object: g.object, beat: BEATS[beat], ends });
  }
  // A part that turns about its own upright axis, in turns a second.
  spin(f, at, turn, speed) {
    const g = f.joint(at, turn);
    this.spins.push({ object: g.object, speed, start: g.object.quaternion.clone() });
    return g;
  }

  // Null when nothing moves, so still skins cost nothing.
  ticker() {
    if (!this.rows.length && !this.spins.length) return null;
    const rows = this.rows.map(({ object, beat, ends }) => {
      const { glow } = object.children[0].geometry.attributes;
      return { glow, full: glow.array.slice(), beat, ends };
    });
    return time => {
      for (const { glow, full, beat, ends } of rows) {
        const n = ends.length - 1;
        for (let i = 0; i < n; i++) {
          const bright = beat(time, i, n);
          for (let k = ends[i] * 3; k < ends[i + 1] * 3; k++) glow.array[k] = full[k] * bright;
        }
        glow.needsUpdate = true;
      }
      for (const { object, speed, start } of this.spins)
        object.quaternion.copy(start).multiply(turned.setFromAxisAngle(UP, time * speed * 2 * PI));
    };
  }
}
