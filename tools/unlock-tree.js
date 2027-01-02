// Writes plan/unlock-tree.html: every unlock, achievement and milestone as a tree, with
// what it takes. Everything is read from src/data, so run it again after changing a name,
// a price or a rule: node tools/unlock-tree.js
import { writeFile } from 'node:fs/promises';
import { ACCOUNT_ACHIEVEMENTS, ACCOUNT_CATEGORIES } from '../src/data/account.js';
import { ACHIEVEMENTS, CATEGORIES, DEEDS, PAINTS, SUITS } from '../src/data/achievements.js';
import { BASES, LAST_REGIONS } from '../src/data/colonies.js';
import { EMOTE_GROUPS, EMOTES, FREE_EMOTES, REWARD_EMOTES } from '../src/data/emotes.js';
import { BUILDINGS, FACTORY, isFixed, ITEMS, RECIPES } from '../src/data/factory.js';
import { FINDS, LOST_PROPERTY } from '../src/data/finds.js';
import { PACKS, TOOL_BELTS } from '../src/data/inventory.js';
import { TOOLS, VEHICLES } from '../src/data/kit.js';
import { LOCAL_WEATHER, WEATHERS } from '../src/data/local-weather.js';
import { LOG, LOGS, MEMO, MEMOS } from '../src/data/memos.js';
import { SIZE_NAMES } from '../src/data/percent.js';
import { BIOMES } from '../src/data/planet.js';
import { LAUNCHER } from '../src/data/power.js';
import {
  ADVANCEMENTS,
  LEVELS,
  PROJECT_SCALE,
  PROJECTS,
  RANK_STEP,
  RESEARCH,
  RESEARCH_COST,
  SPECIALS,
  STARTERS,
  TOOL_RESEARCH,
  UPGRADE_COST,
} from '../src/data/progression.js';
import { FLEET_COST, ROBOT, ROBOTS } from '../src/data/robots.js';
import { SKINS } from '../src/data/skins.js';
import { FINE, memoWhen } from '../src/data/guide.js';
import { card, chain, chains, esc, grove, itemName, list, price, tree } from '../src/ui/guide-tree.js';

const OUT = new URL('../plan/unlock-tree.html', import.meta.url);

/* Words */

const num = n => n.toLocaleString('en-US', { maximumFractionDigits: 2 });
const bySize = values => (new Set(values).size === 1 ? num(values[0]) : values.map(num).join(' / '));
/* One card, and a tree of them. A node is { name, kind, tags, text, need, extra, id, children }. */

const shown = new Set(); // Keys that made it onto the page, checked at the end.
/* The campaign */

const kit = [...ADVANCEMENTS.flat(), ...TOOL_RESEARCH];
const rowOf = new Map(kit.map(row => [row.key, row]));
const levelOf = new Map();
ADVANCEMENTS.forEach((rows, level) => rows.forEach(row => levelOf.set(row.key, level)));
for (const row of TOOL_RESEARCH) levelOf.set(row.key, TOOLS[row.tool].mk - 1);

function opens(row, level) {
  const names = Object.values(BUILDINGS)
    .filter(b => b.advancement === row.key && b.name !== row.name)
    .map(b => (b.tier - 1 > level ? `${b.name} (from ${LEVELS[b.tier - 1]})` : b.name));
  const robots = Object.values(ROBOTS)
    .filter(r => r.advancement === row.key && r.name !== row.name)
    .map(r => r.name);
  const all = [...names, ...robots];
  return all.length ? [`Opens: ${list(all)}`] : [];
}

