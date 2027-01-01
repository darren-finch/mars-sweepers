// npm run desktop / desktop-build. A terminal opened before Rust was installed
// often cannot see cargo, so this puts the default Cargo folder on PATH first.
// Add -- --local or -- --live to choose which co-op server the window uses, whatever
// DESKTOP_SERVER says in .env.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT } from './env.js';
import { gameVersion } from './version.js';

const cargoBin = path.join(os.homedir(), '.cargo', 'bin');
const env = { ...process.env };
const current = env.PATH || env.Path || '';
if (existsSync(path.join(cargoBin, process.platform === 'win32' ? 'cargo.exe' : 'cargo'))) {
  const parts = current.split(path.delimiter).filter(Boolean);
  if (!parts.some(part => path.resolve(part) === cargoBin)) {
    env.PATH = [cargoBin, ...parts].join(path.delimiter);
    env.Path = env.PATH;
  }
}

const FLAGS = { '--local': 'local', '--live': 'live' };
const args = process.argv.slice(2);
for (const flag of args) if (FLAGS[flag]) env.DESKTOP_SERVER = FLAGS[flag];

// The installer carries the same number as the menus.
const version = args[0] === 'build' && gameVersion()?.number;
const extra = version ? ['--config', JSON.stringify({ version })] : [];

const tauri = path.join(ROOT, 'node_modules', '@tauri-apps', 'cli', 'tauri.js');
const child = spawn(process.execPath, [tauri, ...args.filter(arg => !FLAGS[arg]), ...extra], {
  cwd: ROOT,
  env,
  stdio: 'inherit',
});
child.on('exit', code => process.exit(code ?? 1));
