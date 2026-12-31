// Lifetime counts, and one way to ask how far along anything is. Memos and
// achievements are both lists of these questions, so neither needs its own code.

// `who` is the colony or one contractor. Each keeps its own tally.
import { DEED_QUESTIONS } from './deeds.js';

export function count(who, key, n = 1) {
  who.tally ??= {};
  who.tally[key] = (who.tally[key] || 0) + n;
}
// Regions that were clean on the first day, so nobody is paid for them.
export const yardOf = (world, colony) => colony.yard ?? world.sites[0].regions.length;
export const tallied = (who, key) => who?.tally?.[key] || 0;

const standing = (colony, test) => colony.buildings.reduce((n, b) => n + (!b.planned && test(b) ? 1 : 0), 0);

const QUESTIONS = {
  // Regions someone has actually cleaned. Landfall's own yard came clean.
  finished: ({ world, colony }) => Math.max(0, colony.finished - yardOf(world, colony)),
  share: ({ world, colony }) => (100 * colony.finished) / world.count,
  level: ({ colony }) => colony.level,
  phase: ({ colony }) => 3 * colony.level + colony.project.index,
  has: ({ colony }, player, key) => +colony.advancements.includes(key),
  owns: (state, player, key) => +!!player?.owned.includes(key),
  built: ({ colony }, player, kind) => standing(colony, b => b.kind === kind),
  belts: ({ colony }) => colony.belts.reduce((n, b) => n + (b.planned ? 0 : b.path.length), 0),
  made: ({ colony }, player, item) => colony.production?.items[item]?.total || 0,
  found: ({ colony }, player, site) => +!!colony.basesFound?.includes(site),
  online: ({ colony }, player, site) => standing(colony, b => b.kind === 'hub' && b.site === site),
  robots: ({ colony }, player, kind) =>
    colony.robots.reduce((n, r) => n + (!kind || r.kind === kind ? 1 : 0), 0),
  finds: ({ colony }) => colony.finds.found.length,
  logs: ({ colony }) => colony.logs?.length || 0,
  memos: ({ colony }) => colony.memos?.read.length || 0,
  satellites: ({ colony }) => colony.satellites || 0,
  research: ({ colony }) => Object.values(colony.research).reduce((n, rank) => n + rank, 0),
  vehicles: ({ colony }, player, kind) =>
    colony.vehicles.reduce((n, v) => n + (!kind || v.kind === kind ? 1 : 0), 0),
  launched: ({ colony }) => colony.launched || 0,
  hours: ({ colony }) => colony.time / 3600,
  promoted: ({ colony }) => +!!colony.promoted,
  // Counted as they happen: by the colony, or by one contractor.
  tally: ({ colony }, player, key) => tallied(colony, key),
  mine: (state, player, key) => tallied(player, key),
};
export const isQuestion = kind => Object.hasOwn(QUESTIONS, kind) || Object.hasOwn(DEED_QUESTIONS, kind);

export function measure(state, player, [kind, key]) {
  return (QUESTIONS[kind] ?? DEED_QUESTIONS[kind])(state, player, key);
}
