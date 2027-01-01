// Every world a player has, wherever it lives: on this computer, or on a co-op server
// because it is open to a crew. There is only ever one that can be played. When a world is
// opened, the copy on this computer stays behind as a spare and is not shown by itself.
import {
  bringHome,
  deleteWorld,
  listWorlds,
  packedWorld,
  reclaimWorld,
  sendAway,
  startOpening,
} from '../save/save.js';

// `cards` is what the servers know. `whole` says every server answered, and `account` who
// asked. Both decide whether a world that is missing there is really gone.
export function mergeWorlds(locals, cards = [], { whole = false, account = null } = {}) {
  const spares = new Map(locals.filter(world => world.shared).map(world => [world.shared.code, world]));
  const known = new Set(cards.map(card => card.code));
  const here = locals
    .filter(({ shared }) => !shared || !known.has(shared.code))
    .map(({ shared, ...world }) => {
      if (!shared) return { ...world, mine: true };
      // Nobody can be playing it any more, so the spare takes over.
      if (whole && account === shared.account) return { ...world, mine: true, reclaim: true };
      return { ...world, code: shared.code, away: true };
    });
  const there = cards.map(card => ({ ...card, id: spares.get(card.code)?.id ?? `code-${card.code}` }));
  return [...here, ...there];
}

export function createShelf({ account = null, servers = null } = {}) {
  return {
    // The worlds on this computer come at once. The rest follow when the servers answer.
    here: async () => mergeWorlds(await listWorlds()),
    async all() {
      const locals = await listWorlds();
      if (!account?.signedIn) return mergeWorlds(locals);
      const { id } = account;
      const { worlds, whole } = await servers.list();
      return mergeWorlds(await listWorlds(), worlds, { whole, account: id });
    },
    // Puts the newest save of a world on a server. Returns its invite code.
    async open(id) {
      if (!servers) throw new Error('Co-op can’t be reached. Check your connection, then try again.');
      const origin = await startOpening(id);
      const { code } = await servers.open(await packedWorld(id, { origin }));
      await sendAway(id, { code, account: account.id });
      return code;
    },
    // Takes a world home. It is safe on this computer before the server lets go of it.
    async close({ code, id }) {
      const home = await bringHome(id, code, await servers.fetch(code), account.id);
      await servers.remove(code);
      await reclaimWorld(home);
      return home;
    },
    async remove(world) {
      if (world.code) await servers.remove(world.code);
      await deleteWorld(world.id);
    },
    reclaim: reclaimWorld,
  };
}
