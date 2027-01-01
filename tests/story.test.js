// The words of the story: every id exists, the facts are all there, and the old story is gone.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ACHIEVEMENTS } from '../src/data/achievements.js';
import { FINDS } from '../src/data/finds.js';
import { LOGS, MEMOS } from '../src/data/memos.js';
import { LEDGER_CHIRP, SPEECH } from '../src/data/audio.js';
import { LIFE } from '../src/data/cinema.js';
import * as story from '../src/data/story.js';
import { bossLife, createSprings } from '../src/render/life.js';
import { syllables } from '../src/ui/speech.js';
import { act, begin } from '../src/sim/commands.js';
import { LANDING } from '../src/data/landing.js';
import { hourAt } from '../src/world/clock.js';
import { generate } from '../src/world/generate.js';

const { BRIEFING, chat, CREW, JOKES, LINES, SPEAKERS, WELCOME } = story;
const words = [
  ...Object.values(LINES).map(line => line.text),
  ...JOKES.map(line => line.text),
  ...MEMOS.flatMap(memo => [memo.title, memo.text]),
  ...LOGS.map(log => log.text),
  ...FINDS.map(find => find.line),
  ...ACHIEVEMENTS.flatMap(row => [row.name, row.text, row.line]),
];

test('every spoken line has a speaker, a unique id and room to type', () => {
  for (const [id, { who, text }] of Object.entries(LINES)) {
    assert.ok(SPEAKERS[who], id);
    assert.ok(text.length > 4 && text.length < 130, `${id}: ${text.length}`);
  }
  for (const id of [...BRIEFING, ...WELCOME, ...CREW]) assert.ok(LINES[id], id);
  const ids = [...Object.keys(LINES), ...JOKES.map(line => line.id), ...MEMOS.map(memo => memo.key)];
  assert.equal(new Set(ids).size, ids.length);
});

test('the briefing alone tells a new player who they are, and why the job is a planet', () => {
  const text = BRIEFING.map(id => LINES[id].text).join(' ');
  for (const fact of ['BCI', '$15', 'promotion', 'boss sent you', 'whole planet', 'Earth rocket'])
    assert.ok(text.includes(fact), fact);
});

test('nothing is left of the old story', () => {
  const old =
    /founding day|clause (14|fourteen)|red planet sanitation|colonist|cryosleep|wake list|occupancy/i;
  for (const text of words) assert.doesNotMatch(text, old);
  const files = ['index.html'];
  for (const dir of ['src/ui', 'src/data', 'src/sim', 'src/render'])
    files.push(
      ...readdirSync(dir, { recursive: true })
        .filter(file => /\.(js|css)$/.test(file))
        .map(file => `${dir}/${file.replaceAll('\\', '/')}`),
    );
  for (const file of files) {
    if (file === 'src/sim/layout.js') continue; // `occupancy` is what stands on a cell.
    assert.doesNotMatch(
      readFileSync(file, 'utf8'),
      /founding day|clause 14|red planet sanitation|colonist/i,
      file,
    );
  }
});

test('nobody mentions a world or an ending the player has not been told about', () => {
  for (const text of words) assert.doesNotMatch(text, /venus|mercury|pluto|\bCEO\b/i);
});

test('Ledger always has something to say, fits it to the moment and does not repeat himself', () => {
  const heard = new Map();
  const facts = { hour: 22, share: 0.001, storm: false, robots: 0, level: 0, promoted: false };
  const said = [];
  for (let i = 0; i < 12; i++) {
    const line = chat(facts, heard);
    heard.set(line.id, (heard.get(line.id) ?? 0) + 1);
    said.push(line.id);
  }
  assert.equal(new Set(said).size, said.length);
  assert.ok(said.slice(0, 3).includes('chat.night'));
  assert.ok(!said.includes('chat.senior') && !said.includes('chat.storm'));
});

test('a scene is remembered for the contractor who saw it', () => {
  const s = begin(generate(0));
  act(s, { id: 1, type: 'seen', scene: 'opening' });
  assert.deepEqual(s.players[0].seen, { opening: true });
  assert.throws(() => act(s, { id: 1, type: 'seen', scene: 'anything' }), /Unknown/);
});

test('the hour follows the sun, and the bunk wakes you in the morning', () => {
  const p = [0, 0, 1];
  assert.ok(Math.abs(hourAt({ time: 0 }, p) - 14.5) < 0.1);
  const quarter = LANDING.sol / 4;
  assert.ok(Math.abs(hourAt({ time: quarter }, p) - 20.5) < 0.1);
  const morning = ((LANDING.morningAngle - LANDING.initialSunAngle) * LANDING.sol) / (2 * Math.PI);
  const hour = hourAt({ time: 0, skyOffset: morning + LANDING.sol }, p);
  assert.ok(hour > 6 && hour < 9, `${hour}`);
});

test('talking keeps time with the text, and the player and the boss do not sound alike', () => {
  const { type, gap, longest } = SPEECH;
  for (const [id, { who, text }] of Object.entries(LINES)) {
    if (who === 'ledger') continue;
    const said = syllables(text, who);
    assert.ok(said.length, id);
    assert.deepEqual(said, syllables(text, who), `${id} always sounds the same`);
    said.forEach((one, i) => {
      if (i) assert.ok(one.at - said[i - 1].at >= gap - 1e-9, id);
      assert.ok(one.seconds > 0 && one.seconds <= longest + 1e-9, id);
    });
    // It never outlasts the typing by more than its last syllable.
    assert.ok(said.at(-1).at < text.length / type, id);
  }
  const pitch = who => {
    const all = syllables(LINES['opening.mars'].text, who);
    return all.reduce((sum, one) => sum + one.hz, 0) / all.length;
  };
  assert.ok(pitch('you') > pitch('boss') * 1.4);
  assert.ok(!SPEECH.voices.ledger, 'without a recording, Ledger chirps once');
  const chirp = Math.max(...LEDGER_CHIRP.map(([, , , seconds, , delay = 0]) => seconds + delay));
  assert.ok(chirp >= 0.1 && chirp <= 0.2);
});

test('the life on top of a pose stays small, and springs settle where they are sent', () => {
  const springs = createSprings();
  assert.deepEqual(springs.to('a', [0], 0.016, LIFE.hands), [0]);
  let past = 0;
  let at;
  for (let i = 0; i < 240; i++) {
    [at] = springs.to('a', [1], i % 9 ? 0.016 : 0.1, LIFE.hands);
    past = Math.max(past, at);
  }
  assert.ok(Math.abs(at - 1) < 0.001 && past > 1.02 && past < 1.2);
  const cup = { right: [-0.29, -0.3, 1.17], rightHand: 'hold', left: [0.2, -0.3, 1.06], board: true };
  for (let t = 0; t < 30; t += 0.05)
    for (const voice of [0, 1]) {
      const alive = bossLife(cup, t, { voice, heard: 0 });
      for (const side of ['left', 'right'])
        alive[side].forEach((v, i) => assert.ok(Math.abs(v - cup[side][i]) < 0.03, `${side} spills`));
      assert.ok(alive.mouth >= 0 && (voice || !alive.mouth));
    }
});
