import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'merge-images', crate: 'sit-image', glyph: '⊞', hub: 'image', name: 'Merge images', h1: 'Merge images into one',
  title: 'Merge Images: Side by Side, Stacked or Grid, No Upload',
  description: 'Combine photos into one picture side by side, stacked or in a grid, with gaps, borders and background colour. Reorder freely. Runs in your browser.',
  blurb: 'Photos side by side, stacked or in a grid.', frameHeight: 1100,
  intro: 'Join several pictures into one: two photos side by side for a before-and-after, screenshots stacked into one tall image, or a grid of product shots. Side by side gives every picture the same height, stacked gives them the same width, and a grid gives each one a cell of the same shape, either filled edge to edge or with the whole picture fitted in. Choose the final width, the space between pictures, a border round the edge and the background colour, including transparent. Reorder with the arrows and see the result as you go. The pictures are combined in your browser and never uploaded.',
  steps: ['Add two or more pictures. Four sample pictures are loaded to try.', 'Choose Side by side, Stacked or Grid.', 'Set the width, space, border and background; reorder with the arrows.', 'Choose the format and download the merged picture.'],
  faq: [
    ['How do I put two photos side by side?', 'Add both and choose Side by side. They are scaled to the same height so neither is cropped; the order follows the list.'],
    ['How do I combine screenshots into one long image?', 'Choose Stacked. Every screenshot gets the full width, one below the other. Set Space to 0 for a seamless result.'],
    ['Will my photos be cropped?', 'Only in a grid with “Fill each cell”, which trims edges so every cell is full. Choose “Whole picture in each cell” to keep everything.'],
    ['Are my pictures uploaded?', 'No. They are merged in this tab.'],
  ],
  related: ['video-to-gif', 'photo-collage', 'resize-image', 'images-to-pdf', 'add-text-to-image'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Size and file type', p: ['Choose the width for where the picture will be used: 1080 pixels for social posts, 1600 to 2000 for websites and email, 3000 or 4000 for printing. Each picture is scaled to its place with Lanczos resampling, the method photo editors use, so details stay sharp. JPEG makes the smallest files for photos; PNG keeps text and screenshots crisp and supports a transparent background; WebP is smaller still and suits websites.'] },
  { h: 'Choosing a layout', list: ['Side by side: before-and-after pictures, comparisons and panoramas from separate shots. All pictures get the same height.', 'Stacked: screenshots of a long conversation or web page, steps of a tutorial. All pictures get the same width.', 'Grid: product sets, event highlights, mood boards. Each picture gets an equal cell.'], p: ['The final width is fixed by the width you choose; the height follows from the pictures and the layout, and is shown on the Download button.'] },
  { h: 'Gaps, borders and background', p: ['Space adds the same gap between pictures; Border round the edge adds it around the outside too, framing the result. The background fills the gaps and, in a grid with whole pictures fitted, the empty parts of cells. Choose transparent with PNG or WebP to place the result on any colour later. For seamless results, such as joining screenshots, set Space to 0.'] },
];