function kitNode(row) {
  const level = levelOf.get(row.key);
  const from = row.after && levelOf.get(row.after);
  const away =
    row.after && from !== level ? [`First get ${rowOf.get(row.after).name} (${LEVELS[from]})`] : [];
  const look = row.tool != null ? 'tool' : row.ability ? 'suit' : row.vehicle ? 'drive' : 'lab';
  const kind = { tool: 'Tool', suit: 'Suit module', drive: 'Vehicle', lab: row.base ? 'Base' : 'Blueprint' }[
    look
  ];
  shown.add(row.key);
  return {
    name: row.name,
    kind,
    look,
    tags: row.required ? ['Main path'] : [],
    need: [
      price(row.cost),
      ...away,
      ...(row.base ? [`Clear the middle region of ${BASES[row.base].name}`] : []),
    ],
    text: row.description,
    extra: opens(row, level),
    id: `kit-${row.key}`,
    children: kit.filter(next => next.after === row.key && levelOf.get(next.key) === level).map(kitNode),
  };
}

function levelSection(name, level) {
  const roots = kit.filter(
    row => levelOf.get(row.key) === level && (!row.after || levelOf.get(row.after) !== level),
  );
  const phases = PROJECTS[level]?.map(({ name: title, cost, reward }, i) => ({
    name: title,
    kind: `Colony project, phase ${i + 1} of 3`,
    look: 'project',
    need: Object.entries(cost)
      .map(([item, n]) => `${bySize(PROJECT_SCALE.map(s => Math.ceil(n * s)))} ${itemName(item)}`)
      .join(', '),
    text: `${reward}.`,
  }));
  if (phases)
    phases.push({
      name: LEVELS[level + 1],
      kind: 'Colony level',
      look: 'goal',
      text: `Opens ${BIOMES[level + 2].dust.toLowerCase()}, Mk.${level + 2} kit and one more suit slot.`,
      href: `level-${level + 1}`,
    });
  const gift = TOOLS[STARTERS[level]].name;
  const how = level
    ? `Reach it by finishing all three phases of the ${name} project in ${LEVELS[level - 1]}. The gift is the ${gift}.`
    : `Every world starts here, with the ${gift}.`;
  return `<section id="level-${level}"><h2>${name}</h2><p class="lead">${how}</p>
${phases ? `<h3>The project that ends this level</h3>${tree([chain(phases)], `${name} colony project`)}` : ''}
<h3>Advancements</h3>${tree(roots.map(kitNode), `${name} advancements`)}</section>`;
}

const finale = tree(
  [
    chain([
      {
        name: 'Frostline',
        kind: 'Colony level',
        look: 'goal',
        text: 'The last colony project is done.',
        href: 'level-4',
      },
      {
        name: 'Earth rocket',
        kind: 'Main path',
        look: 'project',
        need: price(rowOf.get('earthRocket').cost),
        text: 'It can be built before or after the planet is clean.',
        href: 'kit-earthRocket',
      },
      {
        name: `The last ${Math.round(100 * (1 - LAST_REGIONS))}%`,
        kind: 'Cleaning',
        look: 'project',
        need: `Finish ${LAST_REGIONS * 100}% of the planet`,
        text: `The regions that are left glow on the map, and robots work ${ROBOT.endgameBonus * 100}% faster.`,
      },
      { name: 'Mars is clean', kind: 'Cleaning', look: 'project', need: 'Finish every region on the planet' },
      {
        name: 'Super Senior Janitor',
        kind: 'Promotion',
        look: 'goal',
        need: 'Climb into the Earth rocket',
        text: 'The first flight home earns it. Later flights only replay the scene.',
      },
    ]),
  ],
  'The way home',
);

/* Upgrades */

