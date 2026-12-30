// Every tunable number for co-op.
export const COOP = {
  players: 4,
  // World ticks between messages. 3 at 60 Hz is 20 messages a second.
  beatTicks: 3,
  // Never try to catch up more than this many ticks after a stall.
  maxCatchUp: 15,
  // A contractor whose browser goes quiet for this long stands still.
  quietTicks: 15,
  // Movement waiting on the server beyond this is worked off at double speed, but
  // only to make up time that was really lost. This is what stops speed cheats.
  backlogTicks: 9,
  maxBank: 30,
  maxQueue: 90,
  // Worlds a single account may own on one server, and how many can run at once.
  worldsPerAccount: 5,
  openWorlds: 12,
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
