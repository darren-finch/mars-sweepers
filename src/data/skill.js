// Sweeping well. Two things anyone can get better at with a brush in hand, and that the
// research lab makes stronger at every colony level. Metres, seconds and radians.

// Flow builds while the brush keeps moving smoothly over fresh dust, and quickest along the
// edge of ground that is already clean. It makes the brush wider and faster. Losing it
// costs nothing but the bonus.
export const FLOW = {
  bonus: 0.1, // Wider and faster by this share at full flow,
  rank: 0.02, // and by this much more for each rank.
  fill: 14, // Seconds to fill it in the open,
  edge: 5, // and along a clean edge.
  slow: 1.2, // Slower than this is standing still,
  brisk: 3, // and this fast is a proper stroke.
  easy: 1.3, // A turn this gentle costs nothing, in radians a second.
  hard: 3.4, // A turn this sharp loses flow,
  easier: 0.1, // but each rank allows a little more of both.
  spill: 2, // Seconds for a turn that is too sharp to lose all of it.
  grace: 1.5, // A pause this short is forgiven. Packing always is.
  fade: 4, // Seconds to lose all of it after that.
  smooth: 0.15, // How long the heading takes to follow the brush.
  look: 6, // Ticks between looks at the ground ahead.
  shown: 0.15, // Flow below this does not show or sound.
  louder: 0.25, // How much louder and higher the brush sounds at full flow,
  higher: 0.22,
  dust: 1.6, // how much more dust it throws up, and how far ahead that rolls.
  roll: 2.2,
};

// Regions finished soon after one another chime higher each time. It is only for show.
export const STREAK = {
  seconds: 25, // The longest gap.
  steps: [0, 2, 4, 7, 9, 12, 14, 16], // Semitones above the first chime.
  spread: 0.12, // How much wider each ring of light grows.
};

// Dust with nothing but clean ground or rock around it caves in, all at once. The loop has
// to go round about a whole region, so a small circle does nothing.
export const CAVE = {
  across: 10.5, // The narrowest a patch may be, in metres. A region is about 12 m across.
  area: 250, // The largest patch that caves in, in square metres,
  rank: 1.09, // and how many times larger each rank makes it.
  every: 15, // Ticks between looks for a patch that has been cut off.
  // Dust thinner than this, out of 255, no longer holds a patch to the rest.
  stands: 96,
  grid: [0.25, 0.5], // The finest and coarsest squares it is looked for on, in metres.
  reach: 1.35, // How long a patch may be, for its size.
  ways: 8, // Directions a patch is measured across.
  // Dust goes straight into capsules for a tool that holds less than this many kilograms.
  packBelow: 100,
  flow: 0.25, // What one adds to flow.
};
