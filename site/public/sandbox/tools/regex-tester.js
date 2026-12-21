SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const PRESETS = [
    ['Date (YYYY-MM-DD)', '(?<year>\\d{4})-(?<month>\\d{2})-(?<day>\\d{2})', 'g'],
    ['Email (simple)', '[\\w.+-]+@[\\w-]+(\\.[\\w-]+)+', 'g'],
    ['URL', 'https?://[^\\s/$.?#][^\\s]*', 'gi'],
    ['IPv4 address', '\\b(?:(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\b', 'g'],
    ['Canadian postal code', '\\b[ABCEGHJ-NPRSTVXY]\\d[ABCEGHJ-NPRSTV-Z] ?\\d[ABCEGHJ-NPRSTV-Z]\\d\\b', 'gi'],
    ['Hex colour', '#(?:[0-9a-fA-F]{3}){1,2}\\b', 'g'],
    ['UUID', '\\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\b', 'gi'],
    ['Phone (North America)', '\\(?\\b\\d{3}\\)?[-. ]?\\d{3}[-. ]?\\d{4}\\b', 'g'],
    ['Repeated word', '\\b(\\w+)\\s+\\1\\b', 'gi'],
  ];
  const pattern = h('input', { type: 'text', id: 'pattern', value: PRESETS[0][1], spellcheck: 'false', autocomplete: 'off', 'aria-label': 'Regular expression', style: 'flex:1;min-width:220px;font-family:var(--mono);font-size:15px' });
  const FLAGS = [['g', 'All matches'], ['i', 'Ignore case'], ['m', 'Multiline ^ $'], ['s', 'Dot matches newline'], ['x', 'Extended (ignore spaces)']];
  const flagBoxes = Object.fromEntries(FLAGS.map(([f]) => [f, h('input', { type: 'checkbox', id: 'flag-' + f, checked: f === 'g' })]));
  const flags = () => FLAGS.map(([f]) => (flagBoxes[f].checked ? f : '')).join('');
  const text = h('textarea', { id: 'text', spellcheck: 'false', 'aria-label': 'Test text', style: 'min-height:130px' },
    'Invoice 2041 was issued on 2026-12-17 and is due 2027-01-16.\nThe previous one (2026-11-02) was paid late.\nNot a date: 2026-1-5.');
  const replacement = h('input', { type: 'text', id: 'replacement', placeholder: 'Replace with, e.g. $<day>/$<month>/$<year>', spellcheck: 'false', autocomplete: 'off', 'aria-label': 'Replacement', style: 'flex:1;min-width:220px;font-family:var(--mono)' });
  const status = h('div');
  const preview = h('div', { class: 'hl', 'aria-label': 'Matches highlighted' });
  const table = h('div');
  const replaced = h('div');
  const explained = h('div');
  const preset = h('select', { 'aria-label': 'Common patterns' }, h('option', { value: '' }, 'Common patterns…'), PRESETS.map(([n], i) => h('option', { value: String(i) }, n)));
  preset.addEventListener('change', () => {
    const p = PRESETS[+preset.value];
    if (!p) return;
    pattern.value = p[1];
    FLAGS.forEach(([f]) => (flagBoxes[f].checked = p[2].includes(f)));
    preset.value = '';
    run();
  });
  const asJs = () => `/${pattern.value.replace(/\//g, '\\/')}/${flags().replace('x', '')}`;

  const run = () => {
    const r = SIT.parse(api.test(pattern.value, flags(), text.value));
    if (!r.ok) {
      status.replaceChildren(msg('bad', r.error));
      preview.replaceChildren(text.value); table.replaceChildren(); replaced.replaceChildren();
    } else {
      const n = r.count;
      status.replaceChildren(msg(n ? 'ok' : 'note', n ? `${n}${r.truncated ? '+' : ''} match${n === 1 ? '' : 'es'}${r.groups ? `, ${r.groups} group${r.groups === 1 ? '' : 's'} each` : ''}${r.truncated ? ' (showing the first 1,000)' : ''}` : 'No match'));
      // Highlight: slice the text by the UTF-16 offsets the engine returns.
      const nodes = []; let at = 0;
      r.matches.forEach((m, i) => {
        if (m.start > at) nodes.push(text.value.slice(at, m.start));
        if (m.end > m.start) nodes.push(h('mark', { class: i % 2 ? 'alt' : '', title: `Match ${i + 1}` }, text.value.slice(m.start, m.end)));
        at = Math.max(at, m.end);
      });
      nodes.push(text.value.slice(at));
      preview.replaceChildren(...nodes);
      const names = r.names.map((nm, i) => nm || `Group ${i + 1}`);
      table.replaceChildren(n ? h('div', { class: 'scroll' }, h('table', {},
        h('thead', {}, h('tr', {}, h('th', {}, '#'), h('th', {}, 'Match'), h('th', {}, 'Position'), names.map((nm) => h('th', {}, nm)))),
        h('tbody', {}, r.matches.slice(0, 200).map((m, i) => h('tr', {},
          h('td', { class: 'num' }, String(i + 1)), h('td', { class: 'mono' }, m.text === '' ? '(empty)' : m.text), h('td', { class: 'num' }, `${m.start}–${m.end}`),
          m.groups.map((g) => h('td', { class: 'mono' }, g.text == null ? '—' : g.text))))))) : '');
      if (replacement.value !== '') {
        const rr = SIT.parse(api.replace(pattern.value, flags(), text.value, replacement.value));
        const out = h('textarea', { class: 'out', readonly: true, spellcheck: 'false', 'aria-label': 'Result after replace', style: 'min-height:110px' }, rr.ok ? rr.result : '');
        replaced.replaceChildren(h('h4', {}, `After replace (${rr.replaced || 0} replaced)`), out,
          h('div', { class: 'bar' }, h('button', { type: 'button', onclick: (e) => SIT.copy(out.value, e.target) }, 'Copy result')));
      } else replaced.replaceChildren();
    }
    const ex = SIT.parse(api.explain(pattern.value, flags()));
    explained.replaceChildren(h('h4', {}, 'What the pattern means'), ex.ok
      ? h('div', { class: 'scroll' }, h('table', {}, h('tbody', {}, ex.tokens.map((t) =>
        h('tr', {}, h('td', { class: 'ind' }, '  '.repeat(t.depth) + t.text), h('td', {}, t.meaning))))))
      : msg('bad', ex.error));
  };
  [pattern, text, replacement].forEach((el) => el.addEventListener('input', run));
  Object.values(flagBoxes).forEach((el) => el.addEventListener('change', run));

  app.append(
    h('div', { class: 'bar' }, h('span', { class: 'mono', style: 'font-size:18px;color:var(--muted)' }, '/'), pattern, h('span', { class: 'mono', style: 'font-size:18px;color:var(--muted)' }, '/'), preset),
    h('div', { class: 'bar' }, FLAGS.map(([f, label]) => h('label', { class: 'opt', title: `Flag ${f}` }, flagBoxes[f], h('span', {}, h('b', { class: 'mono' }, f), ' ' + label))),
      h('span', { class: 'grow' }), h('button', { type: 'button', onclick: (e) => SIT.copy(asJs(), e.target) }, 'Copy as /regex/')),
    h('p', { class: 'sample' }, SIT.sampleHint('Sample pattern and text. Replace them with your own.')),
    text, status, preview,
    h('h4', {}, 'Matches and groups'), table,
    h('div', { class: 'bar', style: 'margin-top:12px' }, replacement), replaced,
    explained);
  run();
});
