// Signing in. This talks to Supabase's sign-in service directly, which is a handful
// of requests, so the game needs no library and no build step for it.
import { projectUrl } from './address.js';

const STORE = 'ms-account';
const WAITING = 'ms-unconfirmed'; // The email of an account whose link has not been opened yet.
const EARLY_S = 60;
const RESEND_S = 60; // The sign-in service refuses a second email sooner than this.

const PROBLEMS = {
  invalid_credentials: 'That email and password don’t match.',
  email_not_confirmed: 'Open the link in your email first, then sign in.',
  user_already_exists: 'There is already an account for that email. Sign in instead.',
  weak_password: 'Choose a longer password.',
  email_address_invalid: 'That email address doesn’t look right.',
  email_address_not_authorized: 'This site can’t send email to that address yet.',
  over_email_send_rate_limit: 'Too many emails were sent. Wait a while, then try again.',
  over_request_rate_limit: 'Too many tries. Wait a minute.',
  same_password: 'Choose a password you haven’t used here before.',
  signup_disabled: 'New accounts are closed for now.',
};

// Every sign-in token carries the user's id. Sessions stored by older versions do not.
function idIn(token) {
  try {
    const [, claims] = token.split('.');
    return JSON.parse(atob(claims.replace(/-/g, '+').replace(/_/g, '/'))).sub;
  } catch {
    return undefined;
  }
}

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}
function write(key, value) {
  try {
    if (value) localStorage.setItem(key, JSON.stringify(value));
    else localStorage.removeItem(key);
  } catch {
    // Storage is blocked. This lasts until the page closes.
  }
}

// site is the live address, when this page is not on it: the Windows app has no address
// that a link in an email could open.
export function createAccount({ supabaseUrl = '', supabaseKey = '', guests = false, site = '' }) {
  const base = `${projectUrl(supabaseUrl)}/auth/v1`;
  const listeners = new Set();
  let session = read(STORE);
  let waiting = read(WAITING); // { email, sent }
  let refreshing = null;

  const signedIn = () => !!session && !!session.guest === guests;
  function id() {
    if (!signedIn()) return null;
    // A guest is known by the name they first gave, even after changing it.
    if (guests) return `guest:${(session.login ?? session.name).toLowerCase()}`;
    return session.id ?? idIn(session.access) ?? null;
  }
  const face = () => JSON.stringify([signedIn(), id(), session?.name]);

  function keep(next) {
    const before = face();
    session = next;
    write(STORE, next);
    if (next && !next.guest) awaitLink(null);
    if (face() !== before) for (const listener of listeners) listener();
  }
  function awaitLink(next) {
    waiting = next;
    write(WAITING, next);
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
    error.code = code;
    throw error;
  }

  const fromReply = ({ access_token, refresh_token, expires_in, user }) => ({
    access: access_token,
    refresh: refresh_token,
    until: Date.now() / 1000 + Number(expires_in),
    id: user?.id ?? idIn(access_token),
    email: user?.email ?? session?.email,
    name: user?.user_metadata?.display_name ?? session?.name,
  });
  const home = () => (site ? new URL('/', site).href : location.origin + location.pathname);
  const here = () => `?redirect_to=${encodeURIComponent(home())}`;

  return {
    guests,
    get name() {
      return session?.name;
    },
    get email() {
      return session?.email;
    },
    get signedIn() {
      return signedIn();
    },
    // Who this is, for as long as the account exists. Null when signed out.
    get id() {
      return id();
    },
    // Calls fn after signing in or out, and after a new name. Returns a way to stop.
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    // The email still waiting for its link to be opened, if any.
    get unconfirmed() {
      return waiting?.email ?? null;
    },
    // Seconds until another email may be sent.
    get resendIn() {
      return Math.max(0, Math.ceil(RESEND_S - (Date.now() - (waiting?.sent ?? 0)) / 1000));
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
      try {
        keep(fromReply(await ask('/token?grant_type=password', { email, password })));
      } catch (error) {
        if (error.code === 'email_not_confirmed' && waiting?.email !== email) awaitLink({ email, sent: 0 });
        throw error;
      }
    },
    // Returns false when the player has to open an email first.
    async signUp(email, password, name) {
      const reply = await ask(`/signup${here()}`, { email, password, data: { display_name: name } });
      if (!reply.access_token) {
        awaitLink({ email, sent: Date.now() });
        return false;
      }
      keep(fromReply(reply));
      return true;
    },
    // Sends the confirmation email once more.
    async resend(email) {
      await ask(`/resend${here()}`, { type: 'signup', email });
      awaitLink({ email, sent: Date.now() });
    },
    async forgot(email) {
      await ask(`/recover${here()}`, { email });
    },
    async setPassword(password) {
      await ask('/user', { password }, { method: 'PUT', token: await this.token() });
    },
    // A new name for the crew to see. Guests have nobody to tell.
    async rename(name) {
      if (!session) throw new Error('Sign in first.');
      const before = session;
      if (!session.guest)
        await ask('/user', { data: { display_name: name } }, { method: 'PUT', token: await this.token() });
      // A refresh may have replaced the session meanwhile, but not somebody else's sign-in.
      if (!session || (session !== before && session.email !== before.email)) return;
      keep({ ...session, name, ...(session.guest && { login: session.login ?? session.name }) });
    },
    signOut() {
      const token = session?.access;
      keep(null);
      if (token) ask('/logout?scope=local', undefined, { token }).catch(() => {});
    },

    // A sign-in that is still good for at least a minute.
    async token() {
      if (!session) throw new Error('Sign in first.');
      if (session.guest) return `guest:${session.login ?? session.name}`;
      if (session.until - EARLY_S > Date.now() / 1000) return session.access;
      const before = session;
      // A refresh code works once, so two callers must share one request. Someone who
      // signs out while it is on its way stays signed out.
      refreshing ??= ask('/token?grant_type=refresh_token', { refresh_token: session.refresh })
        .then(reply => session === before && keep(fromReply(reply)))
        .catch(error => {
          if (!error.refused) throw error;
          if (session === before) keep(null);
          throw new Error('Your sign-in has run out. Sign in again.');
        })
        .finally(() => (refreshing = null));
      await refreshing;
      if (!session) throw new Error('Sign in first.');
      return session.access;
    },
  };
}
