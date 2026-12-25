import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'tip-calculator', crate: 'sit-calc', glyph: 'TIP', hub: 'calculators', name: 'Tip calculator', h1: 'Tip calculator and bill splitter',
  title: 'Tip Calculator: Split the Bill and Round Up',
  description: 'Work out the tip and total at any percentage, split the bill between any number of people, and round each share up to the nearest dollar.',
  blurb: 'Tip, total and each person’s share.', frameHeight: 650,
  intro: 'Work out a tip and split the bill in a few taps. Type the bill, choose a tip percentage with the quick buttons or type your own, and enter how many people are paying. You see the tip, the total with tip and what each person owes, rounded up to the cent so the bill is always covered. Tick round up to make each share a whole number of dollars; the calculator shows how much that adds to the tip. It works for restaurants, delivery, taxis, salons and group dinners, on your phone at the table, without an app or sign-up.',
  steps: ['Type the bill amount.', 'Tap a tip percentage or type your own.', 'Enter how many people are splitting it.', 'Read each person’s share; tick round up for whole dollars.'],
  faq: [
    ['How much should I tip in Canada?', 'At a sit-down restaurant, 15% is standard and 18% to 20% for good service. Many people tip on the amount before tax; to do that, enter the pre-tax subtotal as the bill. Counter service and takeout tipping is optional.'],
    ['Why does the total split not match exactly?', 'Shares are rounded up to the cent so the group never pays short; the extra is at most a few cents, added to the tip. With round up ticked, the extra is shown.'],
    ['Can I split unevenly?', 'Work out the tip and total here, then divide the shares as your group agrees. The percentage calculator can help work out each person’s portion.'],
  ],
  related: ['discount-calculator', 'percentage-calculator', 'sales-tax-calculator', 'hst-calculator'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Tipping norms in Canada', list: [
    'Sit-down restaurants: 15% for standard service, 18% to 20% for very good service.',
    'Bars: about $1 to $2 a drink, or 15% to 20% of a tab.',
    'Food delivery, taxis and ride-hailing: 10% to 15%.',
    'Hairdressers and spas: 15% to 20%.',
    'Takeout and counter service: optional.',
  ], p: ['Tipping on the amount before tax is common and accepted; payment terminals often suggest percentages of the total including tax, which is higher.'] },
  { h: 'Splitting the bill', p: ['Divide the total including tip by the number of people. To avoid coins and odd amounts, tick round up: each share becomes a whole number of dollars, and the extra goes to the server as additional tip. For a shared bill where people ordered very different amounts, it is fairer to work out each person’s subtotal first and apply the same tip percentage to each.'] },
  { h: 'Quick mental maths', p: ['To find 15%, take 10% (move the decimal point one place left) and add half of it: on $84, 10% is $8.40 and half is $4.20, so 15% is $12.60. For 20%, double the 10%. The calculator does this exactly, including odd percentages such as 18%.'] },
];
