// Input is in radians per pixel, except keyboard turning (radians per second).
export const CONTROLS = {
  mouse: 0.0023,
  drag: 0.006,
  turn: 1.85,
  zoomStep: 0.09,
  wheelDelay: 120,
  deadZone: 0.12,
};

// A press shorter than this opens a panel. Longer ones deposit.
export const CLICK_PIXELS = 6; // A mouse that moves further than this is dragging the globe.
export const TAP_MS = 320;
// How far away the player can look at a building and still get a line about it.
export const LOOK_METRES = 6.5;

export const DISPLAY = {
  refreshMs: 100,
  noticeMs: 3500,
  miniRadius: 68,
  scanRadius: 30,
  rescanMetres: 2,
  scanBatch: 65536,
};

// Keys the player can change. Escape, the number row and the arrows are fixed.
export const ACTIONS = [
  { id: 'forward', label: 'Walk forward', key: 'KeyW' },
  { id: 'back', label: 'Walk back', key: 'KeyS' },
  { id: 'left', label: 'Step left', key: 'KeyA' },
  { id: 'right', label: 'Step right', key: 'KeyD' },
  { id: 'run', label: 'Run', key: 'ShiftLeft' },
  { id: 'jump', label: 'Jump', key: 'Space' },
  { id: 'sweep', label: 'Sweep (or left click)', key: 'KeyX' },
  { id: 'interact', label: 'Open what you look at, or hold to deposit', key: 'KeyE' },
  { id: 'inventory', label: 'Backpack', key: 'Tab' },
  { id: 'pack', label: 'Pack or drop capsules', key: 'KeyQ' },
  { id: 'pickup', label: 'Pick up', key: 'KeyF' },
  { id: 'build', label: 'Build, with the hammer in hand', key: 'KeyB' },
  { id: 'scan', label: 'Scan for dust', key: 'KeyG' },
  { id: 'night', label: 'Night vision', key: 'KeyN' },
  { id: 'map', label: 'Map', key: 'KeyM' },
  { id: 'pound', label: 'Crouch, or Ground pound in midair', key: 'ControlLeft' },
  { id: 'hover', label: 'Hover, with jump jets', key: 'KeyH' },
  { id: 'grapple', label: 'Grapple line', key: 'KeyR' },
  { id: 'records', label: 'Colony records', key: 'KeyJ' },
  { id: 'camera', label: 'See yourself from behind, then from the front', key: 'KeyC' },
  { id: 'emote', label: 'Emotes: hold to choose, tap to repeat', key: 'KeyT' },
];

// Where the camera stands on foot. The camera key goes round these in order.
export const VIEWS = ['own', 'behind', 'front'];
// Metres from the contractor: `away` along the line of sight, then to the side and up.
// `from` is the height of the place it looks past, and `to` the height in first person.
export const OUTSIDE = {
  behind: { from: 1.62, away: -3.1, side: 0.6, up: 0.3 },
  front: { from: 1.15, away: 2.9, side: 0, up: 0.1 },
  duck: 0.6, // How far it follows them down into a crouch.
  lowest: -0.08, // Looking further down than this does not sink the camera in front.
  // With a wall in front of them, the camera tries further round, in radians.
  // Two people meeting are seen from the side, this many radians round.
  aside: 1.25,
  turns: [0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1],
  room: 1.7, // Metres that make a turn good enough to use.
  clear: 0.25, // Kept free around the camera.
  nearest: 0.75, // Closer than this, the contractor would fill the screen, so is not drawn.
  ease: 7, // How quickly it drifts back out once nothing is in the way.
};

// Defaults that changed when the backpack moved to Tab. A saved key that still
// matches one of these was never chosen by the player.
export const RETIRED_KEYS = { inventory: 'KeyI', build: 'KeyF', scan: 'KeyQ', pound: 'KeyG' };

// These only work while building, so they can share keys with actions on foot.
export const BUILD_KEYS = {
  demolish: 'KeyX',
  move: 'KeyR',
  upgrade: 'KeyT',
  gradeDown: 'Minus',
  gradeUp: 'Equal',
  belt: 'KeyV',
  lower: 'BracketLeft',
  higher: 'BracketRight',
  rotateLeft: 'Comma',
  rotateRight: 'Period',
};

// What the crew may give a name of its own, and how many letters it can have.
export const NAMED = ['receiver', 'launcher', 'hopper', 'dock'];
export const NAME_LENGTH = 24;

// The camera over the launcher network. Heights are in metres.
export const OVERHEAD = {
  start: 90,
  robots: 150, // Where the robot controller begins.
  lowest: 35,
  highest: 900,
  turn: 1.6, // Radians a second, with the keys.
  swing: 0.006, // Radians for each pixel of a drag with the right button.
  fly: 0.45, // Seconds to fly to a building picked from a list.
  tap: 46, // Pixels from a building that still count as clicking it.
  reach: 1500, // The most metres of ground around it whose robots are shown.
  tilt: 0.45, // How far back it stands, as a share of its height.
  pan: 0.8, // Of its height, every second.
  zoom: 0.14, // For each notch of the wheel.
  label: 5, // Metres above the ground where a label points.
};

// A belt snaps to a port from this many metres away on the ground.
export const PORT_SNAP = 1.4;

