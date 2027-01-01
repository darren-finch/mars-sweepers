// Playing in a co-op world. The server decides everything, but waiting for it would
// make walking feel heavy. So this contractor moves at once, using the server's own
// rules, and is corrected when the server's answer arrives.
import { COOP } from '../data/coop.js';
import { LANDING } from '../data/landing.js';
import { restoreWorld } from '../save/pack.js';
import { aim, look, predict, predictSweep } from '../sim/commands.js';
import { rings } from '../sim/brush.js';
import { FACTORY } from '../data/factory.js';
import { regionAt } from '../world/grid.js';
import { equipment } from '../sim/kit.js';
import { setParked, setSolids } from '../sim/collide.js';
import { initFinds } from '../sim/finds.js';
import { createPlayback, createReports, createTrack } from './playback.js';
import { decodeChanges, fingerprint, PROTOCOL, unframe } from './protocol.js';

const FLUSH_MS = 30;
const HELD = ['jump', 'holdJump', 'hover', 'pound', 'grapple', 'interact', 'sweep', 'run', 'crouch'];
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
  // What the server last said about the few regions this screen has guessed ahead on.
  const confirmed = new Map();
  // Dust swept here a moment ago, so a small disagreement never puts it back.
  const held = new Map();
  let playback = createPlayback();
  const tracks = new Map();
  const belts = createReports(LANDING.hz / FACTORY.hz);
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
        if (message.t === 'chat') return hear?.(message);
        // The Windows app has no page to reload.
        if (message.outdated && window.__TAURI__)
          return finish('The game has been updated. Install the new version, then join again.');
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
    confirmed.clear();
    held.clear();
    tracks.clear();
    belts.clear();
    playback = createPlayback();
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
    // The message only says what differs from the server's own last words, so take back
    // every guess before reading it.
    const guessed = restoreDust(world);
    const changes = decodeChanges(bytes, world.masks, LANDING.maskSize ** 2);
    show({ ...snapshot, events, notice, swept, completed, changes }, guessed);
    for (const { n, error } of answers) {
      const reply = replies.get(n);
      replies.delete(n);
      if (error) reply?.reject(new Error(error));
      else reply?.resolve();
    }
  }

  function show(snapshot, guessed = []) {
    const { colony, players, activeBelts } = snapshot;
    delete snapshot.activeBelts;
    if (players) mine = players[0];
    const others = (players ?? state().players).slice(1);
    snapshot.players = [{ ...mine, readyAt: { ...mine.readyAt } }, ...others];
    // Ease towards the server's clock, so animations never jump back.
    // The time is left out when no tick has passed, such as while someone joins.
    const drift = (colony.time ?? clock) - clock;
    clock += Math.abs(drift) > 0.5 ? drift : drift * 0.1;
    colony.time = clock;
    apply(snapshot);

    const now = state();
    const { ticks } = now.colony;
    playback.heard(ticks, performance.now());
    if (activeBelts) belts.add(ticks, Uint32Array.from(activeBelts));
    for (const other of others) {
      if (!tracks.has(other.id)) tracks.set(other.id, createTrack(now.world.radius));
      tracks.get(other.id).add(ticks, other);
    }
    for (const id of tracks.keys()) if (!others.some(other => other.id === id)) tracks.delete(id);
    if (colony.buildings)
      setSolids(
        now.world,
        colony.buildings.filter(b => !b.planned),
      );
    if (colony.vehicles) setParked(now.world, now.colony.vehicles);
    const [player] = now.players;
    const touched = new Set(guessed);
    for (const step of pending) {
      if (!step.seen) look(player, step.input);
      play(now, player, step.input, step.left, !step.seen, touched);
    }
    keepSwept(now.world, touched);
    if (touched.size) dust?.([...touched]);
  }

  // Move and sweep one tick at a time, as the server does. Sweeping only from where the
  // contractor ended up would put back the dust along the way.
  function play(now, player, input, ticks, pressed, touched) {
    const { world } = now;
    for (let i = 0; i < ticks; i++) {
      predict(now, player, input, 1, pressed && i === 0);
      if (!input.sweep && player.vehicle == null) continue;
      const kit = equipment(now.colony, player);
      for (const id of rings(world, regionAt(world, ...aim(world, player, kit)), 1)) remember(world, id);
      for (const id of predictSweep(now, player, input)) {
        touched.add(id);
      }
    }
  }

  function remember(world, id) {
    if (confirmed.has(id) || !world.remaining[id]) return;
    confirmed.set(id, { remaining: world.remaining[id], mask: world.masks.get(id)?.slice() ?? null });
  }

  // Put back what the server said. Returns the regions that changed.
  function restoreDust(world) {
    const ids = [...confirmed.keys()];
    for (const [id, { remaining, mask }] of confirmed) {
      world.remaining[id] = remaining;
      if (mask) world.masks.set(id, mask);
      else world.masks.delete(id);
    }
    confirmed.clear();
    return ids;
  }

  // Note what has just been swept here.
  function holdSwept(world, ids) {
    const until = performance.now() + COOP.holdMs;
    for (const id of ids) held.set(id, { until, mask: world.masks.get(id)?.slice() ?? null });
  }

  // Keep freshly swept dust off the screen until the server has had time to agree.
  function keepSwept(world, touched) {
    const now = performance.now();
    for (const [id, { until, mask }] of held) {
      const theirs = world.masks.get(id);
      if (now > until || !mask || !world.remaining[id]) {
        held.delete(id);
        touched.add(id);
        continue;
      }
      remember(world, id);
      if (theirs) for (let i = 0; i < mask.length; i++) theirs[i] = Math.min(theirs[i], mask[i]);
      else world.masks.set(id, mask.slice());
      touched.add(id);
    }
  }

  function flush() {
    if (!live || socket.readyState !== WebSocket.OPEN || !outbox.length) return;
    socket.send(JSON.stringify({ t: 'input', steps: outbox, watch: watching, away: elsewhere }));
    outbox = [];
    flushed = performance.now();
  }
  let watching;
  let elsewhere = false;

  connect();
  return {
    code,
    ready,
    // `away` while a story scene plays, so the crew don't see someone standing about.
    step(ticks, raw, watch, away = false) {
      if (!live) return;
      const input = tidy(raw);
      const now = state();
      const [player] = now.players;
      look(player, input);
      const touched = new Set();
      play(now, player, input, ticks, true, touched);
      holdSwept(now.world, touched);
      if (touched.size) dust?.([...touched]);
      clock += ticks / LANDING.hz;
      now.colony.time = clock;
      pending.push({ seq: ++seq, left: ticks, input });
      outbox.push({ seq, ticks, input });
      watching = watch;
      elsewhere = away;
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
    // Set out everything this screen cannot predict, a moment behind the server.
    replay() {
      const { colony, players } = state();
      const tick = playback.at(performance.now());
      colony.playTicks = colony.drawTicks = tick;
      colony.activeBelts = belts.at(tick) ?? colony.activeBelts;
      for (const other of players.slice(1)) other.shown = tracks.get(other.id)?.at(tick);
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
  };
}
