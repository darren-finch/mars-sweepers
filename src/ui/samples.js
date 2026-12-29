// Plays the recordings in media/sound/. Anything not loaded yet, or that this
// browser cannot decode, simply reports false, and the code-made sound plays alone.
import { SAMPLES } from '../data/audio.js';

const folder = new URL('../../media/sound/', import.meta.url);

export async function loadSoundList() {
  try {
    const response = await fetch(new URL('sounds.json', folder));
    if (!response.ok) throw new Error(`sounds.json: ${response.status}`);
    return await response.json();
  } catch (error) {
    console.warn('Recorded sounds are missing, so code-made ones are in use.', error.message);
    return {};
  }
}

export function createSamples(audio, list) {
  const buffers = new Map();
  const loops = new Map();

  // One request per sound, ever. A failure leaves it silent rather than retrying.
  function load(name) {
    if (buffers.has(name) || !list[name]) return;
    const entry = { takes: [], last: -1 };
    buffers.set(name, entry);
    const { takes } = list[name];
    for (let i = 0; i < takes; i++) {
      const file = new URL(takes > 1 ? `${name}-${i + 1}.ogg` : `${name}.ogg`, folder);
      fetch(file)
        .then(response => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(response.status))))
        .then(bytes => audio.decodeAudioData(bytes))
        .then(buffer => entry.takes.push(buffer))
        .catch(error => console.warn(`Could not play ${name}: ${error.message}`));
    }
  }
  for (const name in list) if (list[name].group === 'start') load(name);
  // Single hits must be ready before their moment comes. Running sounds can fade in
  // whenever they arrive, so they wait until they are wanted.
  setTimeout(() => {
    for (const name in list) if (!list[name].loop) load(name);
  }, SAMPLES.later);

  // Never the same take twice running, and never at quite the same pitch.
  function pick(name) {
    load(name);
    const entry = buffers.get(name);
    if (!entry?.takes.length) return null;
    const count = entry.takes.length;
    entry.last = count > 1 ? (entry.last + 1 + Math.floor(Math.random() * (count - 1))) % count : 0;
    return entry.takes[entry.last];
  }

  function play(name, output, volume, { delay = 0, rate = 1 } = {}) {
    const buffer = pick(name);
    if (!buffer) return false;
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * SAMPLES.wander);
    const gain = audio.createGain();
    gain.gain.value = volume;
    source.connect(gain).connect(output);
    source.start(audio.currentTime + delay);
    return true;
  }

  // A running sound with a level that eases. It starts when first wanted and stops
  // once it has faded, so idle loops cost nothing.
  function loop(name, output) {
    let source, gain, quietSince;
    return {
      set(volume, rate = 1, ease = SAMPLES.ease) {
        const now = audio.currentTime;
        if (volume > 0.001 && !source) {
          const buffer = pick(name);
          if (!buffer) return false;
          source = audio.createBufferSource();
          source.buffer = buffer;
          source.loop = true;
          source.loopEnd = Math.min(list[name].loop ?? buffer.duration, buffer.duration);
          gain = audio.createGain();
          gain.gain.value = 0;
          source.connect(gain).connect(output);
          source.playbackRate.value = rate;
          source.start(now, Math.random() * source.loopEnd);
        }
        if (!source) return false;
        gain.gain.setTargetAtTime(volume, now, ease);
        source.playbackRate.setTargetAtTime(rate, now, ease);
        if (volume > 0.001) quietSince = undefined;
        else if (quietSince === undefined) quietSince = now;
        else if (now - quietSince > 8 * ease) this.stop();
        return true;
      },
      stop() {
        if (!source) return;
        gain.gain.setTargetAtTime(0, audio.currentTime, 0.03);
        source.stop(audio.currentTime + 0.25);
        source = gain = quietSince = undefined;
      },
    };
  }

  return {
    play,
    loop,
    // Shared loops, for sounds there is only ever one of.
    shared(name, output) {
      if (!loops.has(name)) loops.set(name, loop(name, output));
      return loops.get(name);
    },
    ready: name => !!buffers.get(name)?.takes.length,
  };
}
