import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'tfsa-calculator', crate: 'sit-calc', ui: 'compound-interest-calculator', variantOf: 'compound-interest-calculator', preset: { mode: 'tfsa' },
  glyph: 'TFSA', hub: 'calculators', name: 'TFSA calculator', h1: 'TFSA calculator: contribution room and growth',
  title: 'TFSA Calculator 2026: Contribution Room and Growth',
  description: 'Work out your 2026 TFSA contribution room from your year of birth, contributions and withdrawals, and see how tax-free savings could grow over the years.',
  blurb: 'TFSA room for 2026 and tax-free growth.', frameHeight: 1600,
  intro: 'Find out how much you can put in your Tax-Free Savings Account in 2026, and what it could grow to. TFSA room has built up every year since 2009 from the year you turned 18, at limits that have changed over time: $5,000 to $10,000 a year, and $7,000 for 2026. Enter your year of birth, what you have contributed in total and what you withdrew in earlier years, and the calculator adds up your room using the Canada Revenue Agency’s yearly limits. Then project tax-free growth with regular contributions and a rate you choose. Nothing you enter leaves your browser.',
  steps: ['Enter your year of birth.', 'Enter what you have put into all your TFSAs so far, and what you took out before this year.', 'Read your 2026 room, or the amount you are over.', 'Below, project how yearly contributions could grow tax-free.'],
  faq: [
    ['How is TFSA room worked out?', 'Each year’s dollar limit is added from 2009, or from the year you turned 18 if later, while you were a resident of Canada. Unused room carries forward. Contributions use it up, and withdrawals are added back on January 1 of the next year.'],
    ['What if I contribute too much?', 'The CRA charges a tax of 1% a month on the highest excess amount in each month until it is withdrawn or new room absorbs it. Check your room in your CRA account before contributing a large amount.'],
    ['Is this my official room?', 'It is an estimate from your own figures. Your CRA account shows the official room, based on what your financial institutions reported; it may not include this year’s transactions yet.'],
  ],
  related: ['rrsp-calculator', 'compound-interest-calculator', 'income-tax-calculator'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'TFSA dollar limits by year', p: ['The yearly limits set by the Canada Revenue Agency are: $5,000 for 2009 to 2012; $5,500 for 2013 and 2014; $10,000 for 2015; $5,500 for 2016 to 2018; $6,000 for 2019 to 2022; $6,500 for 2023; $7,000 for 2024 to 2026; and $7,500 for 2027. Someone who was 18 or older and resident in Canada in 2009, and has never contributed, has $109,000 of room in 2026.'] },
  { h: 'Withdrawals and re-contributing', p: ['Money you take out of a TFSA is added back to your room on January 1 of the following year, not straight away. Putting it back in the same year counts as a new contribution and can push you over your limit if you have no other room. Transfers directly between two of your TFSAs at financial institutions do not count as withdrawals.'] },
  { h: 'TFSA or RRSP?', p: ['Both shelter growth from tax. An RRSP gives a deduction now and is taxed on withdrawal, so it suits years when your tax rate is high and you expect a lower one in retirement. A TFSA gives no deduction but withdrawals are tax-free and do not affect income-tested benefits, which suits lower incomes, shorter goals and flexible savings. Many people use both.'] },
];
