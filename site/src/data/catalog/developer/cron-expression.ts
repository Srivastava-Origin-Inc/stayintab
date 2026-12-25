import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'cron-expression',
  crate: 'sit-cron',
  glyph: 'cron',
  hub: 'developer',
  name: 'Cron explainer',
  h1: 'Cron expression explainer and next run times',
  title: 'Cron Expression Explainer: Plain English and Next Runs',
  description: 'Paste a cron expression to read it in plain English and see the next run times in any time zone. Supports Linux cron, Spring, Quartz and AWS EventBridge.',
  blurb: 'Cron in plain English, with next run times.',
  frameHeight: 820,
  intro: 'Paste a cron schedule and read what it means in plain English, field by field, with the next run times in your time zone or any other. It understands standard Linux cron and crontab shortcuts such as @daily, Spring’s six fields with seconds, Quartz with ? and L and #, and AWS EventBridge expressions with a year. It warns about the classic traps: a day of month and a day of week that run on either, not both; days that some months do not have; and times that daylight saving skips.',
  steps: [
    'Type or paste the expression, or pick an example.',
    'Leave Detect flavour on, or choose Unix, Spring, Quartz or AWS if you know it.',
    'Choose the time zone your scheduler uses; servers often run in UTC.',
    'Read the description, check the warnings, and compare the next run times with what you expect.',
  ],
  table: {
    caption: 'Unix cron fields',
    head: ['Field', 'Allowed values'],
    rows: [
      ['Minute', '0–59'],
      ['Hour', '0–23'],
      ['Day of month', '1–31'],
      ['Month', '1–12 or JAN–DEC'],
      ['Day of week', '0–7 or SUN–SAT (0 and 7 are Sunday)'],
      ['Special characters', '* any  , list  - range  / step'],
    ],
  },
  faq: [
    ['What does */15 mean?', 'Every 15 units starting from the lowest value: in the minute field, at minutes 0, 15, 30 and 45. It restarts every hour, so */25 runs at 0, 25 and 50, then 0 again.'],
    ['Why did my job run on the wrong day?', 'If both day of month and day of week are set, standard cron runs when either matches. 0 0 13 * 5 runs on every 13th and every Friday, not only on Friday the 13th.'],
    ['Which time zone does cron use?', 'The scheduler’s own: usually the server’s system zone, which is often UTC. Many schedulers have a setting such as CRON_TZ or a time zone field.'],
  ],
  related: ['unix-timestamp', 'regex-tester', 'uuid-generator'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'How a cron expression is read',
    p: [
      'Standard cron has five fields separated by spaces: minute, hour, day of month, month and day of week. A job runs at every minute where all the fields match. Each field takes a value, a list (1,15), a range (1-5), a step (*/10 or 0-30/10), or * for any value. Months and days can be written as names, JAN–DEC and SUN–SAT. Shortcuts such as @hourly, @daily, @weekly, @monthly and @yearly stand for common schedules, and @reboot runs once when the cron daemon starts.',
    ],
  },
  {
    h: 'The flavours it understands',
    list: [
      'Unix and Linux cron, crontab files, Kubernetes CronJob and GitHub Actions: five fields, Sunday is 0 or 7.',
      'Spring @Scheduled: six fields, with seconds first.',
      'Quartz: seconds first, an optional year last, Sunday is 1, ? in one of the day fields, plus L (last), W (nearest weekday) and # (such as 6#3, the third Friday).',
      'AWS EventBridge: six fields with the year last, wrapped in cron( ), with Sunday as 1 and ? in one day field.',
    ],
    p: ['Detect flavour picks one from the number of fields and the use of ?, and says which it chose. The same digits can mean different days: 2 is Tuesday in Unix cron and Monday in Quartz and AWS, so choose the flavour yourself when in doubt.'],
  },
  {
    h: 'Traps the tool warns about',
    list: [
      'Day of month and day of week both set: standard cron runs when either matches. 0 9 1 * 1 runs on the 1st and on every Monday.',
      'Days that some months lack: a job for the 31st skips every 30-day month and February.',
      'Steps restart at each hour or day: */40 in the minute field runs at :00 and :40, so the gap after :40 is only 20 minutes.',
      'Schedules that never run, such as 30 February.',
    ],
    p: [],
  },
  {
    h: 'Time zones and daylight saving',
    p: [
      'Cron has no time zone of its own: it uses the zone of the machine or service that runs it, which on servers and in most cloud schedulers is UTC. GitHub Actions schedules always run in UTC. Kubernetes CronJob and EventBridge Scheduler let you set a zone. Choose that zone in Runs in, and the next run times are shown in it, with UTC beside them.',
      'When clocks spring forward, times inside the skipped hour do not exist; the tool marks them. Linux cron runs such jobs just after the change, and when clocks fall back it does not repeat a job at a fixed time in the repeated hour. Other schedulers behave differently, so avoid scheduling important jobs between 01:00 and 03:00 local time, or schedule them in UTC.',
    ],
  },
];
