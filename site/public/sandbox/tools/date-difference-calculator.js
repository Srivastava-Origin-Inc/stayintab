SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset;
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const now = new Date();
  const date = (id, v, label) => h('input', { type: 'date', id, value: v, min: '0001-01-01', max: '9999-12-31', 'aria-label': label });
  const stat = (v, l) => h('div', {}, h('b', {}, typeof v === 'number' ? v.toLocaleString('en-CA') : v), h('span', {}, l));

  // Days between two dates.
  const from = date('from', P.from || ymd(now), 'Start date');
  const to = date('to', P.to || `${now.getFullYear() + 1}-01-01`, 'End date');
  const incl = h('input', { type: 'checkbox', id: 'incl' });
  const big = h('div', { class: 'big', 'aria-live': 'polite' });
  const stats = h('div', { class: 'stats calcstats' });
  const line = h('div');
  const runDiff = () => {
    const r = SIT.parse(api.date_diff(from.value, to.value, incl.checked));
    if (!r.ok) { big.replaceChildren(msg('bad', r.error)); stats.replaceChildren(); line.replaceChildren(); return; }
    big.textContent = `${r.days.toLocaleString('en-CA')} day${r.days === 1 ? '' : 's'}${r.years || r.months ? ` (${r.text})` : ''}${r.reversed ? ', counting back: the end date is before the start' : ''}`;
    stats.replaceChildren(stat([[r.years, 'y'], [r.months, 'm'], [r.rem_days, 'd']].filter(([v], i) => v || i === 2).map(([v, u]) => `${v} ${u}`).join(' '), 'years, months, days'), stat(`${r.weeks.toLocaleString('en-CA')} wk ${r.weeks_rem} d`, 'weeks and days'),
      stat(r.business_days, 'Weekdays (Monday to Friday)'), stat(r.weekend_days, 'weekend days'), stat(r.hours, 'hours'));
    line.replaceChildren(h('p', { class: 'sample' }, `From ${r.from_long} to ${r.to_long}${incl.checked ? ', counting both days' : ', not counting the end day'}. Public holidays are not subtracted.`));
  };
  [from, to, incl].forEach((el) => el.addEventListener('input', runDiff));
  const quick = h('div', { class: 'chips' }, [['Today', () => ymd(new Date())], ['New Year', () => `${new Date().getFullYear() + 1}-01-01`], ['Christmas', () => {
    const y = new Date(); const c = `${y.getFullYear()}-12-25`; return ymd(y) > c ? `${y.getFullYear() + 1}-12-25` : c; }]]
    .map(([l, f], i) => h('button', { type: 'button', onclick: () => { (i === 0 ? from : to).value = f(); runDiff(); } }, i === 0 ? 'Start today' : `Until ${l}`)));

  // Add or subtract.
  const start = date('start', ymd(now), 'Start date');
  const n = (id, label, v) => h('input', { type: 'number', id, value: v, step: '1', 'aria-label': label, style: 'width:90px' });
  const years = n('years', 'Years', 0), months = n('months', 'Months', 0), weeks = n('weeks', 'Weeks', 0), days = n('days', 'Days', 90);
  const sign = h('select', { id: 'sign', 'aria-label': 'Add or subtract' }, h('option', { value: '1' }, 'Add'), h('option', { value: '-1' }, 'Subtract'));
  const biz = h('input', { type: 'checkbox', id: 'biz' });
  const out = h('div', { class: 'big', 'aria-live': 'polite' });
  const outNote = h('div');
  const runAdd = () => {
    const s = +sign.value, v = (el) => Math.trunc(Number(el.value) || 0) * s;
    const r = SIT.parse(api.date_add(start.value, v(years), v(months), v(weeks), v(days), biz.checked));
    if (!r.ok) { out.replaceChildren(msg('bad', r.error)); outNote.replaceChildren(); return; }
    out.textContent = r.long;
    outNote.replaceChildren(h('p', { class: 'sample' }, `${Math.abs(r.days_between).toLocaleString('en-CA')} calendar days ${r.days_between < 0 ? 'before' : 'after'} the start date.${biz.checked ? ' Days are counted as weekdays; weekends are skipped, public holidays are not.' : ''}`));
  };
  [start, years, months, weeks, days, sign, biz].forEach((el) => el.addEventListener('input', runAdd));

  app.replaceChildren(
    h('h2', { class: 'calch' }, 'Days between two dates'),
    h('div', { class: 'fields calcfields' }, h('label', {}, 'Start date', from), h('label', {}, 'End date', to)),
    quick,
    h('label', { class: 'opt' }, incl, 'Include the end day (count both dates)'),
    big, stats, line,
    h('h2', { class: 'calch' }, 'Add or subtract days'),
    h('div', { class: 'fields calcfields' }, h('label', {}, 'Start date', start), h('label', {}, 'Add or subtract', sign)),
    h('div', { class: 'bar' }, h('label', { class: 'opt' }, years, 'years'), h('label', { class: 'opt' }, months, 'months'), h('label', { class: 'opt' }, weeks, 'weeks'), h('label', { class: 'opt' }, days, 'days')),
    h('label', { class: 'opt' }, biz, 'Count the days as business days (Monday to Friday)'),
    out, outNote);
  runDiff(); runAdd();
});
