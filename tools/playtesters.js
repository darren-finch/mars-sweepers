// Counts confirmed bugs and accepted suggestions for each playtester. PowerShell: npm run playtesters
// Needs the GitHub CLI, signed in. It only reads.
import { execFileSync } from 'node:child_process';
import { ACCEPTED, CONFIRMED, countReports, TESTER_OVER } from './bug-reports.js';

// Pull requests come back from the same address, so they are left out.
const PICK =
  '.[] | select(.pull_request | not) | {number, id: .user.id, login: .user.login, type: .user.type}';

function gh(...args) {
  try {
    return execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  } catch (error) {
    if (error.code === 'ENOENT') console.error('Install the GitHub CLI first: https://cli.github.com');
    process.exit(1);
  }
}

const owner = gh('api', 'repos/{owner}/{repo}', '--jq', '.owner.login').trim();
const labelled = label =>
  gh('api', '--paginate', `repos/{owner}/{repo}/issues?state=all&labels=${label}&per_page=100`, '--jq', PICK)
    .split('\n')
    .filter(Boolean)
    .map(line => JSON.parse(line));
const people = countReports({ bugs: labelled(CONFIRMED), suggestions: labelled(ACCEPTED) }, { owner });

if (!people.length) console.log(`No playtester has an issue labelled "${CONFIRMED}" or "${ACCEPTED}" yet.`);
if (people.length) console.log('Total  Bugs  Suggestions  Playtester');
for (const { login, bugs, suggestions, count, earned } of people)
  console.log(
    `${String(count).padStart(5)}${String(bugs).padStart(6)}${String(suggestions).padStart(13)}  ${login}${earned ? '  <- TESTER account earned' : ''}`,
  );
console.log(
  `\nA TESTER account needs more than ${TESTER_OVER} in total. README, Playtesters, says how to give one.`,
);
