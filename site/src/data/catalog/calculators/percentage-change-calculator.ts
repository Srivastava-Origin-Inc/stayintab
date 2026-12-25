import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'percentage-change-calculator', crate: 'sit-calc', ui: 'percentage-calculator', variantOf: 'percentage-calculator', preset: { mode: 'change' },
  glyph: '%Δ', hub: 'calculators', name: 'Percentage change calculator', h1: 'Percentage change calculator',
  title: 'Percentage Change Calculator: Increase or Decrease',
  description: 'Find the percentage increase or decrease from one value to another, with the formula worked out. Also percent of, and increase or decrease by a percent.',
  blurb: 'The % increase or decrease between two values.', frameHeight: 820,
  intro: 'Find how much something went up or down in percent: a price, a salary, a share, a test score, website traffic, a bill. Type the old value and the new value and the calculator says whether it is an increase or a decrease and by what percentage, with the formula worked out so you can show your working. Percentage change is always measured against the starting value, which is why going from 80 to 100 is a 25% increase but going from 100 back to 80 is a 20% decrease. The other common percentage questions are on the same page below.',
  steps: ['Type the starting value in the From box.', 'Type the new value in the To box.', 'Read the change as a percentage, marked as an increase or a decrease.', 'Check the worked-out formula underneath, or copy the result.'],
  faq: [
    ['What is the formula for percentage change?', '(new − old) ÷ old × 100. A positive result is an increase and a negative result a decrease.'],
    ['What if the starting value is 0?', 'A change from 0 has no percentage, because nothing can be divided by zero. Describe it as a change in the amount instead.'],
    ['What is the difference between percent and percentage points?', 'If an interest rate goes from 4% to 5%, it rose by 1 percentage point, but by 25% in relative terms. News reports often mix the two up.'],
  ],
  related: ['percentage-calculator', 'unit-converter', 'loan-calculator'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Increase, decrease and the base value', p: ['Percentage change always uses the starting value as the base. That is why the change from 80 to 100 (+25%) is not the same size as the change from 100 to 80 (−20%). When comparing two things that have no natural “before”, such as two prices in different shops, say which one you are measuring from, or use the percentage difference instead: the gap divided by the average of the two.'] },
  { h: 'Percentage points', p: ['When the values are themselves percentages, such as interest rates, unemployment or vote shares, describe the simple gap in percentage points. A rate going from 4% to 5% rose by 1 percentage point, which is a 25% increase relative to where it started. Both are correct; they answer different questions, and mixing them up makes changes sound much larger or smaller than they are.'] },
  { h: 'Several changes in a row', p: ['Changes multiply rather than add. A 10% rise followed by another 10% rise is a 21% rise in total (1.1 × 1.1 = 1.21), and a 50% fall needs a 100% rise to recover. To combine changes, multiply 1 plus each change and subtract 1 at the end.'] },
];
