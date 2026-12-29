// Balance simulator: a model player who buys whatever pays back fastest, run against the numbers in
// src/data/balance.js. Prints how long each planet takes and when each purchase happens.
// Usage: npm run sim [-- small,medium,large [efficiency]]   (efficiency 0..1, default 0.6)
import { pathToFileURL } from 'node:url';
import { DATA as D } from '../src/data/balance.js';
import { PLANETS, BIOMES } from '../src/data/planet.js';
import { LANDING, BRUSHES } from '../src/data/landing.js';
import { generate } from '../src/world/generate.js';
import { openShare } from '../src/sim/brush.js';

function run(key, log, EFF = 0.6) {
  const M = D.MAPS[key],
    A = 4 * Math.PI * M.PR ** 2,
    HN = 10 * M.f ** 2 + 2;
  let prev = 0;
  const S = D.SOIL.map((s, i) => {
    const a = (s.upto - prev) * A * 0.985;
    const th = Math.acos(1 - (2 * (s.upto + prev)) / 2);
    prev = s.upto;
    return {
      kg: a * s.kg * 0.8 * M.depth ** Math.min(1, i / 2),
      tot: a * s.kg * 0.8 * M.depth ** Math.min(1, i / 2),
      hex: s.hex,
      hexes: a / (A / HN),
      d: th * M.PR,
      v: s.v,
    };
  });
  const g = { m: 0, tool: 0, car: -1, bots: 0, mops: 0, u: {}, mach: {}, t: 0, ship: Array(15).fill(0) };
  for (const k in D.UPS) g.u[k] = 0;
  const c = M.cost,
    f = (k, s = g) => 1 + D.UPS[k].x * s.u[k];
  const rate = s => {
    let i = S.findIndex(q => q.kg > 0);
    if (i < 0) return null;
    const q = S[i],
      haul = Math.min(q.d, s.m0 ? 1e9 : 45);
    const cyc = (cap, r, v) => cap / (cap / r + (2 * haul) / v + 3);
    const T = D.TOOLS[s.tool];
    let p = cyc(
      T.cap * f('cap', s),
      T.rate * f('power', s) * (1 + 0.4 * (f('wide', s) - 1)),
      5 * f('boots', s),
    );
    if (s.car >= 0) {
      const C = D.CARS[s.car];
      p = Math.max(
        p,
        cyc(
          C.cap * f('cap', s),
          C.rate * f('power', s) * (1 + 0.08 * s.u.engine),
          C.v * 0.7 * f('engine', s),
        ),
      );
    }
    const b =
      s.bots * cyc(D.BOT.cap * f('bot', s), D.BOT.rate * f('bot', s), D.BOT.v * f('bot', s)) * 0.8 +
      s.mops * D.MOP.rate * f('bot', s) * 0.8;
    const kg = p * EFF + b;
    // factory: share of the flow each stage can take. mixed soils only pair up once both are being shipped
    const cap = id => (s.mach[id] || 0) * D.MACH.find(x => x.id === id).rate * f('mach', s) * 1.0,
      flow = kg * 0.75;
    let val = q.v * kg;
    const share = id => Math.min(1, cap(id) / flow);
    let mult = [1, 1, 1, 1, 1];
    const base = [share('kiln'), share('smelt'), share('kiln'), share('smelt'), share('melt')][i],
      pv = [2, 2.7, 3.3, 4.4, 6][i];
    let add = flow * base * (pv - q.v);
    val += add;
    const a = share('asm') * base * 0.55;
    val += flow * a * (8.2 - pv > 0 ? 8.2 - pv : 0);
    const fb = share('fab') * a * 0.7;
    val += flow * fb * 5.8;
    const ro = share('rocket') * fb * 0.7;
    val += flow * ro * 16;
    const hx = (kg / q.tot) * q.hexes * q.hex * f('hex', s);
    return { kg, inc: val * f('pay', s) + hx, p: p * EFF, b, i, base };
  };
  const opts = () => {
    const o = [],
      cl = () => ({ ...g, u: { ...g.u }, mach: { ...g.mach } });
    const add = (n, cost, mut) => {
      const s = cl();
      mut(s);
      o.push({ n, cost: D.cost(M, cost), mut, s });
    };
    const nx = { 0: 1, 1: 2, 2: 3, 3: 5, 5: 4, 4: 8 }[g.tool];
    if (nx) add(D.TOOLS[nx].n, D.TOOLS[nx].c, s => (s.tool = nx));
    for (let i = g.car + 1; i < Math.min(M.cars, g.car + 3); i++)
      if (
        i !== 1 &&
        (!D.CARS[i].need || Object.entries(D.CARS[i].need).every(([k, v]) => g.ship[k] >= v * M.need))
      )
        add(D.CARS[i].n, D.CARS[i].c, s => (s.car = i));
    if (g.bots < M.bots) add('bot', D.BOT.c * D.BOT.m ** g.bots, s => s.bots++);
    if (g.mops < M.mops) add('mop', D.MOP.c * D.MOP.m ** g.mops, s => s.mops++);
    for (const k in D.UPS)
      if (!['jet', 'fence', 'belt'].includes(k) && g.u[k] < D.UPS[k].max + M.lv)
        add(k, D.UPS[k].c * D.UPS[k].m ** g.u[k], s => s.u[k]++);
    for (const m of D.MACH.slice(1))
      if (
        (m.t || 0) <= M.tier &&
        (g.mach[m.id] || 0) < 6 &&
        (!m.need || Object.entries(m.need).every(([k, v]) => g.ship[k] >= v * M.need))
      )
        add(m.id, m.c * m.g ** (g.mach[m.id] || 0) + 500, s => (s.mach[m.id] = (s.mach[m.id] || 0) + 1));
    return o;
  };
  const dt = 5;
  let tiers = [],
    next = null,
    rec = 0,
    cars = [];
  while (g.t < 400 * 3600) {
    const r = rate(g);
    if (!r) break;
    g.t += dt;
    g.m += r.inc * dt;
    S[r.i].kg -= r.kg * dt;
    if (S[r.i].kg <= 0) tiers.push((g.t / 3600).toFixed(1));
    const w = r.kg * 0.75 * dt * r.base;
    if (w) {
      if (r.i == 0) g.ship[5] += w;
      if (r.i == 1) g.ship[7] += w;
      if (r.i == 3) g.ship[8] += w;
      if (r.i == 2) {
        g.ship[6] += w;
      }
      if (r.i == 4) g.ship[9] += w;
    }
    // late items: hoppers in several soils feed shared lines
    if (r.i >= 1 && g.mach.smelt) {
      g.ship[7] += w * 0.3;
      if (g.ship[7] > 0) g.ship[8] += w * 0.3;
    }
    if (g.mach.asm) {
      g.ship[10] += w * 0.25;
      g.ship[11] += w * 0.2;
    }
    if (g.mach.fab) {
      g.ship[12] += w * 0.15;
      g.ship[13] += w * 0.15;
    }
    if (g.mach.rocket) g.ship[14] += w * 0.1;
    if (!rate(g)) break;
    if ((rec -= dt) <= 0 || !next) {
      rec = 60;
      let best = null;
      for (const o of opts()) {
        const gain = rate(o.s).inc - r.inc + (((rate(o.s).kg - r.kg) * r.inc) / r.kg) * 0.5;
        if (gain <= 0) continue;
        const pay = o.cost / gain + (Math.max(0, o.cost - g.m) / r.inc) * 0.6;
        if (!best || pay < best.pay) best = { ...o, pay };
      }
      next = best;
    }
    if (next && g.m >= next.cost) {
      g.m -= next.cost;
      next.mut(g);
      if (
        D.CARS.some(q => q.n === next.n) ||
        /^(kiln|smelt|melt|asm|fab|rocket|mop)$/.test(next.n) ||
        D.TOOLS.some(q => q.n === next.n)
      )
        cars.push(next.n + '@' + (g.t / 3600).toFixed(1));
      next = null;
      rec = 0;
    }
  }
  const result = {
    planet: key,
    hours: +(g.t / 3600).toFixed(2),
    soilDoneAt: tiers.map(Number),
    moneyLeft: Math.round(g.m),
    bots: g.bots,
    mops: g.mops,
    purchases: cars,
  };
  if (!log) return result;
  console.log(
    key,
    'hours',
    (g.t / 3600).toFixed(1),
    '| soil done at',
    tiers.join(' '),
    '| money left',
    Math.round(g.m).toLocaleString(),
    '| bots',
    g.bots,
    'mops',
    g.mops,
    '| ups',
    Object.values(g.u).join(','),
  );
  console.log('   ', cars.join('  '));
  return result;
}

