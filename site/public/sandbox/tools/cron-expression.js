SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const PRESETS = [
    ['Every 5 minutes', '*/5 * * * *'], ['Hourly', '0 * * * *'], ['Daily at 02:30', '30 2 * * *'],
    ['Weekdays at 09:00', '0 9 * * 1-5'], ['Mondays at 08:00', '0 8 * * 1'], ['1st of the month', '0 0 1 * *'],
    ['Every 15 min, business hours', '*/15 9-17 * * 1-5'], ['Quartz: last Friday', '0 0 18 ? * 6L'], ['AWS: daily at noon', 'cron(0 12 * * ? *)'],
  ];
  const expr = h('input', { type: 'text', id: 'expr', value: '0 9 * * 1-5', spellcheck: 'false', autocomplete: 'off', 'aria-label': 'Cron expression', style: 'flex:1;min-width:220px;font-family:var(--mono);font-size:18px' });
  const dialect = h('select', { id: 'dialect', 'aria-label': 'Cron flavour' },
    [['auto', 'Detect flavour'], ['unix', 'Unix / Linux cron'], ['spring', 'Spring (seconds)'], ['quartz', 'Quartz'], ['aws', 'AWS EventBridge']].map(([v, l]) => h('option', { value: v }, l)));
  const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  let zones = [];
  try { zones = Intl.supportedValuesOf('timeZone'); } catch { zones = ['UTC', 'America/Toronto', 'America/New_York', 'America/Chicago', 'America/Los_Angeles', 'Europe/London', 'Europe/Berlin', 'Asia/Tokyo', 'Australia/Sydney']; }
  if (!zones.includes('UTC')) zones.unshift('UTC');
  if (!zones.includes(localZone)) zones.unshift(localZone);
  const zone = h('select', { id: 'zone', 'aria-label': 'Time zone the scheduler uses', style: 'max-width:240px' }, zones.map((z) => h('option', { value: z, selected: z === localZone }, z === localZone ? `${z} (yours)` : z)));
  const count = h('select', { id: 'count', 'aria-label': 'How many run times' }, [5, 10, 25, 50].map((n) => h('option', { value: String(n), selected: n === 10 }, `Next ${n}`)));
  const out = h('div');

  // Wall-clock fields of an instant in a zone.
  const partsFmt = new Map();
  const wall = (ms, tz) => {
    if (!partsFmt.has(tz)) partsFmt.set(tz, new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    const p = Object.fromEntries(partsFmt.get(tz).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
    return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}`;
  };
  const utcOf = (s) => { const [d, t] = s.split('T'); const [y, mo, da] = d.split('-').map(Number); const [hh, mi, ss] = t.split(':').map(Number); return Date.UTC(y, mo - 1, da, hh, mi, ss); };
  // A wall-clock time in a zone to an instant; null when the time does not exist there (DST gap).
  const instant = (s, tz) => {
    const guess = utcOf(s);
    let t = guess - (utcOf(wall(guess, tz)) - guess);
    t = guess - (utcOf(wall(t, tz)) - t);
    return wall(t, tz) === s ? t : null;
  };
  const show = (ms, tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', timeZoneName: 'short' }).format(new Date(ms));
  const rel = (ms) => {
    const s = Math.round((ms - Date.now()) / 1000);
    if (s < 60) return `in ${s} s`;
    const m = Math.round(s / 60); if (m < 60) return `in ${m} min`;
    const hr = s / 3600; if (hr < 48) return `in ${hr < 10 ? hr.toFixed(1) : Math.round(hr)} h`;
    return `in ${Math.round(hr / 24)} days`;
  };

  const run = () => {
    const tz = zone.value;
    const r = SIT.parse(api.explain(expr.value, dialect.value, wall(Date.now(), tz), +count.value));
    if (!r.ok) { out.replaceChildren(msg('bad', r.error)); return; }
    const rows = r.next.map((s, i) => {
      const t = instant(s, tz);
      return h('tr', {}, h('td', { class: 'num' }, String(i + 1)),
        t == null
          ? h('td', { colspan: '3' }, `${s.replace('T', ' ')}: this time does not exist in ${tz} (the clocks jump forward). Schedulers differ: most skip it, some run it after the jump.`)
          : [h('td', {}, show(t, tz)), h('td', { class: 'num' }, rel(t)), h('td', { class: 'mono' }, new Date(t).toISOString().replace('.000', ''))]);
    });
    out.replaceChildren(
      h('p', { class: 'big', 'aria-live': 'polite' }, r.description),
      h('p', { class: 'sample' }, `Read as ${r.dialect_name}.`),
      h('div', {}, r.warnings.map((w) => msg('note', w))),
      h('h4', {}, 'Field by field'),
      h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Field'), h('th', {}, 'Value'), h('th', {}, 'Meaning'), h('th', {}, 'Matches'))),
        h('tbody', {}, r.fields.map((f) => h('tr', {}, h('th', {}, f.field), h('td', { class: 'mono' }, f.raw), h('td', {}, f.meaning), h('td', { style: 'overflow-wrap:anywhere' }, f.values)))))),
      r.next.length ? h('div', {}, h('h4', {}, `Next runs in ${tz}`),
        h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, '#'), h('th', {}, 'Local time'), h('th', {}, 'From now'), h('th', {}, 'UTC'))), h('tbody', {}, rows))),
        h('div', { class: 'bar', style: 'margin-top:8px' }, h('button', { type: 'button', onclick: (e) => SIT.copy(r.next.map((s) => { const t = instant(s, tz); return t == null ? `${s} (skipped: DST)` : show(t, tz); }).join('\n'), e.target) }, 'Copy run times'))) : '');
  };
  expr.addEventListener('input', run);
  [dialect, zone, count].forEach((el) => el.addEventListener('change', run));
  app.append(
    h('div', { class: 'bar' }, expr, h('button', { type: 'button', onclick: (e) => SIT.copy(expr.value, e.target) }, 'Copy')),
    h('div', { class: 'chips' }, PRESETS.map(([label, v]) => h('button', { type: 'button', onclick: () => { expr.value = v; dialect.value = 'auto'; run(); } }, label))),
    h('div', { class: 'bar' }, dialect, h('label', { class: 'opt' }, 'Runs in', zone), count),
    out);
  run();
  setInterval(() => { if (document.visibilityState === 'visible') run(); }, 30000);
});
