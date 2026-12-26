import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'hst-calculator', crate: 'sit-calc', ui: 'sales-tax-calculator', variantOf: 'sales-tax-calculator', preset: { province: 'ON' },
  glyph: 'HST', hub: 'calculators', name: 'HST calculator', h1: 'HST calculator (Ontario 13%)',
  title: 'HST Calculator Ontario: Add or Remove 13% HST',
  description: 'Add 13% Ontario HST to a price or remove it from a total, with the amount of tax to the cent. Also covers 14% and 15% HST in the Atlantic provinces.',
  blurb: 'Add or remove 13% HST.', frameHeight: 1050,
  intro: 'Add Ontario’s 13% HST to a price, or work out the price before HST from a total that includes it. The harmonized sales tax combines the 5% federal GST and an 8% Ontario portion into one tax charged on most goods and services. Type an amount and the calculator shows the HST and the total, rounded to the cent. To remove HST it divides by 1.13, which is the step people most often get wrong: taking 13% off a total does not give the price before tax. Switch the province to use the 15% HST in New Brunswick, Newfoundland and Labrador and Prince Edward Island, or 14% in Nova Scotia.',
  steps: ['Ontario 13% HST is already selected.', 'Choose whether to add HST to a price or take it out of a total.', 'Type the amount.', 'Read the HST and the total; copy the breakdown for an invoice.'],
  faq: [
    ['How do I remove HST from a total?', 'Divide by 1.13. For a $50.00 total, the price before tax is $50.00 ÷ 1.13 = $44.25 and the HST is $5.75. Multiplying $50 by 13% and subtracting gives $43.50, which is wrong.'],
    ['What are the HST rates in Canada?', '13% in Ontario, 14% in Nova Scotia (since April 1, 2025), and 15% in New Brunswick, Newfoundland and Labrador and Prince Edward Island. Other provinces charge 5% GST and, in some, a separate provincial sales tax.'],
    ['Do I need to charge HST?', 'Businesses with more than $30,000 of taxable sales over four calendar quarters must register for GST/HST; smaller ones may register voluntarily. Registrants charge it on taxable sales and can claim input tax credits.'],
  ],
  related: ['invoice-generator', 'sales-tax-calculator', 'ontario-income-tax-calculator', 'discount-calculator'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Ontario HST in one line', p: ['HST in Ontario is 13% of the price before tax: 5% federal and 8% provincial, charged together as one tax on most goods and services. A $100 purchase costs $113. To find the tax inside a total, divide by 1.13 and subtract: $113 ÷ 1.13 = $100, so $13 of it is HST. A quick check: the tax is about 11.5% of a tax-included total.'] },
  { h: 'Things with no HST, or only the federal part', list: [
    'Basic groceries, prescription drugs, medical devices and most residential rent are zero-rated or exempt.',
    'Ontario rebates its 8% portion on items such as books, children’s clothing and footwear, children’s car seats, diapers and feminine hygiene products, so they carry only 5%.',
    'Restaurant meals of $4.00 or less get the 8% Ontario portion rebated at the till.',
  ], p: ['When in doubt, check the item with the Canada Revenue Agency or Ontario’s point-of-sale rebate list.'] },
  { h: 'HST in the Atlantic provinces', p: ['New Brunswick, Newfoundland and Labrador and Prince Edward Island charge 15% HST, and Nova Scotia 14% since April 1, 2025. Choose the province in the calculator to use those rates; the add and remove modes work the same way.'] },
];
