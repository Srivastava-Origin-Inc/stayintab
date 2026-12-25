import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'pdf-to-word', crate: 'sit-pdfpages', glyph: 'DOCX', hub: 'pdf', name: 'PDF to Word', h1: 'PDF to Word: an editable .docx from your PDF',
  title: 'PDF to Word Converter: Editable DOCX, Free, No Upload',
  description: 'Turn a PDF into an editable Word document (.docx) with headings, paragraphs, lists, bold, italic and pictures. Runs in your browser, nothing is uploaded.',
  blurb: 'Editable .docx with headings, lists and pictures.', frameHeight: 1100, modules: ['/sandbox/pdfjs-boot.mjs'],
  intro: 'Get the words out of a PDF and into a Word document you can edit: a report you need to update, a CV to rework, a letter to reuse, an article to quote. The tool reads the text of every page, rebuilds lines into proper paragraphs, turns larger text into headings, recognises bullet and numbered lists, keeps bold and italic, and puts each page’s pictures into the document. Page numbers and repeated headers and footers are left out. You get editable text with basic layout: complex layouts, tables and columns may need tidying. The file opens in Microsoft Word, Google Docs, Apple Pages and LibreOffice, and because the conversion runs in your browser, contracts and personal documents are never uploaded.',
  steps: ['Open the PDF. A sample newsletter is converted so you can see the result.', 'Choose whether each PDF page starts a new page, whether to leave out page numbers and headers, and whether to include pictures.', 'Check the text shown under the button: it is what the Word file contains.', 'Download the .docx and open it in Word, Google Docs, Pages or LibreOffice.'],
  faq: [
    ['Will it look exactly like the PDF?', 'No converter can promise that, because a PDF stores positions on a page, not paragraphs. You get the text as headings, paragraphs and lists, with bold, italic and pictures, which is the part you usually want to edit. Tables come out as lines of text, and pages with two columns are read column by column; tidy those in Word.'],
    ['Can it convert a scanned PDF?', 'A scan is a picture of a page with no text inside, so there are no words to convert; the Word file would only hold the page pictures. Use Image to text (OCR) to read the words first.'],
    ['Which apps open the file?', 'Microsoft Word 2007 and later on Windows and Mac, Word on phones and the web, Google Docs, Apple Pages and LibreOffice.'],
    ['Is my PDF uploaded?', 'No. The text is read and the Word file is written in this tab, which has no network access.'],
  ],
  related: ['pdf-to-text', 'image-to-text', 'edit-pdf', 'extract-images-from-pdf', 'ocr-pdf'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'How the Word document is rebuilt', p: ['A PDF does not store paragraphs. It stores pieces of text, each placed at a position on the page in a given font and size. The converter puts those pieces back together:'], list: ['Pieces on the same baseline become a line; a wide gap within a line becomes a tab, which keeps simple tables and label–value lines readable.', 'Lines are joined into paragraphs using the spacing between them, first-line indents and where sentences end. Words split with a hyphen at the end of a line are joined again.', 'Text noticeably larger than the body text becomes Heading 1, 2 or 3, so the Word navigation pane and table of contents work. A short line set entirely in bold becomes a small heading.', 'Lines starting with •, –, 1. or a) become bulleted or numbered lists.', 'Pages with two columns are read down the left column, then the right.', 'Page numbers and lines repeated at the top or bottom of most pages are left out, if you choose.'] },
  { h: 'What to expect from different PDFs', p: ['Documents created from Word, Google Docs or a web page convert best: their text is stored in reading order with real fonts. Brochures, newsletters and slides with text boxes placed freely around the page come out as separate paragraphs that may need reordering. Forms convert to their printed text, not their fields; fill them with Fill PDF form instead. Scanned documents have no text to convert: read them with Image to text (OCR) first, then paste the text into Word.'] },
  { h: 'Fonts and layout in Word', p: ['The Word file uses Calibri at the size most of the PDF’s text was set in, with Word’s own Heading styles and list formatting, rather than copying every font and position from the PDF. That makes the document easy to edit and restyle: change a heading style once and every heading follows. Pictures are placed after the text of the page they were on, sized to fit the page width; move them where you need them. The page size matches the PDF’s first page.'] },
];
