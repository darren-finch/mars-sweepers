// What Ledger, the boss and the player say out loud. Every line types into the dialogue
// box, and its id never changes, so a recorded voice can be added later as a swap.
// Ledger's written memos are in data/memos.js.

// Scenes a contractor watches once. The names are saved.
export const SCENES = ['opening', 'home', 'tutorial'];
export const SPEAKERS = { you: 'You', boss: 'Your boss', ledger: 'Ledger' };
// On the name tag and in the credits of anyone who has not signed in.
export const PLAYER_NAME = 'Player';

const say = (who, text) => ({ who, text });
export const LINES = {
  /* The opening */
  'opening.room': say('boss', 'Ah, good. When you’re done here, there’s one more room.'),
  'opening.bigger': say('boss', 'It’s a little bigger than this one.'),
  'opening.ask': say('you', 'I’m tired of sweeping for $15 an hour. I want a promotion.'),
  'opening.budget': say('boss', 'It’s not in the budget right now.'),
  'opening.plead': say('you', 'Please. What would it take?'),
  'opening.mars': say(
    'boss',
    'Actually there might be something you could do. But first you have to go to Mars.',
  ),
  'opening.hey': say('you', 'Hey. HEY!'),
  'opening.who': say('you', 'Who are you??'),
  'opening.ledger': say(
    'ledger',
    'I’m Ledger, your friendly assistant from BCI! I’m here to help you clean the planet of Mars.',
  ),
  'opening.colony': say('you', 'I thought I was cleaning the site for one colony.'),
  'opening.blueprints': say(
    'ledger',
    'Yes that’s correct! You weren’t aware the colony blueprints cover the entire planet?',
  ),
  'opening.no': say('you', 'Um... no.'),
  'opening.career': say(
    'ledger',
    'Well that sucks almost as much as your career choice my friend! Guess we better get started!',
  ),

  /* Joining somebody else's world */
  'guest.welcome': say('ledger', 'Welcome to the host’s janitor crew. Your boss needs a lot of help.'),
  'guest.slow': say('ledger', 'He’s a really slow janitor. Probably better suited for management.'),

  /* Hear the briefing */
  'briefing.wage': say(
    'ledger',
    'From the top, then. You swept rooms at BCI for $15 an hour and asked for a promotion.',
  ),
  'briefing.refused': say('ledger', 'It was not in the budget. Mars was. So the boss sent you here.'),
  'briefing.planet': say(
    'ledger',
    'The site is one colony. The blueprints for it cover the whole planet, so that is what we clean.',
  ),
  'briefing.home': say(
    'ledger',
    'Finish every region, build the Earth rocket, and we can go and collect that promotion.',
  ),

  /* The Earth rocket */
  'rocket.dusty': say('ledger', 'She’s ready. The planet isn’t. She flies when every region is clean.'),
  'rocket.ready': say(
    'ledger',
    'The planet is clean and the rocket is ready. Let’s go collect that promotion.',
  ),

  /* Home, and the promotion */
  'home.stay': say('ledger', 'I’ll stay here. Somebody has to file this.'),
  'home.congratulations': say('boss', 'Congratulations! You cleaned an entire planet.'),
  'home.tag': say('boss', 'You’re our new Super Senior Janitor.'),
  'home.raise': say('boss', 'And it comes with a huge raise. $20 an hour.'),
  'home.less': say('you', 'That’s a little less than I was hoping for.'),
  'home.more': say('you', 'I’m tired. But I wouldn’t mind doing more for a bigger raise.'),
  'home.back': say(
    'boss',
    'This is already a big upgrade. But there might be something for you. You’re going back to Mars.',
  ),
  'home.welcome': say('ledger', 'Welcome back, Super Senior Janitor. Nothing else has changed.'),
  'crew.leaves': say('ledger', 'There goes your boss, off to be promoted for something you helped with.'),
  'crew.thanks': say('ledger', 'I put your name on the form too. It is under “other”.'),
};

export const BRIEFING = ['briefing.wage', 'briefing.refused', 'briefing.planet', 'briefing.home'];
export const WELCOME = ['guest.welcome', 'guest.slow'];
export const CREW = ['crew.leaves', 'crew.thanks'];

export const FIRST_GOAL = 'Sweep the dust outside Landfall.';

// The posting's credits, beside the window on the way back.
export const CREDITS = [
  ['Swept by', null], // Whoever is playing.
  ['Supervised by', 'Your boss, from Earth'],
  ['Paperwork', 'Ledger'],
  ['Survey', 'Ines, who left the pegs in'],
  ['Stores', 'Tomas, reunited with one sock'],
  ['Weather', 'Mara, cautiously optimistic'],
  ['Employee of the month', 'Mop'],
  ['Recorded sound', 'Sonniss GDC Game Audio Bundle'],
  ['Songs to dance to', 'Alex-Productions, Kevin MacLeod, Peyruis, KV, FSM Team and escp'],
];

