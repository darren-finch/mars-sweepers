// Nonsense that sounds like talking. A line of text becomes a row of syllables that keep
// time with the letters as they are typed. The same line always sounds the same.
import { SPEECH } from '../data/audio.js';
import { hash } from '../world/biomes.js';

// Times are seconds from the first letter. Pitches and tones are in Hz.
export function syllables(text, who) {
  const voice = SPEECH.voices[who];
  const { letters, gap, longest, vowels } = SPEECH;
  const list = [];
  let last = -1;
  for (const { 0: word, index } of text.matchAll(/[\p{L}\p{N}$%’']+/gu)) {
    const count = Math.max(1, Math.round(word.length / letters));
    // Where this sentence ends, and how it ends.
    const rest = text.slice(index).search(/[.!?]/);
    const end = rest < 0 ? text.length : index + rest;
    const start = Math.max(...['.', '!', '?'].map(mark => text.lastIndexOf(mark, index))) + 1;
    const loud = word.length > 1 && word === word.toUpperCase() && /\p{L}/u.test(word);
    for (let k = 0; k < count; k++) {
      const letter = index + (k * word.length) / count;
      const at = letter / SPEECH.type;
      if (at - last < gap) continue;
      last = at;
      const dice = n => hash(97, Math.floor(letter), text.length, n);
      const through = (letter - start) / Math.max(1, end - start);
      const asks = text[end] === '?';
      const tune =
        voice.tune * (2 * dice(1) - 1) + (asks ? 0.5 * voice.tune * through ** 3 : -voice.fall * through);
      const vowel = vowels[Math.floor(dice(2) ** 1.5 * vowels.length)];
      list.push({
        at,
        seconds: Math.min(longest, (0.95 * word.length) / count / SPEECH.type + 0.03),
        hz: voice.hz * (1 + tune) * (loud ? 1.25 : 1),
        tones: vowel.map(hz => hz * voice.mouth),
        level: (k ? 0.75 : 1) * (loud ? 1.35 : 1) * (0.85 + 0.3 * dice(3)),
      });
    }
  }
  return list;
}

// Plays one line on an audio context. Returns a way to stop it at once.
export function babble(audio, output, text, who) {
  const list = syllables(text, who);
  if (!list.length) return () => {};
  const { level, lips, body } = SPEECH;
  const start = audio.currentTime + 0.02;
  const throat = audio.createOscillator();
  throat.type = 'sawtooth';
  const mouth = audio.createGain();
  mouth.gain.value = 0;
  mouth.connect(output);
  const chest = audio.createBiquadFilter();
  chest.type = 'lowpass';
  chest.frequency.value = body.hz;
  const chestLevel = audio.createGain();
  chestLevel.gain.value = body.level;
  throat.connect(chest).connect(chestLevel).connect(mouth);
  const tones = SPEECH.tones.map(({ q, level }) => {
    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = q;
    const gain = audio.createGain();
    gain.gain.value = level;
    throat.connect(filter).connect(gain).connect(mouth);
    return filter.frequency;
  });
  for (const one of list) {
    const at = start + one.at;
    // Shut lips open: the note and the tones slide up into the vowel. That is the “b”.
    throat.frequency.setValueAtTime(one.hz * 0.8, at);
    throat.frequency.exponentialRampToValueAtTime(one.hz, at + lips);
    throat.frequency.exponentialRampToValueAtTime(one.hz * 0.93, at + one.seconds);
    tones.forEach((tone, i) => {
      tone.setValueAtTime(one.tones[i] * 0.55, at);
      tone.exponentialRampToValueAtTime(one.tones[i], at + 1.6 * lips);
    });
    mouth.gain.setValueAtTime(0.0001, at);
    mouth.gain.exponentialRampToValueAtTime(level * one.level, at + 0.6 * lips);
    mouth.gain.setValueAtTime(level * one.level, at + one.seconds * 0.55);
    mouth.gain.exponentialRampToValueAtTime(0.0001, at + one.seconds);
  }
  throat.start(start);
  throat.stop(start + list.at(-1).at + list.at(-1).seconds + 0.05);
  return () => {
    const now = audio.currentTime;
    mouth.gain.cancelScheduledValues(now);
    mouth.gain.setTargetAtTime(0, now, 0.012);
    try {
      throat.stop(now + 0.08);
    } catch {
      // It had already finished.
    }
  };
}
