// Bulk dust is measured in kg. One manufactured part uses one unit of space.
export const PACKS = [
  { capacity: 100 },
  { capacity: 250, cost: { red: 80 } },
  { capacity: 600, cost: { brick: 60 } },
  { capacity: 1500, cost: { plate: 55, gear: 15 } },
  { capacity: 3500, cost: { frame: 30, fiber: 60 } },
  { capacity: 8000, cost: { circuit: 60, glass: 120 } },
];
export const TOOL_BELTS = [
  { slots: 2 },
  { slots: 3, cost: { red: 50 } },
  { slots: 4, cost: { brick: 35 } },
  { slots: 5, cost: { plate: 30 } },
  { slots: 6, cost: { gear: 25, wire: 50 } },
  { slots: 7, cost: { tile: 70, fiber: 35 } },
  { slots: 8, cost: { circuit: 35 } },
  { slots: 9, cost: { core: 10 } },
];
export const HANDLING = {
  hubRange: 4.5,
  fieldRange: 4.5,
  parcelRange: 3,
  dropDistance: 1.5,
  holdSeconds: 0.6,
};
