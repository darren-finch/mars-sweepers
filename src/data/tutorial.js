// What Ledger explains in the first minute on Mars. {key} names are filled in with the
// player's own keys, and {hammer} with the price of the build hammer. Ids never change.
const lesson = (id, text, more) => ({ id: `tutorial.${id}`, who: 'ledger', text, ...more });
export const TUTORIAL = [
  lesson(
    'about',
    'Before you wander off, here’s the job. Mars is covered in dust and you’re going to clean all of it. When you’re done, we fly home and see about your promotion.',
  ),
  lesson(
    'loop',
    'The good news is that dust is useful. Whatever you bring back to Landfall can be turned into better tools, and later into machines that do most of the sweeping for you.',
  ),
  lesson(
    'sweep',
    'For now you have a toothbrush. Hold {leftClick} to sweep up some red dust, and when the tank is full, press {pack} to pack it into capsules.',
  ),
  lesson(
    'unload',
    'Carry it to the deposit station inside Landfall and hold {interact} to unload. You can spend it at the shop in there, or at the research lab outside.',
  ),
  // A crew already has its goals and its hammer.
  lesson(
    'goal',
    'Your first purchase should be the build hammer, which costs {hammer}. After that, the goal card on your screen always tells you what to work towards next.',
    { host: true },
  ),
  lesson(
    'guide',
    'If you ever lose track, press {pause} and open the Guide. It explains what each stage is for and what to do in it, and I add more pages as you get further.',
  ),
];
