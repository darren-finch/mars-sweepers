import { ITEMS } from '../data/factory.js';
import { CONTROLLER, MONITOR, RAW_DUST, TOOLS, VEHICLES } from '../data/kit.js';
import { ROBOTS } from '../data/robots.js';
import { whole } from './numbers.js';

// Enamel illustrations: silhouette, then the seams and fittings on the front.
const slab = 'M3 17l21-9 13 6v10l-21 9-13-6Zm0 0 13 6 21-9m-21 9v10';
const panel = 'M3 10l29-4 5 24-29 4Zm2 12 29-4M13 9l5 24M22 7l5 24';
const art = {
  salvage: ['#f6b435', 'M5 29l4-21 13 3-1 6 14-2-3 17H7Z', 'M12 14l-2 11m9-3h9l-2 5h-7Z'],
  brick: ['#df6c41', slab, 'M10 17l5-2m2 5 5-2m-4-4 5-2m1 5 5-2'],
  ingot: ['#abbac6', 'M4 22l4-10 17-6 8 4 4 10-22 11-11-5Zm4-10 8 5 17-7m-17 7-1 14'],
  plate: ['#b9c9d8', slab, 'M5 22l11 6 19-8'],
  gear: [
    '#95a5b4',
    'M16 4h8v5l4 2 5-2 4 7-5 3v3l5 3-4 7-5-3-4 2v5h-8v-5l-4-2-5 3-4-7 5-3v-3l-5-3 4-7 5 2 4-2ZM14 20a6 6 0 1 0 12 0 6 6 0 1 0-12 0',
  ],
  wire: ['#e9914e', 'M9 8h20v24H9zM5 6h5v28H5zm24 0h5v28h-5Z', 'M14 10v20m5-20v20m5-20v20'],
  photocell: ['#56adf6', 'M7 7h26v26H7ZM12 12h16v16H12Z', 'M19 16l-3 6h7l-3 4'],
  panel2: ['#6496d2', panel],
  tile: ['#667287', slab, 'M10 14l13 6m-13 0 14-9'],
  fiber: ['#8a95ab', 'M5 22L29 5l7 12-24 18Z', 'M8 26 31 9M10 30l23-17M15 15l8 12'],
  motor: ['#639ec2', 'M3 16h7v-6h20v4h6v13h-6v4H10v-6H3Z', 'M11 14v13m6-12h9m-9 5h9m-9 5h9'],
  frame: ['#acbccc', 'M5 5h30v30H5ZM11 11v18h18V11ZM5 5l6 6m18 18 6 6M5 35l6-6m18-18 6-6'],
  glass: ['#9cdcf1', 'M6 11l28-6v25L6 36Z', 'M11 22l10-11m-3 16 11-13'],
  silicon: ['#8694ca', 'M7 29A16 16 0 1 1 33 29l-6 5H13Z', 'M7 15h26M6 23h28M15 6v26m10-26v26'],
  circuit: ['#62b6a6', 'M5 6h30v28H5Zm9 8h12v12H14Z', 'M9 16h5m-5 7h5m12-7h5m-5 7h5M20 9v5m0 12v5'],
  panel4: ['#9876d7', panel, 'M8 16l23-3M10 28l24-3'],
  water: ['#77c8ff', 'M20 3Q7 17 7 24a13 13 0 0 0 26 0Q33 17 20 3Z', 'M13 23q0 6 5 7'],
  hydrogen: ['#b3e7ea', 'M16 4h8v5q5 1 5 6v19H11V15q0-5 5-6Z', 'M12 16h16M12 28h16'],
  concrete: ['#b1a9a8', slab, 'M11 17l6-3 4 2-6 3Zm9-4 5-2 4 2-5 2Z'],
  core: ['#7dcffe', 'M20 3l15 8v18l-15 8-15-8V11ZM20 9l9 6v10l-9 6-9-6V15Z', 'M20 15v10m-4-5h8'],
  habitat: ['#f4efe9', 'M4 31V17l9-9h14l9 9v14Z', 'M5 20h30M16 31V19h8v12M15 13h10'],
  satellite: ['#699bdd', 'M3 11h10v18H3Zm24 0h10v18H27ZM13 15h14v10H13Z', 'M4 20h8m16 0h8m-12-9-4 4m0 10v9'],
};
export const DUST_COLORS = {
  red: '#eb6a3a',
  iron: '#b8452a',
  basalt: '#6b6386',
  glassSand: '#ffc765',
  frost: '#9be0ff',
};

