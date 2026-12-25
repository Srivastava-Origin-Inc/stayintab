import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'jpg-to-pdf', crate: 'sit-pdf', ui: 'images-to-pdf', variantOf: 'images-to-pdf', preset: { sample: 'jpeg' },
  glyph: 'JPG', hub: 'pdf', name: 'JPG to PDF', h1: 'Convert JPG to PDF',
  title: 'JPG to PDF: Combine JPG Photos into One PDF, No Upload',
  description: 'Turn JPG photos into a PDF, one photo per page, on A4, Letter or photo-size pages. Photos keep full quality and stay on your device.',
  blurb: 'Photos to one PDF, full quality.', frameHeight: 600,
  intro: 'Combine JPG or JPEG photos into one PDF: receipts for an expense claim, pages of a signed form photographed with a phone, or ID photos a landlord asked for. Put the photos in order, choose A4, Letter or the photo’s own size, and save. JPG data is copied into the PDF without re-compressing, so the PDF looks exactly like your photos, and sideways phone photos are turned upright. Nothing is uploaded.',
  steps: ['Add your JPG photos, or drop them onto the tool. Sample photos are loaded to try.', 'Put them in order with the arrows.', 'Choose the page size, orientation and margin.', 'Click Make PDF.'],
  faq: [
    ['Does converting JPG to PDF lower the quality?', 'No. The JPG data goes into the PDF unchanged, so there is no second compression. The PDF is about as large as the photos together; use Compress PDF afterwards if it must be smaller.'],
    ['Can I put several JPGs in one PDF?', 'Yes, one per page, in the order you set. There is no limit on the number of photos beyond your device’s memory.'],
    ['Are my photos uploaded?', 'No. The PDF is built by WebAssembly in this tab, which is blocked from the network.'],
  ],
  related: ['compress-pdf', 'merge-pdf', 'compress-image', 'png-to-pdf'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Why your photos keep their quality', p: ['Most converters decode each JPG and save it again inside the PDF, which compresses it a second time. This tool copies the original JPG data into the PDF and only tells the PDF how to place it, so not a single pixel changes. Phone photos carry an orientation tag; the tool reads it and rotates the picture on the page, so sideways photos come out upright. If the PDF is too big for an email, run it through Compress PDF, which shrinks photos in a controlled way.'] }, { h: "Page size and margins", p: ["A4 and US Letter pages scale each photo to fit inside the margins without cropping or stretching, which suits forms and documents someone will print. “Same as each image” makes every page exactly the size of its photo, with no white border, which suits photo albums and portfolios viewed on screen. “Match each image” orientation turns pages landscape for wide photos and portrait for tall ones, so nothing is shrunk to fit sideways."] }
];
