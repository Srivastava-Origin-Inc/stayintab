import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'time-zone-converter', crate: 'sit-calc', glyph: 'TZ', hub: 'calculators', name: 'Time zone converter', h1: 'Time zone converter and meeting planner',
  title: 'Time Zone Converter and Meeting Planner',
  description: 'Convert a time between cities and time zones, with daylight saving handled, and find meeting hours that work everywhere. Uses your device’s time zone rules.',
  blurb: 'Convert times, plan meetings across cities.', frameHeight: 900,
  intro: 'Convert a date and time from one city or time zone to others, and plan a meeting across them. The page starts with your own time zone and Toronto, London and New Delhi; add any place by typing a city, a country, a US state or Canadian province, or an abbreviation such as EST, PST or IST, and pick it from the list, which shows each place’s time as you type. Each place shows its local time, date and offset from UTC, with daylight saving time applied for that exact date. The meeting planner lines up the 24 hours of the day across all places and marks working hours and waking hours, so you can see at a glance which hours suit everyone. Time zone rules come from your browser, which updates them with the system.',
  steps: ['Set the date and time, and the time zone it is in (your own by default).', 'Read the same moment in each city below.', 'Add more places by typing a city, country or abbreviation and choosing from the list, or remove ones you do not need.', 'Use the meeting planner: dark green hours are 9 to 5 everywhere; click an hour to pick it.'],
  faq: [
    ['Does it handle daylight saving time?', 'Yes. Offsets are worked out for the date you choose, so a meeting in March or November shows the right times even when one country has changed its clocks and another has not yet.'],
    ['Why is India 5:30 hours ahead of UTC?', 'India uses one time zone, UTC+5:30, across the country. Nepal is UTC+5:45, and parts of Australia and Canada (Newfoundland) also use half-hour offsets.'],
    ['Why can I not find my city?', 'The list has about 400 large cities, every country, US states, Canadian provinces and Australian states, the usual abbreviations, and every time zone your browser knows. For a smaller town, type its country, state or province, or the nearest large city.'],
    ['What does IST or CST mean?', 'Some abbreviations mean different things in different places. IST is India, Irish or Israel Standard Time, and CST is US Central or China Standard Time, so the list shows each meaning with its current time. Offsets such as UTC+5:30 are never ambiguous: type +5:30 to see the places on it.'],
  ],
  related: ['date-difference-calculator', 'age-calculator', 'unit-converter', 'cron-expression'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Daylight saving time around the world', p: ['Most of Canada, the US and Europe move their clocks forward in spring and back in autumn, but not on the same dates: North America changes on the second Sunday of March and the first Sunday of November, Europe on the last Sundays of March and October. For a few weeks each year the gap between Toronto and London is 4 hours instead of 5. Saskatchewan, most of Arizona, India, China and Japan do not change their clocks. The converter applies the rules for the date you pick.'] },
  { h: 'Planning a meeting across time zones', p: ['The planner shows every hour of the chosen day in the first time zone, with the local hour in each other place underneath. Dark green hours fall between 9 am and 5 pm locally; light green hours are between 7 am and 10 pm, when people are at least awake. Click an hour to set the time and see the details for each city. Between North America and India there is rarely an hour that is within working hours everywhere, so early morning in North America, evening in India, is the usual compromise.'] },
  { h: 'Time zone names and offsets', p: ['Behind every place is a time zone identified by a region and a large city, such as America/Toronto, Europe/London or Asia/Kolkata, as used by computers worldwide; Mumbai, Bengaluru and New Delhi all use Asia/Kolkata. Each card shows the offset from Coordinated Universal Time (UTC) and the short name for it, such as EST or IST. Short names are ambiguous (CST means different things in different countries), so offsets are the safer way to state a time in an email.'] },
];
