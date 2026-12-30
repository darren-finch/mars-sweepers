// Which co-op servers exist, and the few questions they answer over plain requests.
// config.json is written by the machine that serves the page. Without it the game
// is single player only.
export async function loadConfig() {
  try {
    const response = await fetch('config.json', { cache: 'no-store' });
    if (!response.ok) return null;
    const config = await response.json();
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

  async function ask(server, path, options = {}) {
    let response;
    try {
      response = await fetch(new URL(path, base(server)), {
        signal: AbortSignal.timeout(10_000),
        ...options,
        headers: {
          Authorization: `Bearer ${await account.token()}`,
          ...(options.body && { 'Content-Type': 'application/json' }),
        },
      });
    } catch (error) {
      if (error.constructor === Error) throw error;
      throw new Error('The co-op server isn’t answering. Try again in a minute.');
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error ?? 'The co-op server had a problem.');
    return data;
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
    async list() {
      const lists = await Promise.allSettled(servers.map(server => ask(server, 'worlds')));
      if (lists.every(list => list.status === 'rejected')) throw lists[0].reason;
      return lists.flatMap(list => list.value ?? []);
    },
    async create(world) {
      return ask(await quietest(), 'worlds', { method: 'POST', body: JSON.stringify(world) });
    },
    remove: code => ask(serverOf(code), `worlds/${code}`, { method: 'DELETE' }),
    socketFor(code) {
      const url = new URL('play', base(serverOf(code)));
      url.protocol = url.protocol.replace('http', 'ws');
      return url.href;
    },
  };
}
