// Which co-op servers exist, and the few questions they answer over plain requests.
// config.json is written by the machine that serves the page. Without it the game
// is single player only.
import { COOP } from '../data/coop.js';

const SITE_MS = 4000; // How long the title screen waits for the live site.

async function fetchConfig(url, options) {
  const response = await fetch(url, { cache: 'no-store', ...options });
  return response.ok ? response.json() : null;
}

// The Windows app holds a small config that names the live site, and asks the site for
// the current one. Without an answer it goes by the copy it was packed with.
async function fromSite(packed) {
  let live = null;
  try {
    live = await fetchConfig(new URL('/config.json', packed.site), { signal: AbortSignal.timeout(SITE_MS) });
  } catch {
    // Offline, or the site is down. Single player still works.
  }
  const config = live?.servers?.length ? live : packed;
  return {
    ...config,
    site: packed.site,
    // The site lists its servers as /s1, which means nothing to a page that lives elsewhere.
    servers: (config.servers ?? []).map(server => ({
      ...server,
      url: new URL(server.url, packed.site).href,
    })),
  };
}

export async function loadConfig() {
  try {
    let config = await fetchConfig('config.json');
    if (!config) return null;
    if (config.site && new URL(config.site).origin !== location.origin) config = await fromSite(config);
    // A friend running the game on their own computer can point at a tunneled
    // co-op server with ?server=http://host:port
    const override = new URLSearchParams(location.search).get('server');
    if (override) {
      const url = new URL(override);
      if (url.protocol === 'http:' || url.protocol === 'https:')
        config.servers = [{ id: '1', name: 'This computer', url: url.href.replace(/\/$/, '') }];
    }
    return config.servers?.length ? config : null;
  } catch {
    return null;
  }
}

export function createServers(servers, account) {
  const base = server => new URL(server.url.replace(/\/?$/, '/'), location.href);

  // A refused error was the server's own answer. Any other one is worth another try.
  // `file` asks for bytes instead of an answer in words.
  async function ask(server, path, { token, file = false, ...options } = {}) {
    let response;
    try {
      response = await fetch(new URL(path, base(server)), {
        signal: AbortSignal.timeout(10_000),
        ...options,
        headers: {
          Authorization: `Bearer ${token ?? (await account.token())}`,
          ...(options.body && {
            'Content-Type':
              typeof options.body === 'string' ? 'application/json' : 'application/octet-stream',
          }),
        },
      });
    } catch (error) {
      if (error.constructor === Error) throw error;
      throw new Error('The co-op server isn’t answering. Try again in a minute.');
    }
    if (response.ok && file)
      try {
        return new Uint8Array(await response.arrayBuffer());
      } catch {
        throw new Error('The connection was lost. Try again.');
      }
    const data = await response.json().catch(() => ({}));
    if (response.ok) return data;
    const error = new Error(data.error ?? 'The co-op server had a problem.');
    error.refused = response.status < 500;
    throw error;
  }

  // Accounts are the same on every server, so any that answers will do. `near` is the
  // code of the world being played, whose server has the freshest figures.
  async function anywhere(path, { near, ...options }) {
    const first = near && servers.find(({ id }) => id === near[0]);
    let failure;
    for (const server of first ? [first, ...servers.filter(other => other !== first)] : servers)
      try {
        return await ask(server, path, options);
      } catch (error) {
        if (error.refused) throw error;
        failure = error;
      }
    throw failure;
  }

  // The healthy server with the fewest people on it.
  async function quietest() {
    const health = await Promise.all(
      servers.map(async server => {
        try {
          const url = new URL('health', base(server));
          const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(5000) });
          return { server, ...(await response.json()) };
        } catch {
          return { server, ok: false };
        }
      }),
    );
    const best = health.filter(h => h.ok).sort((a, b) => a.players - b.players)[0];
    if (!best) throw new Error('The co-op server isn’t answering. Try again in a minute.');
    return best.server;
  }

  // The first character of an invite code names its server.
  function serverOf(code) {
    const server = servers.find(({ id }) => id === code[0]);
    if (!server) throw new Error('No world has that invite code.');
    return server;
  }

  return {
    // `whole` is false when a server did not answer, so its worlds are missing.
    async list() {
      const lists = await Promise.allSettled(servers.map(server => ask(server, 'worlds')));
      if (lists.every(list => list.status === 'rejected')) throw lists[0].reason;
      return {
        worlds: lists.flatMap(list => list.value ?? []),
        whole: lists.every(list => list.status === 'fulfilled'),
      };
    },
    // Sends a packed world to a server, for others to join.
    async open(body) {
      const signal = AbortSignal.timeout(COOP.moveMs);
      return ask(await quietest(), 'worlds/open', { method: 'POST', body, signal });
    },
    fetch: code =>
      ask(serverOf(code), `worlds/${code}/save`, { file: true, signal: AbortSignal.timeout(COOP.moveMs) }),
    remove: code => ask(serverOf(code), `worlds/${code}`, { method: 'DELETE' }),
    // The account's profile. `pass` is { token, near }, so a request can never go out
    // under a sign-in that changed a moment ago.
    profile: pass => anywhere('profile', pass),
    changeProfile: (change, pass) =>
      anywhere('profile', { ...pass, method: 'POST', body: JSON.stringify(change) }),
    // keepalive lets the last report outlive a closing page.
    report: (record, pass) =>
      anywhere('profile/report', {
        ...pass,
        method: 'POST',
        body: JSON.stringify({ record }),
        keepalive: true,
      }),
    socketFor(code) {
      const url = new URL('play', base(serverOf(code)));
      url.protocol = url.protocol.replace('http', 'ws');
      return url.href;
    },
  };
}
