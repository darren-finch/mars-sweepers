// The co-op server. npm run server starts one on this computer.
// Settings come from the environment, or from .env in the project folder.
import { randomUUID } from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { WebSocketServer } from 'ws';
import {
  cleanRecord,
  developing,
  emotesOf,
  mayWear,
  mergeRecord,
  profileView,
  setDeveloperView,
  testing,
  setWheel,
  wornBy,
} from './progress.js';
import { ACCOUNT, ACCOUNT_ACHIEVEMENTS } from '../src/data/account.js';
import { COOP, PROFILES } from '../src/data/coop.js';
import { LANDING } from '../src/data/landing.js';
import { PLANETS } from '../src/data/planet.js';
import { SKINS } from '../src/data/skins.js';
import { PROTOCOL } from '../src/net/protocol.js';
import { careerReport } from '../src/sim/career.js';
import { begin } from '../src/sim/commands.js';
import { generate } from '../src/world/generate.js';
import { cleanName, createAccounts } from './accounts.js';
import { packForHome, unpackArrival } from './arrivals.js';
import { createProfiles } from './profiles.js';
import { beatMs, Room } from './room.js';
import { openStore } from './worlds.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HELLO_MS = 10_000;
const PING_MS = 15_000;
const EMPTY_MS = 60_000;
const deedOf = new Map(ACCOUNT_ACHIEVEMENTS.map(row => [row.key, row]));

// Changes a player may make to their own profile, by name.
const wearing = key => profile => {
  if (typeof key !== 'string' || !Object.hasOwn(SKINS, key)) throw new Error('Choose a skin on the list.');
  if (!mayWear(profile, key)) throw new Error('That skin is still locked.');
  profile.worn_skin = key;
};
function renaming(text) {
  const name = typeof text === 'string' && cleanName(text);
  if (!name) throw new Error('Choose a name first.');
  return profile => {
    if (profile.display_name === name) return;
    // The first name is not a change of name.
    if (profile.display_name) profile.stats.renamed = 1;
    profile.display_name = name;
  };
}

const arranging = keys => profile => setWheel(profile, keys);
const viewing = on => profile => setDeveloperView(profile, on === true);
// What a player asked for: a skin, a wheel of emotes, a developer's or a player's view, or a name.
function editFor(asked) {
  if ('developerView' in asked) return viewing(asked.developerView);
  if ('skin' in asked) return wearing(asked.skin);
  return 'wheel' in asked ? arranging(asked.wheel) : renaming(asked.name);
}

