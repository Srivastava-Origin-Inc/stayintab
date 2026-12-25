import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'png-to-jpg', crate: 'sit-image', ui: 'convert-image', variantOf: 'convert-image', preset: { to: 'jpeg', from: 'png' },
  glyph: 'P▸J', hub: 'image', name: 'PNG to JPG', h1: 'Convert PNG to JPG',
  title: 'PNG to JPG Converter: Smaller Files, Free, No Upload',
  description: 'Convert PNG images and screenshots to JPG to make them much smaller for email and uploads. Set quality and background colour. Runs in your browser.',
  blurb: 'Make PNGs smaller as JPG.', frameHeight: 620,
  intro: 'PNG files, especially screenshots of photos and pictures exported from design apps, can be several megabytes. Converting them to JPG usually makes them five to ten times smaller, which helps when an email bounces or a form limits file size. Choose the quality and the colour that replaces transparent areas, convert one file or a whole batch, and download. Your images stay on your device.',
  steps: ['Add PNG files, or drop them onto the tool. A sample PNG is loaded to try.', 'Pick the JPG quality and the background colour for transparency.', 'Download each JPG, or all as a ZIP.'],
  faq: [
    ['Will PNG to JPG lose quality?', 'A little, as JPG is lossy, but at quality 85 to 92 photos look the same. Text and sharp lines can show faint halos; keep those as PNG or use a high quality.'],
    ['What happens to a transparent background?', 'It becomes the background colour you pick, white by default, because JPG has no transparency.'],
    ['Is anything uploaded?', 'No. Conversion runs in this tab, in a frame blocked from the network.'],
  ],
  related: ['compress-image', 'jpg-to-png', 'resize-image', 'png-to-webp'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Screenshots: PNG or JPG?', p: ['Screenshots of text, code and interfaces are best kept as PNG: they are small as PNG and JPG would blur the edges of letters. Screenshots of photos, maps, video frames and designs with gradients are where PNG files get large, and converting those to JPG gives the biggest savings with no visible change. The tool shows the size before and after, so you can keep whichever is smaller.'] }, { h: "Choosing the quality", p: ["Quality 90 is a good default: photos look the same and files are a fraction of the PNG size. Go down to 75 or 80 when the limit is tight, such as a 1 MB upload cap; differences show mainly in smooth gradients and around sharp text. Above 95 the files grow quickly for no visible gain. For a precise target size, the Compress image tool shows the result for each setting."] }
];