const ranksAt = ({ key, ranks, from }, level, bonus) => {
  const cap = Math.max(0, level - from + 1) * ranks + (bonus && from <= 1 && level >= from ? 1 : 0);
  return key === 'efficiency' ? Math.min(cap, FACTORY.maxEfficiency / FACTORY.efficiency) : cap;
};
const researchTable = `<div class="wide"><table><thead><tr><th>Research</th><th>Each rank</th>${LEVELS.map(
  name => `<th class="n">${name}</th>`,
).join('')}</tr></thead><tbody>${RESEARCH.map(line => {
  shown.add(`research ${line.key}`);
  return `<tr><th>${esc(line.name)}</th><td>${esc(line.description)}</td>${LEVELS.map(
    (_, level) => `<td class="n">${ranksAt(line, level, level >= 2) || '–'}</td>`,
  ).join('')}</tr>`;
}).join('')}</tbody><tfoot><tr><th>First rank costs</th><td></td>${RESEARCH_COST.map(
  cost => `<td class="n">${price(cost)}</td>`,
).join('')}</tr></tfoot></table></div>`;

const bags = (ranks, name, start) =>
  chain(
    ranks.map(({ slots, cost }, i) => ({
      name: `${name}, ${slots} slots`,
      kind: i ? 'Upgrade' : 'You start with this',
      look: i ? 'lab' : 'goal',
      need: cost && price(cost),
      text: i ? '' : start,
    })),
  );
const marks = (name, first, costOf, note) =>
  chain(
    Array.from({ length: 6 - first }, (_, i) => first + i).map(mk => ({
      name: `${name} Mk.${mk}`,
      kind: mk === first ? 'Comes as' : LEVELS[mk - 1],
      look: mk === first ? 'goal' : 'lab',
      need: mk === first ? '' : price(costOf(mk)),
      text: mk === first ? note : '',
    })),
  );
const upgradeTrees = tree(
  [
    bags(PACKS, 'Backpack', 'Bought from your backpack, at Landfall.'),
    bags(TOOL_BELTS, 'Hotbar', 'Bought from your backpack, at Landfall.'),
    chain(
      LEVELS.map((level, i) => ({
        name: i === 1 ? '1 suit slot' : `${i || 'No'} suit slots`,
        kind: level,
        look: i ? 'suit' : 'goal',
        need: i ? `Reach ${level}` : '',
      })),
    ),
  ],
  'Backpack, hotbar and suit slots',
);
const markTrees = tree(
  [
    ...Object.values(SPECIALS).map(id =>
      marks(
        TOOLS[id].name,
        TOOLS[id].mk,
        mk => UPGRADE_COST[mk - 1],
        'Each Mk sweeps one more kind of dust.',
      ),
    ),
    ...[1, 2, 3, 4, 5]
      .map(mk => [mk, Object.values(VEHICLES).filter(v => v.mk === mk)])
      .map(([mk, rows]) =>
        marks(
          list(
            rows.map(v => v.name),
            'or',
          ),
          mk,
          next => UPGRADE_COST[next - 1],
          mk === 5 ? 'Already at the top.' : 'Each vehicle is upgraded by itself.',
        ),
      ),
    ...Object.entries(ROBOTS).map(([key, robot]) =>
      marks(
        robot.name,
        robot.mk,
        mk => FLEET_COST[key][mk],
        `Needs the ${rowOf.get(robot.advancement).name} advancement.`,
      ),
    ),
  ],
  'Mk upgrades',
);

const buildingTree = tree(
  LEVELS.map((level, i) => ({
    name: level,
    kind: 'Colony level',
    look: 'goal',
    text: `Buildings and belts can go up to Mk.${i + 1}.`,
    children: Object.entries(BUILDINGS)
      .filter(([kind, b]) => b.tier === i + 1 && !isFixed(kind))
      .map(([kind, b]) => {
        shown.add(`building ${kind}`);
        const makes = Object.entries(RECIPES).filter(([, r]) => r.machine === kind);
        return {
          name: b.name,
          kind: b.category,
          look: 'lab',
          need: [
            `${rowOf.get(b.advancement).name} advancement`,
            ...(kind === 'launcher'
              ? [`Mk.${LAUNCHER.longRange} and up need ${rowOf.get('longRange').name}`]
              : []),
          ],
          text: b.max ? `Stops at Mk.${b.max}.` : '',
          children: makes.map(([item, r]) => {
            shown.add(`item ${item}`);
            return {
              name: ITEMS[item],
              kind: `Needs Mk.${r.tier}`,
              need: `${price(r.inputs)}${r.amount > 1 ? ` make ${r.amount}` : ''}`,
            };
          }),
        };
      }),
  })),
  'Buildings and what they make',
);

