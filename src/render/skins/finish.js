// How a whole suit takes the light. The paint stays on the corners, so one material
// serves everybody who wears the same finish.
import { paintedMaterial } from '../kit.js';

const FINISH = {
  matte: { roughness: 0.94, metalness: 0 },
  gloss: { roughness: 0.2, metalness: 0.04 },
  metal: { roughness: 0.32, metalness: 0.5 },
};
const made = new Map();

// A new material of this finish, for a skin that changes it further.
export const finished = finish => Object.assign(paintedMaterial(0), FINISH[finish]);

function materialFor(finish) {
  if (!made.has(finish)) made.set(finish, finished(finish));
  return made.get(finish);
}

// Only corner-painted parts change. Glass keeps its own material.
export function polished(model, finish) {
  if (!FINISH[finish]) return model;
  model.traverse(part => {
    if (part.isMesh && part.material.vertexColors) part.material = materialFor(finish);
  });
  return model;
}
