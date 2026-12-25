import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'svg-to-png', crate: 'sit-image', glyph: 'SVG', hub: 'image', name: 'SVG to PNG', h1: 'Convert SVG to PNG',
  title: 'SVG to PNG Converter: Any Size, Transparent, No Upload',
  description: 'Convert SVG files to sharp PNG, JPG or WebP at 1× to 4× or any pixel width, with a transparent or coloured background. Batch, runs in your browser.',
  blurb: 'Sharp PNG from SVG at any size.', frameHeight: 900,
  intro: 'Turn SVG logos, icons and illustrations into PNG pictures for documents, slides, social media, email signatures and apps that do not accept SVG. Each file is drawn as a vector at exactly the size you choose, 1× to 4× its own size or any width in pixels, so edges stay crisp instead of being stretched from a small image. Keep the background transparent, or put the drawing on white, black or any colour; JPG and WebP are offered too. Convert many files at once and download them together as a ZIP. Scripts inside SVG files never run here, and your files are converted in the browser, not uploaded.',
  steps: ['Open or drop SVG files, or paste SVG code. A made-up sample logo is converted so you can see the result.', 'Choose the size: 2× suits most screens, or type an exact width in pixels.', 'Choose PNG for transparency, or JPG or WebP, and the background.', 'Download each picture, or all of them as a ZIP.'],
  faq: [
    ['Why does my PNG look different from the SVG?', 'Text in an SVG uses fonts installed on this device; if the SVG names a web font that is not installed, another font is used. Pictures and styles linked from other files or websites cannot load here, as in most apps. Embed fonts as paths and pictures as data inside the SVG to keep them.'],
    ['What size should I choose?', '2× is a good default for screens, since phones and modern laptops show two or three pixels per point. For print, choose a width in pixels: about 300 pixels per inch of the printed size.'],
    ['Is it safe to open SVG files from others?', 'Yes, here. SVG can contain scripts, but the drawing is made as a picture, which never runs them, inside a frame that has no network access.'],
    ['Are my files uploaded?', 'No. They are converted in this tab.'],
  ],
  related: ['png-to-ico', 'convert-image', 'compress-image', 'svg-to-jpg'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Vector to pixels, at the right size', p: ['An SVG is a set of drawing instructions, so it has no fixed resolution. Converting it to PNG fixes a size in pixels. This tool draws the SVG again at the chosen size rather than drawing it small and stretching the result, which is why a 64-pixel icon exported at 4× is as crisp as one designed at 256 pixels. The size of the SVG is read from its width and height, or from its viewBox when those are missing; units such as points, millimetres and inches are converted at 96 pixels per inch, as browsers do.'], list: ['App icons and favicons: export the exact sizes needed, such as 180 or 512 pixels, then use PNG to ICO for a favicon.', 'Slides and documents: 2× or 3× keeps logos sharp when zoomed or projected.', 'Print: about 300 pixels per inch of the printed width.'] },
  { h: 'Transparency and backgrounds', p: ['PNG keeps the transparent parts of the drawing, which is what you want for logos placed on coloured backgrounds. Choose a background colour when the picture will be used where transparency shows as black or grey, such as some email programs and older office software. WebP also keeps transparency and makes smaller files for websites. JPEG cannot store transparency, so it always gets a solid background.'] },
  { h: 'What can differ from the SVG', p: ['Most SVG files from design tools convert exactly. Differences come from things outside the file: fonts are taken from this device, so name common fonts or convert text to outlines in your design tool; pictures and stylesheets linked from other files or websites cannot load inside this private frame; animation and interactivity are not part of a still picture, so the first frame is drawn. The tool warns when a file uses fonts or linked files that may not appear as expected.'] },
];
