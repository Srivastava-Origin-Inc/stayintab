import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'protect-pdf', crate: 'sit-pdf', glyph: 'LOCK', hub: 'pdf', name: 'Protect PDF', h1: 'Password protect a PDF',
  title: 'Protect PDF with a Password: AES-256, Free, No Upload',
  description: 'Add a password to a PDF with AES-256 encryption, and choose whether people can print, copy or edit it. Your password and file never leave your browser.',
  blurb: 'AES-256 password, print and copy rules.', frameHeight: 760, modules: ['/sandbox/pdfjs-boot.mjs'],
  intro: 'Lock a PDF with a password before you email it, store it in a shared folder or upload it somewhere: payslips, tax documents, medical records, contracts, statements. The file is encrypted with AES-256, the strongest method in the PDF standard, so its contents cannot be read without the password; every current PDF reader on computers and phones can open it. You can also choose whether people who open it may print, copy text or edit. Uniquely, your password and document never go to a server: the encryption happens inside this tab, which matters most for exactly the files you want to protect.',
  steps: ['Open the PDF. A sample is loaded to try.', 'Type a password twice. Twelve characters or more, or four random words, is strong.', 'Choose whether people may print, copy text or edit after opening it.', 'Click Protect and download. Send the password separately, for example by text message.'],
  faq: [
    ['How secure is it?', 'The contents are encrypted with AES-256. Security then depends on the password: a long, unique one cannot practically be guessed, while a short or common one can be. Send the password by a different channel from the file.'],
    ['What if I forget the password?', 'The file cannot be opened, by you, us or anyone; there is no recovery. Keep the unprotected original, or store the password in a password manager.'],
    ['Are the print and copy settings enforced?', 'Standard PDF readers respect them, but they are rules for well-behaved software rather than encryption; anyone with the opening password can find tools that ignore them. The opening password is what actually protects the content.'],
    ['Is my file or password uploaded?', 'No. Both stay in this tab.'],
  ],
  related: ['pdf-metadata', 'unlock-pdf', 'watermark-pdf', 'compress-pdf'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Choosing a good password', p: ['Length matters most. Twelve or more mixed characters, or four or five unrelated words such as “maple-orbit-tunnel-cedar”, cannot practically be guessed, even by someone who tries billions of passwords. Dates of birth, names and phone numbers are the first things an attacker tries. Do not send the password in the same email as the file: text it, say it on the phone, or agree on it in advance.'] },
  { h: 'Opening password and permissions', p: ['The password you type is the opening password: without it the file is unreadable, because its contents are encrypted. The permissions (print, copy, edit) are flags that PDF readers honour after it is opened. An owner password, under More options, is the one that would let someone change those permissions; if you leave it empty a long random one is made, so nobody, including you, can lift the restrictions with a reader.'] },
  { h: 'Compatibility', p: ['AES-256 encryption, introduced with PDF 2.0 and Acrobat X, opens in Adobe Acrobat and Reader, Apple Preview, Chrome, Edge, Firefox, Microsoft Edge on phones, and iOS and Android readers. Very old software from before about 2010 may not open it. Already-protected PDFs are refused: unlock them first, then protect again with the new settings.'], list: ['Contents, images and attachments are encrypted.', 'The page count and file size remain visible, as in all encrypted PDFs.', 'Your password is never stored or sent; reloading the page forgets it.'] },
];
