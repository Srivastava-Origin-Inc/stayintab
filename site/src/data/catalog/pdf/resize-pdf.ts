import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'resize-pdf', crate: 'sit-pdfpages', glyph: 'A4', hub: 'pdf', name: 'Resize PDF', h1: 'Resize PDF pages: change the page size',
  title: 'Resize PDF Pages to A4, Letter or Legal, No Upload',
  description: 'Change PDF page size to A4, US Letter, Legal, A3, A5 or a custom size. Content is scaled to fit or kept at actual size, centred. Free, no upload.',
  blurb: 'A4, Letter, Legal or any size.', frameHeight: 950, modules: ['/sandbox/pdfjs-boot.mjs'],
  intro: 'Put every page of a PDF on the paper size you need: US Letter documents for an office that prints on A4, A4 forms for a Canadian or US portal that wants Letter, mixed-size scans made uniform, or a small page enlarged to fill A4. Each page is placed whole on a page of the new size, scaled to fit inside an optional margin or kept at its actual size and centred, so nothing is ever cut off. Orientation can follow each page, or be set to portrait or landscape. Text stays sharp and selectable, and the conversion happens in your browser without uploading anything.',
  steps: ['Open the PDF. A US Letter sample is resized to A4 so you can see the result.', 'Choose the new size, or Custom to type a width and height in millimetres or inches.', 'Choose orientation, whether to scale the content to fit or keep its size, and a margin.', 'Check the before and after sizes under the preview, then download.'],
  faq: [
    ['Will text get blurry?', 'No. The page content is placed on the new page as it is, not as a picture, so text and drawings stay sharp at any size.'],
    ['What is the difference between fit and actual size?', 'Fit scales each page up or down so it fills the new page inside the margin. Actual size keeps the content at the size it was and centres it, adding white space or, if the new page is smaller, keeping it centred and letting the edges go past the page.'],
    ['Letter or A4?', 'Canada and the US use Letter (8.5 × 11 inches); most other countries use A4 (210 × 297 mm). A4 is slightly narrower and taller, so a Letter page shrinks by about 9 percent to fit.'],
    ['Is my PDF uploaded?', 'No. The pages are resized in this tab.'],
  ],
  related: ['crop-pdf', 'compress-pdf', 'merge-pdf', 'grayscale-pdf'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Common page sizes', list: ['US Letter: 8.5 × 11 in (216 × 279 mm), standard in Canada and the US.', 'US Legal: 8.5 × 14 in (216 × 356 mm), for some legal and real-estate forms.', 'A4: 210 × 297 mm, standard in most other countries.', 'A3: 297 × 420 mm, twice A4, for posters and drawings.', 'A5: 148 × 210 mm, half of A4, for booklets and notes.', 'Tabloid: 11 × 17 in, for newsletters and spreadsheets.'], p: ['Custom accepts any width and height from 1 to 200 inches, in millimetres or inches.'] },
  { h: 'How pages are placed', p: ['Each original page is placed whole on a new page, as a single unit, so its text, pictures and drawings keep their exact layout and stay sharp. With Scale content to fit, the page is enlarged or reduced until it touches the margin on two sides and is centred; nothing is cropped or stretched. With Keep content at actual size, the content is not scaled, only centred on the new page. Pages turned with a rotation setting are turned upright. Links and comments move with the content.'] },
  { h: 'Mixed-size documents', p: ['A PDF combined from scans, phone photos and exported documents often has pages of several sizes, which print unevenly and look untidy. Resizing every page to the same size, with orientation set to follow each page, makes all portrait pages the same size and all landscape pages the same size. Use the Pages box to resize only some pages, such as a single oversized appendix.'] },
];
