import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'sales-tax-calculator', crate: 'sit-calc', glyph: 'GST', hub: 'calculators', name: 'Sales tax calculator', h1: 'Sales tax calculator (GST, HST, PST, QST)',
  title: 'Sales Tax Calculator Canada: GST, HST, PST and QST',
  description: 'Add GST, HST, PST or QST to a price, or take the tax out of a total, for any Canadian province or territory, with each tax shown separately to the cent.',
  blurb: 'GST, HST, PST and QST, both ways.', frameHeight: 1050,
  intro: 'Work out Canadian sales tax on a price, or find the price before tax inside a total. Choose a province or territory and the calculator applies the right combination: GST alone in Alberta and the territories, HST in Ontario and the Atlantic provinces, or GST plus a separate provincial tax in British Columbia, Manitoba, Saskatchewan and Quebec. Each tax is shown on its own line, rounded to the cent as a till would, so you can write an invoice, check a receipt or price a product. A table of every province’s rates is included. The rates come from the Canada Revenue Agency.',
  steps: ['Choose Add tax to a price, or Take tax out of a total.', 'Choose the province or territory where the sale takes place.', 'Type the amount.', 'Read the tax lines and the total, and copy the breakdown if you need it.'],
  faq: [
    ['Which province’s tax do I charge?', 'Generally the province where the goods are delivered or the service is supplied, not where your business is. The CRA’s place-of-supply rules cover the details for services and intangible goods.'],
    ['How do I take tax out of a price that includes it?', 'Divide the total by 1 plus the tax rate: $113 including 13% HST is $113 ÷ 1.13 = $100 before tax. The second mode does this for you, including two-tax provinces.'],
    ['Is GST charged on top of PST?', 'No. Since 2013 every province charges its provincial tax on the price before GST, so the taxes are simply added: in Quebec, 5% GST and 9.975% QST on the same price make 14.975%.'],
    ['Does every item get taxed?', 'No. Basic groceries, prescription drugs and some other items are zero-rated or exempt, and provinces with their own PST exempt other things, such as children’s clothing in some provinces. Check what you sell.'],
  ],
  related: ['invoice-generator', 'hst-calculator', 'discount-calculator', 'percentage-calculator'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Sales tax by province in 2026', list: [
    'GST only (5%): Alberta, Northwest Territories, Nunavut and Yukon.',
    'HST: Ontario 13%, Nova Scotia 14% (since April 1, 2025), New Brunswick, Newfoundland and Labrador and Prince Edward Island 15%.',
    'GST plus provincial tax: British Columbia 5% + 7% PST, Manitoba 5% + 7% RST, Saskatchewan 5% + 6% PST, Quebec 5% + 9.975% QST.',
  ], p: ['The GST and HST are administered by the Canada Revenue Agency. PST in British Columbia, Manitoba and Saskatchewan and QST in Quebec are set and collected by those provinces, with their own lists of exempt items.'] },
  { h: 'Rounding and receipts', p: ['Each tax is rounded to the nearest cent separately, as point-of-sale systems do, so the combined total can differ by a cent from multiplying by the combined rate. When taking tax out of a total, the price before tax is rounded first and the taxes are worked out from it, with any cent left over put in the last tax so the parts always add up to the total.'] },
  { h: 'For small businesses', p: ['You must register for the GST/HST once taxable sales pass $30,000 in a calendar quarter or over the last four quarters. After that you charge GST or HST on taxable sales and remit it, less the input tax credits for GST/HST you paid on business purchases. Provincial sales tax registration rules are separate in each of the four provinces that charge it.'] },
];
