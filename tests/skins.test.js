// The locker's skins: every one builds, looks like itself and falls back safely.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Group, Vector3 } from 'three';
import { SUITS } from '../src/data/achievements.js';
import { PLAIN, SKINS } from '../src/data/skins.js';
import { contractorFigure, grip } from '../src/render/cast.js';
import { LOOP } from '../src/render/skins/motion.js';
import { aboveHelmet } from '../src/render/skins/shapes.js';
import { TEXTURES } from '../src/render/skins/textures.js';
import { Form, stand } from '../src/render/form.js';
import { dye, outfitOf, polishHands, wearing } from '../src/render/suits.js';

const KEYS = Object.keys(SKINS);
const NAME_TAG = 2.12; // Metres. The bottom of the name above a contractor's head.
const dressed = (key, options) => wearing(key, () => contractorFigure(options));

function meshes(figure) {
  const list = [];
  figure.updateMatrixWorld(true);
  figure.traverse(part => part.isMesh && list.push(part));
  return list;
}
// Every corner's place and paint, boiled down to a short name.
function looks(figure) {
  const hash = createHash('md5');
  for (const { geometry, material } of meshes(figure)) {
    for (const name of ['position', 'color', 'glow']) hash.update(geometry.attributes[name].array);
    hash.update(`${material.roughness}`);
  }
  return hash.digest('hex');
}
function box(figure) {
  const low = [Infinity, Infinity, Infinity],
    high = [-Infinity, -Infinity, -Infinity];
  for (const mesh of meshes(figure)) {
    const { position } = mesh.geometry.attributes;
    const corner = mesh.position.clone();
    for (let i = 0; i < position.count; i++) {
      corner.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
      corner.toArray().forEach((v, k) => {
        low[k] = Math.min(low[k], v);
        high[k] = Math.max(high[k], v);
      });
    }
  }
  return { low, high };
}
const triangles = figure => meshes(figure).reduce((sum, { geometry }) => sum + geometry.index.count / 3, 0);

test('there are 25 skins and the developer one, each with a line for the locker', () => {
  assert.equal(KEYS.length, 26);
  for (const key of KEYS) {
    const { about, look } = SKINS[key];
    assert.match(about, /^[A-Z][^.]+\.$/, `${key} needs one sentence`);
    assert.ok(look, key);
    // Carried goods are painted with plain colours, not lamp paints.
    for (const part of ['cloth', 'trim', 'glove', 'sleeve'])
      assert.ok(look[part] == null || typeof look[part] === 'number', `${key} ${part}`);
  }
});

test('every skin builds a sound contractor, with and without a jet pack', () => {
  for (const key of KEYS)
    for (const jets of [false, true]) {
      const figure = dressed(key, { jets });
      for (const { geometry } of meshes(figure))
        for (const { array } of Object.values(geometry.attributes))
          assert.ok(array.every(Number.isFinite), `${key} has a broken corner`);
      // Moving parts have to keep to the same space for the whole of their loop.
      for (const share of figure.tick && jets ? [0.1, 0.26, 0.4, 0.5, 0.54, 0.7, 0.9] : [null]) {
        if (share !== null) figure.tick(share * LOOP);
        const { low, high } = box(figure);
        assert.ok(Math.abs(low[1]) < 0.02, `${key} stands at ${low[1]}`);
        assert.ok(high[1] > 1.75 && high[1] < NAME_TAG, `${key} is ${high[1]} m tall`);
        for (const k of [0, 2]) assert.ok(Math.max(-low[k], high[k]) < 0.62, `${key} is too wide`);
      }
      assert.ok(triangles(figure) < 30000, `${key} has ${triangles(figure)} triangles`);
      assert.ok(meshes(figure).length <= 16, `${key} takes ${meshes(figure).length} draws`);
    }
});

test('no two skins look the same', () => {
  const seen = new Map();
  for (const key of KEYS) {
    const look = looks(dressed(key));
    assert.ok(!seen.has(look), `${key} looks like ${seen.get(look)}`);
    seen.set(look, key);
  }
});

test('the animated skins move, and the others cost nothing', () => {
  for (const key of KEYS) {
    const figure = dressed(key);
    assert.equal(!!figure.tick && !figure.tick.quiet, !!SKINS[key].animated, key);
    if (!SKINS[key].animated) continue;
    figure.tick(0.1);
    const early = looks(figure);
    figure.tick(1.3);
    assert.notEqual(looks(figure), early, `${key} stands still`);
    for (const { geometry } of meshes(figure))
      assert.ok(
        geometry.attributes.glow.array.every(v => v >= 0 && v < 8),
        key,
      );
  }
});

