import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import { PLAYLIST } from '../src/data/audio.js';
import { nextTrack, waitSeconds } from '../src/ui/music.js';

const media = new URL('../media/music/', import.meta.url);
const list = JSON.parse(await readFile(new URL('tracks.json', media)));

test('the menu has its own looping track and a world has ten others', async () => {
  assert.equal(list.menu.id, PLAYLIST.menu);
  assert.equal(list.menu.loop, true);
  assert.deepEqual(
    list.tracks.map(track => track.id),
    PLAYLIST.tracks,
  );
  assert.equal(list.tracks.length, 10);
  const files = await readdir(media);
  for (const track of [list.menu, ...list.tracks]) {
    assert.ok(files.includes(`${track.id}.ogg`), `${track.id} is missing`);
    const { size } = await stat(new URL(`${track.id}.ogg`, media));
    assert.ok(size > 200_000, `${track.id} is too small`);
    if (track.id === 'menu') assert.ok(track.seconds >= 90 && track.seconds <= 120);
    else assert.ok(track.seconds >= 120 && track.seconds <= 180, `${track.id} is ${track.seconds}s`);
  }
});

test('in-game music never repeats the last track and waits between songs', () => {
  const ids = PLAYLIST.tracks;
  let last = ids[0];
  for (let i = 0; i < 40; i++) {
    const pick = nextTrack(ids, last, () => 0);
    assert.notEqual(pick, last);
    last = pick;
  }
  assert.equal(nextTrack(['only'], 'only'), 'only');
  assert.equal(
    waitSeconds(45, 120, () => 0),
    45,
  );
  assert.equal(
    waitSeconds(45, 120, () => 1),
    120,
  );
  assert.ok(PLAYLIST.gapMin >= 30 && PLAYLIST.gapMax > PLAYLIST.gapMin);
});
