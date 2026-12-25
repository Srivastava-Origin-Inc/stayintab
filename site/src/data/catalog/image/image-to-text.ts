import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'image-to-text', crate: 'sit-text', glyph: 'OCR', hub: 'image', name: 'Image to text (OCR)', h1: 'Image to text: copy text from a picture',
  title: 'Image to Text (OCR): Copy Text from Photos, Screenshots and Scans',
  description: 'Extract text from a photo, screenshot or scanned PDF with OCR, in English, French, Spanish, German or Hindi. Copy or save as .txt. Runs in your browser, no upload.',
  blurb: 'Copy text out of photos, screenshots and scans.', frameHeight: 1000, modules: ['/sandbox/pdfjs-boot.mjs'], worker: true,
  intro: 'Turn a picture of text into text you can copy, edit and search: a screenshot of an error message, a photo of a letter or a page in a book, a scanned PDF, a poster or a receipt. The tool uses optical character recognition (OCR) with Tesseract, the well-known recognition engine, running entirely in your browser. It reads printed text in English, French, Spanish, German and Hindi, two languages at once if a document mixes them. Because nothing is uploaded, it is safe for ID cards, bank letters, medical forms and other private documents that online OCR services would store on their servers.',
  steps: ['Open a picture or scanned PDF, drop it, or paste a screenshot. A sample notice is read so you can see how it works.', 'Choose the language of the text, and a second one if the document mixes two.', 'Wait a few seconds while the text is read; the first time, the reader and language load once.', 'Check the text, then copy it or download it as a .txt file.'],
  faq: [
    ['How accurate is it?', 'Clear printed text in a sharp, straight, well-lit picture is usually read almost perfectly. Accuracy drops with blur, shadows, unusual fonts, very small text and pages photographed at an angle. Handwriting is mostly not recognised. The confidence figure tells you how sure the reader was; always check names and numbers.'],
    ['Can it read a scanned PDF?', 'Yes. Open the PDF and choose the pages to read; each page is read in turn, up to 20 at a time. If the PDF already contains real text, PDF to text is faster and exact.'],
    ['Why does it take a moment the first time?', 'The reader (about 3 MB) and the language data (1 to 3 MB each) load from this site the first time you use them, then stay in your browser’s cache. No picture or text is ever sent anywhere.'],
    ['Is my picture uploaded?', 'No. The text is read in this tab, which has no network access.'],
  ],
  related: ['pdf-to-text', 'qr-scanner', 'word-counter', 'ocr-pdf'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Getting the best results', p: ['OCR works best on clear, flat, evenly lit pictures where the text is at least as large as normal print. A screenshot is ideal. For a photo, hold the phone straight above the page, fill the frame with the text, and avoid shadows and glare. Small screenshots are enlarged automatically before reading, which helps with tiny interface text.'], list: ['Choose the language of the text: accents, ligatures and letter shapes are recognised far better.', 'For a page mixing two languages, such as English and French, choose both.', 'Text in columns is read column by column; check the order of mixed layouts.', 'Low contrast (grey on grey) and decorative fonts reduce accuracy.'] },
  { h: 'What OCR can and cannot do', p: ['The reader recognises printed letters and numbers, line by line, and keeps line breaks. It does not keep fonts, colours or tables, and it does not understand the meaning of the text, so check numbers, names and email addresses before you use them. Handwriting, very stylised logos and text on curved or crumpled surfaces are mostly not recognised.'] },
  { h: 'Private by design', p: ['Online OCR services upload your picture to their servers, where it may be stored, logged or used to train systems. Here, the Tesseract engine runs as WebAssembly inside a sandboxed frame that is blocked from making any network request, so pictures of passports, statements, prescriptions and contracts never leave your device. The engine and language files come from this site and are cached by your browser after the first use.'] },
];
