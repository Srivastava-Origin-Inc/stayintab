import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'png-to-ico', crate: 'sit-image', ui: 'convert-image', variantOf: 'convert-image', preset: { to: 'ico', from: 'png' },
  glyph: 'ICO', hub: 'image', name: 'PNG to ICO (favicon)', h1: 'Convert PNG to ICO favicon',
  title: 'PNG to ICO: Favicon Generator with 16, 32, 48 and 256 px',
  description: 'Make a favicon.ico from a PNG logo, with 16, 32, 48 and 256 pixel sizes in one file. Transparency kept, non-square logos centred. No upload.',
  blurb: 'favicon.ico with several sizes in one file.', frameHeight: 620,
  intro: 'Create a favicon.ico for a website, or an icon for a Windows shortcut, from a PNG logo. An ICO file holds several sizes at once, so browsers and Windows pick the sharpest one for each place: 16 and 32 pixels for browser tabs, 48 for Windows, 256 for high-resolution screens. Transparent backgrounds are kept, and a logo that is not square is centred on a transparent square instead of being stretched. Put the file in your site’s root folder as favicon.ico.',
  steps: ['Add your PNG logo, ideally 256 pixels or larger. A sample logo is loaded to try.', 'Tick the sizes to include; 16, 32, 48 and 256 are ticked by default.', 'Download the .ico file and upload it to your site as /favicon.ico.'],
  faq: [
    ['Which sizes does a favicon need?', '16 and 32 pixels cover browser tabs and bookmarks, 48 covers Windows, and 256 gives a sharp icon on high-resolution screens.'],
    ['Do I still need favicon.ico?', 'Browsers also accept PNG and SVG icons through a link tag, but many tools and older browsers still request /favicon.ico directly, so it is worth having.'],
    ['Is my logo uploaded?', 'No. The icon is made in this tab.'],
  ],
  related: ['resize-image', 'convert-image', 'jpg-to-png', 'remove-white-background', 'svg-to-png'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Adding the favicon to your site', p: ['Upload the file to the top folder of your site so it is served at /favicon.ico; browsers and crawlers look there even without a link tag. To be explicit, add <link rel="icon" href="/favicon.ico" sizes="48x48"> to your pages. Start from a simple, bold logo at 256 pixels or more: fine detail disappears at 16 pixels, so a single letter or symbol usually reads best.'] }, { h: "Other icon files a site may want", p: ["Besides favicon.ico, phones use a 180-pixel PNG called apple-touch-icon.png when someone adds your site to their home screen, and modern browsers accept an SVG icon. You can make the 180-pixel PNG with the Resize and crop tool: crop to 1:1, set 180 × 180 and save as PNG. Keep the same simple design across all of them so your site is recognisable in tabs, bookmarks and home screens."] }
];
