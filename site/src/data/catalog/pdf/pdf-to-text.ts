import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'pdf-to-text', crate: 'sit-pdf', glyph: 'TXT', hub: 'pdf', name: 'PDF to text', h1: 'PDF to text: copy all the text out of a PDF',
  title: 'PDF to Text: Extract and Copy Text from a PDF, No Upload',
  description: 'Get all the text out of a PDF as plain text, joined into paragraphs or line by line, with page markers. Copy it or download a .txt file. Runs in your browser.',
  blurb: 'All the text of a PDF, ready to copy.', frameHeight: 900, modules: ['/sandbox/pdfjs-boot.mjs'],
  intro: 'Copying text out of a PDF viewer often goes wrong: lines break in the middle of sentences, columns get mixed, and you can only copy a page at a time. This tool takes the text from every page (or the pages you choose) and rebuilds it as clean plain text, either joined into paragraphs, which suits pasting into a document, an email or an AI assistant, or kept line by line as on the page. Words split by hyphens at the end of a line are joined. Because the text is taken from the PDF itself, nothing is misread, and because it runs in your browser, contracts, reports and statements are not uploaded anywhere.',
  steps: ['Open the PDF. A sample report is loaded to show the result.', 'Choose pages if you only want some, and paragraphs or lines.', 'Copy the text, or download it as a .txt file.', 'If a page shows no text, it is a scan: use Image to text (OCR) for it.'],
  faq: [
    ['Why is there no text for some pages?', 'Scanned documents and photos saved as PDF contain pictures of pages, not text. Image to text reads those with OCR.'],
    ['Will tables keep their columns?', 'Each row of a table comes out as a line, with wider gaps kept as spaces. For spreadsheets, copying a small table by hand into a spreadsheet is often the quickest way to clean it up.'],
    ['Is my PDF uploaded?', 'No. The text is extracted in this tab.'],
  ],
  related: ['image-to-text', 'word-counter', 'extract-images-from-pdf', 'ocr-pdf', 'pdf-to-word'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Paragraphs or lines', p: ['PDFs store text as positioned lines, not paragraphs, which is why copying from a viewer gives broken sentences. Joined paragraphs rebuild running text: lines are joined with spaces, words hyphenated at line ends are rejoined, and blank lines separate paragraphs. Keep lines is better for lists, addresses, poems, code and anything where line breaks matter.'] },
  { h: 'Using the text with AI assistants and translators', p: ['Plain text is the most reliable way to give a document to an AI assistant, a translator or a word counter: there is no layout to confuse it, and you can remove the parts you do not want to share before pasting. Page markers help you and the assistant refer to the original pages. The word count shown helps you stay within limits.'] },
  { h: 'Layout limits', p: ['Multi-column layouts are read row by row across the page when columns line up, which can interleave them; switch to lines and copy the column you need. Text drawn as curves (some logos and headlines) is not text and does not appear. Hidden text, such as an OCR layer under a scan, is included, since it is real text in the file.'] },
];
