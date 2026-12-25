import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'ocr-pdf', crate: 'sit-pdf', ui: 'pdf-workspace', preset: { task: 'scan' },
  glyph: 'OCR', hub: 'pdf', name: 'OCR PDF', h1: 'OCR PDF: make a scanned PDF searchable',
  title: 'OCR PDF: Make Scanned PDFs Searchable, Free, No Upload',
  description: 'Turn a scanned PDF into one you can search, select and copy text from. The text is read in your browser; the scan is never uploaded.',
  blurb: 'Scanned pages you can search and copy.', frameHeight: 1180, modules: ['/sandbox/pdfjs-boot.mjs'], worker: true,
  intro: 'A scanned PDF is a stack of pictures: you cannot search it, select a sentence or copy an account number out of it. OCR PDF reads the text on each scanned page and puts an invisible layer of that text exactly over the words, the way office scanners do, so the page looks the same but Find, select and copy work in any PDF reader. Pages that already have text are left alone. Choose the language of the text for the best reading. The text reader (Tesseract) runs inside your browser, so leases, statements and ID copies are never uploaded to a server; the same workspace can also arrange, sign or compress the file before you download it.',
  steps: ['Add your scanned PDF. A made-up scanned letter is loaded to try.', 'Choose the language of the text.', 'Click Download PDF: each scanned page is read and the searchable PDF is saved.'],
  faq: [
    ['Does OCR change how my PDF looks?', 'No. The recognised text is added as an invisible layer over the picture of the page, so the page looks exactly as before; only searching, selecting and copying change.'],
    ['How accurate is it?', 'Clear, straight scans of printed text at 300 dpi read very well. Handwriting, faint copies and photos taken at an angle read poorly. Check important numbers after copying them.'],
    ['Which languages are supported?', 'English, French, Spanish and German. The searchable layer uses the standard PDF font, which has no Devanagari or other non-Latin letters; to copy Hindi text from a scan, use Image to text.'],
    ['Is my scan uploaded?', 'No. The text is read by Tesseract compiled to WebAssembly, in this tab, which is blocked from the network. Its language data loads from this site once.'],
  ],
  related: ['image-to-text', 'pdf-workspace', 'compress-pdf', 'pdf-to-word'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'What OCR adds to the file', p: ['Each page without text of its own is drawn as a picture, read by the text reader, and given an invisible layer of the words it found, placed exactly over them. Find, select and copy then work in any PDF reader, and screen readers can read the page. Pages that already have text are left as they are, so a mixed document is handled correctly.'], list: ['Choose the language of the text: accents and letter shapes are read far better.', 'For the best results, scan at 300 dpi, straight, in good light.', 'Redacted pages are never read back, so blacked-out details stay gone.'] },
  { h: 'More than OCR', p: ['This is the PDF workspace, set up for scans: before downloading you can also put pages in order, turn sideways pages, sign, add bookmarks, or keep the file under a size limit for an upload portal.'] },
];
