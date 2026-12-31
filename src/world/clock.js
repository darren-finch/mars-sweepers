// What time it is where someone stands, from 0 to 24. Noon is when the sun is highest.
import { LANDING } from '../data/landing.js';

export function hourAt({ time, skyOffset = 0 }, p) {
  const turn = LANDING.initialSunAngle / (2 * Math.PI) + (time + skyOffset) / LANDING.sol;
  const place = Math.atan2(p[0], p[2]) / (2 * Math.PI);
  return ((((turn - place + 0.5) % 1) + 1) % 1) * 24;
}
