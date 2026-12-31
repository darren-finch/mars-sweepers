// The account's own achievements and lifetime figures. World achievements stay in each
// planet's save. These follow a signed-in player into every world. Each row is a question
// from server/progress.js and the number it has to reach. Keys are saved, so reword
// freely but never change a key.
import { LANDING } from './landing.js';
import { PERCENT } from './percent.js';

export const ACCOUNT = {
  // Seconds between progress reports, alone and from a co-op server.
  reportEvery: 60,
  roomReportEvery: 60,
  // Worlds remembered on one account.
  worlds: 500,
};

export const ACCOUNT_CATEGORIES = {
  account: 'Account',
  lifetime: 'Lifetime cleaning',
  percent: 'Percent clean',
  campaign: 'Campaign',
  collection: 'Collection',
  factory: 'Factory and colony',
  time: 'Time and return',
  coop: 'Co-op',
  odd: 'Odd jobs',
  mystery: 'Mystery',
};

// Lifetime figures on the Profile page, in order.
export const LIFETIME = [
  { key: 'seconds', name: 'Time played', unit: 'time' },
  { key: 'kg', name: 'Dust swept', unit: 'kg' },
  { key: 'regions', name: 'Regions finished' },
  { key: 'worlds', name: 'Worlds started' },
  { key: 'seniorSmall', name: 'Campaigns finished, small' },
  { key: 'seniorMedium', name: 'Campaigns finished, medium' },
  { key: 'seniorLarge', name: 'Campaigns finished, large' },
  { key: 'badges', name: 'World achievements earned' },
  { key: 'deeds', name: 'Account achievements earned' },
];

const rows = [];
let category;
function add(key, name, ask, n, text, line, more = {}) {
  rows.push({ key, name, ask, n, text, line, category, ...more });
}
const hour = 3600;

category = 'account';
add(
  'clockedIn',
  'Clocked In, Still Here',
  ['signedIn'],
  1,
  'Sign in for the first time.',
  'Your record is open. It cannot be closed.',
);
add(
  'newPosting',
  'Another Posting, Somehow',
  ['worlds'],
  1,
  'Start a signed-in Contract world.',
  'A new planet. It looks like the last one.',
);
add(
  'namedBadge',
  'A Name on the Badge',
  ['renamed'],
  1,
  'Change your crew name once.',
  'New name. Same face on the badge.',
);
add(
  'crewOfTwo',
  'Two Brooms, One Planet',
  ['crew'],
  2,
  'Host or join a co-op world with another signed-in contractor.',
  'There are two of you. Morale is now measurable.',
);

category = 'lifetime';
add(
  'lifetimeKilo',
  'One Kilo on the Record',
  ['total', 'kg'],
  1,
  'Sweep {n} kg of dust while signed in.',
  'One kilogram, on file, for good.',
  { unit: ' kg' },
);
add(
  'tenTonnes',
  'Ten Tonnes of Regret',
  ['total', 'kg'],
  10_000,
  'Sweep {n} kg in your lifetime.',
  'Ten tonnes. Somebody will have to put it somewhere.',
  { unit: ' kg' },
);
add(
  'hundredTonnes',
  'A Hundred Tonnes, Still Dust',
  ['total', 'kg'],
  100_000,
  'Sweep {n} kg in your lifetime.',
  'A hundred tonnes. It has not become anything else.',
  { unit: ' kg' },
);
add(
  'megatonneMop',
  'A Megatonne, No Parade',
  ['total', 'kg'],
  1_000_000,
  'Sweep {n} kg in your lifetime.',
  'I asked about a parade. I was asked to stop.',
  { unit: ' kg' },
);
add(
  'regionRegular',
  'A Thousand Regions Later',
  ['total', 'regions'],
  1000,
  'Finish {n} regions in your lifetime.',
  'A thousand regions. You are still on probation.',
);
add(
  'regionVeteran',
  'Ten Thousand, Still Sweeping',
  ['total', 'regions'],
  10_000,
  'Finish {n} regions in your lifetime.',
  'Ten thousand. Your knees have written to me separately.',
);

category = 'percent';
for (const { key, name, text, line } of PERCENT) add(key, name, ['earned', key], 1, text, line);

