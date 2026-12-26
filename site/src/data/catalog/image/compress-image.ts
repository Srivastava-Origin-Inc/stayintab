import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'compress-image',
  crate: 'sit-image',
  glyph: 'KB↓',
  hub: 'image',
  name: 'Compress image',
  h1: 'Compress images',
  title: 'Compress JPG, PNG and WebP Images Free, Without Uploading',
  description: 'Make photos and images smaller in your browser. Set quality, reduce PNG colours, cap the width, compare with the original. No upload, no sign-up.',
  blurb: 'Smaller JPG, PNG and WebP. Compare before and after.',
  frameHeight: 820,
  intro: 'Make images smaller so they upload faster, fit an email or a form’s size limit, and load quickly on a website. Add one picture or many, choose the quality, and see the size before and after for each file, with the saving in percent. Hold a button to flip between the original and the compressed version and judge the difference yourself. JPEG and WebP get smaller by lowering quality; PNG gets smaller by reducing it to a palette of up to 256 colours, which keeps transparency. You can also cap the width, which is often the biggest saving for phone photos. Everything happens in this tab, and the compressed copies leave out location and camera data.',
  steps: [
    'Add images, or drop them onto the tool. A made-up sample photo is loaded so you can try it first.',
    'Choose the format: keep the same, or switch to JPEG or WebP for photos and PNG for graphics.',
    'Move the quality slider. 70 to 80 is usually indistinguishable on screen.',
    'For large photos, pick a maximum width such as 1920 px.',
    'Hold “Hold to see original” to compare, then download each file or all of them as a ZIP.',
  ],
  table: {
    caption: 'Which format to use',
    head: ['Picture', 'Best format'],
    rows: [
      ['Photos', 'JPEG at quality 70–85, or WebP for the web'],
      ['Screenshots, logos, text', 'PNG, with 256 or 128 colours'],
      ['Needs a transparent background', 'PNG, or WebP'],
      ['Website images', 'WebP: about a quarter smaller than JPEG at the same look'],
    ],
  },
  faq: [
    ['Are my images uploaded?', 'No. They are decoded by your browser and compressed by WebAssembly inside the page, which is blocked from making network requests.'],
    ['Why did a file not get smaller?', 'It was probably already well compressed, such as a JPEG saved at low quality. Try a lower quality, a smaller maximum width, or a different format.'],
    ['Does compressing remove location data?', 'Yes. The compressed copy is a new file made from the pixels, so GPS location, camera model, date taken and other EXIF or XMP data in the original are not included. The tool lists what it found.'],
    ['How much smaller will my photos get?', 'Phone photos usually shrink by 60 to 90 percent at quality 75 with a 1920-pixel width, with no visible difference on screen.'],
  ],
  related: ['video-to-gif', 'resize-image', 'convert-image', 'images-to-pdf', 'png-to-webp'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'How the compression works',
    p: [
      'Your browser opens the picture, including formats such as HEIC in Safari or AVIF, and turns it upright using the orientation stored by phones. The pixels are then written again in the format you chose. For JPEG this uses progressive encoding with optimised Huffman tables, which makes files a few percent smaller than a basic encoder at the same quality. Above quality 90, full colour detail is kept; below it, colour is stored at half resolution, as cameras do, which the eye does not notice in photos.',
      'For PNG there are two choices. Lossless keeps every pixel exactly and picks the smallest PNG type that can hold the picture, such as grayscale or no alpha channel. Reducing to 256, 128 or 64 colours builds a palette tuned to the picture with the NeuQuant method; for screenshots, logos and illustrations the result usually looks the same and is often 60 to 80 percent smaller. Transparency is kept.',
      'Lossy WebP is written by your browser’s own WebP encoder, still inside the tab. Where a browser has no WebP encoder, WebP output is lossless.',
    ],
  },
  {
    h: 'Choosing settings',
    list: [
      'Photos for email, chat or a form: JPEG, quality 70 to 80, max width 1920 px.',
      'Photos for a website: WebP at quality 75, max width matching the largest size the page shows, often 1280 or 1600 px.',
      'Screenshots: PNG with 256 colours. If gradients show bands, choose lossless.',
      'A form that rejects files over a limit, such as 200 KB: lower the max width first, then the quality.',
    ],
    p: [],
  },
  {
    h: 'Comparing with the original',
    p: [
      'The preview shows the compressed file exactly as it was saved. Press and hold “Hold to see original” to swap in the original; release to go back. Look at fine texture such as hair, grass and text edges, where compression shows first. If a file comes out no smaller, it was already compressed at a similar or lower quality; the original is the better copy to keep.',
    ],
  },
  {
    h: 'Privacy and metadata',
    p: [
      'Photos from phones usually carry the exact location where they were taken, the phone model and the date. Uploading them to a compression website hands all of that over, along with the picture. Here, the picture is processed by WebAssembly in a sandboxed frame that cannot make network requests, and the compressed copy is written from the pixels alone, so it contains none of that metadata. The tool tells you what the original carried.',
    ],
  },
];