/* Achievements */

const accountOf = new Map(ACCOUNT_ACHIEVEMENTS.map(row => [row.key, row]));
const worldOf = new Map(ACHIEVEMENTS.map(row => [row.key, row]));
function rewards(kind, key) {
  const lines = [];
  for (const [id, skin] of Object.entries(SKINS))
    if (skin.unlock.kind === kind && skin.unlock.key === key) {
      shown.add(`skin ${id}`);
      lines.push(`Skin: ${skin.name}`);
    }
  for (const [id, emote] of Object.entries(EMOTES))
    if (emote.unlock.some(([from, deed]) => from === kind && deed === key)) {
      shown.add(`emote ${id}`);
      lines.push(`Emote: ${emote.name}`);
    }
  return lines;
}
const kitNames = mk => list(TOOLS.filter(t => t.mk === mk).map(t => t.name));
const worldText = row => {
  const n = Array.isArray(row.n) ? bySize(row.n) : num(row.n);
  return row.text.replace('{n}', n).replace('{minutes}', bySize(DEEDS.early));
};
function worldNode(row) {
  shown.add(`world ${row.key}`);
  const account = ACCOUNT_ACHIEVEMENTS.filter(
    ({ ask: [kind, key] }) => kind === 'earned' && key === row.key,
  ).flatMap(deed => [
    { html: `Account: <a href="#account-${deed.key}">${esc(deed.name)}</a>` },
    ...rewards('account', deed.key),
  ]);
  const extra = [`${num(row.salvage)} salvage`];
  if (row.suit) extra.push(`Suit colour: ${SUITS[row.suit].name}`);
  if (row.paint) extra.push(`Depot paint: ${PAINTS[row.paint].name}`);
  return {
    name: row.name,
    tags: row.mine ? ['Yours alone'] : [],
    need: worldText(row),
    text: row.ask[0] === 'kit' ? `${kitNames(row.ask[1])}.` : FINE[row.key],
    extra: [...extra, ...rewards('world', row.key), ...account],
    look: 'deed',
    id: `world-${row.key}`,
  };
}
const details = (title, count, body, open = true) =>
  `<details${open ? ' open' : ''}><summary>${esc(title)} <span>${count}</span></summary>${body}</details>`;
const worldTrees = Object.entries(CATEGORIES)
  .map(([category, title]) => {
    const rows = ACHIEVEMENTS.filter(row => row.category === category);
    return details(title, rows.length, grove(chains(rows, worldNode), title));
  })
  .join('');

const quoted = key => `“${worldOf.get(key)?.name ?? accountOf.get(key).name}”`;
function accountNode(row) {
  shown.add(`account ${row.key}`);
  const [kind, key] = row.ask;
  const from = kind === 'earned' ? worldOf.get(key) : null;
  return {
    name: row.name,
    look: 'account',
    need: row.text.replace('{n}', row.n === 'all' ? 'all' : num(row.n)),
    text: from ? `The same deed as ${from.name}.` : FINE[row.key],
    extra: [
      ...(row.gates
        ? [
            `Its rule stays secret until you earn: ${list(
              row.gates.map(gate =>
                Array.isArray(gate) ? `any one of ${list(gate.map(quoted), 'or')}` : quoted(gate),
              ),
            )}`,
          ]
        : []),
      ...rewards('account', row.key),
    ],
    id: `account-${row.key}`,
  };
}
const accountTrees = Object.entries(ACCOUNT_CATEGORIES)
  .map(([category, title]) => {
    const rows = ACCOUNT_ACHIEVEMENTS.filter(row => row.category === category);
    return details(title, rows.length, grove(chains(rows, accountNode), title));
  })
  .join('');

