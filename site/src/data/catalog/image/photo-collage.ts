import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'photo-collage', crate: 'sit-image', ui: 'merge-images', variantOf: 'merge-images', preset: { layout: 'grid', cols: 2 },
  glyph: '⊞', hub: 'image', name: 'Photo collage maker', h1: 'Photo collage maker',
  title: 'Photo Collage Maker: Grid Collage in Seconds, No Upload',
  description: 'Make a photo collage: a neat grid of square, 4:3 or 16:9 cells with gaps and a border, any number of photos, sized for posts or print. No upload.',
  blurb: 'A neat grid collage from your photos.', frameHeight: 1100,
  intro: 'Make a tidy photo collage from a trip, an event or a set of products in a few seconds. Choose how many columns, the shape of each cell, square, 4:3, 3:4 or 16:9, and whether each photo fills its cell or is fitted whole. Add space between the photos and a border, pick the background colour, and set the width: 1080 pixels for a social post, 3000 or more for printing. Reorder photos with the arrows and watch the preview update. Up to 60 photos fit in one collage. Everything is put together in your browser, and your photos are never uploaded.',
  steps: ['Add your photos. Four sample pictures are loaded in a grid to try.', 'Choose the number of columns and the cell shape.', 'Set space, border, background and width; reorder with the arrows.', 'Download the collage as JPEG, PNG or WebP.'],
  faq: [
    ['How many photos can a collage have?', 'Up to 60. With many photos, use more columns and a larger width so each one stays clear.'],
    ['What size for Instagram or printing?', 'Choose 1080 px wide for a social post. For print, about 300 pixels per inch of the printed width: 3000 px for a 10-inch print.'],
    ['Some photos are cut off at the edges.', '“Fill each cell” trims edges so every cell is full. Choose “Whole picture in each cell”, or a cell shape closer to your photos.'],
    ['Are my photos uploaded?', 'No. The collage is made in this tab.'],
  ],
  related: ['instagram-story-size', 'merge-images', 'add-text-to-image', 'compress-image'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Sizes for sharing and printing', p: ['A collage for Instagram or Facebook looks best at 1080 pixels wide with square or 4:5 cells. For a printed poster or photo book page, choose 3000 or 4000 pixels: at 300 pixels per inch, 3000 pixels prints about 25 cm (10 inches) wide. Larger widths take a little longer to build and make larger files, which Compress image can reduce for email.'] },
  { h: 'Cells, columns and cropping', p: ['Every photo gets a cell of the same shape. With Fill each cell, photos are trimmed equally from both sides to fill their cells, which gives the neatest grid; with Whole picture in each cell, nothing is trimmed and the background shows around photos of other shapes. Square cells suit most mixed sets; 4:3 suits landscape photos from cameras and phones, and 3:4 suits portraits.'], list: ['4 photos: 2 columns.', '6 or 9 photos: 3 columns.', '12 or more: 4 columns or more, and a larger width.'] },
  { h: 'Order and finishing', p: ['Photos fill the grid row by row in the order of the list; use the arrows to move a photo earlier or later, and × to remove it. Add text with Add text to image afterwards for a title, or compress the result with Compress image to send it by email. The collage is saved as one picture in JPEG, PNG or WebP.'] },
];
