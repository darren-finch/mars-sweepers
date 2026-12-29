// Version 9 rebuilt every region and put buildings on a 1 m grid. Nothing from
// before it can be converted, so older saves are deleted when the game opens.
// Later versions must convert from here instead.
export const SAVE_VERSION = 9;
const OLDEST = 9;

export const isRetired = ({ version }) => !(version >= OLDEST);

export function checkVersion(record) {
  if (isRetired(record) || record.version > SAVE_VERSION)
    throw new Error(`Unsupported save version: ${record.version}`);
  return record;
}

export function upgrade(state) {
  state.version = SAVE_VERSION;
  return state;
}
