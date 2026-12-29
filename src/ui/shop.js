// Shop, machine panel and build bar.
import { $, fmt, round } from '../core/util.js';
import { BOT, CARS, COL, ITEMS, MACH, MOP, SOIL, TOOLS, UPS } from '../data/index.js';
import { cst, maxL, missing, mul, price } from '../sim/state.js';
import { V, Y, flat, fromLoc, off, toward, up } from '../world/terrain.js';
import { spot } from '../world/regions.js';
import { machModel } from '../render/models.js';
import { pics } from '../render/shop-pictures.js';
import { tune } from './sound.js';
import { aimNode, dropNode, machCost, machLock, named, targets } from '../sim/factory.js';
import { spawnBot } from '../sim/robots.js';
import { addCar, ghost, ghostMat, push } from '../sim/player.js';
import { hud, num } from '../sim/progress.js';
import { shared } from '../core/shared.js';

let tab = 'gear',
  items = {};
const upC = k => cst(UPS[k].c * UPS[k].m ** shared.G.ups[k]);
const newCar = t => {
  const a = 0.75 + t * 0.62,
    q = 21 + CARS[t].rad * 3.4,
    s = spot(a, q),
    p = fromLoc(s.x, s.z);
  return { t, p, f: toward(p, Y).negate(), load: [0, 0, 0, 0, 0], v: 0 };
};
const spawnCar = t => {
  const c = newCar(t);
  shared.G.cars.push(c);
  addCar(c);
};
const bring = c => {
  const q = off(shared.P.p, shared.P.f, CARS[c.t].rad + 4);
  c.p = q;
  c.f = V().crossVectors(shared.P.f, up(q));
  flat(c.f, up(q));
  c.v = 0;
  push(c, CARS[c.t].rad, 0, CARS[c.t].over);
};
const stock = () => ({
  gear: [
    ['Tools', [1, 2, 3, 5, 4]],
    ['Special tools', [6, 7, 8]],
  ]
    .map(([h, l]) => [
      h,
      l.map(i => {
        const t = TOOLS[i];
        return {
          id: 't' + i,
          p: 't' + i,
          n: t.n,
          d: t.d + (t.cap ? ` ${t.rate} kg a second, holds ${t.cap} kg.` : ''),
          c: cst(t.c),
          own: !!shared.G.own[i],
          lock:
            !shared.G.own[i] &&
            t.need != null &&
            !shared.G.own[t.need] &&
            'Needs the ' + TOOLS[t.need].n.toLowerCase(),
          buy: () => {
            shared.G.own[i] = 1;
            shared.G.tool = i;
          },
        };
      }),
    ])
    .concat([
      [
        'Upgrades',
        Object.entries(UPS).map(([k, u]) => ({
          id: 'u' + k,
          n: u.n,
          d: u.d,
          c: upC(k),
          l: shared.G.ups[k],
          m: maxL(k),
          own: shared.G.ups[k] >= maxL(k),
          buy: () => shared.G.ups[k]++,
        })),
      ],
    ]),
  cars: [
    [
      'Vehicles',
      CARS.map((c, i) => {
        const mine = shared.G.cars.find(q => q.t === i),
          l = missing(c.need);
        return {
          id: 'c' + i,
          p: 'c' + i,
          n: c.n,
          d: `${c.d} ${c.rate} kg a second, holds ${num(c.cap)} kg, ${round(c.v * 3.6)} km/h.`,
          c: mine ? 0 : cst(c.c),
          label: mine && 'Bring it here',
          lock:
            i >= shared.M.cars
              ? `Only on ${i > 6 ? 'the large planet' : 'medium and large planets'}`
              : !mine && l.length && 'Needs ' + l.join(' and '),
          buy: () => {
            if (mine) {
              bring(mine);
              shared.close();
            } else spawnCar(i);
          },
        };
      }),
    ],
    [
      'Robots',
      [
        {
          id: 'bot',
          p: 'bot',
          n: 'Crumb robot',
          d: `Finishes hexes on its own and empties at the nearest hopper. You have ${shared.G.bots} of ${shared.M.bots}.`,
          c: cst(BOT.c * BOT.m ** shared.G.bots),
          own: shared.G.bots >= shared.M.bots,
          buy: () => {
            shared.G.bots++;
            spawnBot();
          },
        },
        {
          id: 'mop',
          p: 'mop',
          n: 'Mother Mop',
          d: `Crumb’s enormous parent. Ships dust as she goes. You have ${shared.G.mops} of ${shared.M.mops}.`,
          c: cst(MOP.c * MOP.m ** shared.G.mops),
          own: shared.G.mops >= shared.M.mops,
          buy: () => {
            shared.G.mops++;
            spawnBot(1);
          },
        },
      ],
    ],
  ],
  fact: [
    [
      'Hoppers and machines',
      MACH.map((m, k) => ({
        id: 'm' + k,
        p: 'm' + k,
        n: m.n,
        d: m.d + (m.rate ? ` Handles ${round(m.rate * mul('mach'))} kg a second.` : ''),
        c: machCost(k),
        lock: machLock(k),
        label: 'Place one, ' + fmt(machCost(k)) + ' plus belt',
        buy: () => {
          shared.G.money += machCost(k);
          shared.close();
          shared.startBuild(k);
        },
      })),
    ],
  ],
  book: [],
});
function book(root) {
  const h = document.createElement('h3');
  h.textContent = 'What everything is worth';
  const p = document.createElement('p');
  p.textContent =
    'Point a hopper at a machine, and the machine at the next one or the depot. Machines keep what they can use and pass the rest along the belt.';
  root.append(h, p);
  const l = document.createElement('div');
  l.className = 'book';
  const made = {};
  MACH.forEach(m => m.r.forEach(([a, o]) => (made[o] = [a, m])));
  ITEMS.forEach((it, i) => {
    const e = document.createElement('div'),
      chip = k => {
        const s = document.createElement('span');
        s.className = 'chip';
        const d = document.createElement('i');
        d.style.background = COL[k];
        s.append(d, ITEMS[k].n);
        return s;
      },
      r = made[i];
    const a = chip(i);
    a.className += ' to';
    const f = document.createElement('span');
    f.className = 'from';
    if (r) {
      f.append(
        ...r[0].flatMap((k, n) => (n ? [' + ', chip(k)] : [chip(k)])),
        ' in the ' + r[1].n.toLowerCase(),
      );
      if ((r[1].t || 0) > shared.M.tier) f.append(' (bigger planets only)');
    } else
      f.textContent =
        'Swept from ' +
        (SOIL[i].upto < 0.05
          ? 'around the depot'
          : SOIL[i].upto < 0.3
            ? 'the near plains'
            : SOIL[i].upto < 0.5
              ? 'the northern half'
              : SOIL[i].upto < 0.8
                ? 'the southern half'
                : 'the far pole');
    const v = document.createElement('b');
    v.textContent = '$' + (it.v * price()).toFixed(2) + ' a kg';
    const s = document.createElement('small');
    s.textContent = num(shared.G.ship[i]) + ' kg shipped';
    e.append(a, f, v, s);
    l.append(e);
  });
  root.append(l);
}
function shop() {
  const root = $('slist'),
    top = root.scrollTop,
    foc = document.activeElement?.id;
  root.textContent = '';
  items = {};
  document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === tab));
  if (tab === 'book') book(root);
  for (const [h, l] of stock()[tab]) {
    const t = document.createElement('h3');
    t.textContent = h;
    const g = document.createElement('div');
    g.className = 'items';
    for (const i of l) {
      items[i.id] = i;
      const e = document.createElement('article');
      e.className = 'item';
      if (i.p) {
        const m = new Image();
        m.src = pics[i.p];
        m.alt = '';
        e.append(m);
      }
      const b = document.createElement('div'),
        n = document.createElement('b'),
        s = document.createElement('span');
      n.textContent = i.n;
      s.textContent = i.d;
      b.append(n, s);
      if (i.m) {
        const p = document.createElement('p');
        p.className = 'pips';
        p.innerHTML = Array.from({ length: i.m }, (_, k) => `<i${k < i.l ? ' class="on"' : ''}></i>`).join(
          '',
        );
        b.append(p);
      }
      const k = document.createElement('button');
      k.id = 'b_' + i.id;
      k.textContent = i.own
        ? i.m || i.id === 'bot' || i.id === 'mop'
          ? 'Maxed out'
          : 'Owned'
        : i.lock || i.label || fmt(i.c);
      k.onclick = () => {
        const it = items[i.id];
        if (it.own || it.lock || shared.G.money < it.c) return;
        shared.G.money -= it.c;
        it.buy();
        tune([440, 660]);
        shared.save();
        hud();
        if (!$('shop').hidden) shop();
      };
      b.append(k);
      e.append(b);
      g.append(e);
    }
    root.append(t, g);
  }
  root.scrollTop = top;
  shared.shopTick();
  if (foc) $(foc)?.focus();
}
function shopTick() {
  $('smoney').textContent = fmt(shared.G.money);
  for (const i of Object.values(items)) {
    const b = $('b_' + i.id);
    if (b) b.disabled = !!(i.own || i.lock || shared.G.money < i.c);
  }
}
shared.shopTick = shopTick;
document.querySelectorAll('[data-tab]').forEach(
  b =>
    (b.onclick = () => {
      tab = b.dataset.tab;
      $('slist').scrollTop = 0;
      shop();
    }),
);
let nodeI = -1;
function nodePanel(i) {
  nodeI = i;
  shared.open('node');
  shared.nodeTick();
}
shared.nodePanel = nodePanel;
function nodeTick() {
  const n = shared.nodes[nodeI];
  if (!n) return;
  const m = MACH[n.k];
  $('nodeh').textContent = named(nodeI)[0].toUpperCase() + named(nodeI).slice(1);
  $('nodep').src = pics['m' + n.k];
  const lines = [m.d];
  if (m.rate)
    lines.push(
      `Running at ${round(n.busy * 100)}% of ${round(m.rate * mul('mach'))} kg a second. Made ${num(n.made)} kg this session.`,
    );
  const li = (a, w) => {
    const s = a
      .map((v, k) => [v, k])
      .filter(q => q[0] >= 1)
      .sort((x, y) => y[0] - x[0])
      .slice(0, 5)
      .map(([v, k]) => `${num(v)} kg ${ITEMS[k].n.toLowerCase()}`);
    if (s.length) lines.push(w + s.join(', ') + '.');
  };
  if (m.rate) li(n.inp, 'Waiting to be used: ');
  li(n.out, 'Waiting for the belt: ');
  if (m.r.length > 0 && m.r[0][0].length > 1 && n.busy < 0.05)
    lines.push('It needs both ingredients of a recipe to arrive.');
  lines.push(`Belt runs ${round(n.len)} m to ${named(n.to)}.`);
  const e = $('nodet');
  e.textContent = '';
  for (const t of lines) {
    const p = document.createElement('p');
    p.textContent = t;
    e.append(p);
  }
}
shared.nodeTick = nodeTick;
$('nodeaim').onclick = () => {
  const n = shared.nodes[nodeI],
    l = targets(n.p, nodeI),
    j = l.findIndex(t => t.i === n.to);
  aimNode(nodeI, l[(j + 1) % l.length].i);
  shared.nodeTick();
};
$('nodecut').onclick = () => {
  const i = nodeI;
  shared.close();
  dropNode(i);
};
shared.BB = { k: 0, t: 0 };
function startBuild(k = shared.BB.k) {
  if (shared.P.car >= 0) return;
  if (machLock(k)) k = 0;
  shared.BB.k = k;
  shared.BB.t = 0;
  shared.P.build = true;
  if (ghost.k !== k) {
    ghost.clear();
    const m = machModel(k);
    m.traverse(o => {
      if (o.isMesh) {
        o.material = ghostMat;
        o.castShadow = false;
      }
    });
    ghost.add(m);
    ghost.k = k;
  }
  shared.bar();
}
shared.startBuild = startBuild;
function bar() {
  document.body.classList.toggle('building', shared.P.build);
  const e = $('bbar');
  e.hidden = !shared.P.build;
  if (!shared.P.build) return;
  const l = $('bmach');
  l.textContent = '';
  MACH.forEach((m, k) => {
    if (machLock(k)) return;
    const b = document.createElement('button');
    b.className = k === shared.BB.k ? 'on' : '';
    b.textContent = `${k + 1} ${m.n}`;
    b.onclick = () => {
      shared.startBuild(k);
      b.blur();
    };
    l.append(b);
  });
}
shared.bar = bar;
$('bnext').onclick = e => {
  shared.BB.t++;
  e.currentTarget.blur();
};
$('bstop').onclick = () => {
  shared.P.build = false;
  shared.bar();
};

export { shop, spawnCar };