test('eight skins join in with the emote they suit, and with no other', () => {
  const pairs = {
    firstBroom: ['waltz', 0.5],
    firehoseCoat: ['solo', 5.5],
    crumbCrew: ['crumbDance', 1.5],
    superSenior: ['slowClap', 0.95],
    stormSlicker: ['coffee', 2.5],
    haloRing: ['whirl', 3],
    largeLegend: ['bow', 1.5],
    nightShift: ['asleep', 2.8],
  };
  for (const [key, [emote, t]] of Object.entries(pairs)) {
    const figure = dressed(key);
    // Hair needs a moment to follow, so let a little time pass.
    const after = act => {
      for (let i = 0; i <= 10; i++) figure.tick(1 + i / 60, 1 + i / 60, act);
      return looks(figure);
    };
    const alone = after(null);
    if (key !== 'superSenior') assert.equal(after({ key: 'wave', t, out: 1 }), alone, key);
    assert.notEqual(after({ key: emote, t, out: 1 }), alone, `${key} ignores ${emote}`);
    if (key !== 'superSenior') assert.equal(after(null), alone, `${key} goes back`);
  }
});

test('the ten rarest skins and the developer one have a moving texture that finds its paint', () => {
  const dressedUp = KEYS.filter(key => SKINS[key].look.texture);
  assert.equal(dressedUp.length, 11);
  for (const key of dressedUp) {
    const wanted = new Set(TEXTURES[SKINS[key].look.texture].zones.map(([, , zone]) => zone));
    for (const { geometry } of meshes(dressed(key)))
      for (const zone of geometry.attributes.zoneAt?.array ?? []) wanted.delete(zone);
    assert.deepEqual([...wanted], [], `${key} never uses part of its texture`);
  }
});

// A contractor on a planet 300 m across, with the hair's mesh and its loose ends.
function superSenior() {
  const figure = dressed('superSenior');
  const planet = new Group();
  planet.userData.ground = true;
  planet.add(figure);
  const [mesh] = figure.joints.head.children[0].children.filter(part => part.isGroup)[0].children;
  const { position } = mesh.geometry.attributes;
  const corner = i => [position.getX(i), position.getY(i), position.getZ(i)];
  const picture = () => Array.from({ length: position.count }, (_, i) => corner(i));
  let clock = 0;
  // Moves for some seconds at so many pictures a second. `move` takes the time so far.
  const go = (seconds, move, rate = 60) => {
    for (let t = 1 / rate; t <= seconds; t += 1 / rate) {
      const { ahead = 0, high = 0, turn = 0, nod = 0 } = move(t);
      figure.position.set(0, 150 + high, 0).applyAxisAngle(new Vector3(1, 0, 0), ahead / 150);
      figure.rotation.set(ahead / 150, turn, 0);
      figure.joints.head.rotation.x = nod;
      clock += 1 / rate;
      figure.tick(clock);
      for (const at of picture()) {
        assert.ok(at.every(Number.isFinite), 'a strand has gone to nowhere');
        assert.ok(aboveHelmet(at) > -0.0015, `${-aboveHelmet(at)} m deep after ${t} s`);
        assert.ok(Math.hypot(...at) < 1.1, 'a strand has stretched');
      }
    }
  };
  // How far the hair reaches behind and above the head, on average. Behind is +Y.
  const mean = k => picture().reduce((sum, at) => sum + at[k], 0) / position.count;
  return { figure, planet, go, picture, behind: () => mean(1), above: () => mean(2) };
}

test('the Super Senior’s hair follows how he moves, and stays out of his head', () => {
  const { go, behind, above } = superSenior();
  go(3, () => ({}));
  const [flat, low] = [behind(), above()];
  go(1.5, t => ({ ahead: 5 * t }));
  const running = behind();
  assert.ok(running > flat + 0.03, `running only takes it from ${flat} to ${running}`);
  go(0.25, () => ({ ahead: 7.5 }));
  assert.ok(behind() < running - 0.02, 'it swings on when he stops');
  go(4, () => ({ ahead: 7.5 }));
  assert.ok(Math.abs(behind() - flat) < 0.03, 'it settles again');
  go(1, t => ({ ahead: 7.5, high: 8 - 8 * t }));
  assert.ok(above() > low + 0.03, 'it lifts when he falls');
});

test('the Super Senior’s hair survives fast turns, vehicles, slow pictures and long trips', () => {
  for (const rate of [20, 60, 144]) {
    const { go, figure, picture } = superSenior();
    go(1, t => ({ turn: 14 * t, nod: 0.7 * Math.sin(t * 20) }), rate);
    go(1, t => ({ ahead: 25 * t, turn: 14 }), rate);
    go(0.5, () => ({ ahead: 25, turn: 14 }), rate);
    // Travel moves him a long way in one picture, and his hair goes with him.
    const before = picture();
    figure.position.set(0, 0, 150);
    figure.tick(100);
    assert.deepEqual(picture(), before);
  }
});

