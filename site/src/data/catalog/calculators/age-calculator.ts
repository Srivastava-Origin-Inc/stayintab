import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'age-calculator', crate: 'sit-calc', glyph: 'AGE', hub: 'calculators', name: 'Age calculator', h1: 'Age calculator',
  title: 'Age Calculator: Exact Age in Years, Months and Days',
  description: 'Find exact age from a date of birth in years, months and days, plus total months, weeks, days and hours, the weekday you were born and days to the next birthday.',
  blurb: 'Exact age, weekday born, next birthday.', frameHeight: 640,
  intro: 'Enter a date of birth to get an exact age in years, months and days, as of today or any other date. You also get the age in total months, weeks, days and hours, the day of the week the person was born, and the date and countdown to the next birthday with the age they will turn. Use it for forms that ask for age on a given date, eligibility cut-offs for school, sports or benefits, retirement planning, a baby’s age in weeks, or just for fun. Dates follow the calendar exactly, including leap years, and nothing you enter leaves this tab.',
  steps: ['Pick or type the date of birth.', 'Leave “Age on” as today, or set another date, such as a deadline on a form.', 'Read the exact age and the totals below it.', 'See the weekday of birth and the countdown to the next birthday.'],
  faq: [
    ['How is the exact age worked out?', 'Whole years are counted first, then whole calendar months, then the remaining days, the way people normally state an age. Someone born on 15 May 1990 is 36 years, 7 months and 5 days old on 20 December 2026.'],
    ['What about people born on 29 February?', 'In years without a 29 February, this calculator counts the birthday on 28 February. Some laws use 1 March instead; the page says so when it applies.'],
    ['Can I find someone’s age on a past or future date?', 'Yes. Change the “Age on” date to any date after the birth date, such as an application deadline or a future event.'],
    ['Is the date of birth stored?', 'No. It is used only in this tab and forgotten when you close it.'],
  ],
  related: ['date-difference-calculator', 'percentage-calculator', 'time-zone-converter', 'bmi-calculator'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'How ages are counted', p: ['An age is counted in completed years, then completed months, then days. The calculator moves forward from the birth date one calendar month at a time, so a month can be 28, 29, 30 or 31 days long depending on which months are crossed. The totals in months, weeks, days and hours count every day between the two dates exactly, including leap days.'] },
  { h: 'Ages for forms and cut-off dates', p: ['School entry, sports age groups, pensions, licences and benefits often ask for your age on a specific date, such as 31 December or the first day of a program, rather than today. Set “Age on” to that date. A person turns a year older on their birthday itself, so someone born on 1 September 2020 is 6 on 1 September 2026.'], list: [
    'Babies: total weeks and days are given for the first months, when ages are usually counted in weeks.',
    'Leap-day birthdays: counted on 28 February in other years here; check the rule that applies to your form.',
    'Historical dates: the Gregorian calendar is used for all dates, as most modern records do.',
  ] },
];
