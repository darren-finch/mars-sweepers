// Settings from .env in the project folder. A variable already set in the shell wins.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isSecretKey } from '../server/profiles.js';
import { projectUrl } from '../src/net/address.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function loadEnv() {
  try {
    process.loadEnvFile(path.join(ROOT, '.env'));
  } catch {
    // There is no .env yet.
  }
  return process.env;
}

// Everything here ends up on players' computers, so a secret must never get in.
function publicKey(env) {
  if (env.SUPABASE_KEY && isSecretKey(env.SUPABASE_KEY))
    throw new Error('SUPABASE_KEY holds a secret key. Put the publishable one there instead.');
  return env.SUPABASE_KEY;
}

// What the page needs to find co-op on this computer. The live site has its own.
export function localConfig(env) {
  const guests = !env.SUPABASE_URL;
  return {
    servers: [
      {
        id: '1',
        name: 'This computer',
        url: env.COOP_URL || `http://localhost:${env.COOP_PORT || 8101}`,
      },
    ],
    guests,
    ...(!guests && { supabaseUrl: projectUrl(env.SUPABASE_URL), supabaseKey: publicKey(env) }),
  };
}

// The address of the live game, or '' when .env does not name one.
export function liveSite(env) {
  const given = (env.LIVE_SITE || env.DOMAIN || '').trim();
  if (!given) return '';
  const text = given.includes('://') ? given : `https://${given}`;
  const url = URL.canParse(text) ? new URL(text) : null;
  if (url && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(url.hostname)) return '';
  if (url?.protocol !== 'https:')
    throw new Error('LIVE_SITE must be an https address, such as https://example.com.');
  return url.origin;
}

// What the Windows app is packed with. It asks the site for the rest each time it starts,
// and falls back on this copy when the site can't be reached.
export function liveConfig(env) {
  const site = liveSite(env);
  if (!site)
    throw new Error(
      'This would only find a co-op server on this computer. Set LIVE_SITE in .env to the address of the live game, or run npm run desktop-build -- --local if that is what you want.',
    );
  if (!env.SUPABASE_URL) return { site, servers: [] };
  const servers = Array.from({ length: +env.PROCESSES || 2 }, (_, i) => ({
    id: `${i + 1}`,
    name: `Home ${i + 1}`,
    url: `/s${i + 1}`,
  }));
  return { site, servers, supabaseUrl: projectUrl(env.SUPABASE_URL), supabaseKey: publicKey(env) };
}

// The Windows app uses the live game, unless DESKTOP_SERVER is local. So does npm run
// desktop, but somebody without a live game of their own still gets a window that works.
export const packedConfig = env => (env.DESKTOP_SERVER === 'local' ? localConfig(env) : liveConfig(env));
export const devConfig = env =>
  env.DESKTOP_SERVER !== 'live' && !liveSite(env) ? localConfig(env) : packedConfig(env);
