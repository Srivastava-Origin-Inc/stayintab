import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'loan-calculator', crate: 'sit-calc', ui: 'mortgage-calculator', variantOf: 'mortgage-calculator', preset: { mode: 'loan' },
  glyph: 'LOAN', hub: 'calculators', name: 'Loan calculator', h1: 'Loan payment calculator',
  title: 'Loan Calculator: Monthly Payment, Total Interest, Payoff Schedule',
  description: 'Work out the payment on a car loan, personal loan or line of credit: monthly, bi-weekly or weekly, total interest, and how extra payments shorten the loan.',
  blurb: 'Car and personal loan payments.', frameHeight: 1100,
  intro: 'Calculate the regular payment on a fixed-rate loan: a car loan, a personal loan, a student loan or a debt consolidation loan. Enter the amount, the annual interest rate and the length, and choose monthly, every-two-weeks or weekly payments. You see the payment, the total interest over the life of the loan, the total you will pay back, and a year-by-year chart of how much of each year’s payments goes to interest and how much to the balance. Add an extra amount per payment to see how much sooner the loan is paid off and how much interest it saves.',
  steps: ['Enter the amount borrowed and the annual interest rate.', 'Choose the length of the loan and how often you pay.', 'Read the payment, total interest and total paid.', 'Add an extra amount per payment to see the time and interest saved.'],
  faq: [
    ['How is the payment calculated?', 'With the standard amortization formula, interest compounding with each payment: payment = amount × r ÷ (1 − (1 + r)^−n), where r is the rate per payment and n the number of payments. A $30,000 loan at 7% over 5 years is $594.04 a month.'],
    ['Does paying more often save money?', 'Slightly, because the balance falls sooner, but most of the saving from bi-weekly plans comes from paying more in total each year. An extra amount per payment saves far more.'],
    ['Is APR the same as the interest rate?', 'Not always. APR includes some fees, so it can be higher than the rate used for the payment. Use the interest rate from your loan agreement.'],
  ],
  related: ['mortgage-calculator', 'percentage-calculator', 'percentage-change-calculator', 'compound-interest-calculator'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'What affects the payment', p: ['Three numbers set the payment: the amount, the interest rate and the length. A longer loan lowers each payment but raises the total interest, often by a lot: $30,000 at 7% costs about $5,640 in interest over 5 years and about $8,030 over 7 years. Compare loans by the total of all payments as well as the monthly amount.'] },
  { h: 'Paying a loan off sooner', p: ['Any amount above the required payment goes straight to the balance, so interest is charged on less from then on. Small regular extra payments have a large effect over several years; the calculator shows the new payoff time and total interest as you type an extra amount. Check that your loan allows prepayment without a penalty; most personal and car loans in Canada do, while some fixed-rate mortgages limit it.'] },
  { h: 'Limits of the estimate', p: ['The calculation assumes a fixed rate, payments on time and interest compounded with each payment, which is how most car and personal loans work. Lenders may round payments differently, charge fees, or calculate interest daily, which can change the figures by a few dollars. Lines of credit and credit cards have variable rates and minimum payments, so treat the result as a plan rather than a quote.'] },
];
