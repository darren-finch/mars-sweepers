// Numbers that are pulled along behind a goal, so that every move starts late, swings past
// and settles. The same idea as in life.js, without making anything new for each picture.
const TAU = 2 * Math.PI;
const SHORT = 1 / 120; // Seconds. Small steps keep a stiff spring steady when a frame is late.

export class Spring {
  constructor([turns, damping], at = 0) {
    this.pull = (TAU * turns) ** 2;
    this.drag = 2 * damping * TAU * turns;
    this.at = at;
    this.speed = 0;
  }
  to(goal, dt) {
    const steps = Math.ceil(dt / SHORT);
    const h = dt / steps;
    for (let n = 0; n < steps; n++) {
      this.speed += ((goal - this.at) * this.pull - this.speed * this.drag) * h;
      this.at += this.speed * h;
    }
    return this.at;
  }
  // Be there at once, at rest.
  set(at) {
    this.at = at;
    this.speed = 0;
    return at;
  }
  // A knock, in units a second.
  push(speed) {
    this.speed += speed;
  }
}

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
