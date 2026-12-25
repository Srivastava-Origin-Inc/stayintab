import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'images-to-pdf',
  crate: 'sit-pdf',
  glyph: 'IMG',
  hub: 'pdf',
  name: 'Images to PDF',
  h1: 'Convert images to PDF',
  title: 'JPG to PDF: Convert Images and Photos to PDF, No Upload',
  description: 'Turn JPG, PNG, WebP and other images into one PDF, one image per page. A4, Letter or image size, with margins. Runs in your browser, no upload.',
  blurb: 'JPG, PNG and photos to one PDF, page by page.',
  frameHeight: 600,
  intro: 'Turn photos and scans into a single PDF, one image per page. It takes JPG, PNG, WebP, GIF and other formats your browser can open, in the order you set. Choose A4 or US Letter pages with a margin, or make each page exactly the size of its image. Phone photos are turned upright using the orientation stored in the photo, and JPEG images are placed in the PDF as they are, without re-compressing, so the quality you see is the quality you get. Use it for receipts for an expense claim, signed pages photographed with a phone, or ID documents a landlord or employer asked for, without sending those images to a stranger’s server.',
  steps: [
    'Click Add images, or drop them onto the tool. Two sample images are loaded so you can try it first.',
    'Put them in order with the arrows. Each image becomes one page.',
    'Choose the page size, orientation and margin.',
    'Click Make PDF. The file is saved straight to your device.',
  ],
  faq: [
    ['Are my photos uploaded?', 'No. The PDF is put together by WebAssembly in this tab, which is blocked from the network.'],
    ['Why is my PDF large?', 'JPEG photos are kept at full quality, so the PDF is about the size of the photos together. To make it smaller, resize the photos first, or export smaller copies from your phone.'],
    ['Can it open iPhone HEIC photos?', 'Only if your browser can, which today mostly means Safari. Otherwise set the iPhone camera to Most Compatible, or share the photos as JPEG.'],
    ['Will a sideways photo come out sideways?', 'No. The orientation tag that phones store in photos is applied, so pages come out the way the photo looks in your gallery.'],
  ],
  related: ['merge-pdf', 'compress-image', 'resize-image', 'merge-images', 'png-to-pdf'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'Page size options',
    list: [
      'A4 or US Letter: each image is scaled to fit inside the page margins and centred, never stretched or cropped. Use this for documents someone will print.',
      'Orientation “match each image” turns the page landscape for wide images and portrait for tall ones. Choose Portrait or Landscape to force every page the same way.',
      'Same as each image: every page is exactly the size of its image, with no margin, at 96 pixels per inch. Use this for photos or screenshots that will only be viewed on screen.',
    ],
    p: [],
  },
  {
    h: 'Image quality and file size',
    p: [
      'JPEG photos are placed in the PDF unchanged. Their compressed data is copied as it is, so there is no loss of quality and no waiting for re-compression. The PDF is therefore about as large as the photos together: twelve 3 MB phone photos make a PDF of about 36 MB. If a form only accepts small files, resize the photos first, or choose a smaller size when exporting from your phone.',
      'PNG images are kept lossless, including transparency. Other formats your browser can open, such as WebP, GIF, BMP and AVIF, are converted to PNG inside the tab first; an animated GIF contributes its first frame.',
    ],
  },
  {
    h: 'Upright photos',
    p: [
      'Phones often save photos sideways and store a note saying which way is up. Many converters ignore that note and produce sideways pages. This tool reads it and rotates or mirrors the image on the page, so pages look as they do in your gallery.',
    ],
  },
  {
    h: 'Privacy',
    p: [
      'Images turned into PDFs are often personal: a passport and driving licence for a rental application, receipts for an expense claim, signed pages photographed at home. They are combined by WebAssembly in this tab, which is blocked from making network requests, and the PDF is saved straight to your device. Nothing is uploaded or kept.',
    ],
  },
];
