import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'take-home-pay-calculator', crate: 'sit-calc', ui: 'income-tax-calculator', variantOf: 'income-tax-calculator', preset: { pay: 'hourly' },
  glyph: 'PAY', hub: 'calculators', name: 'Take-home pay calculator', h1: 'Take-home pay calculator (hourly or salary)',
  title: 'Take-Home Pay Calculator Canada: Hourly to Net Pay',
  description: 'Turn an hourly wage or salary into 2026 take-home pay after federal and provincial tax, CPP and EI, per paycheque, month and year. All provinces but Quebec.',
  blurb: 'Hourly wage to net pay per cheque.', frameHeight: 1500,
  intro: 'Find out what an hourly wage or a job offer pays after deductions. Enter your hourly rate and hours a week, or a yearly salary, and your province, and see your net pay per year, month, two-week pay period and week, after federal and provincial income tax, Canada Pension Plan contributions and Employment Insurance premiums. It is useful for comparing job offers, planning a budget, or checking whether a raise or extra hours are worth it, since it also shows how much of each extra $100 you keep. The 2026 figures come from the Canada Revenue Agency, and nothing you type leaves your browser.',
  steps: ['Enter your hourly wage and usual hours per week (or switch to salary).', 'Choose your province or territory.', 'Read your net pay per two-week cheque, month and year.', 'Change the hours or wage to compare offers.'],
  faq: [
    ['How is an hourly wage turned into a yearly income?', 'Wage × hours per week × 52 weeks. If you take unpaid weeks off, lower the hours or work out the yearly total and use the salary option.'],
    ['Why does my paycheque differ slightly?', 'Employers withhold tax per pay period using CRA’s payroll formulas, which spread credits evenly through the year, and your paycheque may also have benefits, pension or union deductions. Over a full year the totals come close to this estimate.'],
    ['How much of a raise do I keep?', 'The calculator shows how much of each extra $100 goes to tax, CPP and EI. Depending on income and province, you typically keep between about half and four-fifths of a raise.'],
  ],
  related: ['income-tax-calculator', 'percentage-calculator', 'tip-calculator', 'ontario-income-tax-calculator'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'From gross pay to net pay', p: ['Your employer takes four deductions from every cheque by law: federal income tax, provincial or territorial income tax, CPP contributions and EI premiums. Other deductions, such as a workplace pension, group benefits, union dues or a parking charge, depend on your job and are not included here. To compare two offers fairly, add the value of benefits and pension contributions your employer pays on top of salary.'] },
  { h: 'Pay periods', list: [
    'Weekly: 52 cheques a year.',
    'Every two weeks (bi-weekly): 26 cheques, so two months a year have three paydays.',
    'Twice a month (semi-monthly): 24 cheques, usually on the 15th and the last day.',
    'Monthly: 12 cheques.',
  ], p: ['The calculator shows the bi-weekly figure; divide the yearly take-home pay by 24 for semi-monthly pay.'] },
  { h: 'Overtime, bonuses and second jobs', p: ['Overtime and bonuses are taxed as ordinary employment income; they only seem to be taxed more because payroll withholds tax as if the extra pay came every period. The difference comes back when you file. With two jobs, each employer withholds as if it were your only job, so you may owe tax in April; add both incomes here to see the year’s total.'] },
];
