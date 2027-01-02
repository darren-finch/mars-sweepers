// The camera for the three emotes for playtesters and developers, which are filmed like a
// scene and not only watched from the front. Everything is measured from the contractor: how
// far round and away it stands, how high, and the point it looks at.
import { MERGED } from '../data/emotes.js';
import { ease } from './emote-moves.js';

const { drop: DROP, merge: MERGE } = MERGED;

// Degrees from top to bottom, on a wide screen. It opens up when a wall is in the way, so
// that everything still fits.
export const LENS = { field: 25, widest: 80, shape: 16 / 9 };
// The sun goes down for them, so that their light shows. `fade` is how many seconds it takes.
export const DUSK = {
  fade: 0.35,
  sky: [0.17, 0.055, 0.05], // At the horizon, and overhead.
  zenith: [0.018, 0.012, 0.035],
  sun: [0xffc093, 2],
  from: [-4, 5.5, 4.5], // Where the light comes from: the left of the camera, up, and behind it.
  air: [0xffc4a6, 0.8],
  haze: 0.007,
  shine: 0.6, // Of the reflections.
};

export const SHOTS = {
  closedAsFixed: t => ({
    side: -0.32,
    away: 7.5 + 1.3 * ease(t, 2.5, 3.1) - 1.6 * ease(t, 3.45, 3.72) + 0.5 * ease(t, 4, 5),
    high: 1.7,
    look: [0.66, 1.18 + 0.5 * (ease(t, 2.7, 3.15) - ease(t, 3.46, 3.7)), 0],
  }),
  mergeConflict: t => ({
    side: -0.2 * Math.cos(Math.max(0, t - DROP) * 0.46),
    away: 8.4 - 0.35 * ease(t, DROP - 0.1, DROP + 0.15) - 1.1 * ease(t, MERGE, MERGE + 0.8),
    high: 1.7,
    look: [0, 1.2, 0],
  }),
  outOfBounds: t => ({
    side: -0.3,
    away: 7 + 3.6 * (ease(t, 3.3, 4.2) - ease(t, 5.1, 6.2)),
    high: 1.75,
    look: [0.35, 1.15 + 0.85 * (ease(t, 3.4, 4.2) - ease(t, 4.75, 5.3)), 0],
  }),
};
