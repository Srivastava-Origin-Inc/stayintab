import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'svg-to-jpg', crate: 'sit-image', ui: 'svg-to-png', variantOf: 'svg-to-png', preset: { to: 'jpeg', scale: 2 },
  glyph: 'SVG', hub: 'image', name: 'SVG to JPG', h1: 'Convert SVG to JPG',
  title: 'SVG to JPG Converter: High Quality, Any Size, No Upload',
  description: 'Convert SVG to JPG at any size, on a white or coloured background, with quality control. Batch convert and download a ZIP. Nothing is uploaded.',
  blurb: 'JPG from SVG on any background.', frameHeight: 900,
  intro: 'Some websites, forms and older programs accept only JPG pictures. This page converts SVG drawings to JPG at the size you need, drawing each one as a vector at that size so lines and text stay sharp. JPG cannot be transparent, so transparent parts of the SVG are filled with white, or a colour you choose, rather than turning black as they do in some converters. Set the quality to balance file size and detail, convert a batch of files at once, and download them one by one or as a ZIP. Everything happens in your browser, so the files are not uploaded.',
  steps: ['Open or drop SVG files, or paste SVG code. A sample logo is converted to show the result.', 'Choose the size and the background colour.', 'Adjust the quality: 85 to 92 suits most uses.', 'Download each JPG, or all of them as a ZIP.'],
  faq: [
    ['Why is the background white?', 'JPG has no transparency, so something must fill the clear parts of the drawing. White is the usual choice; pick any colour to match where the picture will be used. For a transparent result, choose PNG instead.'],
    ['JPG or PNG for a logo?', 'PNG is usually better for logos and icons: flat colours and sharp edges stay exact, and it keeps transparency. Use JPG only when a form or program requires it.'],
    ['Are my files uploaded?', 'No. They are converted in this tab.'],
  ],
  related: ['svg-to-png', 'png-to-jpg', 'compress-image'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Converting many files', p: ['Open or drop a whole set of icons or illustrations at once. Each SVG is drawn at the size you chose, relative to its own size or at the width you typed, and saved with the same name and a .jpg extension, followed by its pixel size so different versions do not overwrite each other. Download them one by one or all together as a ZIP. Files that are not valid SVG are named in a message, and the rest still convert.'] },
  { h: 'Choosing quality and background', p: ['Quality 90 gives JPG files that look the same as the drawing at a fraction of a PNG’s size for most illustrations. Flat logos with large areas of one colour can show faint blotches around edges at low quality, so keep 85 or more for them. The background fills every transparent area; match it to the page or slide the picture will sit on, so the edges blend in.'], list: ['White suits documents and most websites.', 'Black or a brand colour suits slides and dark pages.', 'Need transparency? Use SVG to PNG instead.'] },
  { h: 'Sizes for common uses', p: ['Choose 2× for pictures shown on screens, which keeps them sharp on phones and high-resolution laptops. For a specific slot, such as a 1200 × 630 social preview, choose Width in pixels and type the width; the height follows the drawing’s shape. For print, multiply the printed width in inches by 300.'] },
];
