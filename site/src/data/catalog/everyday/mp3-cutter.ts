import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'mp3-cutter', crate: 'sit-media',
  glyph: '✂♪', hub: 'everyday', name: 'MP3 cutter', h1: 'MP3 cutter and audio trimmer',
  title: 'MP3 Cutter: Trim Audio Without Quality Loss, No Upload',
  description: 'Cut an MP3 in your browser without re-encoding, so it sounds exactly like the original. Also trims WAV, M4A and the sound of videos. No upload, free.',
  blurb: 'Trim MP3s with no quality loss.', frameHeight: 700,
  intro: 'Open an MP3 to see its waveform, drag across the part you want to keep, play it to check, and download. MP3s are cut between their own frames, so nothing is decoded and encoded again: the result sounds exactly like the original, at the original bitrate, and the title, artist and cover art can be kept. Use it to make a ringtone or notification sound, trim silence from a voice memo or podcast clip, or take an excerpt from a long recording. Other formats, WAV, M4A, AAC and the sound track of MP4 videos, can be trimmed too, with optional fade in and out, and are saved as WAV. The file never leaves your device.',
  steps: [
    'Open an MP3, or another audio or video file. A short sample tune is loaded to try.',
    'Drag across the waveform to choose the part to keep, or type the start and end.',
    'Press Play selection to check it.',
    'Press Cut and download.',
  ],
  faq: [
    ['Why can I not fade an MP3?', 'A fade changes the sound, which would mean decoding and re-encoding the MP3 and losing some quality. To keep the cut lossless, MP3s are cut as they are. Fades are offered for other formats, which are saved as WAV.'],
    ['How precise is the cut?', 'MP3 cuts fall on the file’s own frame boundaries, about every 26 milliseconds, which you cannot hear. Other formats are cut to the exact sample.'],
    ['Can I make an iPhone ringtone?', 'iPhones use the M4R format, which this tool does not make. Android phones take MP3 ringtones directly.'],
    ['Is my audio uploaded?', 'No. It is read, played and cut inside this tab.'],
  ],
  related: ['video-to-gif', 'online-timer', 'word-counter'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'Lossless MP3 cutting',
    p: [
      'An MP3 is a sequence of short frames, each holding about 26 milliseconds of sound at 44.1 kHz, with a header that says how long the frame is. A cutter that decodes the MP3 to raw sound and encodes it again loses a little quality every time, like photocopying a photocopy. This one copies the frames you selected unchanged, so the cut part is bit for bit the same as in the original file.',
    ],
  },
  {
    h: 'Making a ringtone or notification sound',
    list: [
      'Ringtones work best at 20 to 30 seconds, starting at the recognisable part.',
      'Notification sounds should be under 2 seconds.',
      'On Android, copy the MP3 to the phone’s Ringtones or Notifications folder, or choose it from Files in the sound settings.',
    ],
    p: [],
  },
  {
    h: 'Other formats',
    p: [
      'WAV, M4A, AAC, and on most browsers OGG and FLAC, are decoded by your browser and saved as WAV, which keeps the sound exactly as decoded but makes larger files. The sound track of a video can be trimmed the same way, which is a quick way to take the audio out of a clip.',
    ],
  },
];
