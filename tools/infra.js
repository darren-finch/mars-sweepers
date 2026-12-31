// Runs Terraform with the settings from .env. PowerShell: npm run infra plan
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isSecretKey } from '../server/profiles.js';
import { projectUrl } from '../src/net/address.js';
import { loadEnv, ROOT } from './env.js';

const REQUIRED = [
  'OCI_TENANCY_OCID',
  'OCI_USER_OCID',
  'OCI_FINGERPRINT',
  'OCI_PRIVATE_KEY_PATH',
  'OCI_REGION',
  'SUPABASE_URL',
  'SUPABASE_KEY',
  'SUPABASE_SERVICE_KEY',
];
const OPTIONAL = { DOMAIN: 'domain', BRANCH: 'branch', PROCESSES: 'processes', OCPUS: 'ocpus' };
Object.assign(OPTIONAL, { MEMORY_GB: 'memory_gb', AVAILABILITY_DOMAIN: 'availability_domain' });

function stop(message) {
  console.error(message);
  process.exit(1);
}
const atHome = file => path.resolve(file.replace(/^~(?=[\\/])/, os.homedir()));

const env = loadEnv();
const missing = REQUIRED.filter(key => !env[key]);
if (missing.length) stop(`Copy .env.example to .env and fill in: ${missing.join(', ')}`);

const privateKey = atHome(env.OCI_PRIVATE_KEY_PATH);
if (!fs.existsSync(privateKey)) stop(`OCI_PRIVATE_KEY_PATH points at ${privateKey}, and nothing is there.`);

// This key goes to every browser. The secret one would hand over all accounts.
if (isSecretKey(env.SUPABASE_KEY))
  stop('SUPABASE_KEY is the secret key. Use the publishable (anon) one: this key is sent to every browser.');
if (!isSecretKey(env.SUPABASE_SERVICE_KEY))
  stop(
    'SUPABASE_SERVICE_KEY is not the secret key. It starts with sb_secret_, or is the older service_role one.',
  );

if (spawnSync('terraform', ['-version']).error)
  stop('Terraform is not installed. Run: winget install Hashicorp.Terraform\nThen open a new terminal.');

// A key of its own for logging in to the machine, made the first time.
const ssh = atHome('~/.ssh/mars-sweepers');
if (!fs.existsSync(`${ssh}.pub`)) {
  fs.mkdirSync(path.dirname(ssh), { recursive: true });
  const made = spawnSync('ssh-keygen', ['-t', 'ed25519', '-N', '', '-C', 'mars-sweepers', '-f', ssh]);
  if (made.status !== 0) stop(`ssh-keygen failed. ${made.stderr ?? made.error}`);
  console.log(`Made ${ssh} for logging in to the machine.`);
}

const remote = spawnSync('git', ['remote', 'get-url', 'origin'], {
  cwd: ROOT,
  encoding: 'utf8',
}).stdout.trim();
const repo = remote.replace(/^git@([^:]+):/, 'https://$1/');
const vars = {
  tenancy_ocid: env.OCI_TENANCY_OCID,
  user_ocid: env.OCI_USER_OCID,
  fingerprint: env.OCI_FINGERPRINT,
  private_key_path: privateKey.replaceAll('\\', '/'),
  region: env.OCI_REGION,
  supabase_url: projectUrl(env.SUPABASE_URL),
  supabase_key: env.SUPABASE_KEY,
  supabase_service_key: env.SUPABASE_SERVICE_KEY,
  ssh_public_key: fs.readFileSync(`${ssh}.pub`, 'utf8').trim(),
  repo_url: repo,
};
for (const [key, name] of Object.entries(OPTIONAL)) if (env[key]) vars[name] = env[key];
const settings = Object.fromEntries(Object.entries(vars).map(([name, value]) => [`TF_VAR_${name}`, value]));

function terraform(...args) {
  const { status } = spawnSync('terraform', [`-chdir=${path.join(ROOT, 'infra')}`, ...args], {
    stdio: 'inherit',
    env: { ...process.env, ...settings },
  });
  if (status) process.exit(status);
}
const args = process.argv.slice(2);
if (!args.length) args.push('plan');
if (args[0] !== 'init') terraform('init', '-input=false');
terraform(...args);
if (args[0] === 'apply')
  console.log(
    '\nThe first start takes several minutes. Then open the address above.\n' +
      'In Supabase, under Authentication, URL Configuration, set the Site URL to that address,\n' +
      'and add it and http://localhost:8000 to the Redirect URLs. If you have not yet, paste\n' +
      'infra/supabase/profiles.sql into the SQL Editor and run it once.',
  );
