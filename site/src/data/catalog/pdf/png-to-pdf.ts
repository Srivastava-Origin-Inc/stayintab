import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'png-to-pdf', crate: 'sit-pdf', ui: 'images-to-pdf', variantOf: 'images-to-pdf',
  glyph: 'PNG', hub: 'pdf', name: 'PNG to PDF', h1: 'Convert PNG to PDF',
  title: 'PNG to PDF: Turn PNG Images and Screenshots into a PDF',
  description: 'Convert PNG screenshots and images into a PDF, one per page, keeping sharp text and transparency. Runs in your browser with no upload.',
  blurb: 'Screenshots and images to one PDF.', frameHeight: 600,
  intro: 'Turn PNG images into a PDF: screenshots of an order confirmation, a chat or an error to send as evidence, diagrams for a report, or scanned pages saved as PNG. Each PNG becomes a page, kept lossless so text in screenshots stays crisp, and transparent areas stay transparent. Choose the page size and margin, put the images in order, and download. The images never leave your device.',
  steps: ['Add your PNG files, or drop them onto the tool. Sample images are loaded to try.', 'Order them with the arrows; each becomes one page.', 'Choose A4, Letter or “Same as each image”.', 'Click Make PDF.'],
  faq: [
    ['Will text in my screenshots stay sharp?', 'Yes. PNG images are stored losslessly in the PDF, so text and lines are exactly as in the screenshot.'],
    ['Why is my PDF large?', 'Lossless screenshots of photos can be big. Run the PDF through Compress PDF, or convert large photo-like PNGs to JPG first.'],
    ['Is anything uploaded?', 'No. The PDF is made in this tab by WebAssembly that cannot reach the network.'],
  ],
  related: ['jpg-to-pdf', 'compress-pdf', 'png-to-jpg'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Screenshots as evidence', p: ['A PDF of screenshots is a common way to send proof of a conversation, a payment or an error to a bank, landlord or support team. Each PNG goes onto its own page losslessly, so small text stays readable when zoomed. Order the screenshots by time before making the PDF; the file names are not changed or shown on the pages.'] }, { h: "Page size for screenshots", p: ["Phone screenshots are tall and narrow, so on an A4 or Letter page they appear small in the middle. Choose “Same as each image” to make each page the exact size of its screenshot, which keeps text at its real size when the PDF is opened on a computer. For desktop screenshots, A4 or Letter in landscape with a small margin usually reads best. Transparent parts of a PNG show the page colour, normally white."] }
];
