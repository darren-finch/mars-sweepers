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
  const addList = list => {
    for (const part of list.split(',')) {
      const n = part
        .trim()
        .replace(/^\{/, '')
        .replace(/\}$/, '')
        .split(/\s+as\s+|\s|:/)[0];
      if (n) names.add(n);
    }
  };
  for (const m of s.matchAll(/export \{([^}]+)\}/g)) addList(m[1]);
  for (const m of s.matchAll(/export (?:const|let) \{([^}]+)\}/g)) addList(m[1]);
  for (const m of s.matchAll(/export (?:const|let) ([^;]+);/gs)) {
    const body = m[1].trim();
    if (body.startsWith('{')) continue;
    let depth = 0,
      cur = '';
    const parts = [];
    for (const ch of body) {
      if (ch === '{' || ch === '[' || ch === '(') depth++;
      else if (ch === '}' || ch === ']' || ch === ')') depth--;
      if (ch === ',' && depth === 0) {
        parts.push(cur);
        cur = '';
      } else cur += ch;
    }
    parts.push(cur);
    for (const p of parts) {
      const n = p.trim().split(/\s|=/)[0];
      if (n) names.add(n);
    }
  }
  for (const m of s.matchAll(/export (?:async )?function ([A-Za-z_$][\w$]*)/g)) names.add(m[1]);
  for (const m of s.matchAll(/export class ([A-Za-z_$][\w$]*)/g)) names.add(m[1]);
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
    for (const m of read(f).matchAll(/import \{([^}]+)\} from '(.+?)';/gs)) {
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
