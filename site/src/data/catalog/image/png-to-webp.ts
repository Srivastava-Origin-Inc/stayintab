import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'png-to-webp', crate: 'sit-image', ui: 'convert-image', variantOf: 'convert-image', preset: { to: 'webp', from: 'png' },
  glyph: 'P▸W', hub: 'image', name: 'PNG to WebP', h1: 'Convert PNG to WebP',
  title: 'PNG to WebP Converter: Smaller Images for Websites, No Upload',
  description: 'Convert PNG and JPG images to WebP for faster websites, keeping transparency. Lossy or lossless, batch convert, download as ZIP. No upload.',
  blurb: 'Smaller website images, transparency kept.', frameHeight: 620,
  intro: 'WebP images are much smaller than PNG and JPG at the same look, which makes web pages load faster and helps Core Web Vitals scores. Convert PNG (or JPG) images to WebP for a website, an online shop or a blog, keeping transparent backgrounds. Choose lossy WebP with a quality setting for photos, or lossless for logos and graphics that must stay exact. The conversion happens in your browser.',
  steps: ['Add PNG or JPG files, or drop them onto the tool. A sample PNG is loaded to try.', 'Leave Lossless off and set the quality for photos; tick Lossless for logos and icons.', 'Download each WebP, or all as a ZIP.'],
  faq: [
    ['How much smaller is WebP?', 'Lossy WebP is typically 25 to 35 percent smaller than JPG at similar quality, and lossless WebP is usually smaller than PNG.'],
    ['Does WebP keep transparency?', 'Yes, in both lossy and lossless modes.'],
    ['Which browsers show WebP?', 'All current browsers. Some older desktop apps and upload forms still do not accept it; keep a JPG or PNG for those.'],
  ],
  related: ['compress-image', 'resize-image', 'webp-to-png'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Using WebP on a website', p: ['Serve WebP to browsers with a plain img tag: every current browser supports it. Keep image dimensions close to the size the page displays them at, since a 3000-pixel image shown at 600 pixels wastes most of its bytes; the Resize tool helps. Lossy WebP is written by your browser’s encoder; browsers without one, such as some versions of Safari, produce lossless WebP instead.'] }, { h: "Lossy or lossless?", p: ["Use lossy WebP for photos, illustrations with gradients and large hero images: quality 75 to 85 is visually identical and far smaller. Use lossless for logos, icons, screenshots and anything with sharp edges or flat colours, where lossy compression can blur edges and lossless WebP is still smaller than PNG. Transparent backgrounds are kept in both modes, so product cut-outs work either way."] }
];
