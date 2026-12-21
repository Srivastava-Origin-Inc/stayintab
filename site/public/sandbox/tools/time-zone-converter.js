SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset;
  const here = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  let zones = [];
  try { zones = Intl.supportedValuesOf('timeZone'); } catch { zones = ['UTC', 'America/Toronto', 'America/Vancouver', 'America/New_York', 'America/Los_Angeles', 'Europe/London', 'Europe/Paris', 'Asia/Kolkata', 'Asia/Tokyo', 'Australia/Sydney']; }
  const valid = (z) => { try { new Intl.DateTimeFormat('en', { timeZone: z }); return true; } catch { return false; } };
  // Some browsers list older names (Asia/Calcutta); add the current ones people search for.
  for (const z of ['UTC', 'Asia/Kolkata', 'Europe/Kyiv', 'Asia/Ho_Chi_Minh', 'Asia/Kathmandu', 'America/Nuuk']) if (!zones.includes(z) && valid(z)) zones.push(z);
  zones.sort();
  const cityOf = (z) => (z === 'UTC' ? 'UTC' : z.split('/').pop().replace(/_/g, ' '));
  const pad = (n) => String(n).padStart(2, '0');
  // Wall-clock parts of an instant in a zone, and that zone's offset from UTC in minutes.
  const parts = (ms, tz) => {
    const o = {};
    for (const p of new Intl.DateTimeFormat('en-CA', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(ms)) o[p.type] = p.value;
    return o;
  };
  const offsetMin = (ms, tz) => { const o = parts(ms, tz); return Math.round((Date.UTC(+o.year, +o.month - 1, +o.day, +o.hour % 24, +o.minute) - Math.floor(ms / 60000) * 60000) / 60000); };
  // The instant when a zone's clock shows the given local date and time. Around a daylight-saving
  // change the clock either shows a time twice (autumn: the first is used) or skips it (spring:
  // 2:30 does not exist, so the time an hour on, 3:30, is used, as calendars do). `skipped` says so.
  const instant = (dateStr, timeStr, tz) => {
    const [y, mo, d] = dateStr.split('-').map(Number); const [hh, mm] = timeStr.split(':').map(Number);
    const guess = Date.UTC(y, mo - 1, d, hh, mm);
    const shows = (t) => { const o = parts(t, tz); return +o.year === y && +o.month === mo && +o.day === d && +o.hour % 24 === hh && +o.minute === mm; };
    const cands = [...new Set([offsetMin(guess - 43200000, tz), offsetMin(guess + 43200000, tz)].map((o) => guess - o * 60000))];
    const real = cands.filter(shows);
    const t = real.length ? Math.min(...real) : Math.max(...cands);
    return Object.assign(new Number(t), { skipped: !real.length });
  };
  const fmt = (ms, tz, opts) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, ...opts }).format(ms);

  const now = Date.now();
  const nowParts = parts(now, here);
  const date = h('input', { type: 'date', id: 'date', value: `${nowParts.year}-${nowParts.month}-${nowParts.day}`, 'aria-label': 'Date' });
  const time = h('input', { type: 'time', id: 'time', value: `${nowParts.hour}:${pad(Math.floor(+nowParts.minute / 15) * 15)}`, step: '900', 'aria-label': 'Time' });
  const list = h('datalist', { id: 'tzlist' }, zones.map((z) => h('option', { value: z })));
  const zoneInput = (id, v, label) => h('input', { type: 'text', id, value: v, list: 'tzlist', spellcheck: 'false', autocomplete: 'off', 'aria-label': label, style: 'min-width:220px' });
  const src = zoneInput('src', here, 'Time zone of the time above');
  let places = (P.zones || ['America/Toronto', 'Europe/London', 'Asia/Kolkata']).filter(valid);
  if (!places.includes(here)) places.unshift(here);
  const add = zoneInput('add', '', 'Add a city or time zone');
  add.placeholder = 'Add a city, e.g. Tokyo';
  const status = h('div');
  const cards = h('div', { class: 'tzcards' });
  const planner = h('div', { class: 'scroll' });
  const caption = h('p', { class: 'sample' });
  const resolve = (v) => {
    const s = v.trim().toLowerCase().replace(/\s+/g, '_');
    if (!s) return null;
    return zones.find((z) => z.toLowerCase() === s) || zones.find((z) => z.toLowerCase().endsWith('/' + s)) || zones.find((z) => z.toLowerCase().includes(s)) || (valid(v.trim()) ? v.trim() : null);
  };

  const run = () => {
    const tz = resolve(src.value);
    if (!tz || !date.value || !time.value) { status.replaceChildren(msg('bad', 'Choose a date, a time and a known time zone, such as America/Toronto or Toronto.')); return; }
    const at = instant(date.value, time.value, tz);
    const t = +at;
    const base = new Date(t);
    cards.replaceChildren(...places.map((z) => {
      const off = offsetMin(t, z);
      const dayDiff = fmt(t, z, { year: 'numeric', month: '2-digit', day: '2-digit' }) === fmt(t, tz, { year: 'numeric', month: '2-digit', day: '2-digit' }) ? '' : ' (different day)';
      return h('div', { class: 'tzcard' + (z === tz ? ' src' : '') },
        h('div', { class: 'sample' }, cityOf(z) + (z === here ? ' · your time zone' : '')),
        h('b', {}, fmt(base, z, { hour: 'numeric', minute: '2-digit' })),
        h('div', { class: 'sample' }, fmt(base, z, { weekday: 'short', month: 'short', day: 'numeric' }) + dayDiff),
        h('div', { class: 'sample mono' }, api.offset_label(off) + ' · ' + fmt(base, z, { timeZoneName: 'short' }).split(' ').pop()),
        z === here ? null : h('button', { type: 'button', class: 'linkish', 'aria-label': `Remove ${cityOf(z)}`, onclick: () => { places = places.filter((x) => x !== z); run(); } }, 'Remove'));
    }));
    // Meeting planner: 24 hours starting at midnight in the source zone.
    const start = +instant(date.value, '00:00', tz);
    const hours = Array.from({ length: 24 }, (_, i) => start + i * 3600000);
    const sel = Math.max(0, Math.min(23, Math.round((t - start) / 3600000)));
    planner.replaceChildren(h('table', { class: 'tzplan' },
      h('tbody', {}, places.map((z) => h('tr', {}, h('th', {}, cityOf(z)), hours.map((ms, i) => {
        const hr = +parts(ms, z).hour;
        const kind = hr >= 9 && hr < 17 ? 'work' : hr >= 7 && hr < 22 ? 'awake' : 'night';
        return h('td', { class: `${kind}${i === sel ? ' now' : ''}`, title: fmt(ms, z, { weekday: 'short', hour: 'numeric', minute: '2-digit' }), onclick: () => { time.value = fmt(ms, tz, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }); run(); } }, String(hr));
      }))))));
    caption.textContent = `Each column is one hour of ${fmt(base, tz, { weekday: 'long', month: 'long', day: 'numeric' })} in ${cityOf(tz)}, with the local hour in each place. Dark green: 9 to 5. Light green: 7 am to 10 pm. Click an hour to pick it.`;
    const all = hours.filter((ms) => places.every((z) => { const hr = +parts(ms, z).hour; return hr >= 9 && hr < 17; }));
    status.replaceChildren(msg('ok', `Times shown for ${places.length} places. ${all.length ? `Working hours (9 to 5) overlap everywhere at ${all.map((ms) => fmt(ms, tz, { hour: 'numeric' })).join(', ')} ${cityOf(tz)} time.` : 'There is no hour when it is 9 to 5 everywhere; pick the light-green hours, when everyone is awake.'}`), at.skipped ? msg('note', `${time.value} does not exist on that day in ${cityOf(tz)}: the clocks spring forward an hour, so ${fmt(t, tz, { hour: 'numeric', minute: '2-digit' })} is shown.`) : null);
  };
  const addZone = () => { const z = resolve(add.value); if (z && !places.includes(z)) { places.push(z); add.value = ''; run(); } else if (!z) status.replaceChildren(msg('bad', `“${add.value}” is not a time zone name. Try a large city in the same zone, such as Toronto, London or Kolkata.`)); };
  add.addEventListener('keydown', (e) => { if (e.key === 'Enter') addZone(); });
  [date, time].forEach((el) => el.addEventListener('input', run));
  src.addEventListener('change', run);
  const nowBtn = h('button', { type: 'button', onclick: () => { const p = parts(Date.now(), resolve(src.value) || here); date.value = `${p.year}-${p.month}-${p.day}`; time.value = `${p.hour}:${p.minute}`; run(); } }, 'Now');
  app.replaceChildren(list,
    h('div', { class: 'bar' }, date, time, h('span', {}, 'in'), src, nowBtn),
    status, cards,
    h('div', { class: 'bar' }, add, h('button', { type: 'button', onclick: addZone }, 'Add')),
    h('h2', { class: 'calch' }, 'Meeting planner'),
    caption,
    planner);
  run();
});
