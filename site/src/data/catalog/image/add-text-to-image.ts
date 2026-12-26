import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'add-text-to-image', crate: 'sit-image', glyph: 'Aa', hub: 'image', name: 'Add text to image', h1: 'Add text to a photo',
  title: 'Add Text to Photo: Captions and Watermarks, No Upload',
  description: 'Put a caption, title or credit on a photo in any colour, size and angle, with an outline that reads on any background. Batch photos. No upload.',
  blurb: 'Captions, titles and credits on photos.', frameHeight: 1100,
  intro: 'Put words on a picture: a title on a photo, a caption for a post, a date, a price on a product shot, or your name or website as a credit. Type the text, choose the font, size, colour and angle, and add an outline, a soft shadow or a box behind it so it stays readable on busy or bright photos. Place it in any corner or the centre with one click, or drag it on the preview to exactly the right spot. Open many photos at once and they all get the same text, sized to each picture’s width, so a batch of different sizes looks consistent. Your photos are edited in your browser and never uploaded.',
  steps: ['Open one or more photos. A sample photo with a title is loaded to try.', 'Type the text; choose the font, colour and outline.', 'Set the size and angle, then click a position or drag the text on the preview.', 'Download each photo, or all of them as a ZIP.'],
  faq: [
    ['Which fonts can I use?', 'The fonts installed on your device: sans serif, serif, a bold headline font, typewriter and script styles. Exact fonts vary a little between Windows, Mac, iPhone and Android.'],
    ['How do I make text readable on a busy photo?', 'Keep the dark outline, or choose Box behind the text, which puts a semi-transparent panel behind it. White text with a dark outline reads on almost any photo.'],
    ['Can I add a logo instead?', 'Yes: switch to Logo or picture and choose a PNG, ideally with a transparent background. To repeat it across the picture, use Repeat across the picture.'],
    ['Are my photos uploaded?', 'No. The text is added in this tab.'],
  ],
  related: ['youtube-thumbnail-size', 'linkedin-banner-size', 'watermark-image', 'resize-image', 'compress-image', 'merge-images', 'photo-collage'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Making text readable', p: ['Text on photos is hard to read when the photo behind it is busy or has light and dark areas. A thin dark outline around white letters keeps them readable almost anywhere, which is why it is the default. A soft shadow is subtler and suits calm backgrounds. A box behind the text, a semi-transparent panel, is the clearest choice for long captions and for photos of mixed brightness.'], list: ['Keep titles short: three to six words read at a glance.', 'Size is a share of the picture’s width: 6 to 8 % suits titles, 3 to 4 % suits credits.', 'Leave space from the edge so platforms that crop the corners do not cut the text.'] },
  { h: 'Placing and batching', p: ['Click one of the nine positions to place the text at a corner, an edge or the centre, with the distance from the edge you choose; or drag the text on the preview, or tap where it should go. The same placement is used for every photo you open, relative to each picture’s size, so a set of photos gets matching captions. Each is saved as its own file, and all of them can be downloaded as a ZIP.'] },
];