category = 'campaign';
add(
  'seniorSmall',
  'Super Senior, Small Print',
  ['senior', 0],
  1,
  'Become Super Senior Janitor on a small world, after the Earth office scene.',
  'Promoted. Please read the small print.',
);
add(
  'seniorMedium',
  'Super Senior, Medium Print',
  ['senior', 1],
  1,
  'Become Super Senior Janitor on a medium world, after the Earth office scene.',
  'Promoted again. The print has grown. The pay has not.',
);
add(
  'seniorLarge',
  'Super Senior, Large Print',
  ['senior', 2],
  1,
  'Become Super Senior Janitor on a large world, after the Earth office scene.',
  'The largest promotion we have. It is a longer badge.',
);
add(
  'threePostings',
  'Three Promotions, Same Broom',
  ['seniorSizes'],
  3,
  'Become Super Senior Janitor on small, medium and large.',
  'Three promotions. They all report to each other.',
);
add(
  'aheadAny',
  'Early, and Still Here',
  ['earned', 'early'],
  1,
  'Earn Early. The Schedule Was Not on any size.',
  'You were early. Nobody was there to see it but me.',
);

category = 'collection';
add(
  'badgeCollector',
  'Twenty-Five Small Disappointments',
  ['badges'],
  25,
  'Earn {n} different world achievements across the account.',
  'Twenty-five badges. The sash is starting to sag.',
);
add(
  'badgeWall',
  'Fifty, and Counting the Dust',
  ['badges'],
  50,
  'Earn {n} different world achievements across the account.',
  'Fifty. I have run out of wall. I have started on the ceiling.',
);
add(
  'fullCabinet',
  'Every Box, No Raise',
  ['badges'],
  // Counted from the list itself, in server/progress.js.
  'all',
  'Earn every world achievement across the account, on all three sizes.',
  'All of them. I checked twice. There is no raise attached.',
);
add(
  'fiveDusts',
  'All Five Kinds of Dirt',
  ['dusts'],
  5,
  'Sweep red dust, iron sand, basalt grit, glass sand and deep frost, on any worlds.',
  'Five kinds of dirt. You have now met the family.',
);

category = 'factory';
add(
  'foundryAccount',
  'Foundry, Filed',
  ['earned', 'foundry'],
  1,
  'Reach Foundry on any signed-in world.',
  'Filed under F. It was quite a short drawer.',
);
add(
  'frostlineAccount',
  'Frostline, Filed',
  ['earned', 'frostline'],
  1,
  'Reach Frostline on any signed-in world.',
  'Also filed under F. The drawer is now cold.',
);
add(
  'fourBases',
  'Four Bases, Still Filing',
  ['earnedTogether', ['westOnline', 'eastOnline', 'vaultOnline']],
  3,
  'Bring Westgate, Eastreach and the Vault online on one world.',
  'Four bases. That is four sets of forms.',
);
add(
  'crumbHundred',
  'A Hundred Quiet Colleagues',
  ['earned', 'army'],
  1,
  'Own 100 Crumbs on one world.',
  'A hundred colleagues, and not one birthday card.',
);
add(
  'beltWorld',
  'A Belt Around the Mistake',
  ['earned', 'beltPlanet'],
  1,
  'Earn Mars Did Need a Belt on any world.',
  'It is holding. I would not breathe in.',
);
add(
  'firehoseAny',
  'The Hub May Not Have a Back Wall',
  ['earned', 'firehose'],
  1,
  'Earn Does the Hub Have a Back Wall on any size.',
  'I went to look for the wall. I am still walking.',
);

category = 'time';
add(
  'firstSol',
  'One Sol of This',
  ['total', 'seconds'],
  12 * 60,
  'Play 12 minutes while signed in.',
  'One sol done. The next one is identical.',
  { unit: 'time' },
);
add(
  'weekOfDust',
  'Ten Hours of Dust',
  ['total', 'seconds'],
  10 * hour,
  'Play 10 hours in your lifetime.',
  'Ten hours. I have been counting them too.',
  { unit: 'time' },
);
add(
  'careerJanitor',
  'Fifty Hours, No Window Seat',
  ['total', 'seconds'],
  50 * hour,
  'Play 50 hours in your lifetime.',
  'Fifty hours. The window seat went to somebody in sales.',
  { unit: 'time' },
);
add(
  'secondWorld',
  'You Came Back',
  ['worlds'],
  2,
  'Start a second signed-in Contract world.',
  'You came back. I had not packed.',
);

category = 'coop';
add(
  'sharedShift',
  'Shared Shift, Shared Dust',
  ['coopRegions'],
  100,
  'Finish {n} regions in co-op, in your lifetime.',
  'A hundred regions together. I will not say who did the most.',
);
add(
  'hostsBroom',
  'Host’s Broom, Host’s Problem',
  ['hosted', 'foundry'],
  1,
  'Host a co-op world that reaches Foundry.',
  'Your world, your crew, your fault.',
);
add(
  'crewSpotless',
  'Crew Clean, For Now',
  ['crewClean'],
  1,
  'Finish every region in a co-op world.',
  'The whole crew cleaned the whole planet. Please wipe your feet.',
);
add(
  'fourOnMars',
  'Four People, One Mess',
  ['crew'],
  4,
  'Be in a co-op world with four contractors.',
  'Four contractors. The kettle was not built for this.',
);