test('a hidden mystery is grey, with only one part in colour', () => {
  const colourful = figure => {
    let count = 0,
      all = 0;
    for (const { geometry } of meshes(figure)) {
      const { array } = geometry.attributes.color;
      for (let i = 0; i < array.length; i += 3) {
        const [r, g, b] = array.subarray(i, i + 3);
        all++;
        const top = Math.max(r, g, b);
        if (top > 0.03 && (top - Math.min(r, g, b)) / top > 0.35) count++;
      }
    }
    return count / all;
  };
  const mysteries = KEYS.filter(key => SKINS[key].mystery);
  assert.equal(mysteries.length, 5);
  const seen = new Set();
  for (const key of mysteries) {
    assert.ok(SKINS[key].look.shows, `${key} needs a hint`);
    const secret = dressed(key, { secret: true });
    const share = colourful(secret);
    assert.ok(share > 0 && share < 0.25, `${key} shows ${share}`);
    seen.add(looks(secret));
  }
  assert.equal(seen.size, 5);
});

test('company white is the standard suit, and unsigned colours only change cloth and trim', () => {
  assert.equal(looks(dressed(PLAIN)), looks(dressed('standard')));
  for (const key of Object.keys(SUITS)) {
    const { cloth, trim } = SUITS[key];
    wearing(key, () => {
      assert.equal(dye('glove', 'white'), cloth ?? 'white');
      assert.equal(dye('cuff', 'blue'), trim ?? 'blue');
      assert.equal(dye('band', 'rust'), 'rust');
      assert.equal(dye('stripe', 'orange'), 'orange');
      assert.equal(dye('visor', 'visor'), 'visor');
    });
  }
});

test('an unknown outfit falls back to the standard suit', () => {
  const standard = looks(dressed('standard'));
  for (const key of ['neverMade', undefined, null]) assert.equal(looks(dressed(key)), standard);
});

test('an account skin comes before the colour of the world', () => {
  assert.equal(outfitOf({ skin: 'poleParka', suit: 'rust' }), 'poleParka');
  assert.equal(outfitOf({ suit: 'rust' }), 'rust');
  assert.equal(outfitOf({}), 'standard');
});

test('the visor stays glass whatever the suit is made of', () => {
  const glass = key => meshes(dressed(key)).filter(({ material }) => !material.vertexColors).length;
  for (const key of ['frostbite', 'poleParka', 'rideHomeGold']) assert.equal(glass(key), 1, key);
});

// The hands on a tool in first person: one of them, or both on the same pole.
function handsOn(key, both) {
  const model = wearing(key, () => {
    const f = new Form();
    const put = (at, side, elbow, back) => grip(f, at, [0, 1, 0], elbow, back, { side, exact: true });
    put([0, -2.2, 0.05], 'right', [0.17, -2.6, -0.12], [0.8, 0, 0.6]);
    if (both) put([0, -1.6, 0.05], 'left', [-0.46, -2.1, -0.36], [-0.5, 0, 0.87]);
    const arms = stand(f);
    arms.userData.hand = true;
    return polishHands(new Group().add(arms));
  });
  return meshes(model).filter(({ geometry }) => geometry.hasAttribute('zoneAt'));
}

test('moving skins also move on the hands in first person', () => {
  // These move on the legs, the chest or the hat, which are out of sight.
  const still = ['smallWarden', 'mediumWarden', 'beltPlanet'];
  for (const key of KEYS) {
    const { texture } = SKINS[key].look;
    for (const both of [false, true]) {
      const found = handsOn(key, both);
      assert.equal(found.length > 0, !!texture && !still.includes(key), key);
      for (const { geometry, material } of found) {
        const { position, limbAt, bodyAt, faceAt, zoneAt } = geometry.attributes;
        for (const { count, array } of [limbAt, bodyAt, faceAt, zoneAt]) {
          assert.equal(count, position.count);
          assert.ok(array.every(Number.isFinite), `${key} has a broken corner`);
        }
        assert.ok(zoneAt.array.some(Boolean), `${key} has no moving part`);
        // Every moving corner is on a sleeve, around an arm that hangs straight down.
        for (let i = 0; i < zoneAt.count; i++) {
          if (!zoneAt.getX(i)) continue;
          assert.ok(Math.hypot(limbAt.getX(i), limbAt.getZ(i)) < 0.11, `${key} has a sleeve off its arm`);
          assert.ok(limbAt.getY(i) > -0.25 && limbAt.getY(i) < 0.6, `${key} has a sleeve too far along`);
        }
        assert.notEqual(material, meshes(dressed(key))[0].material, 'hands need their own shader');
      }
    }
  }
});
