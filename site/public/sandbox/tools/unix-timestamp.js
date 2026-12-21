SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const clock = h('span', { class: 'mono', style: 'font-size:22px;font-weight:600' });
  const tick = () => { clock.textContent = String(Math.floor(Date.now() / 1000)); };
  tick(); setInterval(tick, 1000);
  const input = h('input', { type: 'text', id: 'in', value: '1700000000', style: 'flex:1;min-width:240px;font-family:var(--mono);font-size:16px', 'aria-label': 'Timestamp or date', spellcheck: 'false', autocomplete: 'off' });
  const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  let zones = [];
  try { zones = Intl.supportedValuesOf('timeZone'); } catch { zones = ['UTC', 'America/Toronto', 'America/New_York', 'America/Los_Angeles', 'Europe/London', 'Europe/Berlin', 'Asia/Kolkata', 'Asia/Tokyo', 'Australia/Sydney']; }
  // A second zone worth seeing: not one on the same clock as the person's own (Toronto and New
  // York are), and not UTC, which has its own row.
  const offset = (z) => { try { const d = new Date(); return Math.round((new Date(d.toLocaleString('en-US', { timeZone: z })) - new Date(d.toLocaleString('en-US', { timeZone: 'UTC' }))) / 60000); } catch { return NaN; } };
  const mine = offset(localZone);
  const pick = ['America/New_York', 'America/Los_Angeles', 'Europe/London', 'Asia/Kolkata', 'Asia/Tokyo']
    .find((z) => zones.includes(z) && offset(z) !== mine && offset(z) !== 0) || zones.find((z) => z !== localZone) || zones[0];
  const zone = h('select', { id: 'zone', 'aria-label': 'Extra time zone', style: 'max-width:260px' }, zones.map((z) => h('option', { value: z, selected: z === pick }, z)));
  const result = h('div');
  const fmt = (ms, tz) => {
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: tz, dateStyle: 'full', timeStyle: 'long' }).format(new Date(ms)); } catch { return 'out of range'; }
  };
  const row = (label, value) => h('tr', {}, h('th', {}, label), h('td', { class: 'mono' }, value), h('td', {}, h('button', { type: 'button', onclick: (e) => SIT.copy(value, e.target) }, 'Copy')));
  const run = () => {
    const r = SIT.parse(api.convert(input.value, Date.now()));
    if (!r.ok) { result.replaceChildren(msg('bad', r.error)); return; }
    result.replaceChildren(
      msg('ok', `Read as ${r.input_kind} · ${r.weekday} · ${r.relative}`),
      r.note ? msg('note', r.note) : '',
      r.y2038 ? msg('note', 'This is after 03:14:07 UTC on 19 January 2038, the limit of a signed 32-bit timestamp.') : '',
      h('div', { class: 'scroll' }, h('table', {}, h('tbody', {},
        row('UTC (ISO 8601)', r.iso_utc),
        row(`Your zone (${localZone})`, fmt(r.unix_millis, localZone)),
        row(zone.value, fmt(r.unix_millis, zone.value)),
        row('Unix seconds', String(r.unix_seconds)),
        row('Unix milliseconds', String(r.unix_millis)),
        row('HTTP date', r.http_date),
        row('RFC 2822', r.rfc2822),
        row('ISO week · day of year', `${r.iso_week} · day ${r.day_of_year}`)))));
  };
  input.addEventListener('input', run);
  zone.addEventListener('change', run);
  app.append(
    h('div', { class: 'bar' }, h('span', { class: 'sample' }, 'Now:'), clock, h('button', { type: 'button', onclick: (e) => SIT.copy(clock.textContent, e.target) }, 'Copy')),
    h('div', { class: 'bar' }, input, h('button', { type: 'button', class: 'primary', onclick: () => { input.value = String(Math.floor(Date.now() / 1000)); run(); } }, 'Now')),
    h('div', { class: 'bar' }, h('label', { class: 'opt' }, 'Also show', zone)),
    result);
  run();
});