/* Rewards, by name */

const table = (heads, rows) =>
  `<div class="wide"><table><thead><tr>${heads.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows
    .map(([first, ...rest]) => `<tr><th>${first}</th>${rest.map(cell => `<td>${cell}</td>`).join('')}</tr>`)
    .join('')}</tbody></table></div>`;
function source(kind, key) {
  const row = (kind === 'account' ? accountOf : worldOf).get(key);
  const text = kind === 'account' ? row.text.replace('{n}', num(row.n)) : worldText(row);
  return [`<a href="#${kind}-${key}">${esc(row.name)}</a>`, esc(text)];
}
const skinRows = Object.entries(SKINS).map(([id, { name, unlock, mystery }]) => {
  shown.add(`skin ${id}`);
  return unlock.kind === 'developer'
    ? [esc(name), 'Developer and tester accounts only', '']
    : [`${esc(name)}${mystery ? ' <em>secret</em>' : ''}`, ...source(unlock.kind, unlock.key)];
});
const emoteRows = EMOTE_GROUPS.flatMap(([, keys]) => keys).map(key => {
  const { name, unlock, secret, mystery } = EMOTES[key];
  shown.add(`emote ${key}`);
  if (FREE_EMOTES.includes(key)) return [esc(name), 'Everyone has it', ''];
  if (REWARD_EMOTES.includes(key)) return [esc(name), 'Developer and tester accounts only', ''];
  const from = unlock.map(([kind, deed]) => source(kind, deed));
  return [
    `${esc(name)}${secret || mystery ? ' <em>secret</em>' : ''}`,
    from.map(([deed]) => deed).join('<br>'),
    from.map(([, text]) => text).join('<br>'),
  ];
});
const colourRows = [
  ...Object.entries(SUITS).map(([key, { name }]) => ['Suit colour', 'suit', key, name]),
  ...Object.entries(PAINTS).map(([key, { name }]) => ['Depot paint', 'paint', key, name]),
].map(([what, field, key, name]) => {
  const rows = ACHIEVEMENTS.filter(row => row[field] === key);
  const where = rows.map(row => source('world', row.key));
  return [
    `${esc(name)} <em>${what.toLowerCase()}</em>`,
    where.map(([deed]) => deed).join('<br>') || 'Everyone has it',
    where.map(([, text]) => text).join('<br>'),
  ];
});

/* Memos, logs, lost property and weather */

const memoNode = memo => {
  const { key, title } = memo;
  shown.add(`memo ${key}`);
  const when = memoWhen(memo);
  if (!when) throw new Error(`No words for the memo ${key}`);
  return { name: title, need: when, look: 'memo' };
};
const MEMO_GROUPS = [
  ['Cleaning', ['finished', 'share']],
  ['Time in the world', ['hours']],
  ['Colony, bases and research', ['phase', 'level', 'found', 'online', 'research', 'satellites', 'promoted']],
  ['Making, building and robots', ['made', 'built', 'launched', 'robots']],
  ['Things you do and find', ['tally', 'mine', 'finds', 'logs']],
];
const loose = MEMOS.filter(memo => ['has', 'owns'].includes(memo.ask[0]));
const memoTrees =
  MEMO_GROUPS.map(([title, kinds]) => {
    const rows = MEMOS.filter(memo => kinds.includes(memo.ask[0]));
    return details(title, rows.length, grove(chains(rows, memoNode), `${title} memos`), false);
  }).join('') +
  details(
    'Getting a tool, module, vehicle or blueprint',
    loose.length,
    table(
      ['Memo', 'Arrives when you'],
      loose.map(memo => {
        const { name, need } = memoNode(memo);
        return [esc(name), esc(need)];
      }),
    ),
    false,
  );

