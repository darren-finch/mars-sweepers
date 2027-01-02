// How boots on deep dust are put together. No pack has a recording of sand or dry dirt, and snow
// creaks, which dust never does. So a boot is a soft, low thud, with carpet under it for the
// scuff and everything sharp taken off the top.
//
// A part is [part of the file name, from, how long, loudness, speed, when, lowest Hz, fade in,
// highest Hz]. See build() in import-sound.js.
const SCUFF = [0, 260, 0, 3200];
const boot = (n, { thud = 0.22, scuff = 0.5, speed = 0.8 } = {}) => [
  [`impactSoft_medium_00${n}`, 0, 0.16, thud, speed, 0, 40, 0, 900],
  [`footstep_carpet_00${n}`, 0, 0.3, scuff, speed, ...SCUFF],
  // The dust that settles just after.
  [`footstep_carpet_00${(n + 2) % 5}`, 0.02, 0.28, scuff * 0.35, speed * 0.7, 0.07, 200, 0.05, 1600],
];
const five = take => [0, 1, 2, 3, 4].map(take);

export const DUST = {
  step: five(n => boot(n)),
  // Both boots at once, from a jump.
  land: [0, 1, 2].map(n => [
    [`impactSoft_heavy_00${n}`, 0, 0.35, 0.4, 0.75, 0, 35, 0, 1100],
    ...boot(n, { thud: 0.2, scuff: 0.55, speed: 0.68 }),
    [`footstep_carpet_00${n + 1}`, 0, 0.3, 0.35, 0.72, 0.035, 220, 0, 2600],
  ]),
  // A glove put down in it.
  press: boot(2, { thud: 0.2, scuff: 0.45, speed: 0.85 }),
  // A sole drawn back across it.
  drag: n => [`footstep_carpet_00${n}`, 0, 0.3, 0.45, 0.65, 0, 90, 0.03, 2000],
};
