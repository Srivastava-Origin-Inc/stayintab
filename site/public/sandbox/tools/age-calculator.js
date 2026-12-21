SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset;
  const pad = (n) => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const birth = h('input', { type: 'date', id: 'birth', value: P.birth || '1990-05-15', min: '0001-01-01', max: '9999-12-31', 'aria-label': 'Date of birth' });
  const on = h('input', { type: 'date', id: 'on', value: today(), min: '0001-01-01', max: '9999-12-31', 'aria-label': 'Age on this date' });
  const big = h('div', { class: 'big', 'aria-live': 'polite' });
  const stats = h('div', { class: 'stats' });
  const facts = h('dl', { class: 'kv' });
  const note = h('div');
  const stat = (v, l) => h('div', {}, h('b', {}, typeof v === 'number' ? v.toLocaleString('en-CA') : v), h('span', {}, l));
  const run = () => {
    const r = SIT.parse(api.age(birth.value, on.value));
    if (!r.ok) { big.replaceChildren(msg('bad', r.error)); stats.replaceChildren(); facts.replaceChildren(); note.replaceChildren(); return; }
    big.textContent = r.text;
    stats.replaceChildren(stat(r.years, 'years old'), stat(r.total_months, 'months'), stat(r.total_weeks, 'weeks'), stat(r.total_days, 'days'), stat(r.total_hours, 'hours'));
    facts.replaceChildren(
      h('dt', {}, 'Born on a'), h('dd', {}, r.born_weekday),
      h('dt', {}, 'Next birthday'), h('dd', {}, r.birthday_today ? `Today, turning ${r.years}` : `${r.next_birthday_long}, turning ${r.turning}`),
      h('dt', {}, 'Days until then'), h('dd', {}, r.birthday_today ? '0 — happy birthday' : r.days_until.toLocaleString('en-CA')),
      h('dt', {}, 'In weeks'), h('dd', {}, `${r.total_weeks.toLocaleString('en-CA')} weeks and ${r.weeks_rem} day${r.weeks_rem === 1 ? '' : 's'}`));
    note.replaceChildren(r.leap_note ? msg('note', 'Born on 29 February: in years without one, the birthday is counted on 28 February here. Some places count 1 March for legal purposes.') : msg('ok', `Born on a ${r.born_weekday}.`));
  };
  [birth, on].forEach((el) => el.addEventListener('input', run));
  const nowBtn = h('button', { type: 'button', onclick: () => { on.value = today(); run(); } }, 'Today');
  app.replaceChildren(
    h('div', { class: 'fields calcfields' },
      h('label', {}, 'Date of birth', birth),
      h('label', {}, 'Age on', h('span', { class: 'bar', style: 'margin:0' }, on, nowBtn))),
    big, stats, facts, note);
  run();
});
