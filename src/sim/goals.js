// Tutorial tasks, in order.
import { shared } from '../core/shared.js';

const GOALS = [
  ['Hold the mouse on the ground until a hex is clean', () => shared.G.hexes >= 1, 5],
  ['Go inside the depot and stand by the blue chute to sell', () => shared.G.sold > 0, 5],
  ['Open the shop and buy the hand scrubber', () => shared.G.own[1], 10],
  ['Finish 25 hexes', () => shared.G.hexes >= 25, 40],
  ['Buy the push broom', () => shared.G.own[2], 60],
  ['Place a hopper out in the field (press F)', () => shared.nodes.length > 0, 150],
  ['Uncover something buried in the dust', () => shared.G.finds.some(v => v), 150],
  ['Finish 500 hexes', () => shared.G.hexes >= 500, 400],
  ['Place a kiln, then point a hopper at it to make bricks', () => shared.G.ship[5] > 0, 1500],
  ['Hire a Crumb robot', () => shared.G.bots > 0, 1000],
  ['Buy something with wheels', () => shared.G.cars.length > 0, 3000],
  ['Certify a whole sector', () => shared.certs() >= 1, 3000],
  ['Smelt and ship 1,000 kg of iron ingots', () => shared.G.ship[7] >= 1000, 6000],
  ['Stand on the exact far side of Mars', () => shared.G.anti, 8000],
  [
    'Build an assembler and ship solar panels or concrete',
    () => shared.G.ship[10] + shared.G.ship[11] > 0,
    30000,
  ],
  ['Own four vehicles', () => shared.G.cars.length >= 4, 40000],
  ['Finish half of Mars', () => shared.swept() >= 0.5, 120000],
  ['Finish every hex on the planet', () => shared.G.hexes >= shared.HL, 0],
];

export { GOALS };
