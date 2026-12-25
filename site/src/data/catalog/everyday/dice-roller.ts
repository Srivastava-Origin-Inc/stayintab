import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'dice-roller', crate: 'sit-random', glyph: 'd6', hub: 'everyday', name: 'Dice roller', h1: 'Dice roller: roll virtual dice',
  title: 'Dice Roller: Roll d6, d20 and More Online',
  description: 'Roll one to ten virtual dice: d4, d6, d8, d10, d12, d20 or d100, with the total added up. Fair, secure random rolls and a history of results.',
  blurb: 'Roll d4 to d100, totals added up.', frameHeight: 700,
  intro: 'Roll virtual dice for board games, role-playing games, classroom maths or quick decisions. Choose one to ten dice and the kind of die, from four-sided to a hundred-sided d100, and press Roll: six-sided dice show their dots, the others show the number, and the total is added up for you. Every face is equally likely, because each roll uses your browser’s secure random numbers and rejection sampling rather than a predictable shortcut. Recent rolls are listed so you can check the history, and a coin flip is one tab away. Nothing leaves your device.',
  steps: ['Choose how many dice and how many sides. Two six-sided dice are set to start.', 'Press Roll. The dice and their total appear.', 'Roll again as often as you need; the last 15 rolls are listed.', 'Switch to Flip a coin for heads or tails.'],
  faq: [
    ['What do d6 and d20 mean?', 'Role-playing games name dice by their sides: a d6 is an ordinary six-sided die, a d20 has twenty sides. “2d6” means rolling two six-sided dice and adding them, from 2 to 12.'],
    ['Are virtual dice fair?', 'These are. Each face is equally likely, using secure random numbers and a method that avoids the small bias simple dice programs have. Real dice can be slightly uneven from manufacturing.'],
    ['Why does 7 come up most with two dice?', 'There are more ways to make 7 than any other total: six of the 36 possible pairs (1+6, 2+5, 3+4 and the reverse). Totals of 2 and 12 have only one way each.'],
  ],
  related: ['flip-a-coin', 'random-number-generator', 'spin-the-wheel'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'The dice', list: ['d4: a pyramid, used for small damage rolls in role-playing games.', 'd6: the ordinary die of board games.', 'd8, d10 and d12: role-playing and wargame dice.', 'd20: the main die of Dungeons & Dragons style games, for attacks and checks.', 'd100: percentile rolls, from 1 to 100.'], p: ['Choose up to ten dice of one kind at a time; the total is added up for you and each die is shown separately.'] },
  { h: 'Odds with two dice', p: ['With two six-sided dice there are 36 equally likely pairs. A total of 7 can be made six ways, so it comes up one time in six. Totals of 6 and 8 can be made five ways each, 5 and 9 four ways, 4 and 10 three ways, 3 and 11 two ways, and 2 and 12 only one way each, a chance of 1 in 36. Board games that use two dice are designed around this curve, which is why the numbers 6 and 8 are prized in many of them.'] },
  { h: 'Fair rolls, every time', p: ['Each die is rolled with your browser’s secure random numbers, turned into a face with rejection sampling so that no face is favoured, even on dice like the d10 and d12 whose sides do not divide evenly into the underlying random bits. The rolls do not depend on each other: a 6 is as likely after three 6s as at any other time. The last fifteen rolls are listed, newest first.'] },
];
