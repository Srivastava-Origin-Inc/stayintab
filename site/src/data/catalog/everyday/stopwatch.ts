import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'stopwatch', crate: 'sit-random', ui: 'online-timer', variantOf: 'online-timer', preset: { mode: 'stopwatch' },
  glyph: 'LAP', hub: 'everyday', name: 'Stopwatch', h1: 'Online stopwatch with laps',
  title: 'Online Stopwatch with Lap Times, Big Digits',
  description: 'A free online stopwatch with lap and split times to a tenth of a second, big digits and keyboard shortcuts. Keeps exact time even in a background tab.',
  blurb: 'Lap and split times, to a tenth of a second.', frameHeight: 760,
  intro: 'Time runs, laps, speeches, experiments, presentations or how long a task really takes. Press Start, then Lap to record each split: the table shows every lap time and the running total to a tenth of a second, with the newest lap first. Stop and resume as often as you like, and reset when you are done. The stopwatch reads the clock rather than counting ticks, so it stays exact if you switch tabs or your computer is busy, and the keyboard shortcuts (Space to start and stop, L for a lap, R to reset) let you time without looking. A timer and a countdown are in the same tool.',
  steps: ['Press Start, or the Space bar.', 'Press Lap, or L, at the end of each lap or split.', 'Press Stop to pause; press Resume to carry on from the same time.', 'Press Reset, or R, to clear the time and laps.'],
  faq: [
    ['How accurate is it?', 'The time comes from your device’s clock, measured to the millisecond and shown to a tenth of a second. Your reaction time when pressing the button, typically a fifth of a second, matters far more.'],
    ['What is the difference between lap and split times?', 'A lap time is the time for that lap alone; a split, shown as Total here, is the time since the start. Both are in the table for every lap.'],
    ['Can I copy the lap times?', 'Select the table with your mouse or finger and copy it; it pastes into a spreadsheet as rows.'],
  ],
  related: ['online-timer', 'countdown-timer', 'typing-test'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Using laps and splits', p: ['Press Lap at the end of each lap, repetition or section. The table gives two times for each: the lap time, how long that lap took on its own, and the total, how long since the start. Comparing lap times shows whether you kept an even pace; the total shows where you were at each point. The newest lap is at the top, so the latest split is always in view while the stopwatch keeps running.'] },
  { h: 'Ideas for the stopwatch', list: ['Running, swimming and cycling intervals.', 'Rehearsing a talk or presentation against a time limit.', 'Timing experiments in a science class.', 'Measuring how long routine tasks really take.', 'Speed puzzles, games and cooking steps.'], p: ['Keyboard shortcuts make timing easier when your hands are busy: Space starts and stops, L records a lap and R resets.'] },
  { h: 'Exact time in any tab', p: ['The stopwatch notes the moment you press Start and reads the clock each time it updates, rather than adding up ticks. Switching tabs, a busy computer or a phone dimming its screen does not make it lose time: when you look again, the total is right. Stopping and resuming keeps the time already measured. The digits show tenths of a second; the times in the lap table are rounded down to the tenth.'] },
];
