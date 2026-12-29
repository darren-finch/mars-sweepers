// Shop pictures, taken with the same models.
import { $, T } from '../core/util.js';
import { CARS, MACH, TOOLS } from '../data/index.js';
import { fit, ren } from './renderer.js';
import { botModel, carModel, machModel, toolModel } from './models.js';
import { shared } from '../core/shared.js';

const pics = {};
{
  ren.setPixelRatio(1);
  ren.setSize(280, 160, false);
  const s = new T.Scene();
  s.background = new T.Color(0xf2c3a4);
  s.add(new T.HemisphereLight(0xffffff, 0xd08a66, 2.2));
  const l = new T.DirectionalLight(0xffffff, 2.6);
  l.position.set(3, 5, 4);
  s.add(l);
  const c = new T.PerspectiveCamera(28, 1.75, 0.05, 100);
  const snap = (k, m, dir) => {
    s.add(m);
    m.updateMatrixWorld(true);
    const b = new T.Box3().setFromObject(m),
      q = b.getBoundingSphere(new T.Sphere());
    c.position
      .copy(q.center)
      .addScaledVector(new T.Vector3(...dir).normalize(), q.radius * (k[0] === 't' ? 3.1 : 3.7));
    c.lookAt(q.center);
    ren.render(s, c);
    pics[k] = $('view').toDataURL('image/jpeg', 0.85);
    s.remove(m);
  };
  TOOLS.forEach((t, i) => {
    const m = toolModel(i);
    snap('t' + i, m, [1.6, 1.1, -0.8]);
  });
  CARS.forEach((t, i) => snap('c' + i, carModel(i), [1.4, 0.9, -1.7]));
  snap('bot', botModel(), [0.9, 0.8, -1.6]);
  snap('mop', botModel(1), [0.9, 0.6, -1.6]);
  MACH.forEach((_, k) => snap('m' + k, machModel(k), [1, 0.55, 1.5]));
  fit();
}

export { pics };
