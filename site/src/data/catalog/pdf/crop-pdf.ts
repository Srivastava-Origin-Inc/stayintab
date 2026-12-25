import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'crop-pdf', crate: 'sit-pdfpages', glyph: 'CROP', hub: 'pdf', name: 'Crop PDF', h1: 'Crop PDF pages',
  title: 'Crop PDF: Trim Margins or Cut Pages to Size, No Upload',
  description: 'Crop PDF pages by dragging a box, typing margins in mm, or trimming white margins automatically. All pages, odd, even or a range. No upload needed.',
  blurb: 'Trim margins, or keep just part of the page.', frameHeight: 1300, modules: ['/sandbox/pdfjs-boot.mjs'],
  intro: 'Cut away what you do not need from PDF pages: wide white margins on a scanned book or slides, printer marks, a header strip, or everything except the receipt in the corner of a scan. Drag the box on the page, type how many millimetres to remove from each edge, or let the tool trim the white margins of every page by itself. Apply the crop to all pages, this page, odd or even pages, or a range such as 2-5. Text stays sharp and selectable because nothing is redrawn: the PDF simply shows less of each page. Everything happens in your browser.',
  steps: ['Open the PDF. A sample with its white margins already trimmed is loaded.', 'Drag the corners of the box, type margins in millimetres, or press Trim white margins.', 'Choose which pages to crop: all, this page only, odd, even or a list.', 'Press Crop and download, then check the result shown under the button.'],
  faq: [
    ['Is the cropped part deleted?', 'No. Cropping changes which part of each page is shown and printed; what is outside the box stays in the file, and some editors can show it again. To remove information for good, use Redact PDF.'],
    ['What does “make the cropped area the page size” do?', 'It sets the page’s size as well as its visible area, so printers, editors and older apps all treat the cropped page as the whole page. Leave it ticked unless you want to undo the crop later in another app.'],
    ['Why do my pages have different margins after Trim white margins?', 'Trimming looks at each page separately, so a page with less content is cut closer. To give every page the same crop, drag the box or type margins instead.'],
    ['Is my PDF uploaded?', 'No. The pages are drawn and cropped in this tab.'],
  ],
  related: ['resize-pdf', 'rotate-pdf', 'organize-pdf', 'grayscale-pdf'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Three ways to choose what to keep', list: ['Drag: move the box, or drag a corner to resize it. Arrow keys move the box; Shift with arrow keys resizes it.', 'Type margins: enter how many millimetres to remove from the top, right, bottom and left edges. Useful when every page should lose exactly the same amount.', 'Trim white margins: the tool finds the printed area of each page and keeps it with a small border. Each page is trimmed separately when you save.'], p: ['The page arrows let you check how the box sits on other pages before cropping.'] },
  { h: 'Cropping versus redacting', p: ['A PDF page has a visible area, and cropping changes only that: the rest of the page is still stored in the file, hidden. That is what makes cropping lossless and reversible in other PDF editors. It also means cropping is not a way to hide private information; anyone with an editor can reveal the hidden part. To remove account numbers, names or other details for good, use Redact PDF, which replaces the page with a version that no longer contains them.'] },
  { h: 'Common uses', p: ['People crop PDFs most often for these jobs:'], list: ['Scanned books and receipts: trim the dark scanner edge and the blank margins.', 'Slides exported to PDF: remove wide borders so the slide fills a phone screen.', 'Labels and tickets: keep just the label from an A4 or Letter page before printing on a label printer.', 'Odd and even pages: crop the binding margin on left and right pages differently by cropping odd pages, then even pages.'] },
];
