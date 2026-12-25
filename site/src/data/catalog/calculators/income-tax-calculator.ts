import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'income-tax-calculator', crate: 'sit-calc', glyph: 'TAX', hub: 'calculators', name: 'Income tax calculator', h1: 'Income tax calculator (Canada, 2026)',
  title: 'Income Tax Calculator Canada 2026: Take-Home Pay',
  description: 'Estimate 2026 federal and provincial income tax, CPP, EI and take-home pay for every province except Quebec, with your marginal and average tax rates.',
  blurb: 'Take-home pay after tax, CPP and EI.', frameHeight: 1500,
  intro: 'See what you keep from your pay in 2026. Enter your salary or hourly wage and your province or territory, and the calculator works out federal and provincial income tax, Canada Pension Plan contributions (including the second additional CPP on higher earnings), Employment Insurance premiums and your take-home pay per year, month, two weeks and week. It shows your average tax rate, your marginal rate on the next dollar, a bar of where each dollar goes, and how much tax falls in each bracket. The figures come from the Canada Revenue Agency’s 2026 rates, brackets and payroll formulas, and the calculation runs in this tab, so your salary is not sent anywhere.',
  steps: ['Choose your province or territory of residence.', 'Enter your yearly salary, or switch to hourly and enter your wage and hours per week.', 'Add other taxable income, such as interest or rental profit, and any RRSP contribution you will deduct.', 'Read your take-home pay, tax rates and the breakdown by bracket.'],
  faq: [
    ['How accurate is it?', 'It applies CRA’s 2026 brackets and the basic credits everyone gets: the basic personal amount, the Canada employment amount, and credits for CPP and EI. It does not know about other credits and deductions, such as tuition, medical expenses, donations, union dues or child care, so treat it as an estimate. Your tax return is the final word.'],
    ['What is the difference between average and marginal tax rate?', 'The average rate is your total income tax divided by your income. The marginal rate is the tax on your next dollar of pay. Only the income inside each bracket is taxed at that bracket’s rate, so a raise never lowers your take-home pay.'],
    ['Why is Quebec not included?', 'Quebec residents file a separate provincial return with Revenu Québec, receive a federal abatement, and pay QPP and QPIP instead of CPP and part of EI. We only use figures we can source from the Canada Revenue Agency, so Quebec is not covered yet.'],
    ['Is my salary sent anywhere?', 'No. The calculation is compiled WebAssembly running in this tab, which has no network access.'],
  ],
  related: ['rrsp-calculator', 'sales-tax-calculator', 'mortgage-calculator', 'take-home-pay-calculator'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'The 2026 federal brackets', p: ['Federal tax for 2026 is charged at 14% on the first $58,523 of taxable income, 20.5% up to $117,045, 26% up to $181,440, 29% up to $258,482 and 33% above that. The basic personal amount of $16,452 is a credit at 14%, so the first $16,452 is in effect tax-free; it shrinks gradually to $14,829 for net incomes between $181,440 and $258,482. Employees also get the Canada employment amount of up to $1,501. Provincial and territorial tax is worked out the same way with each province’s own brackets and basic personal amount, then added.'] },
  { h: 'CPP and EI in 2026', list: [
    'CPP: 5.95% of earnings between $3,500 and $74,600, up to $4,230.45. The base part (4.95 of the 5.95 points) earns a tax credit; the enhanced part is deducted from income.',
    'Second additional CPP (CPP2): 4% of earnings between $74,600 and $85,000, up to $416, also deducted from income.',
    'EI: 1.63% of insurable earnings up to $68,900, up to $1,123.07, with a tax credit for the premiums.',
  ], p: ['Once you reach the maximums, usually in the autumn for higher earners, your paycheques get larger for the rest of the year.'] },
  { h: 'Where the figures come from', p: ['Brackets and rates are from the Canada Revenue Agency’s 2026 tax rates page. Personal amounts, the Ontario surtax, health premium and tax reduction, the British Columbia tax reduction and CPP and EI rates are from CRA’s T4127 Payroll Deductions Formulas (January and July 2026 editions). Where a province changed its figures during 2026, the full-year amount is used: British Columbia’s lowest rate of 5.6% and $690 tax reduction, Newfoundland and Labrador’s $13,094 basic amount and Prince Edward Island’s 20% bracket over $200,000.'] },
];
