import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'countdown-timer', crate: 'sit-random', ui: 'online-timer', variantOf: 'online-timer', preset: { mode: 'countdown' },
  glyph: 'DAYS', hub: 'everyday', name: 'Countdown timer', h1: 'Countdown to a date and time',
  title: 'Countdown Timer to Any Date: Days, Hours, Minutes',
  description: 'Count down the days, hours, minutes and seconds to any date and time: a holiday, birthday, deadline or New Year. Name the event; it beeps when it arrives.',
  blurb: 'Days, hours and minutes to any date.', frameHeight: 680,
  intro: 'See exactly how long is left until a date that matters: a holiday, a birthday, a wedding, an exam, a launch or a deadline. Choose the date and time, give the event a name, and the countdown shows the days, hours, minutes and seconds remaining, updating every second in your own time zone. When the moment arrives, it beeps and the display flashes; after that it counts the time since. It opens counting down to the next New Year. For a countdown of minutes rather than days, use the timer in the same tool.',
  steps: ['Type the event’s name, such as Summer holiday.', 'Choose the date and time it starts. The countdown begins straight away.', 'Leave the tab open to hear the beep when the time arrives.', 'Switch to Timer for a countdown of a set number of minutes.'],
  faq: [
    ['Which time zone does it use?', 'Your device’s time zone. A countdown to midnight on New Year’s Eve ends at midnight where you are. To count down to an event in another city, convert its time first with the Time zone converter.'],
    ['Does it allow for daylight saving time?', 'Yes. The remaining time is worked out from the real date and time, so a clock change between now and the event is counted correctly.'],
    ['How many days until a date, without the clock?', 'The countdown shows days first. For the number of days between two dates, including weekdays only, use Days between dates.'],
  ],
  related: ['online-timer', 'date-difference-calculator', 'time-zone-converter'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Counting down to an event', p: ['A visible countdown turns a date into something you can feel approaching: the days left to a holiday, an exam or a product launch. Choose the date and time, name the event, and leave the tab open on a spare screen or a wall display. The large digits update every second, showing days first and then hours, minutes and seconds. When the time arrives, the tool beeps and flashes, and then shows how long it has been since.'] },
  { h: 'Ideas for countdowns', p: ['Anything with a fixed date and time can have a countdown. Some of the most common:'], list: ['New Year, Christmas, Diwali, Eid, Lunar New Year or other holidays.', 'Birthdays, anniversaries and weddings.', 'Exams, application deadlines and tax filing dates.', 'Product launches, sales and ticket releases.', 'Retirement, a move or the end of a project.'] },
  { h: 'Time zones and clock changes', p: ['The countdown uses the time zone of the device it runs on, so midnight means midnight where you are. If the event happens in another time zone, such as a launch at 9 a.m. in New York, convert that time to your own with the Time zone converter and enter the result. Daylight saving changes between now and the event are handled automatically, because the countdown is worked out from the real dates rather than by counting hours.'] },
];
