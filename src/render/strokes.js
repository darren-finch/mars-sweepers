// The work a tool does, as one repeating stroke. First person and third person both read
// it here, so the crew sees the same work that you feel.
import { STROKES, STYLES } from '../data/motion.js';
import { chop } from './hand-tools.js';
import { smooth } from './springs.js';

const { PI, sin } = Math;
const TAU = 2 * PI;

export const styleOf = id => STYLES[id] ?? null;

// `t` is how long the work has gone on. Writes where the tool is in its stroke: `side` and
// `push` from -1 to 1, `lift` off the ground from 0 to 1, `shake` for the motor, and `raise`
// for a tool that is swung.
export function stroke(style, t, out) {
  out.side = out.push = out.lift = out.shake = out.raise = 0;
  const how = STROKES[style];
  if (!how) return out;
  const p = t * how.rate;
  if (style === 'chop') {
    out.raise = chop(t);
    return out;
  }
  if (style === 'broom') {
    // Lean into it with the bristles down, then lift and come back quicker. Every other
    // stroke goes to the other side.
    const part = p % 1;
    const down = part < 0.62;
    const along = down ? smooth(0, 0.62, part) : 1 - smooth(0.62, 1, part);
    out.push = how.push * (2 * along - 1);
    out.lift = down ? 0 : how.lift * sin((PI * (part - 0.62)) / 0.38);
    out.side = how.side * sin(PI * p);
  } else {
    // A flat figure of eight. Scrubbing also wanders, as nobody scrubs one spot.
    const wander = how.drift ? how.drift * sin(t * 1.9) : 0;
    out.side = how.side * sin(TAU * p) * (1 - (how.drift ?? 0) * 0.5) + wander;
    out.push = how.push * sin(2 * TAU * p + 0.6);
    out.lift = how.lift * (0.5 + 0.5 * sin(2 * TAU * p));
  }
  if (how.shake) out.shake = how.shake * (0.6 * sin(t * 83) + 0.4 * sin(t * 131 + 1));
  return out;
}
export const newStroke = () => ({ side: 0, push: 0, lift: 0, shake: 0, raise: 0 });
