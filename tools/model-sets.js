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