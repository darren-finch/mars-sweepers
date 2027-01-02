// The sound of emotes: everyone's near enough to hear, each on the beat of their own moves.
// What is heard, and when, is in data/emotes.js. Songs are in media/music/emotes/.
import { EMOTE_RULES as rules } from '../data/emote-rules.js';
import { EMOTES, soundsBetween } from '../data/emotes.js';
import { LANDING } from '../data/landing.js';

const folder = new URL('../../media/music/emotes/', import.meta.url);
const tracks = new URL('../../media/emotes/', import.meta.url);
const SHARED = ['chirp', 'achieved']; // The world uses these as well.
const SLIP = 0.12; // Seconds a song may drift from the moves before it is set right.
const FADE = 0.08;

// A voice has a dash in its name. The rest are in tools/emote-sounds.js.
export const isVoice = name => name.includes('-');
export const recordingOf = name =>
  isVoice(name) || SHARED.includes(name) ? name : `emote${name[0].toUpperCase()}${name.slice(1)}`;
export const nearness = metres => Math.max(0, 1 - metres / rules.hear) ** 1.5;

// Where a song has got to, or -1 while it is silent.
export function songAt({ music }, t) {
  if (!music) return -1;
  const { from = 0, to = Infinity } = music;
  return t >= from && t < to ? t - from : -1;
}

// `music` and `effects` are where songs and everything else go.
export function createEmoteSound({ audio, music, effects: room, play, say }) {
  const heard = new Map(); // By contractor: the emote, and how far into it has been played.
  // By song and start, so that a whole conga line shares one. Tracks are by contractor.
  const playing = new Map();
  const songs = new Map();
  let list;

  function load(name) {
    if (songs.has(name)) return songs.get(name);
    const song = {};
    songs.set(name, song);
    list ??= fetch(new URL('songs.json', folder)).then(response => response.json());
    Promise.all([
      list,
      fetch(new URL(`${name}.ogg`, folder))
        .then(response => response.arrayBuffer())
        .then(bytes => audio.decodeAudioData(bytes)),
    ])
      .then(([rows, buffer]) => Object.assign(song, rows[name], { buffer }))
      .catch(error => console.warn(`Could not play the song ${name}: ${error.message}`));
    return song;
  }

  // A track is played once, from where the emote has got to.
  function loadTrack(name) {
    if (songs.has(name)) return songs.get(name);
    const track = { from: 0, once: true };
    songs.set(name, track);
    fetch(new URL(`${name}.ogg`, tracks))
      .then(response => response.arrayBuffer())
      .then(bytes => audio.decodeAudioData(bytes))
      .then(buffer => Object.assign(track, { loop: buffer.duration, buffer }))
      .catch(error => console.warn(`Could not play the sound of ${name}: ${error.message}`));
    return track;
  }

  function start(song, at) {
    const source = audio.createBufferSource();
    const gain = audio.createGain();
    source.buffer = song.buffer;
    source.loop = !song.once;
    source.loopStart = song.from;
    source.loopEnd = Math.min(song.from + song.loop, song.buffer.duration);
    gain.gain.value = 0;
    source.connect(gain).connect(song.once ? room : music);
    source.start(0, song.from + (Math.max(0, at) % song.loop));
    return { source, gain: gain.gain, zero: audio.currentTime - at };
  }
  function stop({ source, gain }) {
    gain.setTargetAtTime(0, audio.currentTime, FADE / 3);
    source.stop(audio.currentTime + FADE * 2);
  }

  function effects(player, t, near) {
    const { emote } = player;
    const before = heard.get(player.id);
    const same = before && before.key === emote.key && before.tick === emote.tick && t >= before.t;
    // Somebody who was already at it when they came into sight starts from here.
    const from = same && t - before.t < 0.5 ? before.t : t < 0.5 ? -0.01 : t;
    heard.set(player.id, { key: emote.key, tick: emote.tick, t });
    if (near < 0.01) return;
    for (const [name, volume, speed] of soundsBetween(emote, from, t))
      if (isVoice(name)) say(name, volume * near);
      else play(recordingOf(name), volume * near, speed);
  }

  return {
    // Returns how loud the nearest song is, so that the world's own music can step back.
    update(state, songsOn) {
      const wanted = new Map();
      const here = new Set();
      const { world, colony, players = [] } = state ?? {};
      for (const player of players) {
        const { emote, away } = player;
        if (!emote || away) continue;
        here.add(player.id);
        const t = colony.time - emote.tick / LANDING.hz;
        const p = (player.shown ?? player).p;
        const metres = Math.hypot(...p.map((v, i) => v - players[0].p[i])) * world.radius;
        const near = nearness(metres);
        effects(player, t, near);
        const row = EMOTES[emote.key];
        if (row.track && near >= 0.01 && t < row.long)
          wanted.set(`${emote.key} ${emote.tick} ${player.id}`, {
            name: emote.key,
            near: near * row.track,
            at: t,
            track: true,
          });
        const at = songAt(row, t);
        if (!songsOn || at < 0 || near < 0.01) continue;
        const key = `${row.music.name} ${emote.tick}`;
        if (!(wanted.get(key)?.near >= near)) wanted.set(key, { name: row.music.name, near, at });
      }
      for (const id of heard.keys()) if (!here.has(id)) heard.delete(id);

      for (const [key, voice] of playing) {
        const wish = wanted.get(key);
        if (wish && Math.abs(audio.currentTime - voice.zero - wish.at) < SLIP) continue;
        stop(voice);
        playing.delete(key);
      }
      let loudest = 0;
      for (const [key, { name, near, at, track }] of wanted) {
        const song = track ? loadTrack(name) : load(name);
        if (!song.buffer) continue;
        if (!playing.has(key)) playing.set(key, start(song, at));
        playing.get(key).gain.setTargetAtTime(near, audio.currentTime, FADE / 2);
        // A track is not music, so the world's own carries on.
        if (!track) loudest = Math.max(loudest, near);
      }
      return loudest;
    },
    get songs() {
      return [...playing.keys()];
    },
  };
}
