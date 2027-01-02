// The rules for playtesters' bug reports and suggestions. No network in here, so tests can use it.
import { REPORTS } from '../src/data/reports.js';

// Only people with write access can add labels, so nobody can confirm their own report.
export const CONFIRMED = 'confirmed'; // a real bug
export const ACCEPTED = 'accepted'; // a suggestion worth doing
export const NEEDS_IMAGE = 'needs image';

// A TESTER account is for this many, bugs and suggestions together. The forms, the README and
// the locker in the game say so too.
export const TESTER_AT = REPORTS.needed;

const IMAGE = /!\[[^\]]*\]\([^)\s]+|<img\s[^>]*src=|https:\/\/github\.com\/user-attachments\/assets\//i;
const NOT_APPLICABLE = /^\s*[-*] \[x\] Not applicable/im;

// An image counts wherever it is, because some people paste it into the description.
export const hasImageOrReason = body => IMAGE.test(body ?? '') || NOT_APPLICABLE.test(body ?? '');

// What to do about a report: 'ask' for an image, 'clear' the label, or nothing.
export function imageAction({ body, labels = [] }) {
  const asked = labels.some(({ name }) => name === NEEDS_IMAGE);
  if (hasImageOrReason(body)) return asked ? 'clear' : null;
  return asked ? null : 'ask';
}

// Counts confirmed bugs and accepted suggestions for each person, most first.
// Grouped by id, because people can rename themselves. An issue in both lists counts once, as a bug.
export function countReports({ bugs = [], suggestions = [] }, { owner = '' } = {}) {
  const seen = new Set();
  const people = new Map();
  const all = [...bugs.map(issue => [issue, 'bugs']), ...suggestions.map(issue => [issue, 'suggestions'])];
  for (const [{ number, id, login, type }, kind] of all) {
    if (seen.has(number)) continue;
    seen.add(number);
    if (!id || type === 'Bot' || login.toLowerCase() === owner.toLowerCase()) continue;
    const person = people.get(id) ?? { login, bugs: 0, suggestions: 0, count: 0 };
    person[kind]++;
    person.count++;
    people.set(id, person);
  }
  return [...people.values()]
    .map(person => ({ ...person, earned: person.count >= TESTER_AT }))
    .sort((a, b) => b.count - a.count || a.login.localeCompare(b.login));
}
