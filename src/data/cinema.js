// How much the people in the story move when the storyboard asks for nothing. Metres,
// radians and seconds. A shot says where hands and heads go; these numbers are the life
// on top of that. Reduced motion uses none of it.
export const LIFE = {
  // Everything that moves is pulled along by a spring, so it starts late and settles.
  // [stiffness in turns a second, damping: 1 never overshoots]
  hands: [2.3, 0.62],
  head: [2.6, 0.7],
  body: [1.5, 0.55],
  whip: [2.4, 0.16],
  view: [2.2, 0.6],
  voice: 9, // How fast someone starts and stops moving with their own voice.
  breath: 0.27, // Breaths a second.
  boss: {
    chest: 0.018, // How far the shirt fills, as a share of its depth.
    rise: 0.005,
    shift: 0.011, // From one foot to the other.
    shiftRate: 0.13,
    stride: 0.05, // Leaning into a walk, for each metre a second.
    nod: 0.075,
    turn: 0.07,
    shoulders: 0.035,
    gesture: [0.035, 0.06, 0.055],
    hanging: [0.01, -0.13, 0.17], // A hand at his side comes up to help the sentence.
    mouth: 2.4,
    listen: 0.05,
  },
  // What a hand that is already doing something may still do.
  busy: { hold: 0.16, board: 0.12, point: 0.4, open: 0.7, flat: 0.3, rest: 1 },
  ledger: { bob: 0.006, tilt: 0.045, nod: 0.05, arms: 0.05, listen: 0.07, whip: 2.6 },
  // Your own eyes and hands.
  you: {
    breath: 0.0045,
    sway: 0.0035,
    nod: 0.011,
    hands: 0.007,
    gesture: 0.016,
    lag: 0.022, // Hands trail behind a turning head.
    most: 0.05,
    fidget: 0.09,
    tap: 0.42,
    tapEvery: 3.1,
  },
};
