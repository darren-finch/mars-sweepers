// Dresses the contractor in cast.js: which paint goes on which body part, the pattern in
// the cloth, and the extra parts that hang from each joint.
import { Form } from '../form.js';
import { dye, worn, wearing } from '../suits.js';
import { ClothForm } from './cloth.js';
import { CLOTHES } from './clothes.js';
import { polished } from './finish.js';
import { HATS } from './hats.js';
import { Motion, STILL } from './motion.js';
import { MOVING } from './moving.js';
import { textured } from './textures.js';

const PARTS = { ...HATS, ...CLOTHES, ...MOVING };
// How far each joint is above the ground, for colours that run up the whole suit.
const HEIGHT = {
  hips: 0.86,
  thigh: 0.82,
  shin: 0.48,
  torso: 0.95,
  head: 1.39,
  upperArm: 1.26,
  foreArm: 0.99,
};
const ZONE = {
  hips: 'legs',
  thigh: 'legs',
  shin: 'legs',
  torso: 'cloth',
  head: 'helmet',
  upperArm: 'sleeve',
  foreArm: 'sleeve',
};
// A suit nobody has earned yet. Warm greys, because cool ones shine like steel.
const SECRET = {
  suit: 0x8f8a84,
  accent: 0x7a746e,
  band: 0x7a746e,
  collar: 0x6e6863,
  belt: 0x57524e,
  sole: 0x4a4643,
  boot: 0x7f7a74,
  cuff: 0x7a746e,
  stripe: 0x7a746e,
  pack: 0x858079,
  buckle: 0x7a746e,
  visor: 'visor',
  lamp: 'gray',
  alarm: 'gray',
};

function paintsOf(zone) {
  const suit = dye(zone, 'cream');
  return {
    suit,
    accent: dye('trim', 'blue'),
    band: dye('band', 'rust'),
    collar: dye('collar', 'rust'),
    belt: dye('belt', 'gray'),
    sole: dye('sole', 'gray'),
    boot: dye('boots', 'cream'),
    // The same cuff and stripe as the arms seen in first person.
    cuff: dye('cuff', 'blue'),
    stripe: dye('stripe', 'orange'),
    pack: dye('pack', 'cream'),
    buckle: dye('buckle', suit),
    visor: dye('visor', 'visor'),
    lamp: 'headlamp',
    alarm: 'redlamp',
  };
}

// `secret` shows a mystery skin before anybody may know what it is: a grey suit with only
// the one part named in `shows` in colour.
export function dressing({ jets = false, secret = false } = {}) {
  const look = worn();
  const motion = new Motion();
  const shows = secret ? (look.shows ?? { paints: ['accent'] }) : null;
  const extras = (look.extras ?? [])
    .map(extra => (Array.isArray(extra) ? extra : [extra, {}]))
    .filter(([name]) => !shows || shows.extras?.includes(name));
  const kindOf = joint => joint.replace(/[LR]$/, '');
  const inColour = joint => !shows || shows.joints?.includes(joint);

  return {
    paints(joint) {
      const paints = paintsOf(ZONE[kindOf(joint)]);
      if (!inColour(joint)) {
        const kept = shows.paints ?? [];
        for (const name of Object.keys(paints))
          if (!kept.includes(name === 'boot' ? 'boots' : name)) paints[name] = SECRET[name];
      }
      const has = name => look[name] !== false || !!shows;
      return { ...paints, grey: !inColour(joint), jets, chest: has('chest'), crown: has('crown') };
    },
    form(joint, { suit, boot }) {
      if (!look.patterns || !inColour(joint)) return new Form();
      return ClothForm.wearing(joint, look.patterns, [suit, boot], HEIGHT[kindOf(joint)]);
    },
    // The glove asks for its own colour, so a part still in grey is drawn in a grey suit.
    draw(joint, make) {
      if (inColour(joint)) make();
      else wearing({ cloth: SECRET.suit, trim: SECRET.accent }, make);
    },
    // Parts are painted over the cloth, in the same mesh.
    add(form, joint) {
      form.plain?.();
      const s = joint.endsWith('L') ? 1 : -1;
      for (const [name, options] of extras) {
        const part = PARTS[name];
        const draw = part[joint] ?? part[kindOf(joint)];
        draw?.(form, { ...options, look, jets, motion, s });
      }
    },
    finish(figure) {
      if (!secret) polished(figure, look.finish);
      const move = motion.ticker();
      if (!move && !look.texture) return figure;
      motion.settle();
      const paint = look.texture && textured(figure, look.texture, look.finish, inColour);
      // `time` runs the loop. `clock` is for what has weight, and never waits for the server.
      // `act` is the emote being played, as { key, t, out }: what, how far in and how fully.
      const tick = (time, clock = time, act = null) => {
        move?.(time, clock, act);
        paint?.(time);
      };
      tick(STILL);
      // A secret keeps still, so that it gives nothing else away.
      tick.quiet = !paint && !!move?.quiet; // It only moves for an emote.
      if (!secret) figure.tick = tick;
      return figure;
    },
  };
}
