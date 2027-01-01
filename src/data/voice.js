// Which recording goes with which line. The recordings are in media/voice/, named
// who-mood-number. Every line of the story has its own, acted for those words, and always
// plays it. Ledger's jokes, memos and remarks take turns with the recordings of a mood.

export const PACE = {
  slowest: 18, // Letters a second, however long the recording is.
  after: 500, // Milliseconds of quiet after a voice, before the next line.
  gap: 0.1, // Seconds between two recordings in one line.
};
export const VOICE = {
  level: { you: 0.62, boss: 0.62, ledger: 0.68 },
  wander: 0.03, // How far Ledger's pitch may drift between plays.
  extra: 0.2, // How often he adds a noise of his own.
};

// Played in order. One that is missing is left out, so a new recording only needs a name.
export const OWN = {
  'opening.room': ['cheerful-1'],
  'opening.bigger': ['cheerful-2'],
  'opening.ask': ['adlib-sigh', 'tired-1'],
  'opening.budget': ['dismissive-1'],
  'opening.plead': ['pleading-1'],
  'opening.mars': ['adlib-thinkinghum', 'scheming-1', 'scheming-2'],
  'opening.hey': ['alarmed-1'],
  'opening.who': ['alarmed-2'],
  'opening.ledger': ['helpful-1'],
  'opening.colony': ['confused-1'],
  'opening.blueprints': ['smug-1'],
  'opening.no': ['confused-2'],
  'opening.career': ['insult-1'],
  'guest.welcome': ['helpful-4'],
  'guest.slow': ['insult-4'],
  'briefing.wage': ['smug-4'],
  'briefing.refused': ['deadpan-1'],
  'briefing.planet': ['deadpan-3'],
  'briefing.home': ['helpful-3'],
  'rocket.dusty': ['smug-2'],
  'rocket.ready': ['proud-3'],
  'home.stay': ['deadpan-4'],
  'home.congratulations': ['grand-1'],
  'home.tag': ['grand-2'],
  'home.raise': ['grand-3', 'grand-4'],
  'home.less': ['adlib-defeatedgroan', 'tired-2'],
  'home.more': ['tired-3'],
  'home.back': ['dismissive-2', 'scheming-3', 'scheming-4'],
  'home.welcome': ['helpful-4', 'deadpan-5'],
  'crew.leaves': ['insult-2'],
  'crew.thanks': ['proud-5'],
};

// The mood of everything else Ledger says. A memo that is in no list is deadpan.
export const MOODS = {
  helpful: [
    ...['chat.scan', 'chat.morning', 'chat.hopper'],
    ...[
      'tutorial.about',
      'tutorial.loop',
      'tutorial.sweep',
      'tutorial.unload',
      'tutorial.goal',
      'tutorial.guide',
    ],
    ...['hours::0', 'level::1', 'level::2', 'level::3', 'level::4', 'phase::1', 'phase::4'],
    ...['has:kiln:1', 'has:silo:1', 'has:splitter:1', 'has:melter:1', 'has:earthRocket:1'],
    ...['built:rocket:1', 'satellites::1', 'share::90'],
  ],
  insult: [
    ...['chat.broom', 'chat.career', 'chat.wheels', 'chat.early', 'chat.night', 'chat.noon'],
    ...['chat.frost', 'chat.raise', 'chat.stormJob', 'chat.shoes'],
    ...['finished::1', 'finished::5', 'finished::25', 'hours::6', 'tally:storms:1'],
    ...['has:hammer:1', 'has:scrubber:1', 'has:monitor:1', 'has:logistics:1', 'has:packer:1'],
    ...['has:tether:1', 'has:jets:1', 'has:dash:1', 'has:quad:1', 'has:pound:1', 'has:magVac:1'],
    ...['has:drone:1', 'has:shadow:1', 'has:aura:1', 'has:overtime:1'],
    ...['mine:pounds:10', 'mine:grapples:10'],
  ],
  smug: [
    ...['chat.form', 'chat.belts', 'chat.advice', 'chat.lunch', 'chat.senior', 'chat.robots'],
    ...['chat.manyRobots'],
    ...['has:wide:1', 'has:filter:1', 'has:recovery:1', 'has:bomb:1', 'made:brick:500'],
    ...['mine:rides:1', 'mine:rides:20', 'finds::5', 'finished::10', 'launched::1', 'logs::1'],
    ...['phase::2', 'phase::8', 'research::10', 'research::60', 'robots::200', 'tally:bombs:1'],
  ],
  proud: [
    ...['chat.wave', 'chat.nearly', 'chat.clean', 'chat.half', 'chat.tenth'],
    ...['finished::100', 'finished::250', 'finished::1000', 'hours::20', 'promoted::1'],
    ...['share::25', 'share::50', 'share::75', 'share::98', 'share::99', 'share::100'],
    ...['made:circuit:1', 'made:habitat:1', 'online:2:1', 'online:3:1', 'found:3:1'],
    ...['logs::8', 'logs::16', 'logs::24', 'finds::15'],
  ],
};
export const PLAIN = 'deadpan';
// Achievements have no mood of their own, so he teases.
export const REMARKS = ['insult', 'smug', 'deadpan'];
export const EXTRAS = {
  helpful: ['adlib-bip', 'adlib-tune'],
  insult: ['adlib-giggle', 'adlib-taunt'],
  smug: ['adlib-tsk', 'adlib-cough'],
  deadpan: ['adlib-processing', 'adlib-sadboop'],
  proud: ['adlib-gasp'],
};
