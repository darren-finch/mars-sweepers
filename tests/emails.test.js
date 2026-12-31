import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { EMAILS, render, settings } from '../tools/emails.js';

test('every account email can be acted on, and its saved copy is current', async () => {
  for (const [key, email] of Object.entries(EMAILS)) {
    const html = render(email);
    assert.match(
      html,
      key === 'reauthentication' ? /\{\{ \.Token \}\}/ : /href="\{\{ \.ConfirmationURL \}\}"/,
    );
    assert.doesNotMatch(html, /undefined|\.Data/, 'a stranger’s chosen name is never sent');
    const saved = await readFile(new URL(`../infra/supabase/emails/${key}.html`, import.meta.url), 'utf8');
    assert.equal(saved.replaceAll('\r\n', '\n'), html, 'run npm run emails');
  }
});

test('mail settings are sent whole or not at all', () => {
  assert.equal(settings({}).smtp_host, undefined);
  assert.equal(settings({}).mailer_subjects_recovery, EMAILS.recovery.subject);
  assert.throws(() => settings({ SMTP_HOST: 'smtp.test' }), /SMTP_USER, SMTP_PASS, SMTP_FROM/);
  const full = settings({
    SMTP_HOST: 'smtp.test',
    SMTP_USER: 'u',
    SMTP_PASS: 'p',
    SMTP_FROM: 'no-reply@mars.test',
  });
  assert.equal(full.smtp_port, '587');
  assert.equal(full.smtp_admin_email, 'no-reply@mars.test');
  assert.equal(full.rate_limit_email_sent, 30);
});