export const QUALITY = {
  low: { resolution: 60, shadows: 'off', glow: false },
  medium: { resolution: 85, shadows: 'low', glow: false },
  high: { resolution: 100, shadows: 'high', glow: true },
};

const percent = v => `${v}%`;
const holdOrPress = [
  ['hold', 'Hold'],
  ['toggle', 'Press once'],
];
// Everything on the settings pages. The first page is also the first one shown.
export const SETTINGS = [
  {
    page: 'Display',
    fields: [
      // The Windows app starts in full screen and remembers a change. A browser does neither.
      { id: 'fullscreen', label: 'Full screen', value: false, desktop: true, session: true },
      { id: 'fov', label: 'Field of view', value: 72, min: 60, max: 100, step: 2, text: v => `${v}°` },
      { id: 'brightness', label: 'Brightness', value: 100, min: 60, max: 150, step: 5, text: percent },
      { id: 'hints', label: 'Show hints and controls', value: true },
      { id: 'emoteView', label: 'Step out of the helmet to show emotes', value: true },
      { id: 'fps', label: 'Show frame rate', value: false },
    ],
  },
  {
    page: 'Graphics',
    fields: [
      {
        id: 'quality',
        label: 'Quality',
        value: 'high',
        touch: 'medium',
        options: [
          ['low', 'Low'],
          ['medium', 'Medium'],
          ['high', 'High'],
          ['custom', 'Custom'],
        ],
      },
      {
        id: 'resolution',
        label: 'Sharpness',
        value: 100,
        touch: 85,
        min: 50,
        max: 130,
        step: 5,
        text: percent,
      },
      {
        id: 'shadows',
        label: 'Shadows',
        value: 'high',
        touch: 'low',
        options: [
          ['off', 'Off'],
          ['low', 'Soft'],
          ['high', 'Sharp'],
        ],
      },
      { id: 'glow', label: 'Glowing lamps', value: true, touch: false },
      {
        id: 'frameLimit',
        label: 'Frame rate limit',
        value: 'none',
        options: [
          ['30', '30'],
          ['60', '60'],
          ['120', '120'],
          ['none', 'None'],
        ],
      },
    ],
  },
  {
    page: 'Sound',
    fields: [
      { id: 'volume', label: 'Overall volume', value: 80, min: 0, max: 100, step: 5, text: percent },
      {
        id: 'effects',
        label: 'Sweeping, machines and chimes',
        value: 80,
        min: 0,
        max: 100,
        step: 5,
        text: percent,
      },
      { id: 'music', label: 'Music', value: 40, min: 0, max: 100, step: 5, text: percent },
      { id: 'emoteMusic', label: 'Emote music', value: true },
      { id: 'wind', label: 'Wind', value: 60, min: 0, max: 100, step: 5, text: percent },
    ],
  },
  {
    page: 'Controls',
    fields: [
      {
        id: 'lookSpeed',
        label: 'Look speed',
        value: 1,
        min: 0.3,
        max: 2.5,
        step: 0.1,
        text: v => `${v.toFixed(1)}×`,
      },
      { id: 'invert', label: 'Invert up and down', value: false },
      { id: 'invertDriving', label: 'Invert left and right in vehicles', value: false },
      { id: 'sweepMode', label: 'Sweep button', value: 'hold', options: holdOrPress },
      { id: 'runMode', label: 'Run button', value: 'hold', options: holdOrPress },
      { id: 'crouchMode', label: 'Crouch button', value: 'hold', options: holdOrPress },
    ],
  },
];

// Title-screen jokes. One is picked each time the home menu opens.
export const SPLASHES = [
  'Promotions come with a price',
  'Check blueprint sizes next time',
  'One toothbrush. Whole planet',
  'The raise is still in review',
  'Please read the fine print',
  'The planet was not in the posting',
  'Sweep first. Ask questions never',
  'BCI thanks you for your flexibility',
  'Bring a bigger brush',
  'Career growth, literally',
  'Ledger has already filed this',
  'Do not lick the frost caps',
  'Results may vary by biome',
  'The toothbrush is company property',
  'Overtime is a lifestyle',
  'Please enjoy your stay indefinitely',
  'You wanted a promotion',
  'This is the promotion',
  'Your boss is very proud. From Earth',
  'Mind the rocks',
  'Storms happen',
  'Made with recycled red dust',
  'Super Senior Janitor not included',
  'May contain glass dunes',
  'Please do not feed the Crumbs',
  'The hub is not a suggestion',
  'Scan before you panic',
  'The whole planet. Yes, that one',
  'Check the other side of Mars',
  'Dust happens',
  'Promotion pending. Forever',
  'Employee of the sol',
  'Now hiring. You already work here',
  'Terms and conditions are the planet',
  'No refunds on postings',
  'The toothbrush was not a metaphor',
  'Also try the other hemisphere',
  'Keep both gloves on',
  'Some factory assembly required',
  'Please return the planet cleaner',
];

export function pickSplash(last = '', random = Math.random) {
  const choices = SPLASHES.filter(line => line !== last);
  const pool = choices.length ? choices : SPLASHES;
  return pool[Math.floor(random() * pool.length)] ?? SPLASHES[0];
}