category = 'odd';
add(
  'lostClerk',
  'Lost Property, Unclaimed',
  ['earned', 'lostFound'],
  1,
  'Collect every buried object on one world.',
  'Everything is found. Nobody is coming for it.',
);
add(
  'fullStoryAccount',
  'The Full Story, Sadly',
  ['earned', 'fullStory'],
  1,
  'Find all 24 survey logs on one world.',
  'That is the whole story. I kept hoping for a better ending.',
);
add(
  'stormRegular',
  'Ran at Fifty Storms',
  ['total', 'weather'],
  50,
  'Catch {n} local weather events in your lifetime.',
  'Fifty storms. The manual has asked to be left out of it.',
);
add(
  'toothbrushAccount',
  'Toothbrush, On Purpose',
  ['earned', 'purist'],
  1,
  'Earn By Toothbrush. By Choice on any world.',
  'On purpose. I have written that down twice.',
);

// Secret until every gate is earned. A gate is the key of a world achievement or an
// account one. A list of keys needs only one of them.
// `ask` reads what sim/career.js has counted in one world. The deed may come first.
category = 'mystery';
const mystery = (key, name, n, gates, text, line, more) =>
  add(key, name, ['mystery', key], n, text, line, { gates, ...more });
mystery(
  'coldCoffee',
  'Coffee, During the Complaint',
  1,
  ['stormProof'],
  'Use the Landfall coffee during a storm.',
  'The storm has asked if there is one for it.',
);
mystery(
  'otherWay',
  'The Long Way, Again',
  1,
  ['lap'],
  'Travel all the way around Mars in the opposite direction from your first lap.',
  'It is just as far this way. I had wondered.',
);
mystery(
  'poleNight',
  'Night Shift at the Top',
  1,
  ['poles'],
  'Stay on the north pole from dusk until dawn.',
  'All night at the top. Nothing happened. Well done.',
);
mystery(
  'fullTanks',
  'Nowhere Left to Put It',
  1,
  ['foundry'],
  'Fill every tool tank and the backpack at the same time.',
  'You are now mostly dust. The company has noted the promotion.',
);
mystery(
  'oneColleague',
  'Just the One, Then',
  50,
  ['crumb'],
  'Finish {n} regions while owning exactly one Crumb.',
  'Just the two of you. It has started to follow me instead.',
);
mystery(
  'quietSol',
  'Ledger Had a Quiet Day',
  LANDING.sol,
  ['memos'],
  'Play one full sol without opening a Ledger line.',
  'You did not speak to me all day. I had a lovely time. I did not.',
  { unit: 'time' },
);
mystery(
  'lastLight',
  'Clocked Out at Sunset',
  1,
  [['threeSmall', 'threeMedium', 'threeLarge']],
  'Finish the last dirty region of a world while the sun is setting.',
  'The last of it, at sunset. I almost had a feeling.',
);
mystery(
  'frostBrush',
  'Heritage Brush, After Hours',
  150,
  ['purist', 'frostline'],
  'After Frostline, finish {n} more regions with only the toothbrush.',
  'Again. By toothbrush. I have stopped asking.',
);
mystery(
  'stormHose',
  'The Wall Held, Somehow',
  60,
  ['firehose', 'stormProof'],
  'Hold the high belt rate for one minute during a storm with no brownout.',
  'It held. I have moved my desk anyway.',
  { unit: 'time' },
);
mystery(
  'lateBelt',
  'A Belt After Hours',
  LANDING.sol,
  ['beltPlanet', ['seniorSmall', 'seniorMedium', 'seniorLarge']],
  'Keep a planet-length belt running for one full sol after Super Senior Janitor.',
  'It ran all day. Nobody asked it to. I know the feeling.',
  { unit: 'time' },
);
mystery(
  'skyShift',
  'Nobody Looked Up',
  1,
  ['janitor'],
  'Have an Orbital sweeper and a Halo satellite working through the same storm.',
  'Both of them worked the whole storm. Neither got a window seat.',
);
mystery(
  'fiveWeathers',
  'All Five Kinds of Weather',
  5,
  ['chaser', 'tourist'],
  'Catch one local weather event in each biome within one sol.',
  'Five kinds of weather in a day. That is called a holiday.',
);

export const ACCOUNT_ACHIEVEMENTS = rows;
