import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'kg-to-lbs', crate: 'sit-calc', ui: 'unit-converter', variantOf: 'unit-converter', preset: { cat: 'mass', from: 'kg', to: 'lb', value: 70 },
  glyph: 'KG', hub: 'calculators', name: 'kg to lbs', h1: 'Convert kg to lbs',
  title: 'kg to lbs Converter: Kilograms to Pounds (and Pounds to kg)',
  description: 'Convert kilograms to pounds with the exact factor (1 kg = 2.20462 lb), or pounds to kilograms. Also stone, ounces and grams, all at once.',
  blurb: 'Kilograms to pounds, exactly.', frameHeight: 860,
  intro: 'Convert kilograms to pounds for body weight, luggage allowances, gym weights, recipes and shipping. One kilogram is 2.20462 pounds, because the pound is defined as exactly 0.45359237 kg. Type a weight and the result appears at once, together with the same weight in stone, ounces, grams and tonnes. Press ⇄ to go the other way, from pounds to kilograms. The full unit converter, with length, temperature, volume and more, is one click away above the weight units.',
  steps: ['Type the weight in kilograms.', 'Read the weight in pounds; it updates as you type.', 'Press ⇄ to convert pounds to kilograms instead.', 'See stone, ounces and grams in the table below.'],
  faq: [
    ['How do I convert kg to lbs in my head?', 'Double the kilograms and add 10%: 70 kg × 2 = 140, plus 14 is 154 lb. The exact answer is 154.32 lb.'],
    ['How many kg is a stone?', 'One stone is 14 pounds, or 6.35 kg. Weight in the UK is often given in stones and pounds, such as 11 st 2 lb for 70.8 kg.'],
    ['Is the conversion exact?', 'Yes. The international pound has been defined as 0.45359237 kg since 1959, so the factor is exact.'],
  ],
  related: ['unit-converter', 'percentage-calculator', 'age-calculator', 'bmi-calculator'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Common weights', p: ['Some useful reference points, rounded to two decimals:'], list: [
    '1 kg = 2.20 lb; 5 kg = 11.02 lb; 10 kg = 22.05 lb.',
    '23 kg, a common checked-bag limit, = 50.71 lb; 32 kg = 70.55 lb.',
    '50 kg = 110.23 lb; 70 kg = 154.32 lb; 100 kg = 220.46 lb.',
    '1 lb = 0.4536 kg; 150 lb = 68.04 kg; 200 lb = 90.72 kg.',
  ] },
  { h: 'Weight in stones and pounds', p: ['In the UK and Ireland body weight is often given in stones and pounds. One stone is 14 pounds. To convert kilograms, find the pounds first, then divide by 14: 70 kg is 154.3 lb, which is 11 stone and 0.3 pounds. The table under the result shows stones directly.'] },
  { h: 'Luggage, gym and shipping', p: ['Airline baggage limits are set in kilograms in most of the world and in pounds in North America, often as 23 kg or 50 lb for a checked bag; the two are close but not equal, so a 23 kg bag is 0.7 lb over a 50 lb limit. Gym plates and dumbbells come in both systems too: a 20 kg Olympic bar is 44.1 lb, while a 45 lb bar is 20.4 kg. Couriers usually round up to the next whole kilogram or pound when they price a parcel.'] },
  { h: 'Mass and weight', p: ['Strictly, kilograms and pounds measure mass, while weight is a force; on Earth they correspond one to one, so scales, luggage limits and recipes use them interchangeably. Ounces here are the everyday avoirdupois ounce, 28.35 g, not the troy ounce of 31.1 g used for gold and silver.'] },
];
