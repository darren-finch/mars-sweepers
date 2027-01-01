// Working machines near the player: moving pieces, state lamps and smoke. All of it
// follows the nearby site reports the page already gets, so the simulation neither
// knows nor cares.
import * as T from 'three';
import { calm } from '../core/util.js';
import { MACHINE_LOOK as LOOK } from '../data/scenery.js';
import { RECIPES } from '../data/factory.js';
import { bake, cargoGeometry, LAMPS, lampSpot } from './factory-art.js';
import { kitFigure } from './kit.js';
import { MOVING, VENTS } from './machine-parts.js';

// One batch per piece, however many machines share it.
export function pieceBatch(site, paint, geometry) {
  let mesh;
  let count = 0;
  function resize(size) {
    const next = new T.InstancedMesh(geometry, paint, size);
    next.name = 'moving';
    next.frustumCulled = false;
    next.castShadow = next.receiveShadow = true;
    next.instanceMatrix.setUsage(T.DynamicDrawUsage);
    if (mesh) {
      next.instanceMatrix.array.set(mesh.instanceMatrix.array);
      mesh.removeFromParent();
      mesh.dispose();
    }
    site.add(next);
    mesh = next;
  }
  resize(4);
  return {
    begin() {
      count = 0;
    },
    next() {
      if (count === mesh.instanceMatrix.count) resize(count * 2);
      return count++;
    },
    set(index, matrix) {
      mesh.setMatrixAt(index, matrix);
      mesh.instanceMatrix.needsUpdate = true;
    },
    end() {
      mesh.count = count;
      mesh.visible = count > 0;
    },
    dispose() {
      mesh.dispose();
      geometry.dispose();
    },
  };
}

