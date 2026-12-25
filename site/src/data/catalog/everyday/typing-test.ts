import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'typing-test', crate: 'sit-random', glyph: 'WPM', hub: 'everyday', name: 'Typing test', h1: 'Typing speed test',
  title: 'Typing Speed Test: Words per Minute and Accuracy',
  description: 'Test your typing speed in words per minute, with accuracy, in 30 seconds, 1 or 2 minutes. Mistakes are highlighted as you type. Thirty texts to practise.',
  blurb: 'Your words per minute and accuracy.', frameHeight: 760,
  intro: 'Find out how fast you type. Choose 30 seconds, 1 minute or 2 minutes and start typing the text shown; the timer starts with your first key. Each character turns dark when it is right and red when it is wrong, with the cursor showing where you are, and your speed and accuracy update as you go. At the end you get your net words per minute, which takes uncorrected mistakes into account, along with gross speed, accuracy and the number of corrections. There are thirty original plain-English texts to practise with, and nothing you type is recorded or sent anywhere.',
  steps: ['Choose the length of the test. One minute is set to start.', 'Click the text and start typing it. The timer starts with your first key.', 'Fix mistakes with Backspace if you like; uncorrected ones lower your net speed.', 'Read your result, then try a new text or the same one again.'],
  faq: [
    ['How are words per minute counted?', 'As in standard typing tests, a word is five characters, spaces and punctuation included. Gross speed is characters typed divided by five, per minute. Net speed takes off one word per minute for each mistake left uncorrected.'],
    ['What is a good typing speed?', 'It depends on what you need. For everyday work, being accurate matters more than being fast: aim for 95% accuracy or better first, then build speed with short daily practice.'],
    ['Why can I not paste the text?', 'Pasting is switched off in the test box, so the result reflects your typing.'],
    ['Is what I type saved?', 'No. It stays in this tab and is discarded when you start again or leave the page.'],
  ],
  related: ['word-counter', 'stopwatch', 'case-converter', 'online-timer'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Gross speed, net speed and accuracy', p: ['Typing tests measure speed in words per minute, where a word is any five characters, including spaces and punctuation. Gross speed counts everything you typed, right or wrong. Net speed then takes off one word per minute for each mistake left uncorrected at the end, which is why it is the number usually quoted: typing fast with many errors is not really fast. Accuracy is the share of the characters you typed that match the text. Corrections you make with Backspace cost time but not accuracy.'] },
  { h: 'How to get faster', list: ['Keep your fingers on the home row (A S D F and J K L ;) and return to it after each key.', 'Look at the screen, not the keyboard, even if it feels slower at first.', 'Aim for accuracy first; speed follows once the movements are automatic.', 'Practise little and often: ten minutes a day beats an hour once a week.', 'Sit upright with relaxed wrists and the screen at eye level.'], p: ['Take a one-minute test every few days to see your progress; the texts change, so you cannot simply memorise one.'] },
  { h: 'About the texts', p: ['The thirty texts were written for this test in plain English, about everyday things such as cooking, travel, weather and work, with ordinary punctuation and no rare words or symbols, so the test measures typing rather than spelling. Each text is fifty to sixty words long, and the next one follows automatically if you reach the end before time is up. What you type is never stored or sent anywhere.'] },
];