const logTree = tree(
  BASES.map(({ name }, site) => ({
    name,
    kind: 'Survey logs',
    look: 'goal',
    text: site
      ? `Six recorders stand among the ruins. Finish the region one stands in, then walk up to it.`
      : `One comes with every ${LOG.everyFind} buried objects, until you have six.`,
    children: LOGS.flatMap((log, id) =>
      log.base === site
        ? [
            {
              name: `Log ${id + 1}: ${log.who}`,
              look: 'memo',
              need: site ? 'At its recorder' : `Collect ${(id + 1) * LOG.everyFind} buried objects`,
            },
          ]
        : [],
    ),
  })),
  'Survey logs',
);
const findRows = FINDS.map(({ name, salvage }, id) => [
  `${id + 1}. ${esc(name)}`,
  SIZE_NAMES.filter((_, size) => id < LOST_PROPERTY.count[size]).join(', '),
  `${salvage} salvage`,
]);
const weatherRows = WEATHERS.flatMap((w, biome) =>
  w ? [[esc(w.name), BIOMES[biome].name, `${w.salvage} salvage`]] : [],
);

/* The page */

const hex = n => `#${n.toString(16).padStart(6, '0')}`;
const route = [
  ...LEVELS.map((name, i) => ({
    name,
    text: BIOMES[i + 1].dust,
    gift: TOOLS[STARTERS[i]].name,
    href: `level-${i}`,
    color: hex(BIOMES[i + 1].color),
  })),
  { name: 'Super Senior Janitor', text: 'Clean Mars', gift: 'Earth rocket', href: 'home', color: '#7cc8ff' },
];
const sections = [
  ['home', 'The way home'],
  ['upgrades', 'Upgrades'],
  ['buildings', 'Buildings'],
  ['world', 'World achievements'],
  ['account', 'Account achievements'],
  ['rewards', 'Skins and emotes'],
  ['memos', 'Memos and finds'],
];

