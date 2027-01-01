// Run by .github/workflows/check-bug-report.yml when a bug report is opened or edited.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { imageAction, NEEDS_IMAGE } from './bug-reports.js';

const { issue } = JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
const action = imageAction(issue);
const gh = (...args) => execFileSync('gh', args, { stdio: 'inherit' });
const number = String(issue.number);

if (action === 'ask') {
  gh(
    'label',
    'create',
    NEEDS_IMAGE,
    '--color',
    'fbca04',
    '--description',
    'Waiting for a screenshot',
    '--force',
  );
  gh('issue', 'edit', number, '--add-label', NEEDS_IMAGE);
  gh(
    'issue',
    'comment',
    number,
    '--body',
    'Thank you for the report. Please edit it to add at least one image, or tick **Not applicable** if a picture would not show the bug.',
  );
}
if (action === 'clear') gh('issue', 'edit', number, '--remove-label', NEEDS_IMAGE);
console.log(`Report ${number}: ${action ?? 'nothing to do'}`);