// The same drum that rides the belts: banded lids and one stripe per dust tier.
function capsule(item) {
  const tier = RAW_DUST.indexOf(item);
  let stripes = '';
  for (let i = 0; i < tier; i++)
    stripes += `<path d="M${20 + (i - (tier - 1) / 2) * 3} 19v7" stroke="#fff" stroke-width="1.8"/>`;
  return `<path fill="${DUST_COLORS[item]}" d="M8 9h24v23q-12 5-24 0Z"/>
    <path fill="#fff" stroke="none" d="M9 13h22v2H9zm0 16h22v2H9z" opacity=".8"/>
    <path fill="#19324a" d="M7 7q13-5 26 0v5q-13 5-26 0Zm0 24q13 5 26 0v3q-13 5-26 0Z"/>
    <rect fill="#19324a" x="11" y="17" width="18" height="11" rx="2"/>${stripes}`;
}

export function icon(id) {
  return kitShot(`goods:${id}`, () => drawnGood(id));
}

function drawnGood(id) {
  const [color, shape, detail] = art[id] ?? [];
  const body = color
    ? `<path fill="${color}" fill-rule="evenodd" d="${shape}"/>${detail ? `<path fill="none" d="${detail}"/>` : ''}`
    : capsule(id);
  return `<svg viewBox="0 0 40 40" aria-hidden="true" stroke="#39212a" stroke-width="1.8"
    stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;
}

let pictured = () => '';

// The browser fills this with snapshots of the real 3D kit. Node tests keep the drawings.
export function useKitPictures(get) {
  pictured = get;
}

function kitShot(key, fallback) {
  const src = pictured(key);
  return src ? `<img alt="" src="${src}">` : fallback();
}

// Small belt illustrations; the equipped tool itself is drawn in the 3D view.
export function toolIcon(id) {
  return kitShot(`tool:${id}`, () => drawnTool(id));
}

function drawnTool(id) {
  if (id === MONITOR)
    return `<svg viewBox="0 0 42 42" aria-hidden="true" stroke="#2b1216" stroke-width="1.4" stroke-linejoin="round">
      <rect x="4" y="7" width="34" height="25" rx="4" fill="#fff"/><rect x="8" y="11" width="26" height="17" rx="2" fill="#0b6fc4"/>
      <path d="M11 24l5-6 5 3 4-7 6 8" fill="none" stroke="#fff" stroke-width="2.4"/><rect x="14" y="32" width="14" height="5" rx="2" fill="#b4481f"/></svg>`;
  // The robot controller: a little screen between two thumbsticks.
  if (id === CONTROLLER)
    return `<svg viewBox="0 0 42 42" aria-hidden="true" stroke="#2b1216" stroke-width="1.4" stroke-linejoin="round">
      <path d="M31 12V3" stroke-width="2.4"/><circle cx="31" cy="4" r="2.4" fill="#ffb854"/>
      <path fill="#fff" d="M7 12h28q5 0 5 7v10q0 6-5 6-4 0-6-5H13q-2 5-6 5-5 0-5-6V19q0-7 5-7z"/>
      <rect x="13" y="15" width="16" height="12" rx="1.500" fill="#0b6fc4"/><circle cx="18" cy="21" r="1.800" fill="#fff" stroke="none"/><circle cx="25" cy="19" r="1.800" fill="#ffb854" stroke="none"/>
      <circle cx="8" cy="22" r="3.400" fill="#b4481f"/><circle cx="34" cy="22" r="3.400" fill="#b4481f"/></svg>`;
  // The strike designator: a dish calling down a beam.
  if (id === 25)
    return `<svg viewBox="0 0 42 42" aria-hidden="true" stroke="#2b1216" stroke-width="1.4" stroke-linejoin="round">
      <path fill="#ffb854" stroke="none" d="M19 2h4l5 27H14z"/><ellipse fill="#b4481f" cx="21" cy="31" rx="15" ry="6"/>
      <ellipse fill="#ffd25e" cx="21" cy="30.500" rx="8" ry="3"/><path fill="#0b6fc4" d="M3 6h9v7H3zm27 0h9v7h-9z"/>
      <path fill="#fff" d="M15 5h12v9H15z"/></svg>`;
  // The blower is a handheld motor and nozzle, not another broom head on a stick.
  if (id === 20)
    return `<svg viewBox="0 0 42 42" aria-hidden="true" stroke="#2b1216" stroke-width="1.4" stroke-linejoin="round">
      <g transform="rotate(-18 21 22)">
        <path fill="#f2b632" d="M3 16h15l4 5-4 5H3z"/>
        <rect fill="#2b1216" x="3" y="18.5" width="3.2" height="5" rx="0.6"/>
        <rect fill="#b4481f" x="18" y="12" width="15" height="16" rx="3"/>
        <circle fill="#45515e" cx="25.5" cy="20" r="5.2"/>
        <circle fill="#7cc8ff" cx="25.5" cy="20" r="2.1"/>
        <path fill="#fff" d="M22 28h7v8h-7z"/>
        <rect fill="#0b6fc4" x="21" y="34.5" width="9" height="4" rx="1.2"/>
      </g>
    </svg>`;
  const index = id % 4;
  const heads = [
    '<path fill="#fff" d="M18 5h5v15h-5z"/><path fill="#309ad8" d="M23 5h7v12h-7z"/>',
    '<path fill="#b4481f" d="M9 8h22v9H9z"/><path fill="#fff" d="M9 4h22v6H9z"/>',
    '<path fill="#fff" d="M5 7h30v8H5z"/><path fill="#236699" d="M6 15h28l3 7H3z"/>',
    '<path fill="#0b6fc4" d="M2 7h36v7H2z"/><path fill="#fff" d="M2 14h36v9H2z"/><path d="M10 16v7m10-7v7m10-7v7"/>',
  ];
  const families = [
    heads[index],
    '<path fill="#b4481f" d="M8 4h8v9a5 5 0 0 0 10 0V4h8v10a13 13 0 0 1-26 0Z"/><path fill="#fff" d="M8 4h8v6H8zm18 0h8v6h-8z"/>',
    '<path fill="#45515e" d="M3 13 16 5h16l6 12-13-5v7h-8v-7L3 16Z"/><path fill="#ffb854" d="M15 4h12v13H15Z"/>',
    '<path fill="#0b6fc4" d="M14 8h14l-4 14h-6Z"/><path d="M11 7Q21 0 31 7M10 12q11-7 22 0" stroke="#fff" stroke-width="3" fill="none"/>',
    '<path fill="#b4481f" d="M10 6h22l-4 16H14Z"/><path d="M15 7v11m6-11v11m6-11v11" stroke="#ffd25e" stroke-width="3"/>',
    [
      '<path fill="#fff" d="M10 4h22l-8 18h-6Z"/><path fill="#0b6fc4" d="M9 4h24v6H9Z"/>',
      '<circle fill="#506476" cx="21" cy="15" r="13"/><circle fill="#7cc8ff" cx="21" cy="15" r="7"/>',
      '<circle fill="#0b6fc4" cx="21" cy="14" r="11"/><path d="M5 6Q0 15 5 22M37 6q5 9 0 16" stroke="#fff" stroke-width="3" fill="none"/>',
      '<path fill="#b9c9d8" d="M10 5h22v11H10z"/><path fill="#45515e" d="M5 3h6v15H5zm26 0h6v15h-6z"/><path fill="#f2b632" d="M13 4h3v13h-3zm13 0h3v13h-3z"/>',
    ][index],
  ];
  return `<svg viewBox="0 0 42 42" aria-hidden="true">
    <g transform="rotate(35 21 21)" stroke="#2b1216" stroke-width="1.4" stroke-linejoin="round">
      <rect x="18" y="11" width="5" height="29" rx="2" fill="#fff"/>
      <rect x="17" y="27" width="7" height="11" rx="2" fill="#0b6fc4"/>
      ${families[Math.floor(id / 4)]}
    </g>
  </svg>`;
}

// Suit modules, vehicles and robots, for the shop.
const kitArt = {
  tether:
    '<path fill="none" stroke="#0b6fc4" stroke-width="5" d="M8 33C6 14 22 30 24 16"/><path fill="#b4481f" d="M17 6h16v11H17z"/>',
  jets: '<path fill="#fff" d="M9 6h9v19H9zm15 0h9v19h-9z"/><path fill="#f2b632" d="M9 25h9l-4.5 12zm15 0h9l-4.5 12z"/>',
  pound:
    '<path fill="#b4481f" d="M15 4h12v14h7L21 31 8 18h7z"/><path fill="none" stroke="#0b6fc4" stroke-width="3" d="M5 36h32"/>',
  drone:
    '<ellipse fill="#fff" cx="21" cy="22" rx="12" ry="8"/><circle fill="#0b6fc4" cx="21" cy="22" r="4"/><path fill="#b4481f" d="M3 10h13v4H3zm23 0h13v4H26z"/>',
  packer:
    '<path fill="#fff" d="M4 6h9v12h15v7H4z"/><path fill="#b4481f" d="M25 13h12v6H25z"/><rect fill="#0b6fc4" x="22" y="25" width="16" height="11" rx="4"/>',
  skates:
    '<path fill="#fff" d="M9 5h11v14h9q6 1 6 7H9z"/><path fill="#b4481f" d="M7 26h30v4H7z"/><circle fill="#0b6fc4" cx="14" cy="34" r="4"/><circle fill="#0b6fc4" cx="30" cy="34" r="4"/>',
  grapple:
    '<path fill="none" stroke="#0b6fc4" stroke-width="4" d="M5 37 24 18"/><path fill="none" stroke="#b4481f" stroke-width="5" d="M18 9q10-3 13 3t2 13"/><path fill="#fff" d="m20 15 7 7-6 2-3-3z"/>',
  shadow:
    '<circle fill="#fff" cx="15" cy="12" r="6"/><path fill="#b4481f" d="M7 20h16v16H7z"/><circle fill="#7cc8ff" cx="30" cy="12" r="6"/><path fill="#7cc8ff" d="M25 20h13v16H25z"/>',
  coat: '<path fill="#b4481f" d="m15 5 6 5 6-5 9 9-4 5-2-2v20H12V17l-2 2-4-5z"/><path fill="none" stroke="#7cc8ff" stroke-width="3" d="M21 12v24"/>',
  wire: '<path fill="#b4481f" d="m5 9 7-2 4 17-7 2zm32 0-7-2-4 17 7 2z"/><path fill="none" stroke="#ff8a3c" stroke-width="3" d="M11 28h20"/><path fill="#f2b632" d="M8 32h26v6H8z"/>',
  sender:
    '<path fill="#0b6fc4" d="M5 32V19a9 9 0 0 1 9-9h14a9 9 0 0 1 9 9v13z"/><path fill="#fff" d="M5 32V19a9 9 0 0 1 18 0v13z"/><path fill="#b4481f" d="M27 4h10v6h-7v9h-3z"/>',
  aura: '<circle fill="#ffb35c" cx="21" cy="21" r="16"/><circle fill="#b4481f" cx="21" cy="21" r="10"/><circle fill="#fff" cx="21" cy="21" r="4"/>',
  scuttle:
    '<path fill="#0b6fc4" d="M8 17h22l5 9H6z"/><path fill="#fff" d="M14 8h8l3 9H12z"/><circle fill="#33272e" cx="13" cy="30" r="6"/><circle fill="#33272e" cx="29" cy="30" r="6"/>',
  roller:
    '<path fill="#b4481f" d="M16 9h20v17H16z"/><path fill="#7cc8ff" d="M20 12h9v7h-9z"/><circle fill="#9aa0ab" cx="12" cy="27" r="10"/><circle fill="#33272e" cx="32" cy="31" r="6"/>',
  hauler:
    '<path fill="#fff" d="M3 11h22v15H3z"/><path fill="#b4481f" d="M25 14h10l4 7v5H25z"/><circle fill="#33272e" cx="9" cy="30" r="5"/><circle fill="#33272e" cx="20" cy="30" r="5"/><circle fill="#33272e" cx="33" cy="30" r="5"/>',
  dash: '<path fill="#b4481f" d="M4 21h27l7 5v4H4z"/><path fill="none" stroke-width="2.600" d="M11 21V9h15l5 12"/><path fill="#fff" d="M9 6h19v4H9z"/><circle fill="#33272e" cx="11" cy="31" r="6.500"/><circle fill="#33272e" cx="31" cy="31" r="6.500"/>',
  quad: '<path fill="#0b6fc4" d="M5 18h28v9H5z"/><path fill="#fff" d="M20 8h10l4 10H20z"/><rect fill="#fff" x="5" y="9" width="14" height="9" rx="4"/><circle fill="#33272e" cx="12" cy="30" r="5.500"/><circle fill="#33272e" cx="26" cy="30" r="5.500"/><path fill="#f2b632" d="M31 31h10v5H31zM1 33h8v4H1z"/>',
  plow: '<path fill="#fff" d="M4 16h23v11H4z"/><path fill="#7cc8ff" d="M19 8h9v8h-9z"/><path fill="#b4481f" d="M17 5h13v3H17z"/><circle fill="#33272e" cx="10" cy="30" r="6"/><circle fill="#33272e" cx="24" cy="30" r="6"/><path fill="#f2b632" d="M32 15q8 9 5 20h-6q3-10-2-18z"/>',
  crab: '<path fill="none" stroke-width="3" d="M12 20 4 13 2 32m10-9-6 1-1 12M30 20l8-7 2 19m-10-9 6 1 1 12"/><ellipse fill="#b4481f" cx="21" cy="20" rx="12" ry="8"/><path fill="#fff" d="M11 17q10-10 20 0z"/><path d="M17 12V6m8 6V6"/><circle fill="#fff" cx="17" cy="5" r="2.600"/><circle fill="#fff" cx="25" cy="5" r="2.600"/><circle fill="#0b6fc4" cx="21" cy="34" r="5"/>',
  skimmer:
    '<path fill="#fff" d="M2 20q17-14 38 0-18 12-38 0Z"/><path fill="#18303f" d="M20 14q9-1 13 4H18z"/><path fill="#b4481f" d="M3 8h5l5 10H5z"/><path fill="#0b6fc4" d="M8 26h26v4H8z"/><path fill="none" stroke="#309ad8" stroke-width="2.400" d="M8 35h6m4 2h7m4-2h6"/>',
  titan:
    '<path fill="#b4481f" d="M5 14h27v13H5z"/><path fill="#fff" d="M9 7h12v7H9zm15 1h8v6h-8z"/><path fill="#9aa0ab" d="M10 2h4v5h-4zm6 0h4v5h-4z"/><rect fill="#33272e" x="3" y="26" width="29" height="10" rx="5"/><circle fill="#9aa0ab" cx="9" cy="31" r="2.600"/><circle fill="#9aa0ab" cx="17" cy="31" r="2.600"/><circle fill="#9aa0ab" cx="26" cy="31" r="2.600"/><path fill="#f2b632" d="M33 22h8v14h-8z"/>',
  crumb:
    '<path fill="#fff" d="M5 21Q21 9 37 21v8H5z"/><path fill="#0b6fc4" d="M4 27h34v5H4z"/><circle fill="#7cc8ff" cx="15" cy="22" r="3.4"/><circle fill="#7cc8ff" cx="27" cy="22" r="3.4"/><path fill="#f2b632" d="M3 33h12v4H3zm24 0h12v4H27z"/><path fill="none" d="M29 15V7"/><circle fill="#b4481f" cx="29" cy="6" r="2.2"/>',
  mop: '<path fill="#b4481f" d="M17 18 25 3l9 5-8 14z"/><path fill="#fff" d="M3 22Q21 11 39 22v8H3z"/><path fill="#b4481f" d="M2 28h38v5H2z"/><circle fill="#7cc8ff" cx="12" cy="24" r="3"/><circle fill="#7cc8ff" cx="20" cy="24" r="3"/><path fill="#f2b632" d="M2 34h11v5H2zm13.500 0h11v5h-11zM29 34h11v5H29z"/>',
  orbital:
    '<path fill="#fff" d="M9 17Q21 4 33 17l4 7H5z"/><path fill="#0b6fc4" d="M13 15q8-6 16 0v4H13z"/><path fill="#b4481f" d="M2 23h9v5H2zm29 0h9v5h-9z"/><path fill="none" stroke="#0b6fc4" stroke-width="2.600" d="M10 33h22M14 38h14"/>',
};
export const kitIcon = key =>
  kitShot(`${ROBOTS[key] ? 'robot' : VEHICLES[key] ? 'vehicle' : 'suit'}:${key}`, () => {
    return `<svg viewBox="0 0 42 42" aria-hidden="true" stroke="#2b1216" stroke-width="1.4" stroke-linejoin="round">${kitArt[key]}</svg>`;
  });

export const isDust = item => RAW_DUST.includes(item);

// What a hotbar or backpack slot shows: its picture, its count and its full name.
export function describeSlot(entry) {
  if (entry == null) return { name: 'Empty', picture: '', count: '', help: '' };
  if (typeof entry === 'number') {
    const tool = TOOLS[entry];
    return { name: tool.name, picture: toolIcon(entry), count: '', help: tool.help ?? '' };
  }
  const { item, n } = entry;
  const name = isDust(item) ? `${ITEMS[item]} capsule` : ITEMS[item];
  return { name, picture: icon(item), count: n < 1 ? '<1' : whole(n), help: '' };
}
