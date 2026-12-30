// The co-op server. npm run server starts one on this computer.
// Settings come from the environment, or from .env in the project folder.
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { WebSocketServer } from 'ws';
import { COOP } from '../src/data/coop.js';
import { LANDING } from '../src/data/landing.js';
import { PLANETS } from '../src/data/planet.js';
import { PROTOCOL } from '../src/net/protocol.js';
import { begin } from '../src/sim/commands.js';
import { generate } from '../src/world/generate.js';
import { createAccounts } from './accounts.js';
import { beatMs, Room } from './room.js';
import { openStore } from './worlds.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HELLO_MS = 10_000;
const PING_MS = 15_000;
const EMPTY_MS = 60_000;

export async function startCoop({
  port = 8101,
  host,
  serverId = '1',
  dir = path.join(ROOT, 'data', 'worlds'),
  backupUrl,
  supabaseUrl,
  supabaseKey,
  guests = false,
} = {}) {
  const identify = createAccounts({ url: supabaseUrl, key: supabaseKey, guests });
  const store = await openStore({ dir, serverId, backupUrl });
  const rooms = new Map(); // Code to a promise of { room, info, lastSave, emptySince }.
  let tickMs = 0;
  let closing = false;

  const running = () => [...rooms.values()].map(entry => entry.live).filter(Boolean);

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
      entry.live = {
        info,
        room: new Room(code, state, { absent, name: info.name, owner: info.owner, bans: info.bans ?? [] }),
        lastSave: Date.now(),
        emptySince: Date.now(),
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
    info.members = room.everyone.map(({ account, name }) => ({ account, name }));
    info.bans = room.bans;
    info.finished = room.state.colony.finished / room.state.world.count;
    return store.save(info, room.save());
  }

  async function create(who, { name, size, creative }) {
    if (!PLANETS[size]) throw new Error('Choose a planet size.');
    if (store.owned(who.account) >= COOP.worldsPerAccount)
      throw new Error(`You already own ${COOP.worldsPerAccount} worlds here. Delete one first.`);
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
      players: [],
    });
    await store.save(info, new Room(code, state, { name: info.name, owner: info.owner }).save());
    return info;
  }

  async function remove(who, code) {
    const info = store.info(code);
    if (!info) throw new Error('No world has that invite code.');
    if (info.owner !== who.account) throw new Error('Only the person who made a world can delete it.');
    if (rooms.get(code)?.live?.room.size) throw new Error('Someone is still working there.');
    rooms.delete(code);
    await store.remove(code);
  }

  const card = ({ code, name, size, creative, finished, members, owner }, who) => ({
    code,
    name,
    size,
    creative,
    finished,
    crew: members.map(m => m.name),
    online: rooms.get(code)?.live?.room.size ?? 0,
    mine: owner === who.account,
  });

  async function body(req) {
    let text = '';
    for await (const chunk of req) {
      text += chunk;
      if (text.length > 4096) throw new Error('That message is too long.');
    }
    return JSON.parse(text || '{}');
  }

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
    const match = pathname.match(/^\/worlds(?:\/([0-9A-Z]+))?$/);
    if (!match) return null;
    const who = await identify(req.headers.authorization?.replace(/^Bearer /, ''));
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
      res.writeHead(result ? 200 : 404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result ?? { error: 'Not found' }));
    } catch (error) {
      if (error.constructor !== Error) console.error(error);
      res.writeHead(400, { 'Content-Type': 'application/json' });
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
    const hangUp = reason => {
      if (socket.readyState === socket.OPEN) socket.send(JSON.stringify({ t: 'bye', reason }));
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
      if (protocol !== PROTOCOL) throw new Error('The game has been updated. Reload the page.');
      const who = await identify(token);
      const live = await open(String(code).toUpperCase());
      if (socket.readyState !== socket.OPEN) return;
      room = live.room;
      live.emptySince = null;
      client = await room.join(who, {
        // A browser that cannot keep up is dropped, not buffered without limit.
        send(bytes) {
          if (socket.bufferedAmount > 16e6) return socket.terminate();
          if (socket.readyState === socket.OPEN) socket.send(bytes);
        },
        close: hangUp,
      });
      if (socket.readyState !== socket.OPEN) room.leave(client);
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
    async stop() {
      closing = true;
      clearInterval(clock);
      // Save first. Then browsers reconnect to whatever starts next.
      await Promise.allSettled(running().map(save));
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
    guests,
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
