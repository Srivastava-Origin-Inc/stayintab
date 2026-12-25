import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'unit-converter', crate: 'sit-calc', glyph: 'UNIT', hub: 'calculators', name: 'Unit converter', h1: 'Unit converter',
  title: 'Unit Converter: Length, Weight, Temperature and Cooking',
  description: 'Convert between metric and imperial units: km and miles, kg and pounds, °C and °F, cups and mL, square feet, mph, GB and GiB, psi and kPa, calories and kJ.',
  blurb: 'Metric and imperial, cooking, data sizes.', frameHeight: 860,
  intro: 'Convert lengths, weights, temperatures, volumes and cooking measures, areas, speeds, data sizes, times, pressures and energy between metric and imperial units. Pick a category, type a value, choose the units, and the answer appears with the conversion factor and a table of the same value in every unit of that category. It covers the conversions people look up every day: kilometres to miles, kilograms to pounds, Celsius to Fahrenheit, cups to millilitres, square metres to square feet, tire pressure in psi and kPa, and why a 1 TB drive shows as 931 GB. All factors are exact definitions where one exists.',
  steps: ['Choose a category, such as Length or Temperature.', 'Type the value and choose the units to convert from and to; ⇄ swaps them.', 'Read the result and the factor for one unit.', 'Check the table for the same value in every other unit; click a unit to convert to it.'],
  faq: [
    ['Are US and imperial cups and gallons the same?', 'No. A US cup is 236.6 mL, a metric cup (used in Canada and Australia) 250 mL; a US gallon is 3.785 L and an imperial gallon 4.546 L. The converter lists them separately.'],
    ['Why does my 1 TB drive show less space?', 'Drive makers count 1 TB as 1,000,000,000,000 bytes, while many computers count in binary units (TiB), and 1 TB is 0.909 TiB, often shown as 931 GB. Convert between TB and TiB to see it.'],
    ['How accurate are the conversions?', 'The factors are the exact legal definitions, such as 1 inch = 2.54 cm and 1 pound = 0.45359237 kg. Results are shown to 10 significant digits.'],
  ],
  related: ['kg-to-lbs', 'percentage-calculator', 'time-zone-converter', 'bmi-calculator'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Exact definitions behind the numbers', p: ['Imperial and US units are defined in terms of metric ones, so the main factors are exact rather than measured.'], list: [
    '1 inch = 2.54 cm exactly, so 1 foot = 30.48 cm and 1 mile = 1.609344 km.',
    '1 pound = 0.45359237 kg exactly, and 1 ounce = 1/16 pound.',
    '1 US gallon = 231 cubic inches = 3.785411784 L; 1 imperial gallon = 4.54609 L.',
    '°F = °C × 9/5 + 32, and K = °C + 273.15.',
    '1 calorie (thermochemical) = 4.184 J; a food Calorie is 1 kcal.',
  ] },
  { h: 'Cooking conversions', p: ['Recipes from the US use US cups (236.6 mL), tablespoons (14.8 mL) and teaspoons (4.9 mL); Canadian, Australian and many UK recipes use a 250 mL cup and 15 mL and 5 mL spoons. The difference is small for a teaspoon but about 6% for a cup, which matters in baking. Converting cups of flour or sugar to grams depends on the ingredient’s density, so weigh dry ingredients when a recipe gives grams.'] },
  { h: 'Data sizes: GB or GiB', p: ['Storage makers and network speeds use decimal units: 1 GB = 1,000,000,000 bytes and 1 Gb (gigabit) = 125 MB. Windows and some apps report sizes in binary units of 1024, labelled GB but really GiB. That is why a 1 TB drive appears as about 931 GB. Internet speeds are in megabits per second; divide by 8 for megabytes per second.'] },
];