export function machineMotion(site, paint) {
  const batches = new Map();
  const machines = new Map();
  const pose = new T.Object3D();
  const matrix = new T.Matrix4(),
    chain = new T.Matrix4();
  const tint = new T.Color();
  let lamps, puffs, lastTime;

  function batch(key, build) {
    if (!batches.has(key)) batches.set(key, pieceBatch(site, paint, build()));
    return batches.get(key);
  }

  // Goods sitting on the press anvil, under the hammer.
  const cargo = new Map();
  function cargoBatch(item) {
    if (!cargo.has(item)) cargo.set(item, pieceBatch(site, paint, cargoGeometry(item)));
    return cargo.get(item);
  }
  function pressGoods(report) {
    if (!report) return [];
    if (report.working && report.item && RECIPES[report.item]) return Object.keys(RECIPES[report.item].inputs);
    const held = [];
    for (const slot of report.input ?? []) held.push(...Object.keys(slot).filter(item => slot[item] > 0));
    if (held.length) return held;
    return Object.keys(report.output ?? {}).filter(item => report.output[item] > 0);
  }
  function placeCargo() {
    for (const b of cargo.values()) b.begin();
    for (const machine of machines.values()) {
      if (machine.kind !== 'press') continue;
      const items = pressGoods(machine.report);
      items.forEach((item, i) => {
        const slot = cargoBatch(item).next();
        pose.position.set((i - (items.length - 1) / 2) * 0.58, 1.275, 0.06);
        pose.rotation.set(0, i * 0.28, 0);
        pose.scale.setScalar(0.7);
        pose.updateMatrix();
        cargoBatch(item).set(slot, matrix.multiplyMatrices(machine.matrix, pose.matrix));
      });
    }
    for (const b of cargo.values()) b.end();
  }

  // Each kind's pieces, with the batches that draw them.
  const kinds = new Map();
  function piecesOf(kind) {
    if (kinds.has(kind)) return kinds.get(kind);
    const pieces = [];
    (MOVING[kind]?.parts ?? []).forEach((part, i) => {
      if (!part.figure) {
        const build = () => {
          const g = new T.Group();
          part.make(g);
          return bake(g);
        };
        pieces.push({ part, batches: [batch(`${kind}:${i}`, build)] });
      } else {
        const { joints } = kitFigure(part.figure);
        const names = Object.keys(joints);
        pieces.push({
          part,
          names,
          rest: names.map(name => joints[name].position.clone()),
          batches: names.map(name =>
            batch(`${part.figure}:${name}`, () => {
              const g = new T.Group();
              g.add(joints[name].children.find(child => child.isMesh));
              return bake(g);
            }),
          ),
        });
      }
    });
    kinds.set(kind, pieces);
    return pieces;
  }

  // The factory calls this whenever the nearby layout changes. Machines keep their
  // place in the cycle by id, so nothing jumps when a belt is laid beside them.
  const departed = new Map(); // Seconds until each works that has just launched gets its next rocket.
  function rebuild(list) {
    const before = new Map(machines);
    machines.clear();
    for (const b of batches.values()) b.begin();
    for (const { id, kind, matrix, aim = 0 } of list) {
      const pieces = piecesOf(kind);
      if (!pieces.length && !LAMPS.has(kind)) continue;
      const old = before.get(id);
      machines.set(id, {
        id,
        kind,
        matrix,
        turn: old?.kind === kind ? old.turn : ((id * 0.37) % 1) * (MOVING[kind]?.rate ? 1 : 0),
        speed: old?.speed ?? 0,
        report: old?.report,
        // Launchers swing round to face what they fire at.
        aim,
        yaw: old?.yaw ?? aim,
        kick: old?.kick ?? 0,
        away: 0,
        slots: pieces.map(piece => piece.batches.map(b => b.next())),
        fresh: true,
      });
    }
    for (const b of batches.values()) b.end();
    placeCargo();
    const capacity = machines.size;
    if (!lamps || capacity > lamps.instanceMatrix.count) {
      lamps?.removeFromParent();
      lamps?.dispose();
      lamps = new T.InstancedMesh(
        lamps?.geometry ?? new T.CylinderGeometry(0.09, 0.1, 0.19, 12),
        lamps?.material ?? new T.MeshBasicMaterial({ toneMapped: false }),
        Math.max(16, capacity * 2),
      );
      lamps.name = 'lamps';
      lamps.frustumCulled = false;
      site.add(lamps);
    }
    let lit = 0;
    for (const machine of machines.values()) {
      machine.lamp = LAMPS.has(machine.kind) ? lit++ : null;
      if (machine.lamp === null) continue;
      matrix.makeTranslation(...lampSpot(machine.kind, 0.1)).premultiply(machine.matrix);
      lamps.setMatrixAt(machine.lamp, matrix);
      lamps.setColorAt(machine.lamp, tint.setHex(LOOK.lamp.unknown));
    }
    lamps.count = lit;
    lamps.visible = lit > 0;
    lamps.instanceMatrix.needsUpdate = true;
  }

  function place(machine) {
    piecesOf(machine.kind).forEach(({ part, names, rest, batches }, i) => {
      const slots = machine.slots[i];
      pose.position.set(...part.at);
      pose.rotation.set(0, 0, 0);
      pose.scale.setScalar(part.scale ?? 1);
      if (!names) {
        part.move(pose, machine.turn, machine);
        pose.updateMatrix();
        batches[0].set(slots[0], matrix.multiplyMatrices(machine.matrix, pose.matrix));
        return;
      }
      pose.updateMatrix();
      chain.multiplyMatrices(machine.matrix, pose.matrix);
      const turns = part.joints(machine.turn);
      names.forEach((name, k) => {
        pose.position.copy(rest[k]);
        pose.rotation.set(...turns[name]);
        pose.scale.setScalar(1);
        pose.updateMatrix();
        chain.multiply(pose.matrix);
        batches[k].set(slots[k], chain);
      });
    });
  }

  function lampColor({ report }, blink) {
    if (!report) return LOOK.lamp.unknown;
    if (/^(Blocked|No power|Receiver full|Out of range)/.test(report.reason))
      return blink ? LOOK.lamp.blocked : LOOK.lamp.blockedDim;
    return report.reason ? LOOK.lamp.waiting : LOOK.lamp.working;
  }

  function smoke(time) {
    const rising = calm ? [] : [...machines.values()].filter(m => m.speed > 0.05 && VENTS[m.kind]);
    const needed = rising.length * LOOK.puffs;
    if (!needed) {
      if (puffs) puffs.visible = false;
      return;
    }
    if (!puffs || needed > puffs.instanceMatrix.count) {
      puffs?.removeFromParent();
      puffs?.dispose();
      puffs = new T.InstancedMesh(
        puffs?.geometry ?? new T.IcosahedronGeometry(1, 1),
        puffs?.material ??
          new T.MeshStandardMaterial({
            roughness: 1,
            flatShading: true,
            transparent: true,
            opacity: LOOK.smoke,
            depthWrite: false,
          }),
        needed * 2,
      );
      puffs.name = 'smoke';
      puffs.frustumCulled = false;
      site.add(puffs);
    }
    let n = 0;
    for (const { id, kind, speed, matrix: ground } of rising) {
      const { at, size, color } = VENTS[kind];
      for (let i = 0; i < LOOK.puffs; i++) {
        const t = (time * LOOK.rise + i / LOOK.puffs + id * 0.31) % 1;
        const r = size * speed * (0.45 + 1.3 * t) * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88));
        pose.position.set(
          at[0] + 0.5 * t * t + 0.1 * Math.sin(i * 2.4 + id),
          at[1] + 2.3 * t,
          at[2] + 0.12 * Math.sin(i * 4.1 + t * 3),
        );
        pose.rotation.set(t * 2, i, 0);
        pose.scale.setScalar(Math.max(r, 0.001));
        pose.updateMatrix();
        puffs.setMatrixAt(n, matrix.multiplyMatrices(ground, pose.matrix));
        puffs.setColorAt(n++, tint.setHex(color));
      }
    }
    puffs.count = n;
    puffs.visible = true;
    puffs.instanceMatrix.needsUpdate = true;
    puffs.instanceColor.needsUpdate = true;
  }

  function update(sites, time) {
    const seconds = Math.min(0.1, Math.max(0, time - (lastTime ?? time)));
    lastTime = time;
    if (!machines.size) {
      if (puffs) puffs.visible = false;
      return;
    }
    for (const report of sites ?? []) {
      const machine = machines.get(report.id);
      if (machine) machine.report = report;
    }
    const blink = calm || (time * 1.5) % 1 < 0.6;
    let changed = false;
    for (const machine of machines.values()) {
      const { report, kind } = machine;
      // Traps and docks have no recipe: they work whenever nothing is wrong.
      const working = report && (report.working ?? !report.reason);
      const target = working && !calm ? 1 : 0;
      machine.speed += (target - machine.speed) * Math.min(1, seconds * LOOK.ease);
      // 1 while this works has no rocket, easing back to 0 as the next one is raised.
      if (departed.has(machine.id)) {
        const left = departed.get(machine.id) - seconds;
        departed.set(machine.id, left);
        machine.away = Math.max(0, Math.min(1, left / 3));
        machine.fresh = true;
        if (!machine.away) departed.delete(machine.id);
      }
      const off = Math.atan2(Math.sin(machine.aim - machine.yaw), Math.cos(machine.aim - machine.yaw));
      if (Math.abs(off) > 0.002 || machine.kick > 0.01) {
        const most = seconds * LOOK.swing;
        machine.yaw += calm ? off : Math.max(-most, Math.min(most, off));
        machine.kick *= Math.exp(-seconds * 7);
        place(machine);
      } else if (machine.speed > 0.01) {
        const rate = MOVING[kind]?.rate ?? 1 / Math.max(LOOK.fastest, report?.seconds || LOOK.fastest);
        machine.turn += seconds * rate * machine.speed;
        place(machine);
      } else if (machine.fresh) place(machine);
      machine.fresh = false;
      if (machine.lamp === null) continue;
      const color = lampColor(machine, blink);
      if (color === machine.color) continue;
      machine.color = color;
      lamps.setColorAt(machine.lamp, tint.setHex(color));
      changed = true;
    }
    if (changed) lamps.instanceColor.needsUpdate = true;
    placeCargo();
    smoke(time);
  }

  return {
    // A launcher has just fired.
    fired(id) {
      const machine = machines.get(id);
      if (machine && !calm) machine.kick = 1;
    },
    // Its rocket has left. The next one is ready so many seconds from now.
    launched(id, seconds) {
      departed.set(id, seconds);
    },
    rebuild,
    update,
    dispose() {
      for (const b of batches.values()) b.dispose();
      for (const b of cargo.values()) b.dispose();
      for (const mesh of [lamps, puffs]) {
        mesh?.dispose();
        mesh?.geometry.dispose();
        mesh?.material.dispose();
      }
    },
  };
}
