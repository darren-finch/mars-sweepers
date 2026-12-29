// Balance tables and the few world constants the old game kept in game.js.
import { DATA } from './balance.js';
import { PI } from '../core/util.js';

export const { MAPS, SOIL, ITEMS, COL, MACH, TOOLS, ORDER, CARS, UPS, BOT, MOP, secBonus, soilKg, cost } =
  DATA;
export const DAY = 600,
  HALL = 9,
  WALL = 4,
  DOORS = [0, PI / 2, -PI / 2];
