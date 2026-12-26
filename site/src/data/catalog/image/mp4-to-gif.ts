import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'mp4-to-gif', crate: 'sit-media', ui: 'video-to-gif', variantOf: 'video-to-gif', preset: { width: 480, seconds: 4 }, media: true,
  glyph: 'MP4', hub: 'image', name: 'MP4 to GIF', h1: 'MP4 to GIF',
  title: 'MP4 to GIF: Convert in Your Browser, No Upload',
  description: 'Convert an MP4 clip to an animated GIF without uploading it: choose the seconds, width and frame rate, and download. Free, with no watermark or sign-up.',
  blurb: 'Convert an MP4 clip to GIF.', frameHeight: 980,
  intro: 'MP4 is how phones, screen recorders and video sites save video; GIF is what still plays everywhere without a play button, in email, chat, wikis and slide decks. Open an MP4 here and choose the few seconds that matter: the first four are selected to start with, at 480 pixels wide, which suits most chats and documents. Change the frames a second and colours to trade smoothness against file size, see the number of frames, then make the GIF and download it. Your browser plays the MP4 and draws each frame; a small engine in the page turns them into the GIF. No upload, no watermark, no queue.',
  steps: [
    'Open the MP4 file. The first four seconds are selected.',
    'Move the start and end to the part you want.',
    'Press Make GIF, check it, and download.',
  ],
  faq: [
    ['Does every MP4 open?', 'MP4 files with H.264 video, the common kind, open in every current browser. Some MP4s use HEVC (H.265), which plays in Safari and in Edge on some computers; if one does not open, try Safari.'],
    ['Can I convert a GIF back to MP4?', 'Not here yet. Video formats compress far better than GIF, so an MP4 is usually a tenth of the size of the same GIF.'],
    ['Is there a size limit?', 'No upload limit, since nothing is uploaded. Very long, high-resolution videos take longer to seek through; select only the part you need.'],
  ],
  related: ['video-to-gif', 'compress-image', 'mp3-cutter'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'When GIF is the right choice',
    p: [
      'Use a GIF where video does not play automatically or at all: email newsletters, many chat and ticket systems, README files and wikis, and older slide software. Where video does play, an MP4 is smaller and sharper. A three-second loop at 480 pixels and 10 frames a second is usually a few megabytes as a GIF.',
    ],
  },
  {
    h: 'Getting a smaller file',
    list: [
      'Keep it short: every second adds frames.',
      'Use 320 or 480 px wide rather than 800.',
      'Choose 8 or 5 frames a second for slow scenes and screen recordings.',
      'Choose fewer colours for screen recordings and cartoons with flat colours.',
    ],
    p: [],
  },
];
