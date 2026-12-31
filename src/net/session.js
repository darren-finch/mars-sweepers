// Playing in a co-op world. The server decides everything, but waiting for it would
// make walking feel heavy. So this contractor moves at once, using the server's own
// rules, and is corrected when the server's answer arrives.
import { COOP } from '../data/coop.js';
import { LANDING } from '../data/landing.js';
import { restoreWorld } from '../save/pack.js';
import { aim, look, predict, predictSweep } from '../sim/commands.js';
import { rings } from '../sim/brush.js';
import { regionAt } from '../world/grid.js';
import { equipment } from '../sim/kit.js';
import { setParked, setSolids } from '../sim/collide.js';
import { initFinds } from '../sim/finds.js';
import { decodeChanges, fingerprint, PROTOCOL, unframe } from './protocol.js';

const FLUSH_MS = 30;
const HELD = ['jump', 'holdJump', 'hover', 'pound', 'recall', 'interact', 'sweep', 'run'];
const short = n => Math.round((n || 0) * 1e5) / 1e5;

// Both sides must work from exactly the same numbers.
function tidy(input) {
  const out = { move: short(input.move), strafe: short(input.strafe) };
  out.yaw = short(input.yaw);
  out.pitch = short(input.pitch);
  for (const key of HELD) if (input[key]) out[key] = true;
  return out;
}

