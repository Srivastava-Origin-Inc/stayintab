import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'mortgage-calculator', crate: 'sit-calc', glyph: 'MORT', hub: 'calculators', name: 'Mortgage calculator', h1: 'Mortgage calculator (Canada)',
  title: 'Mortgage Calculator Canada: Payments and CMHC Insurance',
  description: 'Canadian mortgage payments with semi-annual compounding, CMHC insurance for less than 20% down, accelerated bi-weekly options, term balance and a yearly schedule.',
  blurb: 'Canadian payments, CMHC, bi-weekly.', frameHeight: 1200,
  intro: 'Work out mortgage payments the Canadian way. Fixed-rate mortgages in Canada are compounded semi-annually, not monthly, so US calculators overstate the payment slightly; this one uses the Canadian method. Enter the home price, down payment, rate and amortization, and choose monthly, semi-monthly, bi-weekly, weekly or accelerated payments. With less than 20% down it applies the mortgage loan insurance premium and checks the minimum down payment. You see the payment, total interest, the balance left at the end of your term for renewal, and a year-by-year chart of principal and interest. Your figures stay in this tab.',
  steps: ['Enter the home price and your down payment; the percentage down is shown beside it.', 'Enter the interest rate, amortization and payment frequency.', 'Choose the term, usually 5 years, to see what you will still owe at renewal.', 'Try an extra amount per payment, or accelerated bi-weekly, to see how much interest it saves.'],
  faq: [
    ['Why is the Canadian payment different from a US calculator?', 'Canada’s Interest Act requires fixed-rate mortgage rates to be stated with compounding no more often than semi-annually. A 5% Canadian mortgage costs a little less than a 5% US one compounded monthly.'],
    ['What does accelerated bi-weekly mean?', 'You pay half the monthly payment every two weeks. That is 26 half-payments, or 13 monthly payments a year instead of 12, and the extra payment goes entirely to principal, shortening a 25-year amortization by about 3½ years at a 5% rate.'],
    ['When is mortgage loan insurance required?', 'When the down payment is under 20% of the price. The premium, from 2.8% to 4% of the loan for typical down payments, is added to the mortgage. Homes of $1.5 million or more need at least 20% down.'],
    ['Is this the exact amount my lender will charge?', 'It is a close estimate for a fixed-rate mortgage. Lenders round differently, may add fees, and variable-rate mortgages compound differently. Check with your lender.'],
  ],
  related: ['loan-calculator', 'percentage-calculator', 'date-difference-calculator'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'How Canadian mortgage interest works', p: ['Under the Interest Act, a Canadian fixed-rate mortgage rate must be expressed as a rate compounded no more often than semi-annually. The calculator converts the posted rate to a rate per payment: for monthly payments it is (1 + rate ÷ 2)^(1/6) − 1, so 5% a year becomes about 0.4124% a month and an effective annual rate of 5.0625%. Each payment first pays the interest on the balance, and the rest reduces the balance, which is why early payments are mostly interest.'] },
  { h: 'Down payment and mortgage loan insurance', p: ['These are the published CMHC rules for insured mortgages; insurers such as Sagen and Canada Guaranty follow the same thresholds. They change from time to time, so check with your lender.'], list: [
    'Minimum down payment: 5% of the first $500,000 of the price and 10% of the part above $500,000. At $1.5 million and above, 20% is required and insurance is not available.',
    'With less than 20% down, the premium is a percentage of the loan: 4.00% with 5% to 9.99% down, 3.10% with 10% to 14.99% down, and 2.80% with 15% to 19.99% down. Lower rates apply to larger down payments on optional insurance.',
    'The premium is added to the mortgage and repaid with it. Ontario, Quebec and Saskatchewan charge provincial sales tax on the premium, payable at closing and not added to the loan.',
    'Insured mortgages are limited to a 25-year amortization, or 30 years for first-time buyers and newly built homes.',
  ] },
  { h: 'Term, renewal and prepayments', p: ['The amortization is the time to pay off the whole mortgage; the term, usually 5 years, is how long the rate is fixed. At the end of the term you renew at the rates of the day on the balance still owed, which the calculator shows. Most lenders allow prepayments each year, often 10% to 20% of the original amount, and payments can usually be raised. The extra-payment box shows how quickly small additions shorten the amortization.'] },
];
