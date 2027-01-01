// Account profiles, one table row per player, kept beside the accounts themselves.
// Browsers may read their own row and write nothing. Every change comes through here,
// from any of several servers, so each write names the version it was based on.
import { setTimeout as pause } from 'node:timers/promises';
import { emptyProfile, settle } from './progress.js';
import { PROFILES } from '../src/data/coop.js';
import { PLAIN } from '../src/data/skins.js';
import { projectUrl } from '../src/net/address.js';

const QUIET_MS = 60_000;
const DOWN = 'Your profile isn’t answering. Try again in a minute.';
const NOT_HERE = 'This server doesn’t keep profiles yet.';

// `status` lets a browser tell "try again later" from "that is not allowed".
function later(message) {
  return Object.assign(new Error(message), { status: 503 });
}

function roleIn(key) {
  try {
    return JSON.parse(Buffer.from(key.split('.')[1], 'base64url')).role;
  } catch {
    return null;
  }
}
// The secret key opens every account. The publishable one is sent to every browser.
export const isSecretKey = key => key.startsWith('sb_secret_') || roleIn(key) === 'service_role';

// An older secret key is itself a signed pass and goes in both headers. A newer one is
// not, and is refused as a bearer.
export function keyHeaders(key) {
  return { apikey: key, ...(!key.startsWith('sb_') && { Authorization: `Bearer ${key}` }) };
}

/* Where rows live. read and the writes answer with a row, or null if there was none. */

function onlineTable(url, key) {
  const table = `${projectUrl(url)}/rest/v1/profiles`;
  let complainedAt = -Infinity;

  // The reason goes in the log without anything that says who it was about.
  function trouble(reason) {
    if (Date.now() - complainedAt > QUIET_MS) {
      complainedAt = Date.now();
      console.error(`Profiles are not answering: ${reason}`);
    }
    return later(DOWN);
  }

  async function ask(method, query, body, prefer) {
    let response, answer;
    try {
      response = await fetch(`${table}?${new URLSearchParams(query)}`, {
        method,
        headers: {
          ...keyHeaders(key),
          ...(body && { 'Content-Type': 'application/json', Prefer: prefer }),
        },
        body: body && JSON.stringify(body),
        // A redirect would carry the key somewhere else.
        redirect: 'error',
        signal: AbortSignal.timeout(PROFILES.timeoutMs),
      });
      answer = await response.json();
    } catch (error) {
      throw trouble(response ? `status ${response.status}, unreadable` : error.name);
    }
    if (!response.ok || !Array.isArray(answer)) {
      const code = /^\w{1,12}$/.test(answer?.code) ? answer.code : 'no code';
      throw trouble(`status ${response.status}, ${code}`);
    }
    return answer[0] ?? null;
  }

  return {
    read: id => ask('GET', { id: `eq.${id}`, select: '*' }),
    insert: row =>
      ask('POST', { on_conflict: 'id' }, row, 'resolution=ignore-duplicates,return=representation'),
    update: (id, version, row) =>
      ask('PATCH', { id: `eq.${id}`, version: `eq.${version}` }, row, 'return=representation'),
  };
}

// For guests and tests. It forgets everything when the server stops.
function memoryTable(rows) {
  const table = new Map(rows.map(row => [row.id, structuredClone(row)]));
  const copy = row => (row ? structuredClone(row) : null);
  return {
    read: async id => copy(table.get(id)),
    async insert(row) {
      if (table.has(row.id)) return null;
      table.set(row.id, copy(row));
      return copy(row);
    },
    async update(id, version, row) {
      const old = table.get(id);
      if (old?.version !== version) return null;
      table.set(id, { ...old, ...copy(row) });
      return copy(table.get(id));
    },
  };
}

function toProfile(row) {
  const empty = emptyProfile({ id: row.id });
  for (const key of Object.keys(empty)) if (row[key] != null) empty[key] = row[key];
  return empty;
}
// Never is_developer, is_tester or steam_id: those belong to the owner, who sets them by hand.
const written = ({ display_name, worn_skin, stats, earned, worlds }) => ({
  display_name,
  worn_skin: worn_skin || PLAIN,
  stats,
  earned,
  worlds,
});

/* The store */

// rows: profiles to start a guest server with, for tests.
export function createProfiles({ url = '', serviceKey = '', guests = false, rows = [] } = {}) {
  let table = null;
  if (guests) table = memoryTable(rows);
  else if (url && serviceKey) {
    if (isSecretKey(serviceKey)) table = onlineTable(url, serviceKey);
    else console.error('SUPABASE_SERVICE_KEY is not a secret key, so profiles are off.');
  } else console.warn('SUPABASE_SERVICE_KEY is not set, so profiles are off and everyone wears white.');

  // One change at a time for each account, so this server never races itself.
  const lines = new Map();
  function inLine(account, job) {
    const line = lines.get(account) ?? { waiting: 0, last: Promise.resolve() };
    if (line.waiting >= PROFILES.waiting) throw later('Slow down. One thing at a time.');
    line.waiting++;
    lines.set(account, line);
    const next = line.last.then(job);
    line.last = next
      .catch(() => {})
      .then(() => {
        if (!--line.waiting) lines.delete(account);
      });
    return next;
  }

  async function attempt({ account, name }, edit) {
    const row = await table.read(account);
    const profile = row ? toProfile(row) : emptyProfile({ id: account, name });
    const before = JSON.stringify(written(profile));
    const at = Date.now();
    // Settled first as well, so a skin that is already due can be put on.
    const fresh = settle(profile, at);
    edit(profile);
    fresh.push(...settle(profile, at));
    const after = written(profile);
    if (row && JSON.stringify(after) === before) return { profile, fresh };
    const saved = row
      ? await table.update(account, profile.version, {
          ...after,
          version: profile.version + 1,
          updated_at: new Date(at).toISOString(),
        })
      : await table.insert({ id: account, ...after, version: 0 });
    return saved && { profile: toProfile(saved), fresh };
  }

  return {
    get ready() {
      return !!table;
    },
    // Reads the row, lets edit(profile) alter it, awards what is due and writes it back.
    // edit may run more than once, and may throw a sentence to refuse. Leave it out to
    // read a profile, which also opens one for somebody new.
    // Resolves to { profile, fresh }, where fresh lists the achievements just earned.
    async change(who, edit = () => {}) {
      if (!table) throw later(NOT_HERE);
      return inLine(who.account, async () => {
        for (let n = 0; n < PROFILES.tries; n++) {
          if (n) await pause(PROFILES.retryMs * n * (0.5 + Math.random()));
          const done = await attempt(who, edit);
          if (done) return done;
        }
        throw later(DOWN);
      });
    },
    busy: account => lines.has(account),
    // Resolves when nothing is waiting to be written.
    idle: () => Promise.all([...lines.values()].map(line => line.last)),
  };
}
