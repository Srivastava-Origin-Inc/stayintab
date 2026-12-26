import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'convert-image',
  crate: 'sit-image',
  glyph: '⇄',
  hub: 'image',
  name: 'Convert image',
  h1: 'Convert images to JPG, PNG, WebP or ICO',
  title: 'Image Converter: PNG to JPG, WebP to JPG, HEIC, ICO, No Upload',
  description: 'Convert images between JPG, PNG and WebP, or make a favicon ICO. Works with HEIC in Safari, AVIF, GIF and BMP. Batch convert, ZIP download, no upload.',
  blurb: 'PNG, JPG, WebP, ICO. Batch convert, no upload.',
  frameHeight: 620,
  intro: 'Change images from one format to another: WebP to JPG for apps that do not accept WebP, PNG to JPG to make screenshots smaller, JPG to PNG for editing, anything to WebP for a website, or a PNG logo to an ICO favicon with several sizes inside. It reads anything your browser can show, including AVIF, GIF and BMP, and iPhone HEIC photos in Safari. Convert many files at once and download them one by one or together as a ZIP. Transparent areas become the background colour you choose when converting to JPG, which has no transparency. Files stay in your browser.',
  steps: [
    'Choose the format to convert to: JPG, PNG, WebP or ICO.',
    'Add images, or drop them onto the tool. A made-up sample logo is loaded so you can try it first.',
    'For JPG, set the quality and the colour that replaces transparency. For ICO, tick the sizes to include.',
    'Download each file, or all of them as a ZIP.',
  ],
  table: {
    caption: 'Formats at a glance',
    head: ['Format', 'Good for'],
    rows: [
      ['JPG / JPEG', 'Photos everywhere; no transparency'],
      ['PNG', 'Screenshots, logos, editing; lossless, transparency'],
      ['WebP', 'Websites; smaller than JPG and PNG, transparency'],
      ['ICO', 'Website favicons and Windows icons; holds several sizes'],
    ],
  },
  faq: [
    ['Are my images uploaded?', 'No. Conversion happens in this tab: the browser decodes the picture and WebAssembly writes the new file, with no network access.'],
    ['Can it convert HEIC photos from an iPhone?', 'In Safari on Mac, iPhone and iPad, yes, because Safari can open HEIC. Chrome and Firefox cannot, so on those, set the iPhone camera to Most Compatible or share the photo as JPEG.'],
    ['Which sizes should a favicon ICO have?', '16, 32 and 48 pixels cover browser tabs and Windows; 256 adds a sharp version for high-resolution screens. Those four are ticked by default.'],
    ['Does converting keep the photo’s location?', 'No. The new file is written from the pixels, so location, camera and other metadata are not carried over.'],
  ],
  related: ['mp4-to-gif', 'compress-image', 'resize-image', 'images-to-pdf', 'avif-to-jpg', 'svg-to-jpg', 'svg-to-png'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'What it can open',
    p: [
      'The tool opens pictures with your browser’s own decoder, so it reads every format the browser can display: JPEG, PNG, WebP, GIF, BMP, ICO, SVG and AVIF in current Chrome, Edge, Firefox and Safari, and HEIC and HEIF in Safari. An animated GIF or WebP gives its first frame. Phone photos are turned upright using their orientation tag before converting.',
    ],
  },
  {
    h: 'What each output gives you',
    list: [
      'JPG: photos at the quality you set. JPG has no transparency, so transparent areas are filled with the background colour you pick, white by default.',
      'PNG: an exact, lossless copy in the smallest PNG colour type that holds it. Transparency is kept.',
      'WebP: lossy at the quality you set, using your browser’s WebP encoder, or lossless when ticked. Transparency is kept either way.',
      'ICO: a favicon or Windows icon containing a PNG at each size you tick. Pictures that are not square are centred on a transparent square first, so nothing is stretched.',
    ],
    p: [],
  },
  {
    h: 'Converting many files',
    p: [
      'Add as many pictures as you like; each is converted in turn and gets its own Download button. With two or more, “Download all as ZIP” saves them in one file. Names keep the original name with the new extension, and duplicates get a number added. Changing the format or quality converts them all again.',
    ],
  },
  {
    h: 'Privacy',
    p: [
      'Online converters upload your pictures to their servers. This one does the work in a sandboxed frame in your tab that is blocked from the network. The converted files are written from the pixels, so they do not carry the original’s location, camera or date details.',
    ],
  },
];
