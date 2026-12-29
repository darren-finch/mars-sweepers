// Fresh game state and the numbers derived from upgrades.
import { floor, max, sqrt } from '../core/util.js';
import { CARS, HALL, ITEMS, MAPS, TOOLS, UPS, WALL, cost } from '../data/index.js';
import { FINDS } from '../data/content.js';
import { shared } from '../core/shared.js';

const fresh = () => ({
  v: 2,
  money: 0,
  swept: 0,
  sold: 0,
  tool: 0,
  own: TOOLS.map((_, i) => (i ? 0 : 1)),
  load: [0, 0, 0, 0, 0],
  ups: Object.fromEntries(Object.keys(UPS).map(k => [k, 0])),
  cars: [],
  nodes: [],
  bots: 0,
  mops: 0,
  ship: ITEMS.map(() => 0),
  finds: FINDS.map(() => 0),
  cert: [],
  hexes: 0,
  bonus: 0,
  goal: 0,
  time: 0,
  sky: 0,
  storm: 420,
  done: 0,
  anti: 0,
});
shared.G = fresh();
shared.M = MAPS.small;
shared.size = 'small';
const lvl = k => shared.G.ups[k],
  mul = k => 1 + UPS[k].x * shared.G.ups[k],
  maxL = k => UPS[k].max + (UPS[k].max > 3 ? shared.M.lv : 0);
shared.certs = () => shared.G.cert.reduce((a, b) => a + (b || 0), 0);
const tot = a => {
    let s = 0;
    for (const x of a) s += x;
    return s;
  },
  cst = c => cost(shared.M, c);
const wide = () => mul('wide'),
  power = () => mul('power') * (1 + 0.4 * (wide() - 1)),
  price = () => mul('pay');
const tankCap = () => max(...TOOLS.map((t, i) => (shared.G.own[i] ? t.cap : 0))) * mul('cap'),
  carCap = c => CARS[c.t].cap * mul('cap'),
  roofY = r => (r < HALL + 0.4 ? WALL + 3.6 * sqrt(max(0, 1 - (r / (HALL + 0.4)) ** 2)) : -1);
const missing = need =>
  need
    ? Object.entries(need)
        .filter(([k, v]) => shared.G.ship[k] < v * shared.M.need)
        .map(
          ([k, v]) =>
            `${(v * shared.M.need).toLocaleString('en-US')} kg ${ITEMS[k].n.toLowerCase()} shipped (${floor(shared.G.ship[k]).toLocaleString('en-US')} so far)`,
        )
    : [];

export { carCap, cst, fresh, lvl, maxL, missing, mul, power, price, roofY, tankCap, tot, wide };
