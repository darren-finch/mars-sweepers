// Emotes in the simulation: who is playing which one and since when. Nothing else changes,
// and nothing here is saved. What an account owns is checked by the co-op server.
import { EMOTE_RULES as rules } from '../data/emote-rules.js';
import { EMOTES, lengthOf, waiting } from '../data/emotes.js';
import { LANDING } from '../data/landing.js';
import { dot, unit } from '../world/surface.js';
import { blocked } from './collide.js';

const { hypot } = Math;
const has = key => typeof key === 'string' && Object.hasOwn(EMOTES, key);
const age = ({ colony }, emote) => (colony.ticks - emote.tick) / LANDING.hz;
const last = new WeakMap(); // When each contractor last began one.

// Anything the player does with their hands or feet ends an emote. E does not, because E is
// also how somebody joins one.
const ACTS = ['move', 'strafe', 'jump', 'holdJump', 'pound', 'hover', 'grapple', 'sweep', 'crouch'];
export const stopsEmote = input => ACTS.some(key => input[key]);

const metres = (world, a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * world.radius;

function ready(player) {
  if (player.vehicle != null || player.ride) throw new Error('Get out first.');
  if (player.velocity || player.hovering || player.reel || player.pounding) throw new Error('Land first.');
}

// Can `player` join in with what `other` is doing? Also asked by the screen, for its hint.
export function canJoin(world, ticks, player, other) {
  const { emote } = other;
  if (!emote || other === player || other.away || player.emote?.with === other.id) return false;
  if (player.vehicle != null || player.ride || player.velocity) return false;
  if (emote.key === 'highFive') {
    if (!waiting(emote) || (ticks - emote.tick) / LANDING.hz > rules.holdUp) return false;
  } else if (emote.key !== 'conga' || emote.with != null) return false;
  const away = metres(world, player.p, other.p);
  if (away > rules.reach || Math.abs((player.altitude || 0) - (other.altitude || 0)) > rules.level)
    return false;
  // Nobody reaches through a wall.
  return ![0.25, 0.5, 0.75].some(share => {
    const spot = unit(player.p.map((v, i) => v + (other.p[i] - v) * share));
    return away > 0.9 && blocked(world, spot, player.altitude || 0);
  });
}
// The nearest person in front of the player who can be joined.
export function joinable(world, ticks, player, others) {
  return others
    .filter(other => canJoin(world, ticks, player, other))
    .map(other => {
      const way = other.p.map((v, i) => v - player.p[i]);
      const away = hypot(...way);
      return { other, away, facing: away * world.radius < 0.5 ? 1 : dot(way, player.forward) / away };
    })
    .filter(({ facing }) => facing > rules.facing)
    .sort((a, b) => a.away - b.away)[0]?.other;
}

export function playEmote(state, player, key) {
  const { colony, world, players } = state;
  if (key == null) {
    player.emote = null;
    return;
  }
  if (!has(key)) throw new Error('Unknown emote.');
  ready(player);
  if (colony.ticks - (last.get(player) ?? -Infinity) < rules.gap * LANDING.hz) return;
  last.set(player, colony.ticks);
  // Playing it back is also an answer.
  if (key === 'highFive' || key === 'conga') {
    const other = joinable(
      world,
      colony.ticks,
      player,
      players.filter(p => p.emote?.key === key),
    );
    if (other) return join(state, player, other);
  }
  const { loop, music } = EMOTES[key];
  const partner =
    loop &&
    music &&
    key !== 'conga' &&
    players.find(p => p !== player && p.emote?.key === key && metres(world, p.p, player.p) < rules.together);
  player.emote = { key, tick: partner ? partner.emote.tick : colony.ticks };
}

export function joinEmote(state, player, id) {
  const { colony, world, players } = state;
  const other = players.find(p => p.id === id);
  ready(player);
  if (!other || !canJoin(world, colony.ticks, player, other))
    throw new Error('Too late. They have moved on.');
  join(state, player, other);
}

function join(state, player, other) {
  const { ticks } = state.colony;
  if (other.emote.key === 'highFive') {
    player.emote = { key: 'highFive', tick: ticks, with: other.id };
    other.emote = { key: 'highFive', tick: ticks, with: player.id };
    return;
  }
  const taken = state.players
    .filter(p => p !== player && p.emote?.with === other.id)
    .map(({ emote }) => emote.place);
  let place = 1;
  while (taken.includes(place)) place++;
  if (place > rules.line) throw new Error('The line is full.');
  player.emote = { key: 'conga', tick: other.emote.tick, with: other.id, place };
}

// Once a tick, for one contractor.
export function keepEmote(state, player, input) {
  const { emote } = player;
  if (!emote) return;
  const over = stopsEmote(input) || player.vehicle != null || player.ride || player.velocity || player.reel;
  if (over || age(state, emote) > lengthOf(emote)) {
    player.emote = null;
    return;
  }
  // The line goes home with whoever started it. A high five is finished alone if need be.
  if (emote.key === 'conga' && emote.with != null) {
    const lead = state.players.find(p => p.id === emote.with)?.emote;
    if (lead?.key !== 'conga' || lead.with != null || lead.tick !== emote.tick) player.emote = null;
  }
}
