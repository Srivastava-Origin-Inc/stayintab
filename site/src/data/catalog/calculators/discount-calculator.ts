import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'discount-calculator', crate: 'sit-calc', glyph: '%OFF', hub: 'calculators', name: 'Discount calculator', h1: 'Discount calculator: sale price and savings',
  title: 'Discount Calculator: Sale Price, Savings and Tax',
  description: 'Work out a sale price from a percent off, stack a second discount correctly, see how much you save and the price with Canadian sales tax for your province.',
  blurb: 'Sale price after % off, with tax.', frameHeight: 700,
  intro: 'Find the real price of something on sale. Enter the original price and the discount, and the calculator shows the sale price and how much you save. Add a second discount, such as an extra 10% off at the till or a coupon on top of a sale, and it applies them in order, showing the true combined discount, which is always less than the two percentages added together. Choose your province to see the final price with GST, HST or PST, charged on the discounted price as stores do. Useful for shopping, pricing products, and checking that a “40% off” sign adds up.',
  steps: ['Enter the original price.', 'Enter the discount percentage, and a second one if there is an extra discount.', 'Choose your province, or No tax.', 'Read the sale price, the saving and the price with tax.'],
  faq: [
    ['Why is 25% then 10% off not 35% off?', 'The second discount applies to the already reduced price. $80 less 25% is $60, and 10% of $60 is $6, so the price is $54: a total discount of 32.5%, not 35%.'],
    ['How do I find the original price from a sale price?', 'Divide the sale price by 1 minus the discount: a $54 item after 25% off cost $54 ÷ 0.75 = $72 before the discount.'],
    ['Is tax charged before or after the discount?', 'After. Sales tax is charged on the price you actually pay. A manufacturer’s coupon can be different: some are taxed on the full price, depending on who reimburses the store.'],
  ],
  related: ['sales-tax-calculator', 'percentage-calculator', 'tip-calculator'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Percent off, step by step', p: ['A discount of d% leaves (100 − d)% of the price. 25% off $80 is $80 × 0.75 = $60. A second discount works on what is left: 10% off $60 is $60 × 0.90 = $54. Multiply the two remaining shares to find the combined discount: 0.75 × 0.90 = 0.675, so you pay 67.5% of the original, a total discount of 32.5%.'] },
  { h: 'Spotting a good deal', list: [
    '“Up to 70% off” usually applies to a few items; check the actual tag.',
    'Compare the price per unit (per 100 g, per litre, per sheet) rather than the discount.',
    '“Buy one, get one 50% off” is 25% off each item if you buy two.',
    'A discount on an inflated “regular price” saves less than it says.',
  ], p: [] },
  { h: 'Sales tax on sale items', p: ['In Canada, GST, HST and PST are charged on the price after a store discount. Choose your province to see the price you will actually pay. The tax rates come from the Canada Revenue Agency’s GST/HST table; provinces that charge PST may exempt some items, such as children’s clothing.'] },
];
