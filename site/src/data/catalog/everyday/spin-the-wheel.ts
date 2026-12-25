import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'spin-the-wheel', crate: 'sit-random', glyph: 'SPIN', hub: 'everyday', name: 'Spin the wheel', h1: 'Spin the wheel: a random picker wheel',
  title: 'Spin the Wheel: Random Picker Wheel, Free',
  description: 'Type your choices and spin a wheel to pick one at random: lunch, chores, prizes or names. Every slice has the same chance. Remove winners as you go.',
  blurb: 'A wheel of your choices, fairly spun.', frameHeight: 980,
  intro: 'Type your options, one per line, and spin the wheel to choose one at random: where to eat, whose turn it is, which chore to do, which prize to give or which question to answer next. The wheel redraws as you type, with up to 200 entries, and you can shuffle the list or remove each winner after it is picked so nobody is chosen twice. The winner is chosen fairly from your browser’s secure random numbers before the wheel turns; the spin simply shows the result, so every slice has exactly the same chance wherever it sits. Nothing you type is uploaded.',
  steps: ['Type or paste your choices, one per line. A sample lunch list is loaded to start.', 'Press Spin, or click the wheel.', 'Read the winner under the wheel. It is added to the list of results.', 'Tick Remove the winner after each spin to pick without repeats.'],
  faq: [
    ['Is the wheel fair?', 'Yes. The winner is chosen with secure random numbers and rejection sampling, so each entry has exactly the same chance. The animation is drawn to land on the chosen slice.'],
    ['Can I give one option a bigger chance?', 'Enter it more than once. An entry listed twice has two slices and twice the chance.'],
    ['How many entries can the wheel hold?', 'Up to 200. With more than about 40, the labels get small, so the Random name picker may be easier to read for long lists.'],
    ['Is my list saved or uploaded?', 'Neither. It stays in this tab only, and is gone when you close it.'],
  ],
  related: ['random-name-picker', 'random-number-generator', 'dice-roller'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Ideas for the wheel', list: ['Where to eat, what to cook or what to watch tonight.', 'Chores, tasks or the order of turns in a game.', 'Prizes for a giveaway or a classroom reward.', 'Questions for a quiz, icebreaker or study session.', 'Exercises for a workout or stretches for a break.'], p: ['Type the options in any order; each one gets an equal slice with its own colour, and the wheel shrinks the labels to fit as the list grows.'] },
  { h: 'How the winner is chosen', p: ['A physical wheel can be biased by friction, balance or how hard it is spun. This one is not: when you press Spin, the winner is drawn first with secure random numbers, each entry having exactly the same chance, and the wheel then turns several times and slows to a stop on the slice that was drawn. If your device asks for reduced motion, the wheel goes straight to the result without the long spin.'] },
  { h: 'Picking without repeats', p: ['Tick Remove the winner after each spin and each winner is taken off the list once it has been picked, so the next spin chooses among the rest. That is how to draw several prizes, set an order of turns or make sure every task is assigned once. Results are listed in the order they were picked, and Shuffle list mixes the entries on the wheel if you want a new arrangement.'] },
];
