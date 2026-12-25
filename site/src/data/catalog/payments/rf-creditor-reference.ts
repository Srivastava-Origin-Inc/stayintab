import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'rf-creditor-reference',
  crate: 'sit-reference',
  glyph: 'RF',
  hub: 'payments',
  name: 'RF creditor reference',
  h1: 'RF creditor reference generator and checker (ISO 11649)',
  title: 'RF Creditor Reference Generator and Checker (ISO 11649)',
  description: 'Create an ISO 11649 RF payment reference from an invoice number, or check one’s check digits. Grouped for printing. Runs in your browser.',
  blurb: 'Make or check RF invoice references.',
  frameHeight: 620,
  intro: 'An RF creditor reference, such as RF18 5390 0754 7034, is a payment reference with check digits, defined in ISO 11649. Put one on an invoice and the payer’s bank can check it as it is typed, so the payment arrives with a reference your accounts system can match. Create one from your own invoice, customer or order number, or paste one to check that it was copied correctly; the tool shows the right check digits when they do not match. Nothing you type leaves this tab.',
  steps: [
    'To check a reference, paste it in the first box: spaces are ignored and letters made upper case.',
    'To create one, type your own reference, up to 21 letters and digits, in the second box.',
    'Copy the reference in groups of four, for an invoice, or without spaces, for a file or system.',
  ],
  faq: [
    ['What is an RF creditor reference for?', 'It lets a creditor match incoming payments to invoices automatically. The check digits let the payer’s bank refuse a mistyped reference before the payment is sent.'],
    ['Can I use my existing invoice numbers?', 'Yes. The reference after RF and the check digits is yours: up to 21 letters and digits, such as an invoice or customer number. Leave out dashes and other symbols, which RF references do not allow.'],
    ['Do letters and leading zeros matter?', 'Letters are not case sensitive. Leading zeros do not change the check digits, so RF references made from 42 and 0042 both pass with the same ones; they are still different references to your accounts system, so keep the form it matches on.'],
    ['Where does it go in an ISO 20022 payment?', 'In the structured remittance information, as a creditor reference of type SCOR issued by ISO.'],
  ],
  related: ['iban-validator', 'sepa-creditor-identifier', 'iso20022-viewer'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'How an RF reference is built',
    p: ['An RF creditor reference has at most 25 characters in three parts:'],
    list: [
      'The letters RF, which mark it as an ISO 11649 reference.',
      'Two check digits, worked out from the rest.',
      'The reference itself: 1 to 21 letters and digits chosen by the creditor, such as an invoice number.',
    ],
  },
  {
    h: 'How the check digits work',
    p: [
      'The check uses the same arithmetic as an IBAN (ISO 7064, mod 97-10). Move RF and the check digits to the end, turn each letter into a number (A = 10, B = 11 … Z = 35), and divide the whole number by 97: the remainder must be 1. To create a reference, the tool does the same with 00 as check digits and subtracts the remainder from 98. This catches every single wrong character and almost every swap of two characters.',
    ],
  },
  {
    h: 'Printing and typing it',
    p: [
      'Print an RF reference in groups of four, as in RF18 5390 0754 7034: people copy it more reliably that way, and payment forms ignore the spaces. In files and systems, store it without spaces. Use the creditor reference field of a payment, not the free-text message, so the bank can check it and your accounts system can match it.',
    ],
  },
  {
    h: 'RF references and national references',
    p: [
      'Some countries also have their own reference formats with a check digit, such as Finland’s national reference or Belgium’s structured communication. The RF reference is the international form defined in ISO 11649, which banks across the SEPA area accept in credit transfers. Check which your customers’ banks and your accounts system expect.',
    ],
  },
];
