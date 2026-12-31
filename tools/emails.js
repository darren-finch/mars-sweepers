// The emails players get about their accounts, in the game's own look.
//   npm run emails             writes them to infra/supabase/emails/, with a preview
//   npm run emails -- --apply  also puts them in the Supabase project named in .env
// Applying needs SUPABASE_ACCESS_TOKEN, and sends the SMTP settings too when .env has them.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { projectUrl } from '../src/net/address.js';
import { loadEnv, ROOT } from './env.js';

const NAME = 'I Want A Promotion';
const FOLDER = path.join(ROOT, 'infra', 'supabase', 'emails');
const LINK = '{{ .ConfirmationURL }}';

// Never put a player's chosen name in one of these. Anybody can sign up with somebody
// else's address, so the name would be a way to send strangers any words they like.
export const EMAILS = {
  confirmation: {
    dashboard: 'Confirm sign up',
    subject: 'Confirm your email to start sweeping',
    title: 'One form before the dust',
    text: 'BCI needs to know this email address is yours before it issues you an account. It is the only form you will fill in that leads anywhere.',
    button: 'Confirm my email',
    ignore:
      'If you did not create an account, ignore this email. Nothing will happen, which is also how promotions work.',
  },
  recovery: {
    dashboard: 'Reset password',
    subject: 'Choose a new password',
    title: 'Forgot your password?',
    text: 'It happens. Open the link below to choose a new one. Your worlds, skins and lack of a promotion are exactly where you left them.',
    button: 'Choose a new password',
    ignore: 'If you did not ask for this, ignore this email. Your password has not changed.',
  },
  magic_link: {
    dashboard: 'Magic link or OTP',
    subject: 'Your sign-in link',
    title: 'Clock in',
    text: 'Open the link below to sign in. It works once.',
    button: 'Sign in',
    ignore: 'If you did not ask to sign in, ignore this email. Nobody can get in without this link.',
  },
  invite: {
    dashboard: 'Invite user',
    subject: 'You have been assigned to Mars',
    title: 'You’re hired, sort of',
    text: 'Somebody has put you forward to help clean the planet of Mars. All of it. Accept below to set up your account.',
    button: 'Accept the job',
    ignore: 'If you were not expecting this, ignore this email. Mars will wait. It is mostly dust.',
  },
  email_change: {
    dashboard: 'Change email address',
    subject: 'Confirm your new email address',
    title: 'Change of address',
    text: 'You asked to move your account from {{ .Email }} to {{ .NewEmail }}. Confirm the change below.',
    button: 'Confirm the change',
    ignore: 'If you did not ask for this, do not open the link, and choose a new password in the game.',
  },
  reauthentication: {
    dashboard: 'Reauthentication',
    subject: 'Your confirmation code',
    title: 'Is it really you?',
    text: 'Enter this code in the game to carry on.',
    code: '{{ .Token }}',
    ignore: 'If you did not ask for this, do not share the code, and choose a new password in the game.',
  },
};

// Mail programs ignore style sheets and modern layout, so this is tables with inline styles.
const FONT = "font-family:Barlow,'Segoe UI',Helvetica,Arial,sans-serif;";
const HEADING = "font-family:'Barlow Condensed','Arial Narrow','Segoe UI',Arial,sans-serif;font-weight:700;";

const action = ({ button, code }) =>
  code
    ? `<p style="margin:0 0 28px;padding:16px;background:#f3e8e4;border-radius:8px;text-align:center;${HEADING}font-size:38px;letter-spacing:8px;color:#2b1216;">${code}</p>`
    : `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 28px;"><tr>
              <td bgcolor="#0b6fc4" style="border-radius:8px;"><a href="${LINK}" style="display:inline-block;padding:15px 30px;${FONT}font-size:17px;font-weight:600;line-height:20px;color:#ffffff;text-decoration:none;">${button}</a></td>
            </tr></table>
            <p style="margin:0 0 6px;font-size:14px;line-height:21px;color:#75595a;">If the button does nothing, copy this address into your browser:</p>
            <p style="margin:0 0 28px;font-size:13px;line-height:19px;word-break:break-all;"><a href="${LINK}" style="color:#0b6fc4;">${LINK}</a></p>`;

