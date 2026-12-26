import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'remove-pdf-metadata', crate: 'sit-pdf', ui: 'pdf-metadata', variantOf: 'pdf-metadata', preset: { focus: 'remove' },
  glyph: 'META✕', hub: 'pdf', name: 'Remove PDF metadata', h1: 'Remove metadata from a PDF',
  title: 'Remove PDF Metadata: Strip Author, Dates and XMP, No Upload',
  description: 'Strip the hidden author name, title, software and dates from a PDF, including the XMP copy, before you share it. One click, in your browser, nothing uploaded.',
  blurb: 'Strip author, dates and XMP in one click.', frameHeight: 820,
  intro: 'Sending a PDF also sends what it says about itself: very often the author’s full name, the title of an earlier draft, the software and version that made it, and the date and time it was created and last changed. Open the PDF here to see all of it, then press Remove all metadata. The document information is emptied, the creation and change dates go, and so does the XMP block, the second copy of the metadata inside many PDFs that simpler tools leave behind. The removed values are dropped from the file, not just disconnected, and the saved file is read back so you can see it is clean. The pages look exactly the same, and the PDF is processed in your browser.',
  steps: [
    'Open the PDF.',
    'Look at what it reveals.',
    'Press Remove all metadata and save the clean copy.',
  ],
  faq: [
    ['Is anything on the pages removed?', 'No. Text, images, annotations and forms stay. To remove text from pages permanently, use Redact PDF.'],
    ['My reader still shows a title. Why?', 'With no title in the file, most readers show the file name instead. Rename the file if the name gives something away.'],
    ['Does it remove a digital signature?', 'Changing a signed PDF breaks its signature. Remove metadata before signing, not after.'],
  ],
  related: ['pdf-metadata', 'redact-pdf', 'remove-exif'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'What gets removed',
    list: [
      'Title, author, subject and keywords.',
      'The creating application and the PDF producer, such as a word processor and its version.',
      'Creation and modification dates and times.',
      'The XMP metadata stream, with any editing history it holds.',
    ],
    p: [],
  },
  {
    h: 'What metadata gives away',
    p: [
      'Author fields have revealed who really wrote anonymous reports, titles have shown the client a proposal was first written for, and dates have shown a document was prepared long before it was said to be. A few seconds of cleaning before sharing avoids all of that.',
    ],
  },
];