const css = `
:root{color-scheme:dark;--ink:#2b1216;--deep:#1d0b0e;--card:#3b1d21;--line:#8a5a52;--white:#f4efe9;--soft:#d9c3b8;--rust:#b4481f;--sky:#7cc8ff;--sand:#ffc27a}
*{box-sizing:border-box;min-width:0}html{scroll-padding-top:64px}
body{margin:0;background:var(--ink);color:var(--white);font:16px/1.5 Barlow,"Segoe UI",sans-serif;overflow-x:clip}
h1,h2,h3,h4,summary,.route b{font-family:"Barlow Condensed","Arial Narrow",sans-serif;font-weight:600;line-height:1.1;margin:0}
a{color:var(--sky)}header,section,footer{padding:36px max(3vw,16px)}section{border-top:1px solid #54302f}
h1{font-size:clamp(36px,5vw,56px)}h2{font-size:36px}h3{font-size:24px;margin:28px 0 8px}
p{margin:0}.lead{max-width:70ch;margin-top:10px;color:var(--soft)}
.route{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));margin-top:28px}
.route a{display:flex;flex-direction:column;justify-content:flex-end;min-height:190px;padding:14px;color:#1d0b0e;text-decoration:none;background:var(--c)}
.route a:nth-child(2),.route a:nth-child(3){color:#fff}.route a:hover{filter:brightness(1.1)}.route b{font-size:26px}
nav{position:sticky;top:0;z-index:2;display:flex;gap:4px;overflow-x:auto;background:var(--deep);padding:0 max(3vw,16px)}
nav a{flex:none;padding:12px 10px;color:var(--white);text-decoration:none}nav a:hover{background:var(--rust)}
.tree{overflow-x:auto;padding:4px 0 12px}.tree ul{list-style:none;margin:0;padding:0}.tree li{display:flex;align-items:flex-start;position:relative;padding:0 0 10px}
.tree li>ul{padding-left:26px;position:relative;flex:none}.tree li>ul::before{content:"";position:absolute;left:0;top:21px;width:13px;border-top:2px solid var(--line)}
.tree li li{padding-left:13px}.tree li li::before{content:"";position:absolute;left:-13px;top:21px;width:26px;border-top:2px solid var(--line)}
.tree li li::after{content:"";position:absolute;left:-13px;top:0;bottom:0;border-left:2px solid var(--line)}
.tree li li:first-child::after{top:21px}.tree li li:last-child::after{bottom:auto;height:23px}.tree li li:only-child::after{display:none}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(236px,1fr));gap:10px;padding:4px 0 12px}.cards .card{width:auto}
.card{flex:none;width:236px;padding:9px 12px 10px;background:var(--card);border:1px solid #5d3535;font-size:14px;line-height:1.4}
.card h4{font-size:20px}.card:target{outline:3px solid var(--sky)}.card .need{color:var(--sand);margin-top:3px}.card p+p{margin-top:3px}.card .gives{color:var(--sky)}
.kind{display:flex;flex-wrap:wrap;gap:0 10px;font-size:13px;color:var(--soft)}.kind span+span{color:var(--white);font-weight:600}
.project{background:#23405c;border-color:#3f688d}.goal{background:var(--rust);border-color:#d8683c}.goal a{color:#fff}.goal .need,.goal .kind,.goal .gives{color:#fff}
.tool{background:#57291d}.suit{background:#1f4650}.drive{background:#54421b}.account{background:#3a2b52;border-color:#614d84}
details{margin-top:14px}summary{cursor:pointer;font-size:24px;padding:10px 0;min-height:44px}summary span{color:var(--soft);font-size:18px}summary:focus-visible,a:focus-visible,.tree:focus-visible{outline:3px solid var(--sky)}
.wide{overflow-x:auto;margin-top:8px}table{border-collapse:collapse;width:100%;font-size:15px}th,td{text-align:left;vertical-align:top;padding:7px 14px 7px 0;border-bottom:1px solid #54302f}
thead th{color:var(--soft);font-weight:500}tbody th{font-weight:600}td.n,th.n{min-width:84px}em{font-style:normal;color:var(--soft);font-weight:400}
@media(max-width:800px){.route{grid-template-columns:repeat(2,minmax(0,1fr))}.route a{min-height:120px}}`;

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Unlock tree</title>
<!-- Made by tools/unlock-tree.js from src/data. Change those, not this file. -->
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600&family=Barlow:wght@400;500;600&display=swap">
<style>${css}</style></head><body>
<header><h1>Every unlock on Mars</h1>
<p class="lead">Read each tree from left to right: a card needs the one it grows from. In the achievements, a line joins smaller and bigger versions of the same deed. Orange text is what it takes, and blue text is what else it opens. Three numbers, such as 100 / 400 / 1,400, are for small, medium and large worlds. This page gives away every secret.</p>
<div class="route">${route
  .map(
    s =>
      `<a href="#${s.href}" style="--c:${s.color}"><b>${s.name}</b><span>${s.text}</span><span>${s.gift}</span></a>`,
  )
  .join('')}</div></header>
<nav aria-label="Sections">${[...LEVELS.map((name, i) => [`level-${i}`, name]), ...sections]
  .map(([id, name]) => `<a href="#${id}">${name}</a>`)
  .join('')}</nav>
