import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'compress-image-to-100kb', crate: 'sit-image', ui: 'compress-image', variantOf: 'compress-image', preset: { target: 100 },
  glyph: '100K', hub: 'image', name: 'Compress image to 100 KB', h1: 'Compress an image to 100 KB',
  title: 'Compress Image to 100 KB: Photos Under 100 KB, Free, No Upload',
  description: 'Get photos and scans under 100 KB for forms, profiles and email, at the best quality that fits. Batch and ZIP download. Runs in your browser.',
  blurb: 'Under 100 KB, sharp enough for profiles and forms.', frameHeight: 900,
  intro: 'A 100 KB limit is common on job sites, school and government portals, membership forms and profile pictures. Phone photos are often 3 to 6 MB, around fifty times too big. This tool brings each picture under 100 KB at the best quality that fits, which at typical profile and document sizes looks sharp. Add several pictures and download them together. The search for the right quality runs inside your browser, so your photos are never sent to a server.',
  steps: ['Add the photos, or drop them onto the tool.', 'The 100 KB target is already set; each picture is fitted automatically.', 'Compare with the original using Hold to see original.', 'Download each JPG, or all as a ZIP.'],
  faq: [
    ['How much detail is left at 100 KB?', 'About 1000 to 1600 pixels wide at good quality, plenty for a profile photo, a form upload or an email attachment viewed on screen.'],
    ['Can I choose a different size?', 'Yes. Pick another target such as 200 KB, or Other size to type any limit in KB.'],
    ['Are my photos uploaded?', 'No. They are processed in this tab.'],
  ],
  related: ['compress-image-to-50kb', 'compress-image', 'compress-pdf-to-1mb', 'compress-pdf-to-200kb'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'How the tool reaches 100 KB', p: ['A phone photo of 12 megapixels cannot fit in 100 KB at full size without looking blocky, so after trying quality settings the tool scales it to the largest size that still looks good at the limit, usually 1200 to 1600 pixels wide. That is more than any profile picture or form preview shows. The final quality and size are reported for each picture.'] },
  { h: 'When to choose another target', p: ['For email attachments and chat, 200 to 500 KB keeps photos sharp enough to zoom. For website images, the right size depends on how large the image is shown; resize to the displayed width first and then compress. For print, avoid strong compression altogether.'], list: ['Choose Other size to type any limit in KB.', 'WebP output is offered where the browser supports it, and is smaller still.', 'Your photos stay on your device.'] },
];
