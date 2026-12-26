import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'pdf-metadata', crate: 'sit-pdf',
  glyph: 'META', hub: 'pdf', name: 'PDF metadata editor', h1: 'PDF metadata editor: see, change or remove',
  title: 'PDF Metadata Editor: Change or Remove Author, Title, No Upload',
  description: 'See what a PDF says about itself (author, title, the app it came from, dates) and change it or remove it all, hidden XMP copy included. Runs in your browser.',
  blurb: 'Change or remove author, title and dates.', frameHeight: 820,
  intro: 'Every PDF can carry details nobody sees on the page: the author’s name, often taken from the computer’s user account, a title left over from an old draft, the program and version it was made with, and when it was created and last changed. Open a PDF to see exactly what it carries, then edit the title, author, subject and keywords, or remove everything in one click before you send it. Saving also removes the creation and change dates and the XMP block, a second, hidden copy of the metadata that many tools forget, and leaves out the old values entirely rather than just hiding them. The saved file is read back to show you what it now contains. Pages are not touched, and the PDF never leaves this tab.',
  steps: [
    'Open a PDF. A sample with revealing details is loaded to try.',
    'Read what the file says about itself.',
    'Edit the fields, or press Remove all metadata.',
    'Download, and check the summary of what the saved file contains.',
  ],
  faq: [
    ['Why does my name appear as the author?', 'Word processors fill the author from your account or licence name, and many PDF exports copy it. It goes along with every copy you send.'],
    ['Does this remove everything identifying?', 'It removes the document information and the XMP metadata. Text on the pages, comments, form fields, embedded files and the contents of images are not changed: check those separately, and use Redact PDF to remove text from pages.'],
    ['Will the PDF look different?', 'No. Only the metadata changes; pages, fonts and forms stay as they were.'],
    ['Is the file uploaded?', 'No. It is read and rewritten in this tab.'],
  ],
  related: ['remove-pdf-metadata', 'redact-pdf', 'protect-pdf', 'remove-exif'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'The two places metadata hides',
    list: [
      'The document information dictionary: title, author, subject, keywords, the creating application, the PDF producer, and creation and change dates. This is what Properties shows in a PDF reader.',
      'The XMP metadata stream: an XML copy that can hold the same fields and much more, such as editing history and the tools used. Editing only the first leaves the old values here.',
    ],
    p: ['This tool rewrites the first and removes the second, then drops the old objects from the file so the removed values are not left inside it.'],
  },
  {
    h: 'Before you send a PDF outside',
    p: [
      'Check the author and title, which often reveal a person’s name, an old client or a draft status such as “confidential”. For contracts, reports and job applications, set a clean title and your organisation as author, or remove it all. The same idea applies to photos, which carry location and camera data; Remove photo location handles those.',
    ],
  },
];
