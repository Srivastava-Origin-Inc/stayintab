import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'compound-interest-calculator', crate: 'sit-calc', glyph: 'CI%', hub: 'calculators', name: 'Compound interest calculator', h1: 'Compound interest calculator',
  title: 'Compound Interest Calculator with Monthly Contributions',
  description: 'See how savings grow with compound interest and regular deposits: any compounding, yearly increases, the value after inflation and a year-by-year chart.',
  blurb: 'Savings growth with regular deposits.', frameHeight: 1400,
  intro: 'See how money grows when interest earns interest. Enter a starting amount, how much you add and how often, an interest rate and the number of years, and the calculator shows the final balance, how much of it you paid in and how much is interest, year by year. Choose how often interest compounds, from yearly to daily, whether deposits go in at the start or end of each period, a yearly increase in your deposits, and an inflation rate to see the result in today’s dollars. It suits savings accounts, GICs, investment plans and any “what if I save $200 a month” question. The calculation runs in your browser.',
  steps: ['Enter what you have now and what you will add each period.', 'Choose how often you add money and how often interest compounds.', 'Enter a yearly rate and the number of years.', 'Read the final balance, the interest earned and the chart; adjust to compare plans.'],
  faq: [
    ['What rate should I use?', 'For a savings account or GIC, use its stated rate. For investments, returns vary from year to year, so try a cautious and an optimistic rate. The result is only as good as the rate you assume, and fees lower real returns.'],
    ['Does compounding frequency matter much?', 'Less than people think: 6% compounded monthly is an effective 6.168% a year, versus 6% compounded yearly. The rate and the time matter far more. The effective yearly rate is shown so you can compare offers.'],
    ['What does adding at the start of the period change?', 'Money deposited at the start of each month earns one more month of interest each time, so the final balance is slightly higher than with deposits at the end.'],
  ],
  related: ['tfsa-calculator', 'rrsp-calculator', 'loan-calculator'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'The formula', p: ['A single deposit grows as A = P × (1 + r/n)^(n × t), where P is the deposit, r the yearly rate, n the number of compounding periods a year and t the number of years. $10,000 at 6% compounded monthly for 10 years becomes $10,000 × 1.005^120 = $18,193.97. Regular deposits are added period by period, each one growing for the time left. When deposits are more or less frequent than compounding, the calculator uses the equivalent rate per deposit period, so the result matches the stated compounding.'] },
  { h: 'Rules of thumb', list: [
    'Rule of 72: divide 72 by the yearly rate to estimate how many years money takes to double; at 6%, about 12 years.',
    'Starting early beats saving more later: $200 a month for 30 years at 6% grows to about $200,900, while $400 a month for 15 years grows to about $116,300.',
    'Fees compound too: a 2% yearly fee on a 6% return cuts 30-year growth by roughly 40%.',
  ], p: [] },
  { h: 'Inflation and real returns', p: ['A balance in 20 years will buy less than the same number of dollars today. Enter an expected inflation rate, such as the Bank of Canada’s 2% target, to see the final balance in today’s dollars. Saving at a rate below inflation loses purchasing power even though the balance grows.'] },
];