export const simulate = (planet, efficiency = 0.6) => run(planet, false, efficiency);

function survey(size) {
  const world = generate(size);
  const kg = new Float64Array(BIOMES.length);
  // Dust under a large rock cannot be swept. Regions are near enough equal, so a few give the share.
  const rocks = world.featureIds.filter(id => world.features[id] === 2).slice(0, 20);
  const open = rocks.reduce((sum, id) => sum + openShare(world, id), 0) / rocks.length;
  for (let id = 0; id < world.count; id++) {
    kg[world.biome[id]] +=
      ((world.remaining[id] * LANDING.kg) / 65535) * (world.features[id] === 2 ? open : 1);
  }
  console.log(
    PLANETS[size].name,
    '·',
    world.count,
    'regions ·',
    BIOMES.slice(1)
      .map((type, i) => `${type.dust}: ${Math.round(kg[i + 1]).toLocaleString()} kg`)
      .join(' | '),
  );
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const eff = +process.argv[3] || 0.6;
  const keys = (process.argv[2] || 'small,medium,large').split(',');
  console.log('Stage 1 · dust available on the starting worlds');
  for (const k of keys) survey(PLANETS.findIndex(p => p.name.toLowerCase() === k));
  console.log('Minimum walk to clear one red region (excludes travel and unloading):');
  for (const brush of BRUSHES) {
    const mass = LANDING.kg * LANDING.finish;
    const loads = Math.ceil(mass / brush.tank);
    // A pass clears the full layer, so the limit is covering the region at walking speed.
    const seconds = mass / (LANDING.walk * brush.width);
    console.log(`${brush.name}: ${seconds.toFixed(1)} seconds, ${loads} tank load${loads === 1 ? '' : 's'}`);
  }
  console.log('\nStage 0 economy reference only · Stage 1 has no progression beyond brushes');
  for (const k of keys) run(k, true, eff);
}
