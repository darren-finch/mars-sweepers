// The signed-in player's profile: what they have done in every world, and the skin they
// wear. The server keeps it. This asks for it, and hands in what was done alone.
import { ACCOUNT_ACHIEVEMENTS } from '../data/account.js';
import { COOP } from '../data/coop.js';
import { EMOTES, FREE_EMOTES, WHEEL_SLOTS } from '../data/emotes.js';
import { PLAIN, SKINS } from '../data/skins.js';

const STORE = 'ms-profile';
// Waits between tries while the server can't be reached.
const FIRST_WAIT_S = 5;
const LONGEST_WAIT_S = 300;

const NAMES = new Map(ACCOUNT_ACHIEVEMENTS.map(({ key, name }) => [key, name]));

/* What this computer remembers for each account: the last skin, and reports not yet sent. */

function createMemory() {
  let spare = null; // Stands in for storage when the browser blocks it.
  function all() {
    if (spare) return spare;
    try {
      return JSON.parse(localStorage.getItem(STORE)) ?? {};
    } catch {
      return {};
    }
  }
  return {
    of: id => ({ reports: {}, ...all()[id] }),
    change(id, edit) {
      const book = all();
      book[id] = { reports: {}, ...book[id] };
      edit(book[id]);
      try {
        localStorage.setItem(STORE, JSON.stringify(book));
        spare = null;
      } catch {
        spare = book;
      }
    },
  };
}

