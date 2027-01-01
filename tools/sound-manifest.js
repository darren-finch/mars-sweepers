// The recordings the game uses. Run `npm run import-sound` after changing this.
//
//   from     part of a file name in assets/, or a list of them for several takes
//   start    seconds into the recording, and `length` how much to keep
//   loop     join the end to the start, for sounds that run on
//   low/high cut everything below or above this many Hz
//   rate     play faster and higher (above 1) or slower and lower
//   level    average loudness in dB; louder than -18 is for short hits only
//   peak     hold spikes below this share of full scale
//   built    a sound put together from several recordings. See emote-sounds.js
//   scratch  pushed and dragged like a record
//   group    'start' loads with the first click, the rest when first needed
import { EMOTE_SOUNDS } from './emote-sounds.js';

const takes = (name, count = 5) => Array.from({ length: count }, (_, i) => `${name}_00${i}`);

export const SOUNDS = {
  // Interface.
  press: { from: 'UIClick_UI Button Analog Vintage', level: -22, group: 'start' },
  menuHover: { from: 'Interface Pop High Short', level: -26, group: 'start' },
  menuPress: { from: 'Interface Accept Glassy Snap', level: -21, group: 'start' },
  menuBack: { from: 'Woosh Sweep Slide Infographics Basic', length: 0.45, level: -23, group: 'start' },
  deny: { from: 'Interface Deny Low Fat Dark', level: -21, length: 0.6, group: 'start' },
  region: { from: 'UIMisc_Kalimba 3 Up', level: -20, group: 'start' },
  achieved: { from: 'Interface Plucks Happy', level: -19, group: 'start' },
  assigned: { from: 'Interface Sci-Fi Ping Down', level: -21, group: 'start' },
  typing: { from: 'COMType_Typewriter Space Key', level: -21, group: 'start' },
  popper: { from: 'Cofetti Whoosh Pluck Spill', level: -19 },
  fanfare: { from: 'DSGNStngr_Power Up Bright Positive', level: -20 },
  bag: { from: 'CLOTHFlp_Action Inventory Open', level: -21, group: 'start' },
  cloth: { from: ['ClothMovement24', 'ClothMovement29'], length: 0.7, level: -24, group: 'start' },

  // Building.
  latch: { from: 'MECHLtch_Click Deep Mechanism', level: -19, group: 'start' },
  metal: { from: takes('impactMetal_heavy'), level: -20, group: 'start' },
  plate: { from: takes('impactPlate_medium'), level: -21, group: 'start' },
  ratchet: { from: 'MACHMech_Mechanism Counting Machine', level: -21, group: 'start' },
  collapse: { from: 'Woosh Debris', length: 1.6, level: -19 },
  servo: { from: 'ROBTMvmt_Tower Deploy', level: -19 },
  // Something a Crumb says to itself.
  chirp: { from: 'TOONMisc_Bird Flutes 3', length: 0.8, low: 300, level: -24 },
  box: { from: takes('impactSoft_medium'), level: -21, group: 'start' },

  // Footsteps. Slowed-down snow is the closest thing here to deep dust.
  dustStep: { from: takes('footstep_snow'), rate: 0.86, low: 90, level: -21, group: 'start' },
  iceStep: { from: takes('footstep_snow'), rate: 1.12, low: 220, level: -21 },
  groundStep: { from: takes('footstep_concrete'), rate: 0.94, level: -21, group: 'start' },
  landing: { from: takes('impactSoft_heavy', 3), rate: 0.8, level: -19 },

  // Sweeping. Both brush recordings are quiet but clean, so they can be raised.
  bristles: {
    from: 'Hair Brush, Plastic Bristles',
    start: 0,
    length: 5.4,
    loop: 0.25,
    low: 300,
    level: -23,
    peak: 0.32,
    group: 'start',
  },
  broom: {
    from: 'Broom Sweeping Up Snacks',
    start: 0,
    length: 5.5,
    loop: 0.25,
    low: 140,
    level: -22,
    peak: 0.34,
    group: 'start',
  },
  vacuum: { from: 'Hair Dryer, On, Idle, Off', start: 2.2, length: 6, loop: 0.5, low: 90, level: -23 },
  chips: { from: takes('impactMining'), length: 0.6, level: -21 },
  shards: { from: takes('impactGlass_light'), level: -23 },
  flame: { from: 'FIREBurn_Loop Elements Fire', start: 0.4, length: 8, loop: 0.6, level: -23 },
  crackle: { from: 'ice, crack, ice block snapping', length: 1.4, level: -21 },

  // Abilities.
  slam: { from: 'EffectiveTrailer_Booms_Vol2_075', length: 1.3, level: -17 },
  blast: { from: 'EXPLDsgn_Explosion Small Blast', level: -18 },
  pulse: { from: 'ELECMisc_Impact Electric Tonal', length: 2.2, level: -18 },
  // The air behind a capsule as it leaves a launcher.
  cut: { from: 'Impact Cut Sweep', length: 0.9, low: 120, level: -21 },
  recall: { from: 'magic, energy flow, astonishment', start: 1.4, length: 2.4, level: -20 },

  // Machines. Each kind keeps its own code-made voice with one of these beneath it.
  works: {
    from: 'AMBRoom_Factory Loop Heavy',
    start: 3.8,
    length: 10,
    loop: 1,
    low: 60,
    high: 5200,
    level: -24,
  },
  reactor: {
    from: 'DSGNSynth_Scifi Loop Ship Reactor',
    start: 51,
    length: 8,
    loop: 0.8,
    high: 3800,
    level: -24,
  },
  crane: { from: 'Crane Onboard Ride Squeaks', start: 34, length: 9, loop: 0.8, low: 80, level: -23 },
  fan: {
    from: 'CLIMATE CONTROL SYSTEM, FAN SPEED',
    start: 0.35,
    length: 1.1,
    loop: 0.2,
    low: 80,
    level: -24,
  },

  // Places and weather.
  room: { from: 'Roomtone Space Ship Interior', start: 26, length: 10, loop: 1.2, level: -26 },
  breeze: {
    from: 'WINDInt_Loop Weather Wind Whipping',
    start: 0,
    length: 6.4,
    loop: 1,
    low: 70,
    high: 2600,
    level: -24,
  },
  storm: { from: 'EXT, Eye Of The Storm', start: 68, length: 12, loop: 1.4, low: 45, level: -20 },
  static: {
    from: 'COMStatic_Radio Ham Loop',
    start: 14.8,
    length: 6,
    loop: 0.6,
    low: 400,
    high: 5000,
    level: -26,
  },
  iceDrift: { from: 'ice, movement, ice drift', start: 45, length: 10, loop: 1.2, level: -23 },

  // Vehicles and the drone.
  engine: {
    from: 'BOATMotr_Diesel Engine Boat Idle',
    start: 1.8,
    length: 6,
    loop: 0.5,
    low: 40,
    high: 4200,
    level: -22,
  },
  gravel: { from: 'Tire Skids on Gravel', start: 7.4, length: 6, loop: 0.6, low: 160, level: -24 },
  drone: {
    from: 'Quadcopter, Toy, Flying Sustained',
    start: 12.4,
    length: 6,
    loop: 0.6,
    low: 200,
    level: -26,
  },

  // Emotes.
  emoteScratch: { from: 'DSGNStngr_Power Up Bright Positive', scratch: true, level: -16 },
  ...Object.fromEntries(
    Object.entries(EMOTE_SOUNDS).map(([name, built]) => [
      `emote${name[0].toUpperCase()}${name.slice(1)}`,
      { built },
    ]),
  ),
};
