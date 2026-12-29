// Signing in. This talks to Supabase's sign-in service directly, which is a handful
// of requests, so the game needs no library and no build step for it.
const STORE = 'ms-account';
const EARLY_S = 60;

const PROBLEMS = {
  invalid_credentials: 'That email and password don’t match.',
  email_not_confirmed: 'Open the link in your email first, then sign in.',
  user_already_exists: 'There is already an account for that email. Sign in instead.',
  weak_password: 'Choose a longer password.',
  email_address_invalid: 'That email address doesn’t look right.',
  email_address_not_authorized: 'This site can’t send email to that address yet.',
  over_email_send_rate_limit: 'Too many emails were sent. Try again in an hour.',
  over_request_rate_limit: 'Too many tries. Wait a minute.',
  same_password: 'Choose a password you haven’t used here before.',
  signup_disabled: 'New accounts are closed for now.',
};

export function createAccount({ supabaseUrl = '', supabaseKey = '', guests = false }) {
  const base = `${supabaseUrl.replace(/\/$/, '')}/auth/v1`;
  let session = read();
  let refreshing = null;

  function read() {
    try {
      return JSON.parse(localStorage.getItem(STORE));
    } catch {
      return null;
    }
  }
  function keep(next) {
    session = next;
    try {
      if (next) localStorage.setItem(STORE, JSON.stringify(next));
      else localStorage.removeItem(STORE);
    } catch {
      // Storage is blocked. The sign-in lasts until the page closes.
    }
  }

  async function ask(path, body, { method = 'POST', token } = {}) {
    let response;
    try {
      response = await fetch(base + path, {
        method,
        headers: {
          apikey: supabaseKey,
          'Content-Type': 'application/json',
          ...(token && { Authorization: `Bearer ${token}` }),
        },
        body: body && JSON.stringify(body),
      });
    } catch {
      throw new Error('Sign-in can’t be reached. Check your connection.');
    }
    const data = await response.json().catch(() => ({}));
    if (response.ok) return data;
    const code = data.error_code ?? data.error;
    const error = new Error(PROBLEMS[code] ?? data.msg ?? data.error_description ?? 'That didn’t work.');
    error.refused = response.status < 500;
    throw error;
  }

  const fromReply = ({ access_token, refresh_token, expires_in, user }) => ({
    access: access_token,
    refresh: refresh_token,
    until: Date.now() / 1000 + Number(expires_in),
    email: user?.email ?? session?.email,
    name: user?.user_metadata?.display_name ?? session?.name,
  });
  const here = () => `?redirect_to=${encodeURIComponent(location.origin + location.pathname)}`;

  return {
    guests,
    get name() {
      return session?.name;
    },
    get email() {
      return session?.email;
    },
    get signedIn() {
      return !!session && !!session.guest === guests;
    },

    // Links in emails come back here with the session after the #.
    async returnFromEmail() {
      const given = new URLSearchParams(location.hash.slice(1));
      if (!given.has('access_token') && !given.has('error_description')) return null;
      history.replaceState(null, '', location.pathname + location.search);
      if (given.has('error_description')) throw new Error('That link has run out. Ask for a new one.');
      const token = given.get('access_token');
      const user = await ask('/user', undefined, { method: 'GET', token });
      keep(fromReply({ ...Object.fromEntries(given), user }));
      return given.get('type');
    },

    playAsGuest(name) {
      keep({ guest: true, name });
    },
    async signIn(email, password) {
      keep(fromReply(await ask('/token?grant_type=password', { email, password })));
    },
    // Returns false when the player has to open an email first.
    async signUp(email, password, name) {
      const reply = await ask(`/signup${here()}`, { email, password, data: { display_name: name } });
      if (!reply.access_token) return false;
      keep(fromReply(reply));
      return true;
    },
    async forgot(email) {
      await ask(`/recover${here()}`, { email });
    },
    async setPassword(password) {
      await ask('/user', { password }, { method: 'PUT', token: await this.token() });
    },
    signOut() {
      const token = session?.access;
      keep(null);
      if (token) ask('/logout?scope=local', undefined, { token }).catch(() => {});
    },

    // A sign-in that is still good for at least a minute.
    async token() {
      if (!session) throw new Error('Sign in first.');
      if (session.guest) return `guest:${session.name}`;
      if (session.until - EARLY_S > Date.now() / 1000) return session.access;
      // A refresh code works once, so two callers must share one request.
      refreshing ??= ask('/token?grant_type=refresh_token', { refresh_token: session.refresh })
        .then(reply => keep(fromReply(reply)))
        .catch(error => {
          if (!error.refused) throw error;
          keep(null);
          throw new Error('Your sign-in has run out. Sign in again.');
        })
        .finally(() => (refreshing = null));
      await refreshing;
      return session.access;
    },
  };
}
