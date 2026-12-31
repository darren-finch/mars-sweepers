// Who is asking. Supabase signs players in; this only checks what they show us.
import { createHash } from 'node:crypto';
import { COOP } from '../src/data/coop.js';
import { projectUrl } from '../src/net/address.js';

const REMEMBER_MS = 60_000;

export function cleanName(name) {
  // Letters, numbers and simple punctuation from any language, on one line.
  const text = String(name ?? '')
    .replace(/[^\p{L}\p{N} ._'-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  return [...text].slice(0, COOP.nameLength).join('');
}

// Refuses to start without real accounts, unless guests were asked for by name.
export function createAccounts({ url, key, guests = false }) {
  if (!url && !guests)
    throw new Error('Set SUPABASE_URL and SUPABASE_KEY, or pass --guests to test on this computer.');
  if (url && !key) throw new Error('SUPABASE_KEY is missing.');
  const recent = new Map();

  async function ask(token) {
    const response = await fetch(`${projectUrl(url)}/auth/v1/user`, {
      headers: { apikey: key, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8000),
    }).catch(() => ({ status: 503 }));
    if (response.status >= 500)
      throw Object.assign(new Error('Sign-in is not answering. Try again in a minute.'), { status: 503 });
    if (!response.ok) return null;
    const user = await response.json();
    if (!user.id) return null;
    return { account: user.id, name: cleanName(user.user_metadata?.display_name) || 'Contractor' };
  }

  async function identify(token) {
    if (typeof token !== 'string' || !token || token.length > 8192) throw new Error('Sign in first.');
    if (!url) {
      const name = token.startsWith('guest:') && cleanName(token.slice(6));
      if (!name) throw new Error('Choose a name first.');
      return { account: `guest:${name.toLowerCase()}`, name };
    }
    const id = createHash('sha256').update(token).digest('hex');
    const known = recent.get(id);
    if (known && known.until > Date.now()) return known.who;
    const who = await ask(token);
    if (!who) throw new Error('Your sign-in has run out. Sign in again.');
    if (recent.size > 1000) recent.clear();
    recent.set(id, { who, until: Date.now() + REMEMBER_MS });
    return who;
  }

  // Somebody changed their name, so forget the old one.
  identify.rename = (account, name) => {
    for (const { who } of recent.values()) if (who.account === account) who.name = name;
  };
  return identify;
}
