import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'delete-pdf-pages', crate: 'sit-pdf', ui: 'organize-pdf', variantOf: 'organize-pdf', preset: { focus: 'delete' }, modules: ['/sandbox/pdfjs-boot.mjs'],
  glyph: 'PDF✕', hub: 'pdf', name: 'Delete PDF pages', h1: 'Delete pages from a PDF',
  title: 'Delete PDF Pages: Remove Pages from a PDF Free, No Upload',
  description: 'Remove blank, duplicate or private pages from a PDF by clicking their thumbnails, then download the shorter PDF. Runs in your browser.',
  blurb: 'Click the pages to remove, download the rest.', frameHeight: 900,
  intro: 'Take pages out of a PDF before sending it: the blank back sides of a duplex scan, a duplicated page, the cover sheet, or the pages with account numbers that the recipient does not need. Every page is shown as a thumbnail; click ✕ on the ones to remove, check what is left, and download. Pages you keep are copied exactly, with text and quality unchanged. The document never leaves your browser.',
  steps: ['Open the PDF. A sample is loaded to try.', 'Click ✕ on each page to remove. Undo puts it back.', 'Click Download PDF to save the remaining pages.'],
  faq: [
    ['Is the deleted content really gone?', 'Yes. The new PDF is built only from the pages you keep, so removed pages, and pictures used only on them, are not in the file at all.'],
    ['Can I remove pages by number instead?', 'Use Split PDF and type the pages to keep, for example 1-3, 6-last.'],
    ['Is my PDF uploaded?', 'No. It is processed in this tab.'],
  ],
  related: ['organize-pdf', 'split-pdf', 'compress-pdf', 'rotate-pdf'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Removing private pages before sending', p: ['When a form asks for “the first page of your bank statement” or “proof of address”, send only that page. Delete the other pages here, check the thumbnails of what remains, and download. Because the new PDF is built only from kept pages, nothing from the removed pages remains hidden in the file. For removing a part of a page, such as an account number, you need a redaction tool instead.'] }, { h: 'Deleting by page number', p: ['For long documents where you know the numbers, Split PDF lets you type the pages to keep, such as 1-4, 9-last, which is faster than clicking many thumbnails.'] }, { h: "Checking before you send", p: ["After deleting, scroll through the remaining thumbnails once more: the order is exactly what the downloaded PDF will contain. The page numbers under each thumbnail are the original numbers, which makes it easy to match them against a list such as “send pages 1 to 3 and 7”. Combine deleting with Rotate when a scan also has sideways pages, so the file needs only one pass."] }
];
