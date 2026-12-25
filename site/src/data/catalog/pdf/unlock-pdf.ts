import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'unlock-pdf', crate: 'sit-pdf', glyph: 'OPEN', hub: 'pdf', name: 'Unlock PDF', h1: 'Remove a password from a PDF',
  title: 'Unlock PDF: Remove the Password You Know, Free, No Upload',
  description: 'Remove the password from a PDF you can open, or lift print and copy restrictions, and save an unprotected copy. The file and password stay in your browser.',
  blurb: 'Remove a known password or restrictions.', frameHeight: 620, modules: ['/sandbox/pdfjs-boot.mjs'],
  intro: 'Save a copy of a password-protected PDF that opens without the password, so you do not have to type it every time, can merge it with other files, or can upload it to a portal that rejects protected PDFs. Bank and payroll statements, tax forms and utility bills often arrive protected with a password such as your date of birth or customer number. You need to know the password: this tool does not guess or crack passwords. PDFs that open freely but block printing or copying are unlocked without one. Everything happens in your browser, so the document and its password are never sent anywhere.',
  steps: ['Open the PDF. A protected sample, with the password “sample”, is loaded to try.', 'The tool says what protection the file has.', 'If it needs a password to open, type it.', 'Click Unlock and download.'],
  faq: [
    ['Can it unlock a PDF without the password?', 'Only if the PDF opens without one and merely restricts printing, copying or editing. A PDF that asks for a password to open stays locked without it; this tool does not try to guess passwords.'],
    ['Is it legal to remove the password?', 'For your own documents, or ones you are entitled to open, removing the password from your copy is ordinary practice. Respect the sender’s wishes and any agreement about the document.'],
    ['Is my password sent anywhere?', 'No. The password is used inside this tab to decrypt the file and is then cleared from the field.'],
  ],
  related: ['protect-pdf', 'merge-pdf', 'compress-pdf'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Common passwords on official PDFs', p: ['Banks, payroll providers and tax portals that send protected statements usually explain the password in the email: often a date of birth in a set format (such as DDMMYYYY), the last digits of an account or phone number, a customer number, or a combination of a name and a date. Check the email or letter that came with the file. Typing the format exactly matters, including capital letters.'] },
  { h: 'Two kinds of protection', p: ['A PDF can have an opening password, which encrypts the contents, or only an owner password, which opens freely but blocks printing, copying or editing in well-behaved readers. The tool tells you which kind the file has. Restriction-only PDFs are unlocked without a password, since their contents can already be read; for files with an opening password you must type it.'] },
  { h: 'After unlocking', p: ['The new PDF has no encryption at all, so treat it like any unprotected document: store it somewhere safe and delete copies you no longer need. You can now merge it, compress it, sign it or split it with the other PDF tools. To send it on securely, protect it again with a password of your choice.'], list: ['Wrong password: the tool says so and nothing is saved.', 'The page content, fonts, links and form fields are kept unchanged.', 'Nothing is uploaded; your password is used only in this tab.'] },
];
