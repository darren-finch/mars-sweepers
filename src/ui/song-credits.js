// Who made the songs the emotes dance to, which their licences ask for. Shown under the
// sound settings, on the title screen and in a world.
import { LICENCES, SONG_CREDITS } from '../data/song-credits.js';

const line = (tag, textContent) => Object.assign(document.createElement(tag), { textContent });

export const songCredits = () => [
  line('h3', 'Emote songs'),
  ...Object.values(SONG_CREDITS).map(([title, maker, licence, from]) =>
    line('p', `“${title}” by ${maker}. ${licence}, cut short. From ${from}.`),
  ),
  ...Object.entries(LICENCES).map(([name, url]) => line('p', `${name}: ${url}`)),
];