export const render = email => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <meta name="color-scheme" content="light" />
    <title>${email.subject}</title>
  </head>
  <body style="margin:0;padding:0;background:#2b1216;">
    <div style="display:none;max-height:0;overflow:hidden;">${email.text}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#2b1216">
      <tr><td align="center" style="padding:36px 14px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
          <tr><td align="center" style="padding:0 0 24px;">
            <img src="{{ .SiteURL }}/media/brand/icon-256.png" width="112" height="112" alt="" style="display:block;border:0;" />
            <p style="margin:14px 0 0;${HEADING}font-size:34px;line-height:38px;color:#f4efe9;">${NAME}</p>
          </td></tr>
          <tr><td bgcolor="#b4481f" style="padding:16px 32px;border-radius:14px 14px 0 0;">
            <h1 style="margin:0;${HEADING}font-size:28px;line-height:34px;color:#ffffff;">${email.title}</h1>
          </td></tr>
          <tr><td bgcolor="#faf6f3" style="padding:28px 32px;border-radius:0 0 14px 14px;${FONT}color:#2b1216;">
            <p style="margin:0 0 26px;font-size:17px;line-height:26px;">${email.text}</p>
            ${action(email)}
            <p style="margin:0;padding:18px 0 0;border-top:1px solid #e6d8d2;font-size:14px;line-height:21px;color:#75595a;">${email.ignore}</p>
          </td></tr>
          <tr><td align="center" style="padding:20px 20px 0;${FONT}font-size:13px;line-height:19px;color:#c9aea4;">
            Sent by ${NAME} about your account. Ledger is not reading replies.
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>
`;

// What Supabase is sent. Anything left out stays as it is there.
export function settings(env) {
  const body = {};
  for (const [key, email] of Object.entries(EMAILS)) {
    body[`mailer_subjects_${key}`] = email.subject;
    body[`mailer_templates_${key}_content`] = render(email);
  }
  const smtp = ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM'];
  const missing = smtp.filter(key => !env[key]);
  if (missing.length === smtp.length) return body;
  if (missing.length) throw new Error(`Fill in the rest of the mail settings in .env: ${missing.join(', ')}`);
  return Object.assign(body, {
    external_email_enabled: true,
    smtp_host: env.SMTP_HOST,
    smtp_port: String(env.SMTP_PORT || 587),
    smtp_user: env.SMTP_USER,
    smtp_pass: env.SMTP_PASS,
    smtp_admin_email: env.SMTP_FROM,
    smtp_sender_name: NAME,
    // Setting up SMTP this way does not raise the built-in limit of 2 an hour by itself.
    rate_limit_email_sent: Number(env.SMTP_PER_HOUR || 30),
  });
}

async function apply(env) {
  if (!env.SUPABASE_URL || !env.SUPABASE_ACCESS_TOKEN)
    throw new Error(
      'Put SUPABASE_URL and SUPABASE_ACCESS_TOKEN in .env first. .env.example says where from.',
    );
  const { hostname } = new URL(projectUrl(env.SUPABASE_URL));
  if (!hostname.endsWith('.supabase.co')) throw new Error('SUPABASE_URL is not a supabase.co address.');
  const response = await fetch(`https://api.supabase.com/v1/projects/${hostname.split('.')[0]}/config/auth`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(settings(env)),
  });
  if (response.ok) return;
  const reply = await response.text();
  if (reply.includes('entitlement_required'))
    throw new Error(
      'A free Supabase project needs its own SMTP before its emails can change. Fill in SMTP_ in .env.',
    );
  throw new Error(`Supabase refused (${response.status}): ${reply.slice(0, 400)}`);
}

const SAMPLE = {
  ConfirmationURL: 'https://example.supabase.co/auth/v1/verify?token=0a1b2c3d4e5f&type=signup',
  SiteURL: '../../..',
  Token: '482913',
  Email: 'old@example.com',
  NewEmail: 'new@example.com',
};
function preview() {
  const frames = Object.values(EMAILS).map(email => {
    const html = render(email).replace(/\{\{ \.(\w+) \}\}/g, (_, name) => SAMPLE[name]);
    const inside = html.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
    return `<figure><figcaption>${email.dashboard}: <b>${email.subject}</b></figcaption><iframe srcdoc="${inside}"></iframe></figure>`;
  });
  return `<!doctype html><meta charset="utf-8" /><title>Account emails</title>
<style>body{font:16px sans-serif;display:flex;flex-wrap:wrap;gap:24px}figure{margin:0}iframe{width:620px;height:760px;border:0;display:block;margin-top:8px}</style>
${frames.join('\n')}\n`;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await mkdir(FOLDER, { recursive: true });
    for (const [key, email] of Object.entries(EMAILS))
      await writeFile(path.join(FOLDER, `${key}.html`), render(email));
    const out = path.join(ROOT, 'tools', 'autopilot', 'out');
    await mkdir(out, { recursive: true });
    await writeFile(path.join(out, 'emails.html'), preview());
    console.log('The emails are in infra/supabase/emails. Look at them in tools/autopilot/out/emails.html');
    if (process.argv.includes('--apply')) {
      const env = loadEnv();
      await apply(env);
      console.log(
        env.SMTP_HOST ? 'Supabase has the emails and the SMTP settings.' : 'Supabase has the emails.',
      );
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
