import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'bmi-calculator', crate: 'sit-calc', glyph: 'BMI', hub: 'calculators', name: 'BMI calculator', h1: 'BMI calculator for adults',
  title: 'BMI Calculator: Metric or Imperial, Health Canada Ranges',
  description: 'Work out your BMI from height and weight in cm and kg or feet, inches and pounds, with Health Canada’s categories and the normal-weight range for your height.',
  blurb: 'BMI in metric or imperial.', frameHeight: 950,
  intro: 'Work out your body mass index (BMI) from your height and weight, in centimetres and kilograms or in feet, inches and pounds. The calculator shows your BMI to one decimal, the category it falls in under Health Canada’s guidelines for adults, the health risk associated with that category, and the range of weights that would be in the normal category for your height. A coloured scale shows where you sit. BMI is a quick screening measure, not a diagnosis, and the page explains when it can mislead. Your measurements stay in this tab.',
  steps: ['Choose metric or imperial units.', 'Enter your height and weight.', 'Read your BMI, its category and the normal-weight range for your height.', 'Read the notes on when BMI is less reliable.'],
  faq: [
    ['How is BMI calculated?', 'Weight in kilograms divided by height in metres squared. For 70 kg and 1.75 m: 70 ÷ (1.75 × 1.75) = 22.9. In imperial units, it is 703 × weight in pounds ÷ height in inches squared.'],
    ['Is BMI accurate for everyone?', 'No. It does not distinguish muscle from fat, so very muscular people can be classed as overweight. Health Canada notes it may also misjudge risk for young adults still growing, very lean adults, adults over 65 and some ethnic groups. It is not used in pregnancy.'],
    ['What about children?', 'BMI categories for adults do not apply under 18. Children and teens are assessed with growth charts for their age and sex; ask a health professional.'],
  ],
  related: ['unit-converter', 'age-calculator', 'percentage-calculator', 'kg-to-lbs'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'BMI categories (Health Canada)', list: [
    'Under 18.5: underweight, increased health risk.',
    '18.5 to 24.9: normal weight, least health risk.',
    '25.0 to 29.9: overweight, increased health risk.',
    '30.0 to 34.9: obese class I, high risk; 35.0 to 39.9: obese class II, very high risk; 40 and over: obese class III, extremely high risk.',
  ], p: ['For people 65 and over, the normal range may start slightly above 18.5 and extend into the overweight range.'] },
  { h: 'Waist circumference', p: ['Health Canada pairs BMI with waist size, because fat around the abdomen carries more risk. A waist of 102 cm (40 in) or more for men, or 88 cm (35 in) or more for women, indicates increased risk of health problems such as type 2 diabetes and heart disease. Waist size adds most when BMI is between 18.5 and 34.9.'] },
  { h: 'Converting units', p: ['One inch is 2.54 cm and one pound is 0.45359237 kg. 5 feet 9 inches is 69 inches, or 175.3 cm; 154 pounds is 69.9 kg. Switching units in the calculator converts the numbers you typed, so you can enter them one way and read them the other.'] },
];
