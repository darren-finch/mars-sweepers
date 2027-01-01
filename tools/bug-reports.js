// The rules for playtesters' bug reports. No network in here, so tests can use it.

// Only people with write access can add labels, so nobody can confirm their own report.
export const CONFIRMED = 'confirmed';
export const NEEDS_IMAGE = 'needs image';

// A DEV skin is for more than this many confirmed reports.
export const DEV_SKIN_OVER = 25;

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

// Counts reports for each person, most first. Grouped by id, because people can rename themselves.
export function countReports(issues, { owner = '' } = {}) {
  const people = new Map();
  for (const { id, login, type } of issues) {
    if (!id || type === 'Bot' || login.toLowerCase() === owner.toLowerCase()) continue;
    const person = people.get(id) ?? { login, count: 0 };
    person.count++;
    people.set(id, person);
  }
  return [...people.values()]
    .map(person => ({ ...person, earned: person.count > DEV_SKIN_OVER }))
    .sort((a, b) => b.count - a.count || a.login.localeCompare(b.login));
}
