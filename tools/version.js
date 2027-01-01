// Works out the version number, such as 0.3.12. The last part is how many commits there
// have been since START, so every commit to main raises it and nobody has to remember to.
//   node tools/version.js            what this folder would show
//   node tools/version.js --release  without -dev, for the machine that serves the game
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// To move on to 0.4, change SERIES and set START to the latest commit on main.
const SERIES = '0.3';
const START = '8359cd5bcecbbe57065339a463c4b515297f2288';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const runGit = (...args) =>
  execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

function onMain(git) {
  try {
    git('merge-base', '--is-ancestor', 'HEAD', 'origin/main');
    return !git('status', '--porcelain', '--untracked-files=no');
  } catch {
    return false;
  }
}

// number is always plain, because an installer needs that. text is what players see: -dev
// means it holds work that is not on main, so a report about it may not match anybody else's.
// Returns null when there is no Git history to count.
export function gameVersion({ release = false, git = runGit } = {}) {
  let commits;
  try {
    commits = git('rev-list', '--count', `${START}..HEAD`);
  } catch {
    return null;
  }
  const number = `${SERIES}.${commits}`;
  return { number, text: release || onMain(git) ? number : `${number}-dev` };
}

// What the page reads from version.json.
export const versionFile = options => JSON.stringify({ version: gameVersion(options)?.text ?? '' });

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log(versionFile({ release: process.argv.includes('--release') }));