// session() is the co-op world being played, or null. onFresh(events) hears about account
// achievements the moment they are earned.
export function createProfileStore({ account, servers, session = () => null, onFresh = () => {} }) {
  const memory = createMemory();
  const listeners = new Set();
  const whoIsIt = () => (account.signedIn && account.id) || null;
  let owner = whoIsIt();
  let view = null,
    problem = '';
  let told = new Set(); // Deeds the player has already heard about.
  let asked = 0, // Requests are numbered, so a slow old answer never replaces a newer one.
    answered = 0;
  let looking = null, // The request for the profile, and the one that hands in reports.
    sending = null;
  let wait = 0,
    timer;

  const changed = () => listeners.forEach(listener => listener());

  // The sign-in can change while a request waits for it. One account's work must never
  // be handed in as another's.
  async function pass(id) {
    const token = await account.token();
    if (whoIsIt() !== id) throw new Error('Sign in first.');
    return { token, near: session()?.code };
  }

  function rest() {
    clearTimeout(timer);
    timer = undefined;
  }
  function trouble(id, error) {
    if (id !== owner) return;
    problem = error.message;
    rest();
    wait = Math.min(LONGEST_WAIT_S, wait * 2 || FIRST_WAIT_S);
    timer = setTimeout(() => {
      timer = undefined;
      sync();
    }, wait * 1000);
    changed();
  }

  // A co-op server and a plain request can both bring word of the same deed.
  function announce(keys) {
    const news = keys.filter(key => NAMES.has(key) && !told.has(key));
    for (const key of news) told.add(key);
    if (news.length)
      onFresh(news.map(key => ({ type: 'achieved', kind: 'account', key, name: NAMES.get(key) })));
    return news;
  }

  // Takes in an answer. fresh lists what that very request turned out to earn. Returns
  // the part of it that is news to the player.
  function receive(id, number, next, fresh = next.fresh ?? []) {
    if (id !== owner) return [];
    if (number > answered) {
      answered = number;
      view = next;
      memory.change(id, mine => {
        mine.skin = view.worn;
        mine.developer = view.developer;
        mine.mayDevelop = view.mayDevelop;
        mine.tester = view.tester;
        mine.wheel = view.wheel;
      });
    }
    problem = '';
    wait = 0;
    changed();
    return announce(fresh);
  }

  function refresh() {
    const id = owner;
    if (!id) return Promise.resolve();
    if (looking?.id === id) return looking.done;
    const job = (looking = { id });
    job.done = (async () => {
      const number = ++asked;
      try {
        receive(id, number, await servers.profile(await pass(id)));
      } catch (error) {
        trouble(id, error);
      } finally {
        if (looking === job) looking = null;
      }
    })();
    return job.done;
  }

  // Hands in every report still waiting. A new one that arrives meanwhile goes too.
  function deliver() {
    const id = owner;
    if (!id) return Promise.resolve([]);
    if (sending?.id === id) return sending.done;
    const job = (sending = { id });
    job.done = (async () => {
      const tried = new Set();
      const news = [];
      let failure;
      while (id === owner) {
        const next = Object.entries(memory.of(id).reports).find(([, r]) => !tried.has(JSON.stringify(r)));
        if (!next) break;
        const [run, record] = next;
        const text = JSON.stringify(record);
        tried.add(text);
        try {
          const number = ++asked;
          const reply = await servers.report(record, await pass(id));
          memory.change(id, ({ reports }) => {
            if (JSON.stringify(reports[run]) === text) delete reports[run];
          });
          news.push(...receive(id, number, reply.view, reply.fresh));
        } catch (error) {
          failure = error;
          // One refused report must not hold up the others.
          if (!error.refused) break;
        }
      }
      if (sending === job) sending = null;
      if (failure) trouble(id, failure);
      return news;
    })();
    return job.done;
  }

  async function sync() {
    await deliver();
    if ((!view || problem) && !timer) await refresh();
  }

  async function change(id, wish) {
    const number = ++asked;
    receive(id, number, await servers.changeProfile(wish, await pass(id)));
  }
  // The player is waiting for this one, so a failure is told to them and not retried.
  async function attempt(job) {
    const id = owner;
    if (!id) throw new Error('Sign in first.');
    try {
      await job(id);
      problem = '';
    } catch (error) {
      if (id === owner) problem = error.message;
      throw error;
    } finally {
      changed();
    }
  }

  account.onChange(() => {
    const now = whoIsIt();
    if (now === owner) return changed();
    owner = now;
    view = null;
    problem = '';
    told = new Set();
    wait = 0;
    rest();
    changed();
    sync();
  });
  // Back on a network: there is no reason to sit out the rest of a long wait.
  globalThis.addEventListener?.('online', () => {
    wait = 0;
    rest();
    sync();
  });
  sync();

  return {
    get signedIn() {
      return !!owner;
    },
    get id() {
      return owner;
    },
    // The name on the account, until the server has said otherwise.
    get name() {
      return owner && (view?.name ?? account.name ?? null);
    },
    get view() {
      return view;
    },
    get problem() {
      return problem;
    },
    // What to wear, even before the server has answered. Null when signed out.
    get skin() {
      return owner && (view?.worn ?? memory.of(owner).skin ?? PLAIN);
    },
    // Whether to show the game as a developer sees it.
    get developer() {
      return !!owner && !!(view ?? memory.of(owner)).developer;
    },
    // Whether this account is a developer's, whichever way it is looking now.
    get mayDevelop() {
      return !!owner && !!(view ?? memory.of(owner)).mayDevelop;
    },
    // A playtester who has earned the tag, the developer skin and testing worlds.
    get tester() {
      return !!owner && !!(view ?? memory.of(owner)).tester;
    },
    // Eight emotes to choose from, even before the server has answered. Somebody who has
    // not signed in has the four that everybody gets.
    get wheel() {
      const keys = (owner && (view?.wheel ?? memory.of(owner).wheel)) || FREE_EMOTES;
      return Array.from({ length: WHEEL_SLOTS }, (_, n) => (EMOTES[keys[n]] ? keys[n] : null));
    },
    arrange: keys =>
      attempt(async id => {
        const world = session();
        if (!world) return change(id, { wheel: keys });
        const number = ++asked;
        await world.send('wheel', { keys });
        if (id !== owner) return;
        answered = number;
        if (view) view = { ...view, wheel: keys };
        memory.change(id, mine => (mine.wheel = keys));
      }),
    refresh,
    wear: key =>
      attempt(async id => {
        const world = session();
        if (!world) return change(id, { skin: key });
        const number = ++asked;
        await world.send('skin', { key });
        if (id !== owner) return;
        answered = number;
        if (view) view = { ...view, worn: key };
        memory.change(id, mine => (mine.skin = key));
      }),
    // Developers can switch to the game every player gets, and back. It changes what is
    // open, so the whole profile is asked for again.
    seeAs: developer =>
      attempt(async id => {
        const world = session();
        if (!world) return change(id, { developerView: developer });
        await world.send('view', { developer });
        // A request that left before the change would bring back the old view.
        await looking?.done;
        await refresh();
      }),
    // The server goes first, because it is the one that may refuse a name.
    rename: wish =>
      attempt(async id => {
        const name = wish.trim().slice(0, COOP.nameLength);
        if (!name) throw new Error('Choose a name first.');
        const world = session();
        if (world) await world.send('rename', { name });
        else await change(id, { name });
        await account.rename(world ? name : (view?.name ?? name));
        if (world) await refresh();
      }),
    // Records are cumulative, so the latest one for a world replaces any still waiting.
    // Returns the account achievements it earned, if it could be handed in now.
    report(record, id = owner) {
      if (!id || !record) return Promise.resolve([]);
      memory.change(id, ({ reports }) => (reports[record.run] = record));
      return id !== owner || timer ? Promise.resolve([]) : deliver();
    },
    // The co-op server says this one has just been earned.
    heard(key) {
      announce([key]);
      return refresh();
    },
    // The skin that a world achievement is about to open for this account, if any.
    opens(key) {
      const locked = view?.skins.find(({ key: skin, earned }) => {
        const { unlock } = SKINS[skin] ?? {};
        return !earned && unlock?.kind === 'world' && unlock.key === key;
      });
      return locked ? SKINS[locked.key].name : '';
    },
    // And the emote.
    unlocksEmote(key) {
      const locked = view?.emotes?.find(
        ({ key: emote, earned }) =>
          !earned && EMOTES[emote]?.unlock.some(([kind, deed]) => kind === 'world' && deed === key),
      );
      return locked ? EMOTES[locked.key].name : '';
    },
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