${LEVELS.map(levelSection).join('\n')}
<section id="home"><h2>The way home</h2>${finale}</section>
<section id="upgrades"><h2>Upgrades</h2>
<h3>Research</h3><p class="lead">The most ranks you can hold at each colony level. Each rank costs ${RANK_STEP * 100}% of the first price more than the last. From Quarry on, the numbers include the extra rank from ${PROJECTS[1][1].name}, which you can also use in Foundry once that phase is done.</p>${researchTable}
<h3>Backpack, hotbar and suit</h3>${upgradeTrees}
<h3>Mk upgrades</h3><p class="lead">Each step also needs the colony level named on it. Robot prices open the Mk for the whole fleet. Each robot then pays for its own refit.</p>${markTrees}</section>
<section id="buildings"><h2>Buildings and what they make</h2><p class="lead">A building needs its colony level and its advancement. What it makes also needs the building to be at the Mk shown.</p>${buildingTree}</section>
<section id="world"><h2>World achievements</h2><p class="lead">There are ${ACHIEVEMENTS.length}. One world can earn ${ACHIEVEMENTS.filter(r => !r.size).length}, because each planet size has its own percentages. Ones marked Yours alone belong to one contractor, and the whole crew shares the rest. Skins, emotes and account achievements also need you to be signed in. Creative and testing worlds earn nothing.</p>${worldTrees}</section>
<section id="account"><h2>Account achievements</h2><p class="lead">There are ${ACCOUNT_ACHIEVEMENTS.length}. They need a signed-in account, and add up across every world. You can do a mystery before its rule is shown.</p>${accountTrees}</section>
<section id="rewards"><h2>Skins, emotes and colours</h2>
<h3>Skins</h3>${table(['Skin', 'Opened by', 'What it takes'], skinRows)}
<h3>Emotes</h3>${table(['Emote', 'Opened by', 'What it takes'], emoteRows)}
<h3>Suit colours and depot paint</h3>${table(['Colour', 'Opened by', 'What it takes'], colourRows)}</section>
<section id="memos"><h2>Memos, logs, lost property and weather</h2>
<h3>Ledger’s memos</h3><p class="lead">There are ${MEMOS.length}. They arrive at least ${MEMO.gap} seconds apart.</p>${memoTrees}
<h3>Survey logs</h3>${logTree}
<h3>Lost property</h3><p class="lead">Each object is buried beside a rock. Sweep the dust off it, then walk within ${LOST_PROPERTY.reach} m. A small world has ${LOST_PROPERTY.count[0]}, a medium one ${LOST_PROPERTY.count[1]} and a large one ${LOST_PROPERTY.count[2]}.</p>${details('Every object', FINDS.length, table(['Object', 'World sizes', 'Gives'], findRows), false)}
<h3>Local weather</h3><p class="lead">Stay within ${LOCAL_WEATHER.catchRange} m for ${LOCAL_WEATHER.catchSeconds} seconds to catch one, or ${LOCAL_WEATHER.vehicleRange} m in a vehicle.</p>${table(['Weather', 'Biome', 'Gives'], weatherRows)}</section>
</body></html>
`;

/* Nothing may be missing, and every link has to lead somewhere. */

const wanted = [
  ...kit.map(row => row.key),
  ...RESEARCH.map(row => `research ${row.key}`),
  ...Object.keys(BUILDINGS)
    .filter(kind => !isFixed(kind))
    .map(kind => `building ${kind}`),
  ...Object.keys(RECIPES).map(item => `item ${item}`),
  ...ACHIEVEMENTS.map(row => `world ${row.key}`),
  ...ACCOUNT_ACHIEVEMENTS.map(row => `account ${row.key}`),
  ...Object.keys(SKINS).map(key => `skin ${key}`),
  ...Object.keys(EMOTES).map(key => `emote ${key}`),
  ...MEMOS.map(memo => `memo ${memo.key}`),
];
const missing = wanted.filter(key => !shown.has(key));
if (missing.length) throw new Error(`Left out: ${missing.join(', ')}`);
const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id));
const dead = [...html.matchAll(/href="#([^"]+)"/g)].map(([, id]) => id).filter(id => !ids.has(id));
if (dead.length) throw new Error(`Links to nowhere: ${[...new Set(dead)].join(', ')}`);
if (/undefined|NaN|\[object|\{n\}/.test(html)) throw new Error('Some words are missing.');

await writeFile(OUT, html);
console.log(`plan/unlock-tree.html: ${wanted.length} unlocks, achievements and memos.`);
