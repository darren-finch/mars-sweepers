// Turns the raw takes in media/dialogue/exported into finished voices: trimmed, evened out,
// pitched to suit the character, and levelled. Needs ffmpeg with rubberband. PowerShell:
//   node tools/voice-dialogue.js                every take, in media/dialogue/finished
//   node tools/voice-dialogue.js --auditions    three strengths of each voice, to compare
import { spawn } from 'node:child_process';
import { mkdir, readdir } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RATE = 48000;
const root = fileURLToPath(new URL('../media/dialogue', import.meta.url));
const from = path.join(root, 'exported');

// pitch: how high the voice is. mouth: how big the head sounds, where above 1 is smaller.
// pace: how fast it talks. Each is a multiple of the recording. `use` is
// the strength the finished files get.
const VOICES = {
  you: {
    use: 'main',
    mild: { pitch: 1.14, mouth: 1.06, pace: 1.08 },
    main: { pitch: 1.26, mouth: 1.13, pace: 1.15 },
    wild: { pitch: 1.42, mouth: 1.24, pace: 1.22 },
    tone: [
      'highpass=f=120',
      'equalizer=f=260:t=q:w=1:g=-2',
      'equalizer=f=1250:t=q:w=1.1:g=3', // A little through the nose.
      'equalizer=f=3000:t=q:w=1:g=2.5',
      'lowpass=f=10000',
    ],
  },
  boss: {
    use: 'mild', // The owner found the others too deep.
    mild: { pitch: 0.87, mouth: 0.94, pace: 1 },
    main: { pitch: 0.78, mouth: 0.87, pace: 1.05 },
    wild: { pitch: 0.69, mouth: 0.79, pace: 1.1 },
    tone: [
      'highpass=f=60',
      'equalizer=f=170:t=q:w=0.9:g=3', // A big chest.
      'equalizer=f=650:t=q:w=1.2:g=2', // And something in his cheeks.
      'equalizer=f=2600:t=q:w=1:g=3',
      'lowpass=f=8500',
    ],
  },
};
const FINISH = 'acompressor=threshold=-22dB:ratio=3.5:attack=4:release=90:knee=6';

const LEVEL = -19; // Loudness of the voiced part, in dB.
const PEAK = 0.84; // As tools/import-sound.js.
// Moods that should stay quieter or louder than plain talking, in dB.
const MOODS = { tired: -1.5, scheming: -1, alarmed: 2, grand: 1.5 };
const ADLIBS = { laugh: 0, default: -4 };

const CUT = {
  step: 0.01,
  under: 36, // dB below the loudest moment that still counts as voice.
  quiet: -62, // Nothing below this is ever voice.
  click: 0.06, // Anything shorter, on its own, is the mouse or the desk.
  before: 0.025,
  after: 0.09,
  pause: 0.4, // Longer gaps inside a take are cut to this.
  ride: 12, // Most a quiet phrase is lifted towards the loudest, in dB.
};
// Names with a slip in them, put right on the way out.
const RENAME = [['dissmisive', 'dismissive']];
// Takes that are mostly very quiet, where the usual range would miss the start.
const WIDER = { 'boss-adlib-coffeesip': 45, 'you-adlib-yawn': 42 };

// Takes made from others, for the emotes. `from` is a list of [recording, start, how long,
// higher], in seconds of the recording, one after the other.
const MADE = {
  // The boss's tut, in the player's voice.
  'you-adlib-tut-tut': [['boss-adlib-tut-tut', 0, 99, 1.32]],
  // Nobody recorded a hello. The happiest sound the player makes is the start of a cheer, and
  // said twice, the second time lower, it is a greeting: "hey-hey".
  'you-adlib-hello': [
    ['you-adlib-defeatedcheer', 0, 0.2, 1.16],
    ['you-adlib-defeatedcheer', 0.02, 0.42, 0.95],
  ],
};

