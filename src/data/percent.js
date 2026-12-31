// How much of a planet is clean, by planet size. The world list and the account list
// share these names. Keys are saved, so reword freely but never change a key.
export const SIZE_NAMES = ['Small', 'Medium', 'Large'];

const SHARES = [
  {
    key: 'one',
    n: 1,
    names: ['Statistically Dirty', 'Still Mostly Dust', 'A Speck of Progress'],
    line: 'One percent. I have rounded it up from nothing.',
    salvage: 20,
    level: 0,
  },
  {
    key: 'ten',
    n: 10,
    names: ['Ten Percent Employed', 'Ten Percent of Forever', 'Ten Percent of a Career'],
    line: 'A tenth. The other nine have asked not to be contacted.',
    salvage: 80,
    level: 1,
  },
  {
    key: 'quarter',
    n: 25,
    names: ['A Quarter of the Mess', 'A Quarter, Somehow', 'A Quarter of Forever'],
    line: 'A quarter done. The rest has noticed.',
    salvage: 200,
    level: 2,
  },
  {
    key: 'half',
    n: 50,
    names: ['Halfway, No Raise', 'Halfway to Nowhere', 'Halfway, Still Employed'],
    line: 'More clean than dirty. I never doubted you on paper.',
    salvage: 300,
    level: 3,
  },
  {
    key: 'three',
    n: 75,
    names: ['Almost, Unfortunately', 'So Close, Still Dusty', 'Almost Done, Sadly'],
    line: 'The dust is running out of places to be.',
    salvage: 400,
    level: 4,
  },
  {
    key: 'spotless',
    n: 100,
    names: ['Clean Until Further Notice', 'Clean Until Further Notice', 'Clean Until Further Notice'],
    line: 'Inspected and passed. All of it.',
    salvage: 500,
    level: 4,
  },
];

// Six rows for each planet size, small first.
export const PERCENT = SIZE_NAMES.flatMap((planet, size) =>
  SHARES.map(({ key, n, names, line, salvage, level }) => ({
    key: `${key}${planet}`,
    // The key every size shared before the split.
    share: key,
    size,
    n,
    name: `${planet}: ${names[size]}`,
    text:
      n === 100
        ? `Finish every region on a ${planet.toLowerCase()} world.`
        : `Finish ${n}% of a ${planet.toLowerCase()} world.`,
    line,
    salvage,
    level,
  })),
);
