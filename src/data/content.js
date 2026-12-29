// Place names and buried objects.
const NAMES = [
  'The Doorstep',
  'Rustbottom Flats',
  'Lint Valley',
  'Crumb Crater',
  'Left Sock Plain',
  'Grit Shelf',
  'Old Biscuit',
  'Sneeze Gulch',
  'The Long Drawer',
  'Mount Laundry',
  'Behind the Sofa',
  'Static Reach',
  'Pocket Fluff',
  'Ashtray Rim',
  'Doormat Dunes',
  'The Good Rug',
  'Forgotten Attic',
  'Gravel Pantry',
  'Far Skirting',
  'Down Under',
  'Biscuit Tin',
  'Loose Change Pass',
  'Cobweb Corner',
  'Hoover’s Regret',
  'The Back Step',
  'Mildew Heights',
];
for (const a of ['Upper', 'Lower', 'Far', 'Old'])
  for (const n of NAMES.slice(1, 33)) NAMES.push(a + ' ' + n.replace(/^The /, ''));
const FINDS = [
  ['Somebody’s sock', 'Single. Size 11. It has been here longer than you.', 25],
  ['Probe wheel', 'It came off in 1997 and nobody mentioned it.', 60],
  ['Golf ball', 'Wrong planet. Astonishing swing.', 70],
  ['TV remote', 'So that is where it was.', 90],
  ['Rubber duck', 'Proof that there was once water.', 120],
  ['Garden gnome', 'He will not say how he got here.', 150],
  ['Teapot', 'Still slightly warm.', 180],
  ['Traffic cone', 'Roadworks were due to finish in 1842.', 220],
  ['Bowling pin', 'The other nine remain at large.', 260],
  ['Tiny flag', 'It claims Mars for a dental practice.', 320],
  ['Golden plunger', 'Employee of the month, sol 1.', 500],
  ['Snow globe', 'Contains a very small, very clean Earth.', 400],
];

export { FINDS, NAMES };
