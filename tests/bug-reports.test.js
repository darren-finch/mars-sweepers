import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { countReports, hasImageOrReason, imageAction, NEEDS_IMAGE } from '../tools/bug-reports.js';

const form = fs.readFileSync(new URL('../.github/ISSUE_TEMPLATE/bug-report.yml', import.meta.url), 'utf8');
const notApplicable = form.match(/- label: (Not applicable.*)/)[1].trim();

test('a report needs an image or a ticked Not applicable', () => {
  assert.ok(hasImageOrReason('### Images\n\n![shot](https://example.com/a.png)'));
  assert.ok(hasImageOrReason('<img width="800" alt="shot" src="https://example.com/a.png" />'));
  assert.ok(hasImageOrReason('https://github.com/user-attachments/assets/1234'));
  assert.ok(hasImageOrReason(`### No image?\n\n- [x] ${notApplicable}`));
  assert.ok(hasImageOrReason(`- [X] ${notApplicable}`));
  assert.ok(!hasImageOrReason(`### Images\n\n_No response_\n\n- [ ] ${notApplicable}`));
  assert.ok(!hasImageOrReason(null));
});

test('a reporter is asked once, and the label goes when they fix it', () => {
  const labels = [{ name: 'bug' }, { name: NEEDS_IMAGE }];
  assert.equal(imageAction({ body: 'Broken' }), 'ask');
  assert.equal(imageAction({ body: 'Still broken', labels }), null);
  assert.equal(imageAction({ body: '![a](https://example.com/a.png)', labels }), 'clear');
  assert.equal(imageAction({ body: '![a](https://example.com/a.png)' }), null);
});

test('a DEV skin takes more than 25 confirmed reports', () => {
  const reports = (id, login, n, type = 'User') => Array.from({ length: n }, () => ({ id, login, type }));
  const people = countReports(
    [
      ...reports(1, 'almost', 25),
      ...reports(2, 'there', 25),
      ...reports(2, 'renamed', 1),
      ...reports(3, 'Owner', 40),
      ...reports(4, 'helper[bot]', 40, 'Bot'),
      { id: null, login: null, type: null },
    ],
    { owner: 'owner' },
  );
  assert.deepEqual(people, [
    { login: 'there', count: 26, earned: true },
    { login: 'almost', count: 25, earned: false },
  ]);
});
