// Every tunable number for co-op.
export const COOP = {
  players: 4,
  // World ticks between messages. 3 at 60 Hz is 20 messages a second.
  beatTicks: 3,
  // Never try to catch up more than this many ticks after a stall.
  maxCatchUp: 15,
  // A contractor whose browser goes quiet for this long stands still.
  quietTicks: 15,
  // How far behind the server the others, robots and belts are drawn, in ticks. It grows
  // towards the second number when messages arrive unevenly.
  playbackTicks: 7,
  playbackMost: 24,
  // Messages remembered for that, and the furthest anyone can move between two of them.
  trackLength: 40,
  travelMetres: 12,
  // Dust this screen has swept stays swept for this long while the server catches up.
  holdMs: 500,
  // Movement waiting on the server beyond this is worked off at double speed, but
  // only to make up time that was really lost. This is what stops speed cheats.
  backlogTicks: 9,
  maxBank: 30,
  maxQueue: 90,
  // Worlds a single account may own on one server, and how many can run at once.
  worldsPerAccount: 5,
  openWorlds: 12,
  // A world sent here from somebody's computer: the longest file, how large each packed
  // part may turn out to be, the longest text inside, and the most contractors in it.
  saveBytes: 48e6,
  savePartBytes: 96e6,
  saveText: 400,
  savePlayers: 60,
  // How long a page waits for a world to go up or come down.
  moveMs: 120_000,
  nameLength: 20,
  worldNameLength: 40,
  codeLength: 6,
  chatLength: 200,
  chatBurst: 4,
  chatSeconds: 3,
  // No vowels, and nothing that looks like something else.
  codeLetters: 'BCDFGHJKLMNPQRSTVWXZ23456789',
  // Seconds between tries, then how long to keep trying before giving up.
  retrySeconds: 2,
  retryFor: 90,
};

// Account profiles, which every co-op server reads and writes.
export const PROFILES = {
  // Give up on one request after this long.
  timeoutMs: 8000,
  // Somebody joining is let in after this long, in plain white if need be.
  joinWaitMs: 2500,
  // Two servers may change one profile at once. The loser reads it again and retries.
  tries: 6,
  retryMs: 40,
  // Changes one account may have waiting on one server.
  waiting: 8,
  // Seconds from joining, or from a world achievement, to the next progress report.
  soonSeconds: 5,
  // A server that is stopping waits this long for the last reports.
  stopMs: 15_000,
  // Longest messages a browser may post, in characters.
  reportLength: 16_384,
};

// The most one world can report. Anything above this is a mistake or a fib.
export const BELIEVABLE = {
  seconds: 20_000 * 3600,
  // Storms put some dust back, so a planet can give up more than it started with.
  dustShare: 2,
  weather: 20_000,
  listLength: 1000,
};
