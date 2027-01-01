// The Testing page of the pause menu, and who may open a testing world. See plan 27.
import { LEVELS, PROJECTS } from '../data/progression.js';
import { PHASES, SKILLS } from '../data/testing.js';
import { homebound } from '../sim/bases.js';
import { nextUnlock, phaseIndex } from '../sim/testing.js';

const LOCAL = ['localhost', '127.0.0.1', '[::1]'];
// Testers may, and developers unless they are looking at the game as a player. For work on this computer,
// ?testing in the address does it without an account.
export function mayTest(profile) {
  if (profile?.mayDevelop || profile?.developer) return profile.developer;
  if (profile?.tester) return true;
  return LOCAL.includes(location.hostname) && new URLSearchParams(location.search).has('testing');
}

function element(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

// `order` sends one testing order, `restart` starts this world over, `watch` plays a scene
// and `say` writes the line at the foot of the menu. The world's own notices land there too.
export function testingPage(body, { state, order, restart, watch, say }) {
  let busy = false;
  async function run(action) {
    if (busy) return;
    busy = true;
    say('Working…');
    try {
      await action();
    } catch (error) {
      say(error.message);
    }
    busy = false;
    draw();
  }

  const row = (label, text, onclick, disabled = false) =>
    element(
      'div',
      { className: 'set' },
      element('span', { textContent: label }),
      element('button', { type: 'button', className: 'key', textContent: text, onclick, disabled }),
    );

  function jumps(now) {
    const group = element('div', { className: 'options jumps' });
    PHASES.forEach(({ key, name }, i) => {
      const button = element('button', { type: 'button', textContent: name });
      button.setAttribute('aria-pressed', String(i === now));
      let armed = false;
      button.onclick = () => {
        if (i > now) return run(() => order('jump', { to: key }));
        // Going back, or taking this phase from its beginning, wipes the world first.
        if (!armed) {
          armed = true;
          button.textContent = `Start over at ${name}?`;
          return;
        }
        run(async () => {
          await restart();
          if (i) await order('jump', { to: key });
        });
      };
      group.append(button);
    });
    return group;
  }

  function draw() {
    const { colony, progress, world } = state();
    const now = phaseIndex({ world, colony });
    const phase = PROJECTS[colony.level]?.[progress.phase?.index];
    const next = nextUnlock(progress.advancements);
    const level = LEVELS[colony.level];
    const later = LEVELS[colony.level + 1];
    body.replaceChildren(
      element('p', {
        textContent: `This world is at ${PHASES[now].name}. Play it by hand, or skip ahead. Nothing here costs anything.`,
      }),
      element('h3', { textContent: 'This phase' }),
      row('Goods for this phase', 'Fill the hub', () => run(() => order('fill'))),
      row(`Everything up to ${level}`, 'Give me all of it', () => run(() => order('grant'))),
      row(
        next ? `Next advancement: ${next.name}` : 'No advancements left at this level',
        'Finish it',
        () => run(() => order('advancement')),
        !next,
      ),
      row(
        phase ? `Project phase: ${phase.name}` : 'No project phases left',
        'Finish it',
        () => run(() => order('phase')),
        !phase,
      ),
      row(
        later ? `The rest of ${level}` : `${level} is the last level`,
        later ? `Go to ${later}` : 'Finish it',
        () => run(() => order('level')),
        !later,
      ),
      element('h3', { textContent: 'Sweeping' }),
      ...SKILLS.map(({ key, name }) => {
        const off = colony.without?.includes(key);
        return row(`${name} ${off ? 'off' : 'on'}`, off ? 'Turn on' : 'Turn off', () =>
          run(() => order('skill', { key })),
        );
      }),
      element('h3', { textContent: 'Jump to' }),
      jumps(now),
      element('p', {
        textContent: 'Going back starts this world over first, so anything you have built is lost.',
      }),
      element('h3', { textContent: 'Scenes' }),
      row('The opening', 'Play it', () => run(() => watch('opening'))),
      row('The ride home', 'Play it', () => run(() => rocketScene('home'))),
      row('The ride home, seen by the crew', 'Play it', () => run(() => rocketScene('crew'))),
      element('p', { textContent: 'Skip a scene with the button in its corner, or Escape.' }),
    );
  }
  // Both need the Earth rocket standing somewhere.
  async function rocketScene(name) {
    if (!homebound(state().colony)) await order('raise');
    watch(name);
  }
  draw();
}