export async function startCoop({
  port = 8101,
  host,
  serverId = '1',
  dir = path.join(ROOT, 'data', 'worlds'),
  backupUrl,
  supabaseUrl,
  supabaseKey,
  serviceKey,
  guests = false,
  // The code of a guest's world to give to the first real account that asks for anything.
  adopt = '',
  // Tests can bring their own, and hurry the progress reports along.
  profiles = createProfiles({ url: supabaseUrl, serviceKey, guests }),
  reportEvery = ACCOUNT.roomReportEvery,
} = {}) {
  const identify = createAccounts({ url: supabaseUrl, key: supabaseKey, guests });
  const store = await openStore({ dir, serverId, backupUrl });
  const rooms = new Map(); // Code to a promise of { room, info, lastSave, emptySince }.
  let tickMs = 0;
  let closing = false;

  const running = () => [...rooms.values()].map(entry => entry.live).filter(Boolean);

  /* Profiles. Play never waits for one, and never stops because one is missing. */

  // Applies a change, then shows it in whichever world here has that contractor.
  async function change(who, edit) {
    const { profile, fresh } = await profiles.change(who, edit);
    const look = lookOf(profile, who);
    identify.rename(who.account, look.name);
    for (const { room } of running()) {
      room.dress(who.account, look);
      room.congratulate(
        who.account,
        fresh.map(key => deedOf.get(key)),
      );
    }
    return { profile, fresh };
  }
  const lookOf = (profile, who) => ({
    name: profile.display_name || who.name,
    skin: wornBy(profile),
    developer: developing(profile),
    tester: testing(profile),
    emotes: emotesOf(profile),
  });

  // A contractor asking from inside a world.
  async function desk({ account, name }, type, args) {
    const wish = {
      skin: { skin: args.key },
      wheel: { wheel: args.keys },
      rename: { name: args.name },
      view: { developerView: args.developer },
    };
    await change({ account, name }, editFor(wish[type]));
  }

  // Tells one account what its contractor has done in this world so far. The numbers are
  // totals, so a report that gets lost is made good by the next one.
  function report(room, { account, name }) {
    let record;
    try {
      record = careerReport(room.state, account);
    } catch (error) {
      console.error(`${room.code}: a progress report failed`, error);
    }
    if (!record || !profiles.ready) return;
    const company = room.company(account);
    // The store has already written down why it is not answering.
    change({ account, name }, profile => mergeRecord(profile, record, company)).catch(quietly);
  }
  function quietly(error) {
    if (error.constructor !== Error) console.error(error);
  }

  function reportAll(live, patient = true) {
    live.nextReport = Date.now() + reportEvery * 1000;
    // One that is still on its way will do for now, unless this is the last chance.
    for (const { player } of live.room.clients.values())
      if (!patient || !profiles.busy(player.account)) report(live.room, player);
  }
  const reportSoon = live =>
    (live.nextReport = Math.min(live.nextReport, Date.now() + PROFILES.soonSeconds * 1000));

  function open(code) {
    if (rooms.has(code)) return rooms.get(code).ready;
    if (rooms.size >= COOP.openWorlds) throw new Error('This server is busy. Try again in a few minutes.');
    const entry = { live: null };
    entry.ready = (async () => {
      const saved = await store.load(code);
      if (!saved) throw new Error('No world has that invite code.');
      const { info, state: record } = saved;
      // Nobody is at the wheel after a restart.
      for (const vehicle of record.colony.vehicles ?? []) vehicle.driver = null;
      for (const player of record.players) player.vehicle = null;
      const absent = record.players;
      const state = begin(record.world, { ...record, players: [] });
      const room = new Room(code, state, {
        absent,
        name: info.name,
        owner: info.owner,
        bans: info.bans ?? [],
        place: info.origin && code,
        desk,
        // Stopping has already sent everyone's last report.
        left: player => closing || report(room, player),
      });
      entry.live = {
        info,
        room,
        lastSave: Date.now(),
        emptySince: Date.now(),
        nextReport: Date.now() + reportEvery * 1000,
      };
      return entry.live;
    })();
    rooms.set(code, entry);
    entry.ready.catch(() => rooms.delete(code));
    return entry.ready;
  }

  function save(live) {
    const { room, info } = live;
    live.lastSave = Date.now();
    reportAll(live, !closing);
    info.members = room.everyone.map(({ account, name }) => ({ account, name }));
    info.bans = room.bans;
    info.finished = room.state.colony.finished / room.state.world.count;
    return store.save(info, room.save());
  }

  function checkSpace(who, spare = 0) {
    if (store.owned(who.account).length - spare >= COOP.worldsPerAccount)
      throw new Error(
        `You already have ${COOP.worldsPerAccount} worlds open for co-op here. Close or delete one first.`,
      );
  }

  // A world that was played alone moves here, with everything in it.
  async function receive(who, req) {
    checkSpace(who, 1);
    const { state, players, name, origin } = await unpackArrival(await bytes(req, COOP.saveBytes), who);
    // The same world again: the page never heard that it had arrived the first time.
    const before = origin && store.owned(who.account).find(info => info.origin === origin);
    checkSpace(who, before ? 1 : 0);
    if (before) await close(before.code);
    const code = before?.code ?? store.newCode();
    const { world, colony } = state;
    const info = {
      code,
      name: name.trim().slice(0, COOP.worldNameLength) || `${who.name}’s world`,
      size: world.size,
      creative: !!colony.creative,
      owner: who.account,
      origin: origin ?? randomUUID(),
      members: players.map(player => ({ account: player.account, name: player.name })),
      finished: colony.finished / world.count,
      created: Date.now(),
    };
    Object.assign(state, { worldId: code, worldName: info.name });
    await store.save(info, new Room(code, state, { absent: players }).save());
    return info;
  }

  // Stops running a world that nobody is in, so its file can be read, replaced or removed.
  async function close(code) {
    const live = await rooms.get(code)?.ready.catch(() => null);
    if (live?.room.size) throw new Error('Someone is still working there.');
    rooms.delete(code);
    return live;
  }

  // A world from a server that took guests belongs to nobody with a real account. Whoever
  // runs this server can name one, and the first to sign in becomes the guest who owned it.
  let adopting;
  async function handOver(who, code) {
    const guest = store.info(code)?.owner;
    if (!guest?.startsWith('guest:')) return;
    await close(code);
    const { info, state } = await store.load(code);
    const mine = row => (row.account === guest ? { ...row, account: who.account, name: who.name } : row);
    const players = state.players.map(mine);
    const handed = { ...info, owner: who.account, members: info.members.map(mine) };
    const room = new Room(code, begin(state.world, { ...state, players: [] }), { absent: players });
    await store.save(handed, room.save());
    console.log(`${info.name} now belongs to ${who.name}.`);
  }

  // The owner takes a world home. It is only deleted here once their page has it safe.
  async function handBack(who, code) {
    ownedBy(who, code, 'Only the person who opened a world can take it home.');
    const live = await close(code);
    if (live) await save(live);
    return packForHome(await store.load(code));
  }

  function ownedBy(who, code, refusal) {
    const info = store.info(code);
    if (!info) throw new Error('No world has that invite code.');
    if (info.owner !== who.account) throw new Error(refusal);
  }

  async function create(who, { name, size, creative }) {
    if (!PLANETS[size]) throw new Error('Choose a planet size.');
    checkSpace(who);
    const code = store.newCode();
    const info = {
      code,
      name:
        String(name ?? '')
          .trim()
          .slice(0, COOP.worldNameLength) || `${who.name}’s world`,
      size,
      creative: !!creative,
      owner: who.account,
      members: [{ account: who.account, name: who.name }],
      finished: 0,
      created: Date.now(),
    };
    const seed = Math.floor(Math.random() * 2 ** 32) >>> 0;
    const state = begin(generate(size, seed), null, {
      worldId: code,
      name: info.name,
      creative: info.creative,
      run: randomUUID(),
      players: [],
    });
    await store.save(info, new Room(code, state, { name: info.name, owner: info.owner }).save());
    return info;
  }

  async function remove(who, code) {
    ownedBy(who, code, 'Only the person who made a world can delete it.');
    await close(code);
    await store.remove(code);
  }

  const card = ({ code, name, size, creative, finished, members, owner, updated }, who) => ({
    code,
    name,
    size,
    creative,
    finished,
    crew: members.map(m => m.name),
    online: rooms.get(code)?.live?.room.size ?? 0,
    mine: owner === who.account,
    updated,
  });

  async function bytes(req, longest) {
    const parts = [];
    let size = 0;
    for await (const part of req) {
      size += part.length;
      if (size > longest) throw new Error('This world is too large to open for co-op.');
      parts.push(part);
    }
    return new Uint8Array(Buffer.concat(parts));
  }

  async function body(req, longest = 4096) {
    let text = '';
    for await (const chunk of req) {
      text += chunk;
      if (text.length > longest) throw new Error('That message is too long.');
    }
    let value;
    try {
      value = JSON.parse(text || '{}');
    } catch {
      // Said below.
    }
    if (!value || typeof value !== 'object') throw new Error('That message makes no sense.');
    return value;
  }

  // Everything a page may ask about its own profile. Only the account in the sign-in
  // counts, so there is no way to name anybody else's.
  async function profileAnswer(req, pathname) {
    const isReport = pathname === '/profile/report';
    if (req.method !== 'POST' && (isReport || req.method !== 'GET')) return null;
    const who = await identify(req.headers.authorization?.replace(/^Bearer /, ''));
    if (req.method === 'GET') return viewOf(await change(who));
    const asked = await body(req, PROFILES.reportLength);
    if (isReport) {
      const record = cleanRecord(asked.record);
      if (!record) throw new Error('That report makes no sense.');
      const { profile, fresh } = await change(who, profile => mergeRecord(profile, record));
      return { view: profileView(profile), fresh };
    }
    return viewOf(await change(who, editFor(asked)));
  }
  // The view, and anything this very request turned out to earn.
  const viewOf = ({ profile, fresh }) => ({ ...profileView(profile), fresh });

  async function answer(req) {
    const { pathname } = new URL(req.url, 'http://x');
    if (pathname === '/health') {
      const live = running();
      return {
        ok: !closing,
        id: serverId,
        players: live.reduce((n, { room }) => n + room.size, 0),
        worlds: live.length,
        tickMs: +tickMs.toFixed(2),
        memoryMb: Math.round(process.memoryUsage().rss / 1e6),
      };
    }
    if (pathname === '/profile' || pathname === '/profile/report') return profileAnswer(req, pathname);
    const match = pathname.match(/^\/worlds(?:\/([0-9A-Z]+)(\/save)?)?$/);
    if (!match && pathname !== '/worlds/open') return null;
    const who = await identify(req.headers.authorization?.replace(/^Bearer /, ''));
    if (adopt) await (adopting ??= handOver(who, adopt.toUpperCase()));
    if (!match) return req.method === 'POST' ? card(await receive(who, req), who) : null;
    if (match[2]) return req.method === 'GET' ? handBack(who, match[1]) : null;
    if (req.method === 'GET') return store.list(who.account).map(info => card(info, who));
    if (req.method === 'POST') return card(await create(who, await body(req)), who);
    if (req.method === 'DELETE' && match[1]) return (await remove(who, match[1])) ?? {};
    return null;
  }

  const server = http.createServer(async (req, res) => {
    // Every request carries its own sign-in, never a cookie, so any page may ask.
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'authorization, content-type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE');
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'OPTIONS') return res.writeHead(204).end();
    try {
      const result = await answer(req);
      if (result instanceof Uint8Array)
        return res.writeHead(200, { 'Content-Type': 'application/octet-stream' }).end(result);
      res.writeHead(result ? 200 : 404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result ?? { error: 'Not found' }));
    } catch (error) {
      if (error.constructor !== Error) console.error(error);
      res.writeHead(error.status ?? 400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: error.message }));
    }
  });

  const sockets = new WebSocketServer({
    server,
    maxPayload: 256 * 1024,
    perMessageDeflate: { threshold: 512, zlibDeflateOptions: { level: 3 } },
  });
  sockets.on('connection', socket => {
    let client, room;
    let alive = true;
    const hangUp = (reason, outdated) => {
      if (socket.readyState === socket.OPEN) socket.send(JSON.stringify({ t: 'bye', reason, outdated }));
      socket.close();
    };
    const patience = setTimeout(() => hangUp('The server did not hear from you.'), HELLO_MS);
    const pulse = setInterval(() => {
      if (!alive) return socket.terminate();
      alive = false;
      socket.ping();
    }, PING_MS);
    socket.on('pong', () => (alive = true));
    socket.on('error', () => socket.terminate());

    async function hello({ protocol, token, code }) {
      clearTimeout(patience);
      // No goodbye message, so the browser tries again once the server is back.
      if (closing) return socket.close(1012);
      if (protocol !== PROTOCOL) return hangUp('The game has been updated. Reload the page.', true);
      const who = await identify(token);
      const asked = profiles.ready ? profiles.change(who).catch(quietly) : null;
      const live = await open(String(code).toUpperCase());
      const known = await Promise.race([asked, pause(PROFILES.joinWaitMs, null, { ref: false })]);
      if (closing) return socket.close(1012);
      if (socket.readyState !== socket.OPEN) return;
      room = live.room;
      live.emptySince = null;
      client = await room.join(known ? { ...who, ...lookOf(known.profile, who) } : who, {
        // A browser that cannot keep up is dropped, not buffered without limit.
        send(bytes) {
          if (socket.bufferedAmount > 16e6) return socket.terminate();
          if (socket.readyState === socket.OPEN) socket.send(bytes);
        },
        close: hangUp,
      });
      if (socket.readyState !== socket.OPEN) return room.leave(client);
      reportSoon(live);
      // Too slow to wait for, but not too late to put on.
      const { profile, fresh } = (await asked) ?? {};
      if (!profile) return;
      if (!known) room.dress(who.account, lookOf(profile, who));
      room.congratulate(
        who.account,
        fresh.map(key => deedOf.get(key)),
      );
    }

    let greeted = false;
    socket.on('message', async data => {
      alive = true;
      let message;
      try {
        message = JSON.parse(data.toString());
        if (greeted) {
          if (client) room.receive(client, message);
          return;
        }
        greeted = true;
        if (message.t !== 'hello') throw new Error('Say hello first.');
        await hello(message);
      } catch (error) {
        if (error.constructor !== Error) console.error(error);
        hangUp(error.message);
      }
    });
    socket.on('close', () => {
      clearTimeout(patience);
      clearInterval(pulse);
      if (client) room.leave(client);
    });
  });

  // One clock for every world here. Real time decides how many ticks are due.
  let last = performance.now();
  let owed = 0;
  const clock = setInterval(() => {
    const now = performance.now();
    owed = Math.min(COOP.maxCatchUp, owed + ((now - last) * LANDING.hz) / 1000);
    last = now;
    const ticks = Math.floor(owed);
    if (!ticks) return;
    owed -= ticks;
    for (const live of running()) {
      const { room } = live;
      if (room.size) {
        live.emptySince = null;
        const start = performance.now();
        try {
          room.beat(ticks);
        } catch (error) {
          // One broken world must not take the others with it.
          console.error(`${room.code} stopped`, error);
          for (const client of room.clients.values()) client.close('Something broke. Try joining again.');
          rooms.delete(room.code);
          continue;
        }
        tickMs += ((performance.now() - start) / ticks - tickMs) * 0.02;
        if (room.news) reportSoon(live);
        room.news = false;
        if (Date.now() >= live.nextReport) reportAll(live);
        if (Date.now() - live.lastSave > LANDING.autosave * 1000) save(live).catch(console.error);
      } else if (!live.emptySince) {
        live.emptySince = Date.now();
        save(live).catch(console.error);
      } else if (Date.now() - live.emptySince > EMPTY_MS) rooms.delete(room.code);
    }
  }, beatMs);

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, resolve);
  });

  return {
    port: server.address().port,
    rooms,
    profiles,
    async stop() {
      closing = true;
      clearInterval(clock);
      // Save first. Then browsers reconnect to whatever starts next.
      await Promise.allSettled(running().map(save));
      await Promise.race([profiles.idle(), pause(PROFILES.stopMs, null, { ref: false })]);
      for (const socket of sockets.clients) socket.close(1012);
      server.close();
      server.closeAllConnections();
      sockets.close();
    },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    process.loadEnvFile(path.join(ROOT, '.env'));
  } catch {
    // No .env file. The real server gets its settings from systemd.
  }
  const { env } = process;
  const guests = process.argv.includes('--guests');
  const coop = await startCoop({
    port: +env.COOP_PORT || 8101,
    host: env.COOP_HOST,
    serverId: env.SERVER_ID || '1',
    dir: env.DATA_DIR,
    backupUrl: env.BACKUP_URL,
    supabaseUrl: guests ? '' : env.SUPABASE_URL,
    supabaseKey: env.SUPABASE_KEY,
    serviceKey: env.SUPABASE_SERVICE_KEY,
    guests,
    adopt: process.argv.find(arg => arg.startsWith('--adopt='))?.slice(8),
  });
  console.log(
    `Co-op server ${env.SERVER_ID || '1'} is on port ${coop.port}${guests ? ', guests allowed' : ''}.`,
  );
  for (const signal of ['SIGTERM', 'SIGINT'])
    process.once(signal, async () => {
      await coop.stop();
      process.exit(0);
    });
}
