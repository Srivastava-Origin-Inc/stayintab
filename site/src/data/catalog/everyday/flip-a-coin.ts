import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'flip-a-coin', crate: 'sit-random', ui: 'dice-roller', variantOf: 'dice-roller', preset: { mode: 'coin' },
  glyph: 'H/T', hub: 'everyday', name: 'Flip a coin', h1: 'Flip a coin: heads or tails',
  title: 'Flip a Coin Online: Heads or Tails, Fair',
  description: 'Flip a virtual coin for heads or tails, once or 100 times, with a running count of each. Every flip is a fair 50/50 from secure random numbers.',
  blurb: 'Heads or tails, with a running count.', frameHeight: 640,
  intro: 'Settle a decision, start a game or teach probability with a fair coin flip. Press Flip for heads or tails, or flip 10 or 100 times at once and watch the running count and percentages move towards 50% as the number of flips grows. Each flip uses your browser’s secure random numbers, so heads and tails are exactly equally likely every time, with no memory of earlier flips. The count can be reset whenever you start a new experiment, and the tool works offline once the page has loaded.',
  steps: ['Press Flip. The coin turns and lands on heads or tails.', 'Choose 3, 10 or 100 flips to flip many at once.', 'Watch the count of heads and tails and their percentages.', 'Press Reset the count to start again.'],
  faq: [
    ['Is a virtual coin fairer than a real one?', 'It can be. A 2023 study of 350,757 real coin flips found that a coin lands on the same side it started on slightly more often, about 51% of the time. This coin has no starting side: each flip is exactly 50/50.'],
    ['After five heads in a row, is tails due?', 'No. Each flip is independent, so the chance is still 50%. Long runs are normal: in 100 flips, a run of six or more of the same side is likely.'],
    ['What is “best of three”?', 'Flip until one side has won twice. It reduces the effect of a single lucky flip, which some people prefer for decisions that matter.'],
  ],
  related: ['dice-roller', 'random-number-generator', 'spin-the-wheel'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Flipping many coins at once', p: ['Flip 10 or 100 coins at once to see probability at work. With 10 flips, results such as 7 heads and 3 tails are common; with 100, the share of heads usually lands between 40% and 60%; and as the running count grows into the thousands, the percentage settles closer and closer to 50%. That is the law of large numbers: the proportion evens out over many flips, even though any single flip is unpredictable and short streaks are normal.'] },
  { h: 'Using a coin to decide', p: ['A coin flip is a quick, fair way to break a tie when both choices are acceptable. Some people use it another way: flip, and notice whether you feel relieved or disappointed by the result. That feeling often tells you what you really wanted. For more than two options, use the dice roller or the spin-the-wheel picker instead.'] },
  { h: 'How the flip is made', p: ['Each flip is one fair random bit from your browser’s secure random source, the same one used for encryption: heads and tails are equally likely and nothing about earlier flips affects the next. The animation is for fun; the result is decided before it starts. Reset the count to begin a new experiment.'] },
];
