import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'rrsp-calculator', crate: 'sit-calc', ui: 'compound-interest-calculator', variantOf: 'compound-interest-calculator', preset: { mode: 'rrsp' },
  glyph: 'RRSP', hub: 'calculators', name: 'RRSP calculator', h1: 'RRSP calculator: tax saving and growth',
  title: 'RRSP Calculator 2026: Tax Refund and Growth',
  description: 'See how much tax an RRSP contribution saves in 2026 for your income and province, check it against the $33,810 limit, and project growth to retirement.',
  blurb: 'RRSP tax saving and growth.', frameHeight: 1600,
  intro: 'Find out what an RRSP contribution is worth to you this year. Enter your employment income, your province and the amount you plan to contribute, and the calculator works out the drop in your 2026 income tax using the same Canada Revenue Agency rates as our income tax calculator, which is the refund the contribution generates. It also shows the 2026 RRSP dollar limit of $33,810 and 18% of your income, the two figures behind your contribution limit. Then project how regular contributions could grow until retirement. Because the saving depends on your tax bracket, try different incomes and amounts to see where an RRSP pays off most.',
  steps: ['Choose your province and enter your yearly employment income.', 'Enter the RRSP contribution you plan to deduct for 2026.', 'Read the tax saving and how it compares with the amount contributed.', 'Below, project growth with yearly contributions and a rate you choose.'],
  faq: [
    ['How is the tax saving worked out?', 'The calculator works out your 2026 federal and provincial income tax with and without the RRSP deduction; the difference is the saving. It is roughly your marginal tax rate times the contribution, less where the deduction crosses into a lower bracket.'],
    ['What is my RRSP limit?', 'For 2026 it is 18% of your 2025 earned income, up to $33,810, minus any pension adjustment, plus unused room from earlier years. Your notice of assessment shows the exact figure.'],
    ['When must I contribute for 2026?', 'Contributions made in 2026 or in the first 60 days of 2027 can be deducted on your 2026 return. You can also carry a deduction forward to a year when your income, and so your tax rate, is higher.'],
  ],
  related: ['tfsa-calculator', 'income-tax-calculator', 'compound-interest-calculator'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Why the saving depends on your income', p: ['An RRSP contribution is deducted from income, so it saves tax at your marginal rate. In Ontario in 2026, a contribution saves about 29.65% for someone earning $80,000 but about 43% for someone earning $130,000, and less than 20% for someone earning $30,000. If your income is low this year and will be higher later, you can contribute now and claim the deduction in a later year.'] },
  { h: 'RRSP limits', list: [
    '2026 RRSP dollar limit: $33,810 (18% of 2025 earned income up to this amount).',
    '2027 RRSP dollar limit: $35,390.',
    'Unused room carries forward without limit.',
    'Over-contributions above a $2,000 cushion are taxed at 1% a month.',
  ], p: ['Your exact limit, after any pension adjustment, is on your notice of assessment and in your CRA account.'] },
  { h: 'Taking money out', p: ['Withdrawals are added to your income and taxed in the year you take them, and the bank withholds tax at the time. Two programs allow tax-free withdrawals that you repay: the Home Buyers’ Plan, up to $60,000 toward a first home, and the Lifelong Learning Plan, for full-time education. By the end of the year you turn 71, an RRSP must be converted to a RRIF or an annuity.'] },
];
