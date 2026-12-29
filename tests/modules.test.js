// The browser and module worker are independent ES module roots.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
function graph(entry) {
  const visited = new Set();
  function visit(f) {
    if (visited.has(f)) return;
    visited.add(f);
    for (const m of read(f).matchAll(/(?:from\s+|import\s*\(?\s*)['"](\.[^'"]+\.js)['"]/g)) {
      visit(path.posix.join(path.posix.dirname(f), m[1]));
    }
  }
  visit(entry);
  return visited;
}
const worker = graph('sim/worker.js');
const order = new Set([...graph('main.js'), ...worker]);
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

test('the two entry points reach every game module', () => {
  const all = [];
  const walk = d =>
    fs
      .readdirSync(path.join(ROOT, d), { withFileTypes: true })
      .forEach(e =>
        e.isDirectory() ? walk(path.join(d, e.name)) : all.push(path.join(d, e.name).replaceAll('\\', '/')),
      );
  walk('');
  for (const f of all) {
    if (f.endsWith('.css')) {
      assert.ok(fs.readFileSync(path.join(ROOT, '../index.html'), 'utf8').includes(`src/${f}`), f);
    } else if (f.endsWith('.js')) {
      assert.ok(order.has(f), `${f} is unreachable`);
    }
  }
  for (const f of worker) {
    assert.doesNotMatch(read(f), /from ['"]three['"]|\bdocument\.|\bwindow\./, f);
  }
});

test('imports resolve and named exports exist', () => {
  for (const f of order) {
    for (const m of read(f).matchAll(/import \{([^}]+)\} from '(.+?)';/gs)) {
      const target = path.posix.normalize(path.posix.join(path.posix.dirname(f), m[2]));
      assert.ok(fs.existsSync(path.join(ROOT, target)), `${f} imports missing ${target}`);
      const have = exportsOf(target);
      for (const n of m[1]
        .split(',')
        .map(x => x.trim().split(/\s+as\s+/)[0])
        .filter(Boolean))
        assert.ok(have.has(n), `${f} imports ${n}, not exported by ${target}`);
    }
  }
});

test('no Claude-only hooks remain', () => {
  for (const f of order) assert.ok(!/window\.claude/.test(read(f)), f);
});