const ffmpeg = (args, input) =>
  new Promise((resolve, reject) => {
    const run = spawn('ffmpeg', ['-v', 'error', '-y', ...args]);
    const out = [];
    let problem = '';
    run.stdout.on('data', part => out.push(part));
    run.stderr.on('data', part => (problem += part));
    run.on('error', reject);
    run.on('close', code => (code ? reject(new Error(problem)) : resolve(Buffer.concat(out))));
    run.stdin.on('error', () => {}); // The exit code says what went wrong.
    run.stdin.end(input);
  });

// Half the processor, so the computer stays usable.
async function together(list, work) {
  const left = [...list];
  const hands = Math.max(1, Math.min(8, availableParallelism() >> 1));
  const worker = async () => {
    while (left.length) await work(left.shift());
  };
  await Promise.all(Array.from({ length: hands }, worker));
}
const RAW = ['-f', 'f32le', '-ar', String(RATE), '-ac', '1'];
const floats = bytes =>
  new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
const db = value => 20 * Math.log10(value + 1e-9);
const gain = level => 10 ** (level / 20);

function levels(samples) {
  const size = Math.round(CUT.step * RATE);
  return Array.from({ length: Math.floor(samples.length / size) }, (_, i) => {
    let sum = 0;
    for (let k = i * size; k < (i + 1) * size; k++) sum += samples[k] ** 2;
    return db(Math.sqrt(sum / size));
  });
}

// The stretches with voice in them, in steps.
function phrases(samples, under) {
  const level = levels(samples);
  const floor = Math.max(CUT.quiet, Math.max(...level) - under);
  const list = [];
  level.forEach((one, i) => {
    if (one < floor) return;
    const last = list.at(-1);
    if (last && (i - last.to) * CUT.step < 0.15) last.to = i + 1;
    else list.push({ from: i, to: i + 1 });
  });
  const kept = list.filter(one => (one.to - one.from) * CUT.step >= CUT.click);
  for (const one of kept) one.peak = Math.max(...level.slice(one.from, one.to));
  return kept;
}

// Cuts the silence off both ends, shortens long waits, and lifts the quiet phrases.
function tidy(samples, under) {
  const list = phrases(samples, under);
  const loudest = Math.max(...list.map(one => one.peak));
  const at = step => Math.round(step * CUT.step * RATE);
  const pieces = [];
  list.forEach((one, i) => {
    const before = i ? (one.from - list[i - 1].to) * CUT.step : 0;
    const start = Math.max(0, at(one.from) - CUT.before * RATE);
    const end = Math.min(samples.length, at(one.to) + CUT.after * RATE);
    const lift = gain(Math.min(CUT.ride, (loudest - one.peak) * 0.6));
    const piece = samples.slice(start, end);
    const rise = 0.006 * RATE;
    const fall = 0.05 * RATE;
    for (let k = 0; k < piece.length; k++)
      piece[k] *= lift * Math.min(1, k / rise, (piece.length - 1 - k) / fall);
    const wait = Math.min(before, CUT.pause) - CUT.before - CUT.after;
    if (i) pieces.push(new Float32Array(Math.max(0, Math.round(wait * RATE))));
    pieces.push(piece);
  });
  const out = new Float32Array(pieces.reduce((sum, one) => sum + one.length, 0));
  let position = 0;
  for (const one of pieces) {
    out.set(one, position);
    position += one.length;
  }
  return out;
}

async function perform(samples, voice, { pitch, mouth, pace }) {
  // Playing it faster shrinks the whole head. Rubberband then sets the pitch and the pace
  // without touching the shape of the mouth.
  const chain = [
    'apad=pad_dur=0.2',
    `asetrate=${Math.round(RATE * mouth)}`,
    `aresample=${RATE}`,
    `rubberband=pitch=${pitch / mouth}:tempo=${pace / mouth}:formant=preserved:pitchq=quality`,
    ...voice.tone,
    FINISH,
  ];
  const args = [...RAW, '-i', '-', '-af', chain.join(','), ...RAW, '-'];
  return floats(await ffmpeg(args, Buffer.from(samples.buffer)));
}

