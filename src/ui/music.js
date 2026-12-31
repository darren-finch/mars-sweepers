// Streams the menu loop and the in-game playlist. Tracks are long, so they are
// never decoded into memory. If a file is missing, the caller keeps the old drone.
import { PLAYLIST } from '../data/audio.js';

const folder = new URL('../../media/music/', import.meta.url);

export function nextTrack(ids, last, random = Math.random) {
  const choices = ids.filter(id => id !== last);
  const pool = choices.length ? choices : ids;
  return pool[Math.floor(random() * pool.length)] ?? null;
}

export function waitSeconds(min, max, random = Math.random) {
  return min + random() * (max - min);
}

export async function loadPlaylist() {
  try {
    const response = await fetch(new URL('tracks.json', folder));
    if (!response.ok) throw new Error(`tracks.json: ${response.status}`);
    const list = await response.json();
    if (!list?.menu?.id || !Array.isArray(list.tracks) || list.tracks.length < 2) throw new Error('playlist');
    return list;
  } catch (error) {
    console.warn('Recorded music is missing, so the old score is in use.', error.message);
    return null;
  }
}

export function createPlaylist(audio, output) {
  const decks = [document.createElement('audio'), document.createElement('audio')];
  for (const deck of decks) {
    deck.preload = 'auto';
    deck.crossOrigin = 'anonymous';
    deck.hidden = true;
    document.body.append(deck);
    audio.createMediaElementSource(deck).connect(output);
  }
  let list = null;
  let scene = 'off';
  let last = null;
  let waitingUntil = 0;
  let current = null;

  function hush() {
    for (const deck of decks) deck.pause();
  }

  function clear() {
    hush();
    for (const deck of decks) {
      deck.removeAttribute('src');
      deck.load();
    }
    current = null;
  }

  function play(id, loop) {
    const deck = decks.find(item => item !== current) ?? decks[0];
    current?.pause();
    current = deck;
    deck.src = new URL(`${id}.ogg`, folder).href;
    deck.loop = loop;
    deck.currentTime = 0;
    deck.play()?.catch(() => {});
  }

  function startGameTrack() {
    const ids = list.tracks.map(track => track.id);
    last = nextTrack(ids, last);
    if (last) play(last, false);
  }

  function onEnded() {
    if (scene !== 'play' || current?.loop) return;
    current = null;
    waitingUntil = audio.currentTime + waitSeconds(PLAYLIST.gapMin, PLAYLIST.gapMax);
  }
  for (const deck of decks) deck.addEventListener('ended', onEnded);

  return {
    setList(next) {
      list = next;
    },
    get ready() {
      return !!list;
    },
    update(nextScene, on) {
      if (!list) return;
      if (!on) {
        hush();
        return;
      }
      if (nextScene !== scene) {
        clear();
        scene = nextScene;
        if (scene === 'title') play(list.menu.id, true);
        if (scene === 'play')
          waitingUntil = audio.currentTime + waitSeconds(PLAYLIST.firstMin, PLAYLIST.firstMax);
        return;
      }
      if (current?.paused && current.src) current.play()?.catch(() => {});
      if (scene === 'title' && (!current || current.paused)) play(list.menu.id, true);
      if (scene === 'play' && !current && audio.currentTime >= waitingUntil) startGameTrack();
    },
  };
}
