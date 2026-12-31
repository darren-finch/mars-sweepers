// What tools/model-sheet.js can photograph. Runs in the browser.
import { VEHICLES } from '/src/data/kit.js';
import { TOOLS } from '/src/data/kit.js';

export const SETS = {
  async vehicles() {
    const { vehicle } = await import('/src/render/equipment.js');
    return Object.keys(VEHICLES).map(kind => ({ name: VEHICLES[kind].name, model: vehicle(kind) }));
  },
  async tools() {
    const { toolModel } = await import('/src/render/hand-tools.js');
    const ids = TOOLS.map((_, id) => (id === 23 ? 'hammer' : id));
    return ids.map((id, i) => ({ name: TOOLS[i].name, model: toolModel(id), from: [-0.9, 0.7, -0.5] }));
  },
  async cast() {
    const cast = await import('/src/render/cast.js');
    const front = [0.5, 0.25, 1];
    const boss = cast.bossModel({ mug: true, board: true });
    boss.pose({ left: [0.2, -0.3, 1.06], right: [-0.26, -0.33, 1.2], rightHand: 'hold' });
    return [
      { name: 'Contractor', model: cast.contractorFigure(), from: front },
      { name: 'Contractor with jets', model: cast.contractorFigure({ jets: true }), from: [0.7, 0.3, -1] },
      { name: 'Ledger', model: cast.ledgerModel({ dock: true }), from: front },
      { name: 'Boss', model: boss, from: front },
      { name: 'Drop ship', model: cast.rocketModel({ door: true, burn: 1.2 }), from: front },
      { name: 'Earth rocket', model: cast.rocketModel({ kind: 'earth', door: true }), from: front },
    ];
  },
};
Object.assign(SETS, {
  async factory() {
    const { factoryGeometry, factoryPaint } = await import('/src/render/factory-art.js');
    const { BUILDINGS } = await import('/src/data/factory.js');
    const T = await import('three');
    const paint = factoryPaint();
    return Object.keys(BUILDINGS)
      .filter(kind => kind !== 'hub' && kind !== 'earth')
      .map(kind => {
        const mesh = new T.Mesh(factoryGeometry(kind, BUILDINGS[kind].tier, true), paint);
        mesh.castShadow = mesh.receiveShadow = true;
        return { name: BUILDINGS[kind].name, model: mesh, from: [0.62, 0.45, 0.8] };
      });
  },
  async parts() {
    const { partNames, partGeometry } = await import('/src/render/parts.js');
    const { kitPaint } = await import('/src/render/kit.js');
    const T = await import('three');
    return partNames().map(name => {
      const mesh = new T.Mesh(partGeometry(name), kitPaint());
      mesh.castShadow = mesh.receiveShadow = true;
      return { name, model: mesh, from: [0.6, 0.45, 0.9] };
    });
  },
  async landmarks() {
    const L = await import('/src/render/landmarks.js');
    const { RUST, YEL } = await import('/src/render/models.js');
    const { recorder, outdoorPod, baseHall } = await import('/src/render/base-hall.js');
    const from = [0.6, 0.4, 0.9];
    return [
      ['Survey marker', L.surveyMarker()],
      ['Weather station', L.weatherStation()],
      ['Supply drop', L.supplyDrop()],
      ['Dome', L.ruin(RUST, false)],
      ['Control dome', L.ruin(YEL, true)],
      ['Recorder', recorder()],
      ['Pod stop', outdoorPod()],
      ['Westgate hall', baseHall(1)],
      ['Vault hall', baseHall(3)],
    ].map(([name, model]) => ({ name, model, from }));
  },
  async rocks() {
    const { createRocks } = await import('/src/render/rocks.js');
    const T = await import('three');
    const list = [];
    for (const [kind, name] of [
      [1, 'Red plains'],
      [2, 'Rust fields'],
      [3, 'Basalt flats'],
      [4, 'Glass dunes'],
      [5, 'Frost caps'],
    ])
      for (const [id, large] of [
        [11, true],
        [12, true],
        [5, false],
      ]) {
        const g = new T.Group();
        const rocks = createRocks(g, 77, 400);
        rocks.dress(id, kind, large, new T.Matrix4());
        rocks.finish();
        g.children.filter(mesh => !mesh.count).forEach(mesh => mesh.removeFromParent());
        list.push({ name: `${name}${large ? '' : ', small'}`, model: g, from: [0.5, 0.3, 1] });
      }
    return list;
  },
  async robots() {
    const { robotGeometry, robotBrush } = await import('/src/render/robot-art.js');
    const { factoryPaint } = await import('/src/render/factory-art.js');
    const T = await import('three');
    const paint = factoryPaint();
    return ['crumb', 'mop', 'orbital'].flatMap(kind =>
      [1, 5].map(tier => {
        const g = new T.Group();
        g.add(new T.Mesh(robotGeometry(kind, tier), paint));
        const { make, at } = robotBrush(kind);
        for (const [x, y, z] of at) {
          const brush = new T.Mesh(make(), paint);
          brush.position.set(x, y, z);
          g.add(brush);
        }
        g.traverse(p => (p.castShadow = p.receiveShadow = true));
        return { name: `${kind} Mk.${tier}`, model: g, from: [0.6, 0.55, 0.9] };
      }),
    );
  },
  async goods() {
    const { cargoGeometry, factoryPaint } = await import('/src/render/factory-art.js');
    const { ITEMS } = await import('/src/data/factory.js');
    const T = await import('three');
    const paint = factoryPaint();
    return Object.keys(ITEMS).map(item => ({
      name: ITEMS[item],
      model: new T.Mesh(cargoGeometry(item), paint),
      from: [0.6, 0.6, 0.9],
    }));
  },
});
