import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'ontario-income-tax-calculator', crate: 'sit-calc', ui: 'income-tax-calculator', variantOf: 'income-tax-calculator', preset: { province: 'ON' },
  glyph: 'ON', hub: 'calculators', name: 'Ontario income tax calculator', h1: 'Ontario income tax calculator 2026',
  title: 'Ontario Income Tax Calculator 2026: Salary After Tax',
  description: 'Work out 2026 Ontario and federal income tax, Ontario Health Premium, surtax, CPP and EI, and your take-home pay by month, two weeks or week.',
  blurb: 'Ontario take-home pay for 2026.', frameHeight: 1500,
  intro: 'Estimate your 2026 take-home pay in Ontario. Ontario adds three things most calculators gloss over: the Ontario Health Premium of up to $900 a year, collected through your tax; the Ontario surtax on higher provincial tax; and the Ontario tax reduction for lower incomes. This calculator applies all three on top of Ontario’s five tax brackets and the federal brackets, along with CPP, the second additional CPP and EI. Enter a salary or an hourly wage to see your net pay, average and marginal tax rates, and which bracket each part of your income falls in. Everything is worked out in your browser.',
  steps: ['Ontario is already selected; enter your yearly salary, or switch to hourly.', 'Add other income and any RRSP contribution if you have them.', 'Read your take-home pay and the Ontario lines: health premium, surtax and reduction.', 'Compare with other provinces by changing the province.'],
  faq: [
    ['What is the Ontario Health Premium?', 'A charge of up to $900 a year collected with Ontario income tax, starting at $20,000 of taxable income and reaching $750 above about $72,600 and $900 above about $200,600. It is not reduced by the Ontario tax reduction.'],
    ['When does the Ontario surtax apply?', 'When basic Ontario tax is over $5,818 for 2026: 20% of the tax above that amount, plus 36% of the tax above $7,446. With only the basic credits it starts at a taxable income of about $97,500 (a salary near $98,600), and it is why Ontario’s top combined rate is 53.53%.'],
    ['Is this my exact refund or balance owing?', 'No. It estimates the tax on employment income with the basic credits. Your employer’s withholding and your actual return can differ because of other credits, deductions and benefits.'],
  ],
  related: ['income-tax-calculator', 'hst-calculator', 'rrsp-calculator', 'take-home-pay-calculator'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Ontario’s 2026 tax brackets', p: ['Ontario charges 5.05% on the first $53,891 of taxable income, 9.15% up to $107,785, 11.16% up to $150,000, 12.16% up to $220,000 and 13.16% above that. The Ontario basic personal amount for 2026 is $12,989, a credit at 5.05%, and CPP and EI contributions earn credits at the same rate. These come on top of federal tax, which starts at 14%.'] },
  { h: 'Three Ontario extras', list: [
    'Ontario Health Premium: $0 below $20,000 of taxable income, rising in steps to $300, $450, $600, $750 and a maximum of $900 above about $200,600.',
    'Ontario surtax: 20% of basic Ontario tax above $5,818, plus 36% of basic Ontario tax above $7,446.',
    'Ontario tax reduction: for lower incomes, up to twice the $300 basic reduction, less the Ontario tax, so many people with low incomes pay no Ontario tax at all.',
  ], p: ['The calculator lists each one that applies to you under Ontario tax.'] },
  { h: 'Combined marginal rates in Ontario', p: ['Adding federal and Ontario rates, surtax included, the combined marginal rate on employment income runs from 19.05% in the lowest brackets to 29.65% in the middle brackets, 43.41% above $117,045 and 53.53% above $258,482. The marginal rate shown by the calculator also reflects credits, the health premium steps and CPP and EI, so it can differ slightly from these headline numbers.'] },
];
