import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'random-number-generator', crate: 'sit-random', glyph: '#?', hub: 'everyday', name: 'Random number generator', h1: 'Random number generator',
  title: 'Random Number Generator: Any Range, No Repeats',
  description: 'Pick random numbers in any range, one or thousands at a time, with or without repeats, sorted or not, and with decimals. Fair, secure random numbers.',
  blurb: 'Fair numbers in any range, no repeats.', frameHeight: 720,
  intro: 'Pick a random number between any two values, such as 1 and 10 or 1 and 100, or draw thousands of numbers at once for a raffle, a sample or a game. Choose whether numbers may repeat, sort the results, and add decimal places if you need them. Numbers come from your browser’s cryptographically secure random source, and the tool uses rejection sampling, the method that guarantees every number in the range is exactly as likely as every other. A list of recent results stays on the page, and the numbers are never sent anywhere.',
  steps: ['Type the lowest and highest numbers you want, or press a quick range such as 1–100.', 'Set how many numbers to draw, and whether repeats are allowed.', 'Press Generate. Draw again as often as you like.', 'Copy the numbers or save them as a text file.'],
  faq: [
    ['Is it really random?', 'The numbers come from crypto.getRandomValues, the secure random source browsers provide for encryption. It is unpredictable, unlike the quick Math.random that many simple generators use.'],
    ['How do you make sure no number is favoured?', 'Turning random bits into a range with a plain remainder would favour some numbers slightly. The tool instead rejects the few raw values that would cause that bias and draws again, so every number has exactly the same chance.'],
    ['Can I draw lottery or raffle numbers?', 'Yes. Set the range, the count and No repeats, for example 6 numbers from 1 to 49. Use it for fun and informal draws; official lotteries use their own audited equipment.'],
    ['Is anything sent to a server?', 'No. The numbers are made in this tab, which has no network access.'],
  ],
  related: ['spin-the-wheel', 'dice-roller', 'password-generator', 'flip-a-coin', 'random-name-picker'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Ways to use it', list: ['Pick a winner: number the entries, then draw one number from 1 to the number of entries.', 'Draw raffle tickets or prizes without repeats.', 'Choose a random sample: draw, say, 20 unique numbers from 1 to the number of rows in a list.', 'Make up practice sums or test data, with decimals if needed.', 'Decide who goes first, or pick a page, question or exercise at random.'], p: ['With No repeats ticked, every number in the result is different, as if drawn from a hat without putting any back.'] },
  { h: 'How the numbers are made fair', p: ['Computers produce random bits, and turning them into a number in a range is where many generators go slightly wrong. Taking the remainder after division makes low numbers a little more likely whenever the range does not divide evenly into the number of possible bit patterns. This tool uses rejection sampling: it draws 64 random bits, throws the draw away if it falls in the small uneven part at the top, and draws again. The result is exactly uniform: in a range of 1 to 100, every number has a chance of exactly 1 in 100.'] },
  { h: 'Large ranges and many numbers', p: ['Ranges can be as wide as about eighteen digits on each side, including negative numbers, and up to 10,000 numbers can be drawn at once. When most numbers of a small range are needed without repeats, the tool shuffles the range itself rather than drawing again and again, so even drawing all 1,000 numbers from 1 to 1,000 is instant. With decimals, the numbers are drawn in steps of the chosen precision, such as 0.01, and every step is equally likely.'] },
];