function levelled(samples, target) {
  const level = levels(samples);
  const top = Math.max(...level);
  const voiced = level.filter(one => one > top - 20);
  const mean = 10 * Math.log10(voiced.reduce((sum, one) => sum + 10 ** (one / 10), 0) / voiced.length);
  const by = gain(target - mean);
  // Round off the few peaks that stand above the rest, which also warms the voice a little.
  const knee = 0.5;
  return samples.map(one => {
    const size = Math.abs(one * by);
    const bent = size < knee ? size : knee + (PEAK - knee) * Math.tanh((size - knee) / (PEAK - knee));
    return Math.sign(one) * bent;
  });
}

async function make(file, wanted) {
  const name = file.replace('.wav', '');
  const [who, mood, kind = ''] = name.split('-');
  const raw = floats(await ffmpeg(['-i', path.join(from, file), ...RAW, '-']));
  const under = WIDER[name] ?? CUT.under;
  const voice = VOICES[who];
  const strength = wanted ?? voice.use;
  const spoken = await perform(tidy(raw, under), voice, voice[strength]);
  const quieter = kind.includes('laugh') ? ADLIBS.laugh : ADLIBS.default;
  const fixed = RENAME.reduce((text, [a, b]) => text.replace(a, b), mood);
  const by = mood === 'adlib' ? quieter : (MOODS[fixed] ?? 0);
  // Trim again: the effects leave a tail of nothing.
  return levelled(tidy(spoken, under + 6), LEVEL + by);
}

// As make(), for a name in MADE.
async function assemble(name) {
  const voice = VOICES.you;
  const spoken = [];
  for (const [take, start, long, higher] of MADE[name]) {
    const raw = tidy(floats(await ffmpeg(['-i', path.join(from, `${take}.wav`), ...RAW, '-'])), CUT.under);
    const piece = raw.slice(start * RATE, (start + long) * RATE);
    const [rise, fall] = [0.008 * RATE, Math.min(0.07 * RATE, piece.length / 3)];
    for (let i = 0; i < piece.length; i++) piece[i] *= Math.min(1, i / rise, (piece.length - 1 - i) / fall);
    const { pitch, mouth, pace } = voice.main;
    const part = tidy(await perform(piece, voice, { pitch: pitch * higher, mouth, pace }), CUT.under + 6);
    for (const one of part) spoken.push(one);
  }
  return levelled(Float32Array.from(spoken), LEVEL + ADLIBS.default + 2);
}

async function save(samples, file) {
  const input = Buffer.from(samples.buffer);
  // Straight to the file: a WAV sent down a pipe never learns its own length.
  await ffmpeg([...RAW, '-i', '-', '-c:a', 'pcm_s16le', file], input);
}

const files = (await readdir(from)).filter(name => name.endsWith('.wav'));
if (process.argv.includes('--auditions')) {
  const out = path.join(root, 'auditions');
  await mkdir(out, { recursive: true });
  const picks = {
    you: ['tired-4', 'pleading-1', 'alarmed-1', 'confused-2', 'adlib-nervouslaugh'],
    boss: ['cheerful-1', 'dissmisive-1', 'scheming-2', 'grand-1', 'adlib-bellylaugh'],
  };
  const jobs = Object.keys(picks).flatMap(who => ['mild', 'main', 'wild'].map(how => [who, how]));
  await together(jobs, async ([who, strength]) => {
    const joined = [];
    for (const take of picks[who]) {
      for (const one of await make(`${who}-${take}.wav`, strength)) joined.push(one);
      for (let i = 0; i < 0.5 * RATE; i++) joined.push(0);
    }
    await save(Float32Array.from(joined), path.join(out, `${who}-${strength}.wav`));
  });
  console.log('Wrote media/dialogue/auditions');
} else {
  await mkdir(path.join(root, 'finished'), { recursive: true });
  await together(files, async file => {
    const samples = await make(file);
    const name = RENAME.reduce((text, [a, b]) => text.replace(a, b), file.replace('.wav', ''));
    await save(samples, path.join(root, 'finished', `${name}.wav`));
  });
  await together(Object.keys(MADE), async name =>
    save(await assemble(name), path.join(root, 'finished', `${name}.wav`)),
  );
  console.log(
    `Finished ${files.length + Object.keys(MADE).length} takes. Put them in the game with: npm run import-voices`,
  );
}
