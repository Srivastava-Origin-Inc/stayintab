import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'barcode-generator', crate: 'sit-barcode', glyph: '|||', hub: 'everyday', name: 'Barcode generator', h1: 'Barcode generator',
  title: 'Barcode Generator: EAN-13, UPC-A, Code 128, Code 39, PNG or SVG',
  description: 'Make barcodes for products, labels and inventory: EAN-13, UPC-A, EAN-8, Code 128 and Code 39, with check digits worked out. Download PNG or SVG.',
  blurb: 'EAN, UPC, Code 128, Code 39 as PNG or SVG.', frameHeight: 760,
  intro: 'Create barcodes for product packaging, shelf labels, shipping and inventory. EAN-13 and UPC-A are the codes on retail products; type the number without its last digit and the check digit is calculated for you, or type all of it and it is verified. EAN-8 fits small packs. Code 128 encodes letters, digits and symbols for shipping labels and asset tags, and uses the most compact form automatically for long numbers. Code 39 suits older scanners and ID badges. Download a crisp SVG for print layouts or a PNG at the size you need.',
  steps: ['Choose the type: EAN-13 or UPC-A for retail products, Code 128 for labels.', 'Type the number or text. Check digits are added for you.', 'Choose bar height and whether to show the numbers.', 'Download PNG or SVG, and test it with a phone scanner before printing many.'],
  faq: [
    ['Where do I get a product barcode number?', 'Retail EAN and UPC numbers must be licensed from GS1, the global standards body, through your country’s GS1 office. Made-up numbers may clash with real products and are rejected by many retailers.'],
    ['Which type should I use?', 'Retail products: EAN-13 (or UPC-A in the US and Canada). Shipping, warehouses and asset tags: Code 128. Some older systems and badges: Code 39.'],
    ['SVG or PNG?', 'SVG for print and design tools, since it stays sharp at any size. PNG for documents, spreadsheets and label software; choose the large size for print.'],
  ],
  related: ['qr-code-generator', 'qr-scanner', 'convert-image'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Check digits explained', p: ['The last digit of an EAN or UPC code is a check digit computed from the others, so a scanner can detect a misread. Type 12 digits for EAN-13, 11 for UPC-A or 7 for EAN-8 and the tool adds it; type the full number and it is verified, with the correct digit shown if yours is wrong. Code 128 has an internal checksum that scanners verify automatically and is not printed.'] },
  { h: 'Printing barcodes that scan', p: ['Print in black on white or a light colour; red, yellow and orange bars are invisible to many laser scanners. Keep the blank quiet zone to the left and right: the generated images include it, so do not crop it away. An EAN-13 at its nominal size is about 37 mm wide; it can be scaled from 80% to 200%. Always test-scan a printed sample before a full run.'], list: ['SVG: exact bar widths at any size; best for packaging artwork.', 'PNG: choose the large size for print, about 600 dpi at nominal width.', 'Height: shorter bars still scan; very short ones need a careful scanner.'] },
  { h: 'Which code for which job', p: ['EAN-13 and UPC-A identify retail products and need a GS1 licensed number to be accepted by shops. EAN-8 is for packs too small for EAN-13. Code 128 is the general-purpose code for shipping labels, warehouse locations, serial numbers and asset tags, and fits more text in less width. Code 39 is older and wider but supported by almost every scanner, and is common on ID badges and in manufacturing.'] },
];