// What Ledger says when someone walks up to him. `when` picks the moments a line fits:
// it is given the hour of the Martian day, the share of the planet that is clean from 0
// to 1, whether a storm is overhead, robots owned, the colony level and whether the
// promotion has happened. Lines without one always fit.
const joke = (id, text, when) => ({ id: `chat.${id}`, who: 'ledger', text, when });
export const JOKES = [
  joke('door', 'You’re letting the dust in. I only mention it because it’s your dust.'),
  joke('broom', 'I looked up your last performance review. It just says “has a broom”.'),
  joke('shoes', 'Please wipe your feet. Actually, please wipe the planet, and then your feet.'),
  joke('form', 'I made a form for that. I made it before you walked in. I had a feeling.'),
  joke('lunch', 'I’ve scheduled your lunch for the end of the project.'),
  joke('advice', 'My advice is to start at one end. I’m told round sites don’t have one. Good luck.'),
  joke('wave', 'I waved at you on the ramp. For eleven seconds. It’s in the log.'),
  joke('wheels', 'I’d help, but I have wheels, and you have such a good broom face.'),
  joke('career', 'Some people clean one room their whole career. You should have been one of them.'),
  joke('coffee', 'There’s coffee. There’s always been coffee. It’s the same coffee.'),
  joke('hopper', 'A hopper empties every tool you carry. I know, because I read the sign you walked past.'),
  joke('belts', 'A belt never asks for a break. I’m not comparing. I am taking notes.'),
  joke(
    'early',
    'You’ve cleaned almost none of it! That’s what I admire. The confidence.',
    s => s.share < 0.01,
  ),
  joke(
    'scan',
    'Scan the ground and you’ll see the survey lines. Each one is a small, finished promise.',
    s => s.share < 0.05,
  ),
  joke(
    'tenth',
    'I coloured in the part you’ve cleaned. I still have most of the crayon.',
    s => s.share > 0.02 && s.share < 0.3,
  ),
  joke(
    'half',
    'We’re near the middle. That’s the part they leave out of the brochure.',
    s => s.share > 0.35 && s.share < 0.65,
  ),
  joke(
    'nearly',
    'You’re nearly done. I’ve started looking at you with something close to respect.',
    s => s.share > 0.8 && s.share < 1,
  ),
  joke(
    'clean',
    'It’s spotless. I keep going outside to look at it. Don’t tell the coffee machine.',
    s => s.share >= 1,
  ),
  joke(
    'storm',
    'It’s a bit breezy. If you see a wheelbarrow go past, it isn’t ours. We don’t have one.',
    s => s.storm,
  ),
  joke(
    'stormJob',
    'Every storm is just Mars returning your work for corrections.',
    s => s.storm && s.share < 1,
  ),
  joke(
    'night',
    'It’s night. I’m not saying go to bed. I’m saying the bunk is right there and so are your eyes.',
    s => s.hour < 5 || s.hour > 20,
  ),
  joke(
    'morning',
    'Good morning! You look exactly like someone who starts early and ends late.',
    s => s.hour >= 5 && s.hour < 9,
  ),
  joke(
    'noon',
    'It’s noon, so the panels are doing well. That makes one of us. I’m joking. Two of us.',
    s => s.hour > 11 && s.hour < 14,
  ),
  joke(
    'robots',
    'The robots like you. I asked them to put it in writing and they swept the paper.',
    s => s.robots > 0,
  ),
  joke(
    'manyRobots',
    'You manage more staff than your boss does. Please don’t mention it to him. I already have.',
    s => s.robots > 30,
  ),
  joke(
    'foundry',
    'The foundry’s going well. It’s hot, loud and unsupervised. It reminds me of head office.',
    s => s.level >= 1,
  ),
  joke(
    'frost',
    'The frost plant makes water now. You could wash. I’ve left that sentence open.',
    s => s.level >= 4,
  ),
  joke('senior', 'I’ve told everyone about your promotion. Well, I’ve told the dock.', s => s.promoted),
  joke(
    'raise',
    'Twenty dollars an hour. In a mere nine centuries you could buy the rocket.',
    s => s.promoted,
  ),
];

// The next thing for him to say: the least heard line that fits, the pickiest first.
export function chat(facts, heard) {
  const fits = JOKES.filter(line => !line.when || line.when(facts));
  const times = line => heard.get(line.id) ?? 0;
  return fits.reduce((a, b) => {
    const gap = times(b) - times(a);
    return gap < 0 || (!gap && b.when && !a.when) ? b : a;
  });
}
