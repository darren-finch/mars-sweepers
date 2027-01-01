// Cards, and trees of them, for the Guide and for plan/unlock-tree.html. A tree is a list of
// nodes: { name, kind, tags, text, need, extra, id, href, look, children }. Words only, no DOM.
import { DUST, goods, ITEMS } from '../data/factory.js';

const num = n => n.toLocaleString('en-US', { maximumFractionDigits: 2 });
export const esc = text =>
  String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const itemName = item => (DUST.includes(item) ? `kg ${ITEMS[item].toLowerCase()}` : goods(item));
export const price = cost =>
  Object.entries(cost)
    .map(([item, n]) => `${num(n)} ${itemName(item)}`)
    .join(', ');
export const list = (words, last = 'and') =>
  words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} ${last} ${words.at(-1)}`;

export function card({ name, kind = '', tags = [], text, need, extra = [], id, href, look = '' }) {
  const title = href ? `<a href="#${href}">${esc(name)}</a>` : esc(name);
  return `<div class="card ${look}"${id ? ` id="${id}"` : ''}>${
    kind || tags.length
      ? `<p class="kind">${[kind, ...tags]
          .filter(Boolean)
          .map(t => `<span>${esc(t)}</span>`)
          .join('')}</p>`
      : ''
  }<h4>${title}</h4>${[need]
    .flat()
    .filter(Boolean)
    .map(line => `<p class="need">${esc(line)}</p>`)
    .join('')}${
    text ? `<p>${esc(text)}</p>` : ''
  }${extra.map(line => `<p class="gives">${line.html ?? esc(line)}</p>`).join('')}</div>`;
}
const branch = node =>
  `<li>${card(node)}${node.children?.length ? `<ul>${node.children.map(branch).join('')}</ul>` : ''}</li>`;
export const tree = (roots, label) =>
  `<div class="tree" tabindex="0" role="region" aria-label="${esc(label)}"><ul>${roots.map(branch).join('')}</ul></div>`;
// Trees first, then the cards that stand alone, side by side.
export function grove(roots, label) {
  const grown = roots.filter(node => node.children?.length);
  const alone = roots.filter(node => !node.children?.length);
  return `${grown.length ? tree(grown, label) : ''}${
    alone.length ? `<div class="cards">${alone.map(card).join('')}</div>` : ''
  }`;
}
// Each one opens out of the one before.
export const chain = nodes =>
  nodes.reduceRight(
    (next, node) => ({ ...node, children: [...(next ? [next] : []), ...(node.children ?? [])] }),
    null,
  );

// Rows that ask the same question with a bigger number follow each other.
export function chains(rows, node) {
  const lines = new Map();
  for (const row of rows) {
    const key = JSON.stringify([row.ask, row.size, row.gates && row.key]);
    lines.set(key, [...(lines.get(key) ?? []), row]);
  }
  const least = ({ n }) => (Array.isArray(n) ? n[0] : n);
  return [...lines.values()].map(line => chain(line.sort((a, b) => least(a) - least(b)).map(node)));
}
