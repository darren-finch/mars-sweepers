// Testing worlds: a contract the owner can skip through. See plan 27, section 7.

// Every place a testing world can jump to, in campaign order. `level` is the colony level
// it needs. Going back means starting the world over.
export const PHASES = [
  { key: 'landing', name: 'Landing', level: 0 },
  { key: 'foundry', name: 'Foundry', level: 1 },
  { key: 'quarry', name: 'Quarry', level: 2 },
  { key: 'glassworks', name: 'Glassworks', level: 3 },
  { key: 'frostline', name: 'Frostline', level: 4 },
  { key: 'clean', name: 'Clean Mars', level: 4 },
  { key: 'rocket', name: 'Earth rocket', level: 4 },
  { key: 'senior', name: 'Super Senior Janitor', level: 4 },
];

// How big a backpack and hotbar somebody has by the end of each colony level. These are
// ranks in PACKS and TOOL_BELTS, and match what their prices are made of.
export const BAGS = [
  { pack: 2, belt: 2 },
  { pack: 3, belt: 4 },
  { pack: 3, belt: 5 },
  { pack: 3, belt: 6 },
  { pack: 3, belt: 7 },
];

// What the Testing page can switch off, to feel what each one adds. See skill.js.
export const SKILLS = [
  { key: 'flow', name: 'Flow' },
  { key: 'cave', name: 'Cave-ins' },
];
