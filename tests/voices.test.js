// The recorded voices: every line of the story plays its own, and Ledger fits his mood.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readdir, stat } from 'node:fs/promises';
import { test } from 'node:test';
import { MEMOS } from '../src/data/memos.js';
import { JOKES, LINES } from '../src/data/story.js';
import { TUTORIAL } from '../src/data/tutorial.js';
import { EXTRAS, MOODS, OWN, PLAIN, REMARKS } from '../src/data/voice.js';
import { takesFor } from '../src/ui/voices.js';

const media = new URL('../media/voice/', import.meta.url);
const list = JSON.parse(readFileSync(new URL('voices.json', media)));
// Names still to be recorded. Their lines play what there is until then.
const MISSING = [];

test('every recording is in the game, small, and short enough for a line', async () => {
  const files = (await readdir(media)).filter(name => name.endsWith('.ogg'));
  assert.deepEqual(files.map(name => name.replace('.ogg', '')).sort(), Object.keys(list).sort());
  let bytes = 0;
  for (const file of files) bytes += (await stat(new URL(file, media))).size;
  assert.ok(bytes < 3 * 2 ** 20, `${bytes}`);
  for (const [name, seconds] of Object.entries(list)) assert.ok(seconds > 0.2 && seconds < 5, name);
});

test('every line of the story plays its own recording, the same one every time', () => {
  assert.deepEqual(Object.keys(OWN).sort(), Object.keys(LINES).sort());
  for (const [id, { who }] of Object.entries(LINES)) {
    const takes = takesFor({ id, who }, list);
    assert.ok(takes.length, `${id} is silent`);
    assert.deepEqual(
      takes,
      takesFor({ id, who }, list, takes[0], () => 0.99),
      id,
    );
    for (const take of OWN[id]) {
      const name = `${who}-${take}`;
      assert.ok(name in list || MISSING.includes(name), name);
    }
  }
  // What the player and the boss say was acted for that line, so no two lines share it.
  const acted = Object.keys(LINES).filter(id => LINES[id].who !== 'ledger');
  const used = acted.flatMap(id => OWN[id].map(take => `${LINES[id].who}-${take}`));
  assert.equal(new Set(used).size, used.length);
});

test('Ledger picks from the mood of what he says, and never the same twice running', () => {
  const known = new Set([
    ...JOKES.map(line => line.id),
    ...MEMOS.map(memo => memo.key),
    ...TUTORIAL.map(line => line.id),
  ]);
  const listed = Object.values(MOODS).flat();
  for (const id of listed) assert.ok(known.has(id), id);
  assert.equal(new Set(listed).size, listed.length, 'one mood each');
  const moods = [...Object.keys(MOODS), PLAIN];
  for (const mood of moods) {
    const takes = Object.keys(list).filter(name => name.startsWith(`ledger-${mood}-`));
    assert.ok(takes.length >= 4, mood);
    for (const extra of EXTRAS[mood]) assert.ok(`ledger-${extra}` in list, extra);
  }
  let last = '';
  for (let i = 0; i < 200; i++) {
    const [take] = takesFor({ id: 'chat.broom', who: 'ledger' }, list, last);
    assert.match(take, /^ledger-insult-/);
    assert.notEqual(take, last);
    last = take;
  }
  assert.match(takesFor({ id: 'has:smelter:1', who: 'ledger' }, list)[0], /^ledger-deadpan-/);
  // An achievement has no id.
  const [remark] = takesFor({ who: 'ledger' }, list);
  assert.ok(REMARKS.includes(remark.split('-')[1]));
});

test('with nothing recorded, and for an old log, there is nothing to play', () => {
  assert.deepEqual(takesFor({ id: 'opening.ask', who: 'you' }, {}), []);
  assert.deepEqual(takesFor({ id: 'chat.broom', who: 'ledger' }, {}), []);
  assert.deepEqual(takesFor({ who: 'log' }, list), []);
});
