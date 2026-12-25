import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'date-difference-calculator', crate: 'sit-calc', glyph: 'DAYS', hub: 'calculators', name: 'Days between dates', h1: 'Days between dates calculator',
  title: 'Days Between Dates: Days, Weeks and Business Days',
  description: 'Count the days between two dates, with weeks, months and business days (Monday to Friday). Add or subtract days, weeks, months or business days from a date.',
  blurb: 'Days, weeks and business days between dates.', frameHeight: 980,
  intro: 'Count the number of days between two dates, and see the same span in years, months and days, in weeks, in hours, and as business days from Monday to Friday. Choose whether to include the end date, as you would for a hotel stay or a leave request that counts both days. Below it, add or subtract days, weeks, months or years from any date, or count a number of business days forward or back, which is how many deadlines, notice periods and delivery estimates are set. Everything is calculated in your browser.',
  steps: ['Set the start and end dates, or use the quick buttons such as “Until Christmas”.', 'Tick “Include the end day” if both dates should count.', 'Read the total days, weeks, months and business days.', 'To find a date, use “Add or subtract days” and type how many days, weeks, months or years.'],
  faq: [
    ['Does the count include both dates?', 'By default it counts the days from the start date up to the end date, not including the end date, like a countdown. Tick “Include the end day” to count both, as for a stay or a leave request.'],
    ['Are public holidays taken out of business days?', 'No. Business days here are Monday to Friday; holidays vary by country, province and employer, so subtract them yourself.'],
    ['What happens when I add a month to 31 January?', 'The result is the last day of February (28 or 29), since February has no 31st. This is the usual convention for contracts and banks.'],
    ['Is anything stored?', 'No. The dates stay in this tab.'],
  ],
  related: ['age-calculator', 'time-zone-converter', 'percentage-calculator'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Counting days the right way for the job', p: ['Countdowns and interest periods normally count the days from one date to the next, without the end day: from 1 March to 2 March is 1 day. Stays, rentals, leave and event durations often count both days: a conference from 1 to 3 March runs 3 days. The checkbox switches between these, and every figure on the page follows it.'] },
  { h: 'Business days and deadlines', p: ['Notice periods, payment terms and delivery estimates are often set in business days. The calculator counts Monday to Friday and skips weekends, both when counting between two dates and when adding business days to a date: 1 business day after a Friday is the following Monday. Public holidays are not removed because they differ between countries, provinces and employers, so subtract any that fall in the range.'] },
  { h: 'Adding months and years', p: ['Months and years are added on the calendar, not as a fixed number of days. Adding 1 month to 15 January gives 15 February. When the day does not exist in the target month, the last day of that month is used, so 31 January plus 1 month is 28 February, or the 29th in a leap year. Years, months, weeks and days are applied in that order.'] },
];
