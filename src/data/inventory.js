// A slot holds one tool, or a stack of one kind of capsule or part.
export const STACK = 10;
export const CAPSULE = {
  kg: 1,
  // A full tank stops a few grams short of its limit. Count that as whole.
  slack: 0.001,
};
// Packing takes a moment, however much is in the tank. Each rank of Packing speed takes a
// share off that.
export const PACKING = { seconds: 0.8, rank: 0.12, least: 0.15 };
export const PACKS = [
  { slots: 10 },
  { slots: 20, cost: { red: 80 } },
  { slots: 30, cost: { brick: 60 } },
  { slots: 40, cost: { plate: 55, gear: 15 } },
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
  // How far from a building's edge its panel works, and how far live reports reach.
  panelRange: 6,
  reportRange: 45,
};
