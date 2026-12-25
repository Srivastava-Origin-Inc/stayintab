import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'extract-images-from-pdf', crate: 'sit-pdf', glyph: 'IMG', hub: 'pdf', name: 'Extract images from PDF', h1: 'Extract images from a PDF',
  title: 'Extract Images from PDF at Original Quality, No Upload',
  description: 'Save all the photos and pictures inside a PDF as separate JPG and PNG files, at their original quality, one by one or as a ZIP. Nothing is uploaded.',
  blurb: 'Save the photos inside a PDF.', frameHeight: 860,
  intro: 'Get the photos back out of a PDF: product shots from a catalogue, pictures in a report, images in a brochure, or the scans inside a document. Instead of taking screenshots, which lose quality, this tool saves each picture as its own file exactly as it is stored in the PDF. Photos stored as JPEG are copied byte for byte, with no recompression; other pictures are saved as lossless PNG, with transparency kept. Small icons and lines are skipped unless you ask for everything. You can download each picture or all of them as one ZIP, and the PDF is never uploaded.',
  steps: ['Open the PDF. A sample with two photos is loaded to try.', 'Look through the pictures found, with their page, size and file size.', 'Choose whether to skip small pictures such as logos and icons.', 'Download the ones you want, or all of them as a ZIP.'],
  faq: [
    ['Why are some pictures missing?', 'Charts, diagrams and logos are often drawn as lines and shapes rather than stored as pictures, so there is nothing to extract. To save a whole page as an image, use PDF to JPG.'],
    ['Is the quality the same as in the PDF?', 'Yes. JPEG pictures are saved exactly as stored. Others are decoded and saved as PNG, which loses nothing. The size you get is the size stored in the PDF, which may be smaller than the original photo if the PDF was compressed.'],
    ['Is my PDF uploaded?', 'No. The pictures are extracted in this tab.'],
  ],
  related: ['pdf-to-jpg', 'compress-pdf', 'pdf-to-text', 'pdf-to-png'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'What counts as a picture', p: ['A PDF page can contain photos and scans (pictures), and also text and drawings made of lines and shapes. Only the pictures are extracted. Logos are sometimes pictures and sometimes drawings. A scanned document is one large picture per page, so extracting gives you each page as an image at its scanned resolution, often sharper than converting the page.'] },
  { h: 'Formats you get', p: ['Each picture keeps the format it has inside the PDF where possible:'], list: ['JPEG pictures are saved as .jpg exactly as stored, byte for byte.', 'JPEG 2000 pictures are saved as .jp2; open them with an image app that supports the format.', 'Everything else is decoded and saved as .png, with transparency kept.', 'Fax-style black-and-white scans (CCITT, JBIG2) are counted but not exported.'] },
  { h: 'Rights and reuse', p: ['Pictures in a PDF usually belong to whoever made the document or licensed them. Extracting your own documents’ photos, or images you have permission to use, is fine; check before reusing pictures from brochures, catalogues and reports in your own work.'] },
];
