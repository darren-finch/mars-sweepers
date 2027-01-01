import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { gameVersion, versionFile } from '../tools/version.js';

// A stand-in for Git: how many commits, whether they are on main, and any edited files.
const fake = ({ commits = '12', main = true, edited = '' } = {}) =>
  function git(command) {
    if (command === 'rev-list') return commits;
    if (command === 'merge-base' && !main) throw new Error('not on main');
    return command === 'status' ? edited : '';
  };

test('each commit raises the last part of the version', () => {
  assert.deepEqual(gameVersion({ git: fake() }), { number: '0.3.12', text: '0.3.12' });
  assert.equal(gameVersion({ git: fake({ commits: '13' }) }).text, '0.3.13');
});

test('work that is not on main says so, but an installer still gets a plain number', () => {
  const dev = { number: '0.3.12', text: '0.3.12-dev' };
  assert.deepEqual(gameVersion({ git: fake({ main: false }) }), dev);
  assert.deepEqual(gameVersion({ git: fake({ edited: ' M src/main.js' }) }), dev);
  assert.equal(gameVersion({ release: true, git: fake({ main: false }) }).text, '0.3.12');
});

test('without Git there is no version, and nothing breaks', () => {
  const git = () => {
    throw new Error('no git');
  };
  assert.equal(gameVersion({ git }), null);
  assert.equal(versionFile({ git }), '{"version":""}');
});

test('the main menu and the pause menu both have a place for it', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const [title, pause] = [html.indexOf('id="homeScreen"'), html.indexOf('<dialog id="menu"')];
  const places = [...html.matchAll(/class="version"/g)].map(({ index }) => index);
  assert.equal(places.length, 2);
  assert.ok(places[0] > title && places[0] < html.indexOf('id="worldsScreen"'));
  assert.ok(places[1] > pause && places[1] < html.indexOf('</dialog>', pause));
});
