// Plays the recorded voices in media/voice/. Until they have arrived, or if they never do,
// it says nothing and the sounds made in code stand in.
import { EMOTES } from '../data/emotes.js';
import { EXTRAS, MOODS, OWN, PACE, PLAIN, REMARKS, VOICE } from '../data/voice.js';

const folder = new URL('../../media/voice/', import.meta.url);
// Voices the emotes use, by their full names.
const inEmotes = new Set(
  Object.values(EMOTES)
    .flatMap(({ sounds = [], alone = [] }) => [...sounds, ...alone])
    .map(([, name]) => name)
    .filter(name => name.includes('-')),
);
const moodOf = new Map(Object.entries(MOODS).flatMap(([mood, ids]) => ids.map(id => [id, mood])));

// The names of the recordings for a line, in the order they are heard. `list` is every
// recording there is, and `last` is what was picked the time before.
export function takesFor({ id, who }, list, last = '', random = Math.random) {
  const there = name => name in list;
  if (OWN[id]) return OWN[id].map(take => `${who}-${take}`).filter(there);
  if (who !== 'ledger') return [];
  const any = names => names[Math.floor(random() * names.length)];
  const mood = id ? (moodOf.get(id) ?? PLAIN) : any(REMARKS);
  const all = Object.keys(list).filter(name => name.startsWith(`ledger-${mood}-`));
  const fresh = all.filter(name => name !== last);
  const take = any(fresh.length ? fresh : all);
  const extra = random() < VOICE.extra ? `ledger-${any(EXTRAS[mood])}` : '';
  return [take, extra].filter(there);
}

export function createVoices() {
  let list = {}; // Seconds each recording lasts.
  let last = '';
  const files = new Map();

  async function get(file) {
    const response = await fetch(new URL(file, folder));
    if (!response.ok) throw new Error(`${file}: ${response.status}`);
    return response;
  }
  async function load() {
    list = await (await get('voices.json')).json();
    const own = new Set(Object.values(OWN).flat());
    const wanted = Object.keys(list).filter(
      name => name.startsWith('ledger-') || own.has(name.slice(name.indexOf('-') + 1)) || inEmotes.has(name),
    );
    // Kept packed, and only opened when played: open, they would take 20 times the memory.
    await Promise.all(
      wanted.map(async name => files.set(name, await (await get(`${name}.ogg`)).arrayBuffer())),
    );
  }
  load().catch(error => console.warn('Some voices are missing.', error.message));

  return {
    // One recording by its own name, for an emote.
    sound(audio, output, name, volume) {
      if (!files.has(name)) return;
      audio
        .decodeAudioData(files.get(name).slice(0))
        .then(buffer => {
          const source = audio.createBufferSource();
          const gain = audio.createGain();
          source.buffer = buffer;
          gain.gain.value = volume * VOICE.level[name.slice(0, name.indexOf('-'))];
          source.connect(gain).connect(output);
          source.start();
          source.addEventListener('ended', () => gain.disconnect());
        })
        .catch(error => console.warn(`Could not play ${name}: ${error.message}`));
    },
    // Returns null if there is nothing to play.
    say(audio, output, line) {
      const takes = takesFor(line, list, last);
      if (!takes.length || !takes.every(name => files.has(name))) return null;
      if (!OWN[line.id]) [last] = takes;
      const rate = OWN[line.id] ? 1 : 1 + (Math.random() * 2 - 1) * VOICE.wander;
      const gain = audio.createGain();
      gain.gain.value = VOICE.level[line.who];
      gain.connect(output);
      const sources = [];
      let stopped = false;
      // Opening a file takes a moment, so the clock starts once all of them are ready.
      Promise.all(takes.map(name => audio.decodeAudioData(files.get(name).slice(0))))
        .then(buffers => {
          if (stopped) return;
          let at = audio.currentTime + 0.01;
          for (const buffer of buffers) {
            const source = audio.createBufferSource();
            source.buffer = buffer;
            source.playbackRate.value = rate;
            source.connect(gain);
            source.start(at);
            sources.push(source);
            at += buffer.duration / rate + PACE.gap;
          }
          sources.at(-1).addEventListener('ended', () => gain.disconnect());
        })
        .catch(error => console.warn(`Could not play ${takes.join(', ')}: ${error.message}`));
      const length = takes.reduce((sum, name) => sum + list[name] / rate, 0);
      return {
        seconds: length + PACE.gap * (takes.length - 1),
        stop() {
          stopped = true;
          const now = audio.currentTime;
          gain.gain.setTargetAtTime(0, now, 0.015);
          for (const source of sources) source.stop(now + 0.1);
        },
      };
    },
  };
}
