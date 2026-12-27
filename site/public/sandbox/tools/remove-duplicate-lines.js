SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset;
  const sample = 'alex@example.com\nsam@example.com\nAlex@Example.com\npriya@example.com\nsam@example.com \njordan@example.com\n\npriya@example.com\nlee@example.com\nsam@example.com';
  const input = h('textarea', { id: 'in', spellcheck: 'false', 'aria-label': 'Lines' }, P.sample || sample);
  const out = h('textarea', { id: 'out', class: 'out', spellcheck: 'false', readonly: true, 'aria-label': 'Result' });
  const mode = h('select', { id: 'mode', 'aria-label': 'What to keep' }, [['dedupe', 'Keep one copy of each line'], ['unique', 'Keep only lines that appear once'], ['dupes', 'List only the lines that repeat']].map(([v, l]) => h('option', { value: v, selected: v === (P.mode || 'dedupe') }, l)));
  const opt = (id, label, on) => { const c = h('input', { type: 'checkbox', id, checked: on }); return [c, h('label', { class: 'opt', for: id }, c, ' ' + label)]; };
  const [ci, ciL] = opt('ci', 'Ignore case', true);
  const [sp, spL] = opt('spaces', 'Ignore extra spaces', true);
  const [last, lastL] = opt('last', 'Keep the last copy', false);
  const [blank, blankL] = opt('blank', 'Remove empty lines', true);
  const status = h('div');
  const top = h('div');
  const run = () => {
    const r = SIT.parse(api.dedupe(input.value, JSON.stringify({ ci: ci.checked, spaces: sp.checked, keep_last: last.checked, drop_blank: blank.checked, mode: mode.value })));
    if (!r.ok) { status.replaceChildren(msg('bad', r.error)); return; }
    out.value = r.output;
    const s = (n, w) => `${n.toLocaleString()} ${w}${n === 1 ? '' : 's'}`;
    const head = mode.value === 'dedupe'
      ? (r.removed ? `Removed ${s(r.removed, 'duplicate line')}: ${r.lines_in.toLocaleString()} lines down to ${r.lines_out.toLocaleString()}.` : 'No duplicate lines found.')
      : mode.value === 'unique' ? `${s(r.lines_out, 'line')} appear${r.lines_out === 1 ? 's' : ''} only once.` : `${s(r.lines_out, 'line')} appear${r.lines_out === 1 ? 's' : ''} more than once.`;
    status.replaceChildren(msg('ok', head + (r.blank_removed ? ` ${s(r.blank_removed, 'empty line')} removed.` : '')));
    top.replaceChildren(...(r.top.length ? [h('h4', {}, `Lines that repeat${r.groups > r.top.length ? ` (top ${r.top.length} of ${r.groups})` : ''}`),
      h('div', { class: 'scroll' }, h('table', { class: 'results' }, h('thead', {}, h('tr', {}, h('th', {}, 'Line'), h('th', {}, 'Copies'))),
        h('tbody', {}, r.top.map((d) => h('tr', {}, h('td', { class: 'mono' }, d.line), h('td', { class: 'num' }, String(d.count)))))))] : []));
  };
  [mode, ci, sp, last, blank].forEach((el) => el.addEventListener('change', run));
  let t; input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 200); });
  app.append(
    h('div', { class: 'bar' }, mode),
    h('div', { class: 'bar' }, ciL, spL, lastL, blankL),
    h('p', { class: 'sample' }, SIT.sampleHint('A sample email list is loaded. Paste your own lines over it.')),
    h('div', { class: 'two' }, SIT.captioned('Your lines', input), SIT.captioned('Result', out)),
    status,
    h('div', { class: 'bar' },
      h('button', { type: 'button', class: 'primary', onclick: (e) => SIT.copy(out.value, e.target) }, 'Copy result'),
      h('button', { type: 'button', onclick: () => out.value && SIT.save(out.value, 'unique-lines.txt', 'text/plain') }, 'Save .txt'),
      SIT.fileButton('Open file', '.txt,text/plain,.csv', (f) => { input.value = f.text; run(); })),
    top,
    h('p', { class: 'sample' }, 'Lines keep their original order and are not sorted. For a CSV file where only some columns should count, use Remove duplicate rows.'));
  run();
});
