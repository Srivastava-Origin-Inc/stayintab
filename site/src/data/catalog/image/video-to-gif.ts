import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'video-to-gif', crate: 'sit-media', media: true,
  glyph: 'GIF', hub: 'image', name: 'Video to GIF', h1: 'Video to GIF converter',
  title: 'Video to GIF Converter: Free, No Upload, No Watermark',
  description: 'Turn part of a video into an animated GIF in your browser: pick the start and end, the size and the frame rate. No upload, no watermark, no sign-up.',
  blurb: 'Part of a video to an animated GIF.', frameHeight: 980,
  intro: 'Open a video, choose the seconds you want, and get a looping animated GIF to drop into a chat, a slide, a bug report or documentation. Play the video and press Start here and End here to mark the part, or type the times. Choose the width, from 320 to 800 pixels, how many frames a second, and how many colours, and see the frame count before you start. The GIF is built frame by frame inside this tab, with its own colour palette for every frame so it stays close to the video. It has no watermark, and the video is never uploaded, which matters for screen recordings of private work.',
  steps: [
    'Open a video (MP4, WebM or MOV). A short sample clip is made to try.',
    'Play it and press Start here and End here, or type the times in seconds.',
    'Choose the width, frames a second and colours, then press Make GIF.',
    'Check the result and download it.',
  ],
  faq: [
    ['How long can the GIF be?', 'Up to 300 frames: 30 seconds at 10 frames a second, or 60 at 5. GIFs get large quickly; a few seconds is what chat apps and documents handle best.'],
    ['How do I make the GIF smaller?', 'Fewer frames a second, a smaller width and fewer colours each cut the size. Width matters most: 480 px is plenty for most uses.'],
    ['Why is there no sound?', 'GIFs are pictures only. They cannot carry sound.'],
    ['Will it open iPhone videos?', 'MOV files from an iPhone open in Safari. Other browsers may not play them; share the video as “Most compatible” (H.264) or use Safari.'],
  ],
  related: ['mp4-to-gif', 'mp3-cutter', 'compress-image', 'merge-images'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'Choosing frames a second',
    list: [
      '5 frames a second: slides, screen recordings, slow movement. Smallest files.',
      '10 frames a second: the usual choice. Movement looks smooth enough in a chat.',
      '15 frames a second: fast movement, at about three times the size of 5.',
    ],
    p: ['Video usually runs at 24 to 60 frames a second, so any GIF drops frames. Fast pans look jerkier than slow ones at the same rate.'],
  },
  {
    h: 'Colours and file size',
    p: [
      'A GIF frame can use at most 256 colours. This tool picks the best 256 for each frame separately, which keeps skin tones and gradients far better than one palette for the whole clip. Choosing fewer colours makes the file smaller at the cost of banding in skies and shadows; screen recordings with flat colours lose almost nothing.',
    ],
  },
  {
    h: 'Screen recordings and private videos',
    p: [
      'Turning a screen recording into a GIF is the most common use, and screen recordings often show email, customer records or code. Online converters upload the whole video to do the job. Here the video is played and converted by your own browser, in a frame that is blocked from sending anything over the network.',
    ],
  },
];
