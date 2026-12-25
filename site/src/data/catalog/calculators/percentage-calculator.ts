import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'percentage-calculator', crate: 'sit-calc', glyph: '%', hub: 'calculators', name: 'Percentage calculator', h1: 'Percentage calculator',
  title: 'Percentage Calculator: % of a Number, % Change, Increase',
  description: 'Work out X% of a number, what percent one number is of another, the percentage change between two values, and increases or decreases by a percent. Shows the sum.',
  blurb: '% of, % change, increase and decrease.', frameHeight: 820,
  intro: 'Five percentage calculations on one page, each answering a question in plain words: what is 15% of 80, what percent is 30 of 120, what is the percentage change from 80 to 100, and what is 100 increased or decreased by a percent. Type in any box and the answer updates at once, with the working shown underneath so you can check it or copy it into a spreadsheet. Use it for discounts and sale prices, tips, tax, marks and grades, pay rises, price changes, budgets and statistics. The arithmetic runs in this tab, so nothing you type is sent anywhere.',
  steps: ['Find the line that matches your question, such as “What is __% of __?”.', 'Type the two numbers; the answer appears as you type.', 'Read the worked-out sum under the answer to check it.', 'Copy the result with one click.'],
  faq: [
    ['How do I work out a percentage of a number?', 'Multiply the number by the percentage and divide by 100. 15% of 80 is 80 × 15 ÷ 100 = 12.'],
    ['How do I calculate percentage change?', 'Subtract the old value from the new one, divide by the old value and multiply by 100. From 80 to 100 is (100 − 80) ÷ 80 × 100 = 25%, an increase.'],
    ['Why does a 20% rise followed by a 20% fall not get me back where I started?', 'The fall is 20% of a larger number. 100 rises to 120, and 20% of 120 is 24, leaving 96. Percentages always apply to the value at that moment.'],
    ['Is anything I type stored?', 'No. The calculations run in this browser tab and nothing is sent or saved.'],
  ],
  related: ['percentage-change-calculator', 'unit-converter', 'mortgage-calculator', 'tip-calculator'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Which calculation do I need?', p: ['Most everyday percentage questions are one of five kinds, and each line of the calculator answers one of them.'], list: [
    'A part of a total: a 15% tip on a $80 bill, 13% HST on a price, 20% off. Use “What is __% of __?”.',
    'A share of a whole: 30 correct answers out of 120, or how much of a budget is spent. Use “__ is what % of __?”.',
    'Growth or decline: last year’s and this year’s price, salary or visitors. Use “From __ to __”.',
    'A new value after a change: a price after a 13% tax, a salary after a 3% raise. Use “Increase __ by __%”.',
    'A sale price or a reduced figure: 25% off $80. Use “Decrease __ by __%”.',
  ] },
  { h: 'Working backwards from a total', p: ['To find a price before tax or a discount, divide instead of subtracting a percentage. If $113 includes 13% tax, the price before tax is 113 ÷ 1.13 = $100, not 113 minus 13% of 113 ($98.31). In the same way, an item that costs $60 after 25% off was $60 ÷ 0.75 = $80. You can check the answer with the Increase or Decrease line.'] },
  { h: 'Rounding and exact decimals', p: ['Results are shown to 12 significant digits with trailing zeros removed, so 0.1 + 0.2 shows as 0.3 rather than a long row of 9s. Round money to cents only at the end of a calculation, not at each step, to avoid small differences that add up.'] },
];