// url() and token() are asked again for each try. apply(snapshot) shows a snapshot.
// status(text) says what the connection is doing. ended(reason) means it is over.
export function joinWorld({ code, url, token, state, apply, status, ended, dust, hear }) {
  let socket;
  let seq = 0,
    orders = 0;
  let pending = []; // Movement the server has not confirmed.
  let outbox = [];
  let flushed = 0;
  let mine; // This contractor, as the server last described them.
  let clock = 0;
  let host = false;
  let bans = [];
  let drawn = 0;
  // Last masks the server confirmed, so a guessed sweep can be replayed without doubling.
  const confirmed = new Map();
  let live = false,
    over = false,
    lostAt = 0;
  let inOrder = Promise.resolve();
  const replies = new Map();
  let joined, refused;
  const ready = new Promise((resolve, reject) => {
    joined = resolve;
    refused = reject;
  });

  function finish(reason) {
    if (over) return;
    over = true;
    live = false;
    socket?.close();
    dropReplies();
    refused(new Error(reason));
    ended(reason);
  }
  function dropReplies() {
    for (const { reject } of replies.values()) reject(new Error('The connection was lost.'));
    replies.clear();
  }

  async function connect() {
    let pass;
    try {
      pass = await token();
    } catch (error) {
      return finish(error.message);
    }
    if (over) return;
    const here = (socket = new WebSocket(url));
    here.binaryType = 'arraybuffer';
    here.onopen = () => here.send(JSON.stringify({ t: 'hello', protocol: PROTOCOL, token: pass, code }));
    here.onmessage = ({ data }) => {
      if (typeof data === 'string') {
        const message = JSON.parse(data);
        if (message.t === 'chat' || message.t === 'signal') return hear?.(message);
        return finish(message.reason);
      }
      // Unpacking the world takes a moment. Later messages wait their turn.
      inOrder = inOrder
        .then(() => (here === socket && !over ? receive(unframe(data)) : null))
        .catch(error => {
          console.error(error);
          here.close();
        });
    };
    here.onclose = () => {
      if (over || here !== socket) return;
      live = false;
      dropReplies();
      lostAt ||= Date.now();
      if (Date.now() - lostAt > COOP.retryFor * 1000) return finish('The co-op server isn’t answering.');
      status('Connection lost. Trying again…');
      setTimeout(() => !over && connect(), COOP.retrySeconds * 1000);
    };
  }

  async function receive({ message, bytes }) {
    if (message.t === 'welcome') await welcome(message, bytes);
    else if (message.t === 'beat' && live) beat(message, bytes);
  }

  async function welcome({ print, depotOffsets, worldName, snapshot, host: owner, bans: listed }, bytes) {
    host = !!owner;
    bans = listed ?? [];
    const world = await restoreWorld(bytes);
    if (fingerprint(world) !== print)
      return finish('This browser draws a different Mars from the server. Try Chrome or Edge.');
    if (depotOffsets) world.depotOffsets = depotOffsets;
    // The shelf and the map need to know where lost property is buried.
    initFinds({
      world,
      colony: { finds: structuredClone(snapshot.colony.finds) },
      events: [],
      changed: new Set(),
    });
    pending = [];
    outbox = [];
    seq = 0;
    clock = snapshot.colony.time;
    drawn = snapshot.colony.ticks ?? 0;
    confirmed.clear();
    show({
      ...snapshot,
      world,
      worldId: code,
      worldName,
      changes: [],
      completed: [],
      swept: 0,
    });
    live = true;
    if (lostAt) status('Back on Mars.');
    lostAt = 0;
    joined();
  }

  function beat({ ack, snapshot, replies: answers, events, notice, swept, completed }, bytes) {
    const { world } = state();
    while (pending.length && pending[0].seq < ack.seq) pending.shift();
    if (pending[0]?.seq === ack.seq) {
      pending[0].left = ack.left;
      pending[0].seen = true;
      if (!ack.left) pending.shift();
    }
    const changes = decodeChanges(bytes, world.masks, LANDING.maskSize ** 2);
    show({ ...snapshot, events, notice, swept, completed, changes });
    for (const { n, error } of answers) {
      const reply = replies.get(n);
      replies.delete(n);
      if (error) reply?.reject(new Error(error));
      else reply?.resolve();
    }
  }

  function show(snapshot) {
    const { colony, players } = snapshot;
    if (snapshot.activeBelts) snapshot.activeBelts = Uint32Array.from(snapshot.activeBelts);
    if (players) mine = players[0];
    const others = (players ?? state().players).slice(1);
    snapshot.players = [{ ...mine, readyAt: { ...mine.readyAt } }, ...others];
    // Ease towards the server's clock, so animations never jump back.
    // The time is left out when no tick has passed, such as while someone joins.
    const drift = (colony.time ?? clock) - clock;
    clock += Math.abs(drift) > 0.5 ? drift : drift * 0.1;
    colony.time = clock;
    apply(snapshot);
    for (const [id] of snapshot.changes ?? []) remember(state().world, id);

    const now = state();
    if (colony.buildings)
      setSolids(
        now.world,
        colony.buildings.filter(b => !b.planned),
      );
    if (colony.vehicles) setParked(now.world, now.colony.vehicles);
    const [player] = now.players;
    for (const step of pending) {
      if (!step.seen) look(player, step.input);
      predict(now, player, step.input, step.left, !step.seen);
    }
    replayDust(now, player);
    const serverTicks = now.colony.ticks ?? drawn;
    const waiting = pending.reduce((sum, step) => sum + step.left, 0);
    drawn = serverTicks + waiting;
    now.colony.drawTicks = drawn;
  }

  // Save the server's dust before the local brush guesses, so a replay starts clean.
  function guardDust(now, player) {
    if (!player) return;
    const kit = equipment(now.colony, player);
    const point = aim(now.world, player, kit);
    const id = regionAt(now.world, ...point);
    for (const other of rings(now.world, id, 3)) if (!confirmed.has(other)) remember(now.world, other);
  }

  function remember(world, id) {
    confirmed.set(id, {
      remaining: world.remaining[id],
      mask: world.masks.get(id)?.slice() ?? null,
    });
  }

  function restoreDust(world) {
    for (const [id, saved] of confirmed) {
      world.remaining[id] = saved.remaining;
      if (saved.mask) world.masks.set(id, saved.mask.slice());
      else world.masks.delete(id);
    }
  }

  function replayDust(now, player) {
    restoreDust(now.world);
    const touched = new Set();
    for (const step of pending) {
      for (let i = 0; i < step.left; i++) {
        guardDust(now, player);
        for (const id of predictSweep(now, player, step.input)) touched.add(id);
      }
    }
    if (touched.size) dust?.([...touched]);
  }

  function flush() {
    if (!live || socket.readyState !== WebSocket.OPEN || !outbox.length) return;
    socket.send(JSON.stringify({ t: 'input', steps: outbox, watch: watching }));
    outbox = [];
    flushed = performance.now();
  }
  let watching;

  connect();
  return {
    code,
    ready,
    step(ticks, raw, watch) {
      if (!live) return;
      const input = tidy(raw);
      const now = state();
      const [player] = now.players;
      look(player, input);
      predict(now, player, input, ticks);
      const touched = new Set();
      for (let i = 0; i < ticks; i++) {
        guardDust(now, player);
        for (const id of predictSweep(now, player, input)) touched.add(id);
      }
      if (touched.size) dust?.([...touched]);
      clock += ticks / LANDING.hz;
      drawn += ticks;
      now.colony.time = clock;
      now.colony.drawTicks = drawn;
      pending.push({ seq: ++seq, left: ticks, input });
      outbox.push({ seq, ticks, input });
      watching = watch;
      if (performance.now() - flushed >= FLUSH_MS) flush();
    },
    send(type, args) {
      if (!live) return Promise.reject(new Error('The connection was lost.'));
      flush();
      return new Promise((resolve, reject) => {
        const n = ++orders;
        replies.set(n, { resolve, reject });
        socket.send(JSON.stringify({ t: 'command', n, type, args }));
      });
    },
    leave() {
      over = true;
      live = false;
      dropReplies();
      socket?.close();
    },
    // For tests: cut the line the way a bad network would.
    drop: () => socket.close(),
    get live() {
      return live;
    },
    get pending() {
      return pending.length;
    },
    get drawn() {
      return drawn;
    },
    get host() {
      return host;
    },
    get bans() {
      return bans;
    },
    setBans(next) {
      bans = next;
    },
    talk(text) {
      if (live && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ t: 'chat', text }));
    },
    signal(to, data) {
      if (live && socket.readyState === WebSocket.OPEN)
        socket.send(JSON.stringify({ t: 'signal', to, data }));
    },
  };
}
