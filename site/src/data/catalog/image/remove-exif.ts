import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'remove-exif', crate: 'sit-image', glyph: 'GPS✕', hub: 'image', name: 'Remove photo location', h1: 'Remove location and EXIF data from photos',
  title: 'Remove EXIF and GPS Location from Photos, No Quality Loss',
  description: 'See the location, phone and date hidden in your photos, then remove them without re-compressing. JPEG, PNG and WebP, batch, no upload.',
  blurb: 'Strip GPS, camera and dates, picture untouched.', frameHeight: 620,
  intro: 'Phone photos record where they were taken, often to within a few metres, plus the phone model, the date and time, and sometimes a small preview copy. Share a photo of something you are selling, your new home or your child, and that location can travel with it. This tool shows exactly what each photo reveals, including the coordinates, then saves a clean copy with all of it removed. The picture data is copied byte for byte, so there is no loss of quality and no change in size beyond the removed data. Orientation and colour profile are kept so the photo still looks right. Nothing is uploaded.',
  steps: [
    'Add photos, or drop them onto the tool. A made-up sample photo with a location is loaded to try.',
    'Read what each photo reveals: location, camera, date.',
    'Download each clean copy, or all of them as a ZIP.',
  ],
  faq: [
    ['Do social networks remove location data anyway?', 'Many large ones strip it from the copy they show, but email, messaging apps sending files, cloud links, marketplaces and forums often pass the original file on unchanged. Removing it yourself is the only way to be sure.'],
    ['Does this reduce photo quality?', 'No. The compressed picture data is copied exactly; only the metadata blocks around it are left out.'],
    ['Are my photos uploaded?', 'No. They are read and cleaned in this tab, in a frame blocked from the network.'],
    ['Which formats work?', 'JPEG, PNG and WebP. For HEIC, AVIF or others, use Convert image: the converted copy contains no metadata.'],
  ],
  related: ['pdf-metadata', 'remove-pdf-metadata', 'compress-image', 'resize-image', 'convert-image', 'blur-image'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'What a photo can reveal',
    list: [
      'Location: GPS latitude and longitude, often accurate to a few metres, sometimes with altitude and direction.',
      'Device: phone or camera make and model, lens, and sometimes a serial number.',
      'Time: when the photo was taken and last edited, to the second.',
      'Software and comments: editing apps, captions, author names, copyright text (EXIF, XMP and IPTC).',
      'Previews: small copies of the photo that can survive cropping, so the cropped-out part is still in the file.',
    ],
    p: [],
  },
  {
    h: 'What is kept, and why',
    p: [
      'The orientation flag is kept, rewritten on its own, so photos from phones still appear upright; without it many apps would show them sideways. The colour profile is kept so colours do not shift. Everything else around the picture is removed, and the picture data itself is copied exactly. The tool checks the clean copy and shows what, if anything, is left: normally nothing identifying.',
    ],
  },
  {
    h: 'When to clean a photo',
    p: ['Before posting items for sale, listing a rental, sharing photos of children, sending pictures to someone you met online, or attaching photos to a public bug report or forum post. Photos sent as files by email or messaging apps usually keep all of their metadata.'],
  },
];
