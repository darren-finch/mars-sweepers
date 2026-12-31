// The locker: skins that belong to an account and are worn in every world.
// `unlock` names what opens one: an account achievement, or a world achievement that has
// been earned on any signed-in world. Keys are saved on the account. Never change one.
const skin = (name, kind, key, more = {}) => ({ name, unlock: { kind, key }, ...more });
const account = (name, key, more) => skin(name, 'account', key, more);
const world = (name, key, more) => skin(name, 'world', key, more);

export const PLAIN = 'companyWhite';
export const DEVELOPER = 'developer';

export const SKINS = {
  companyWhite: account('Company white', 'clockedIn'),
  firstBroom: account('First broom', 'lifetimeKilo'),
  lapRust: world('Lap rust', 'lap'),
  hazardHopper: world('Hazard hopper', 'boom'),
  frostbite: world('Frostbite', 'noFrost'),
  foundryApron: account('Foundry apron', 'foundryAccount'),
  quarryGrit: world('Quarry grit', 'quarry'),
  basaltScholar: world('Basalt scholar', 'professor'),
  lostSock: account('Lost sock', 'lostClerk'),
  rideHomeGold: world('Ride-home gold', 'founding', { animated: true }),
  crumbCrew: account('Crumb crew', 'crumbHundred'),
  nightShift: world('Night shift', 'nightShift'),
  glasshouse: world('Glasshouse', 'glassworks'),
  toothbrushHero: account('Toothbrush hero', 'frostBrush', { mystery: true }),
  stormSlicker: account('Storm slicker', 'fiveWeathers', { mystery: true }),
  poleParka: world('Pole parka', 'poles'),
  mothersHelper: world('Mother’s helper', 'mother'),
  haloRing: account('Halo ring', 'skyShift', { mystery: true }),
  firehoseCoat: account('Firehose coat', 'stormHose', { mystery: true, animated: true }),
  diaryClerk: account('Diary clerk', 'fullStoryAccount'),
  smallWarden: account('Small warden', 'spotlessSmall'),
  mediumWarden: account('Medium warden', 'spotlessMedium'),
  largeLegend: account('Large legend', 'spotlessLarge', { animated: true }),
  beltPlanet: account('Belt planet', 'lateBelt', { mystery: true, animated: true }),
  superSenior: account('Super Senior', 'threePostings', { animated: true }),
  // Only for accounts the owner has marked as developers. Not one of the 25.
  developer: { name: 'Playtest hi-vis', unlock: { kind: 'developer' }, animated: true },
};
