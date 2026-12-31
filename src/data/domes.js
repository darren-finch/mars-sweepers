// The roofs people can walk on, as rings of metres from the middle and metres up. The
// picture is built from these rings and so is the ground underfoot. `turn` is where the
// first corner stands, in radians from the door. `glass` is the skylight on top.
import { BASE } from './colonies.js';
import { HALL, WALL } from './scenery.js';

const { hall, height } = BASE;
export const DOMES = {
  landfall: {
    sides: 24,
    turn: 0,
    rings: [
      [HALL + 0.42, WALL + 0.02],
      [HALL * 0.95, WALL + 0.92],
      [HALL * 0.78, WALL + 1.9],
      [HALL * 0.56, WALL + 2.7],
      [3.3, WALL + 3.16],
    ],
    glass: [
      [3.2, WALL + 3.17],
      [0.6, WALL + 3.63],
    ],
  },
  base: {
    sides: 12,
    turn: Math.PI / 12,
    rings: [
      [hall + 0.4, height + 0.18],
      [hall * 0.86, height + 1.0],
      [hall * 0.6, height + 1.75],
      [2.1, height + 2.15],
    ],
    glass: [
      [2.1, height + 2.15],
      [0.5, height + 2.55],
    ],
  },
};
