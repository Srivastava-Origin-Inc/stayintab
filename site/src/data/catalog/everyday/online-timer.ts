import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'online-timer', crate: 'sit-random', glyph: '0:05', hub: 'everyday', name: 'Online timer', h1: 'Online timer with alarm',
  title: 'Online Timer with Alarm: Set Any Time, Free',
  description: 'A free online timer with an alarm: set 1, 5, 10 or 25 minutes or any time you like, with big digits, pause and +1 minute. Stays accurate in a background tab.',
  blurb: 'Set any time; it beeps when time is up.', frameHeight: 760,
  intro: 'Set a timer for cooking, workouts, study sessions, meetings or a Pomodoro break: press a quick time such as 5 or 25 minutes, or type any length, like 90 s, 1h 30m or 12:30. The countdown shows in large digits with a progress bar, can be paused, resumed or extended by a minute, and sounds a beep alarm when the time is up, repeating until you stop it. The time is worked out from the clock rather than by counting ticks, so it stays exact when you switch to another tab. A stopwatch and a countdown to any date are in the same tool.',
  steps: ['Press a quick time, or type a time such as 10 min, 90 s or 1:30 and press Enter.', 'The timer starts. Press Pause, Resume or +1 min as needed, or the Space bar.', 'When the time is up, the alarm beeps and the display flashes. Press Stop the alarm.', 'Press Reset to run the same time again.'],
  faq: [
    ['Will it still go off if I switch tabs?', 'Yes, as long as this tab stays open: the remaining time is checked against the clock, and the alarm plays even when the tab is in the background. Some phones pause web pages when the screen locks, so keep the screen on for long timers on a phone.'],
    ['Why is there no sound?', 'Browsers only allow sound after you have interacted with the page, which pressing Start does. Check that Sound when time is up is ticked, that your device is not muted, and try Test sound.'],
    ['What is the Pomodoro technique?', 'A way of working in focused blocks, usually 25 minutes of work followed by a 5-minute break, with a longer break after four blocks. Press 25 min, then 5 min.'],
    ['Does the timer need an internet connection?', 'Only to load the page. After that it runs entirely in your browser and sends nothing anywhere.'],
  ],
  related: ['mp3-cutter', 'stopwatch', 'countdown-timer', 'time-zone-converter', 'typing-test'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Ways to type a time', list: ['A number alone means minutes: 5 is five minutes.', 'With units: 90 s, 45 sec, 2 min, 1 h, 1 hour 20 minutes.', 'Combined: 1h 30m, 2m 30s.', 'With colons: 1:30 is one minute thirty seconds, 1:00:00 is one hour.', 'Decimals: 2.5 min is two minutes thirty seconds.'], p: ['Press Enter to start straight away, or use the quick buttons for common times.'] },
  { h: 'Timers that stay accurate', p: ['Browsers slow down pages in background tabs to save battery, so a timer that counts ticks one second at a time can fall behind. This timer records the moment it should end and compares it with the clock every time it updates, so it shows the right time as soon as you come back to the tab, and the alarm sounds on time while the tab is in the background. A paused timer remembers exactly how much time was left.'] },
  { h: 'The alarm', p: ['When the time is up, the timer beeps three times every second and a half and the display flashes, for about a minute or until you press Stop the alarm. The beep is made by your browser as a tone, with no sound file to load. Press Test sound to check the volume before you rely on it, and untick Sound when time is up for a silent timer that only flashes. Large digits makes the time readable from across a room.'] },
];
