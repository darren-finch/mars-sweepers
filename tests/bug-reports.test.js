import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {
  countReports,
  TESTER_OVER,
  hasImageOrReason,
  imageAction,
  NEEDS_IMAGE,
} from '../tools/bug-reports.js';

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

let number = 0;
const reports = (id, login, n, type = 'User') =>
  Array.from({ length: n }, () => ({ number: ++number, id, login, type }));

test('a TESTER account takes more than 25, bugs and suggestions together', () => {
  const people = countReports(
    {
      bugs: [
        ...reports(1, 'almost', 25),
        ...reports(2, 'there', 20),
        ...reports(3, 'Owner', 40),
        ...reports(4, 'helper[bot]', 40, 'Bot'),
        { number: ++number, id: null, login: null, type: null },
      ],
      suggestions: [...reports(2, 'renamed', 6), ...reports(5, 'ideas', 2)],
    },
    { owner: 'owner' },
  );
  assert.deepEqual(people, [
    { login: 'there', bugs: 20, suggestions: 6, count: 26, earned: true },
    { login: 'almost', bugs: 25, suggestions: 0, count: 25, earned: false },
    { login: 'ideas', bugs: 0, suggestions: 2, count: 2, earned: false },
  ]);
});

test('an issue that is both confirmed and accepted counts once', () => {
  const [issue] = reports(1, 'tester', 1);
  const [person] = countReports({ bugs: [issue], suggestions: [issue] });
  assert.deepEqual(person, { login: 'tester', bugs: 1, suggestions: 0, count: 1, earned: false });
});

test('both forms and the README promise a TESTER account for the number that is counted', () => {
  for (const file of [
    '.github/ISSUE_TEMPLATE/bug-report.yml',
    '.github/ISSUE_TEMPLATE/suggestion.yml',
    'README.md',
  ]) {
    const text = fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    assert.match(
      text,
      new RegExp(`more than ${TESTER_OVER} confirmed bugs and accepted suggestions`, 'i'),
      file,
    );
    assert.match(text, /TESTER account/, file);
    assert.doesNotMatch(text, /(earn|gives you|Your) (a )?\**DEV account/, file);
  }
  const readme = fs.readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  assert.match(readme, /^## Playtesters$/m, 'the forms link to this heading');
});
