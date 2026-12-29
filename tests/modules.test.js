// Checks the module structure without a browser: every import resolves, every imported name is
// exported, and modules only import modules that load before them (see src/main.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const order = [...read('main.js').matchAll(/import '\.\/(.+?)';/g)].map(m => m[1]);
const leaves = ['core/shared.js', 'data/balance.js'];
const exportsOf = f => {
  const s = read(f),
    names = new Set();
  for (const m of s.matchAll(/export (?:const|let|async function|function|class) \{?([^=(;\n]+)/g))
    for (const n of m[1].split(',')) names.add(n.trim().split(/\s|:/)[0]);
  return names;
};

test('main.js loads every module', () => {
  const all = [];
  const walk = d =>
    fs
      .readdirSync(path.join(ROOT, d), { withFileTypes: true })
      .forEach(e =>
        e.isDirectory() ? walk(path.join(d, e.name)) : all.push(path.join(d, e.name).replaceAll('\\', '/')),
      );
  walk('');
  for (const f of all)
    if (f !== 'main.js' && !leaves.includes(f)) assert.ok(order.includes(f), `${f} is not loaded by main.js`);
});

test('imports resolve, names exist, and point backwards in load order', () => {
  for (const f of order) {
    for (const m of read(f).matchAll(/import \{([^}]+)\} from '(.+?)';/g)) {
      const target = path.posix.normalize(path.posix.join(path.posix.dirname(f), m[2]));
      assert.ok(fs.existsSync(path.join(ROOT, target)), `${f} imports missing ${target}`);
      const have = exportsOf(target);
      for (const n of m[1]
        .split(',')
        .map(x => x.trim())
        .filter(Boolean))
        assert.ok(have.has(n), `${f} imports ${n}, not exported by ${target}`);
      if (!leaves.includes(target))
        assert.ok(order.indexOf(target) < order.indexOf(f), `${f} imports ${target}, which loads later`);
    }
  }
});

test('no Claude-only hooks remain', () => {
  for (const f of order) assert.ok(!/window\.claude/.test(read(f)), f);
});
