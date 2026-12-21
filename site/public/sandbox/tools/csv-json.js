SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const SAMPLE = 'id,name,city,amount,active\n00123,"Sample, Ana",Toronto,125.50,true\n00124,Ben Example,Montréal,80,false\n00125,Chen Demo,Calgary,,true\n00126,Dee Test,Halifax,42.10\n';
  let mode = 'csv';
  const input = h('textarea', { id: 'in', spellcheck: 'false', 'aria-label': 'Input', style: 'min-height:150px' }, SAMPLE);
  const delim = h('select', { id: 'delim', 'aria-label': 'Delimiter' }, [['auto', 'Detect delimiter'], [',', 'Comma'], [';', 'Semicolon'], ['\t', 'Tab'], ['|', 'Pipe']].map(([v, t]) => h('option', { value: v }, t)));
  const noHeader = h('input', { type: 'checkbox', id: 'nohead' });
  const shape = h('select', { id: 'shape', 'aria-label': 'JSON shape' }, h('option', { value: 'objects' }, 'Array of objects'), h('option', { value: 'arrays' }, 'Array of arrays'));
  const infer = h('input', { type: 'checkbox', id: 'infer', checked: true });
  const view = h('div');
  const out = h('textarea', { id: 'out', class: 'out', readonly: true, spellcheck: 'false', 'aria-label': 'Result', style: 'min-height:180px' });
  const csvOpts = h('span', { class: 'bar', style: 'margin:0' }, h('label', { class: 'opt' }, noHeader, 'No header row'), shape, h('label', { class: 'opt' }, infer, 'Detect numbers and true/false'));
  const tabs = [['csv', 'CSV → JSON'], ['json', 'JSON → CSV']].map(([m, t]) => h('button', { type: 'button', 'data-mode': m, onclick: () => { if (mode !== m) { if (out.value) input.value = out.value; mode = m; } sync(); run(); } }, t));
  const sync = () => { tabs.forEach((t) => t.classList.toggle('primary', t.dataset.mode === mode)); csvOpts.hidden = mode !== 'csv'; };
  const opts = () => JSON.stringify({ delimiter: delim.value, no_header: noHeader.checked, shape: shape.value, infer: infer.checked, preview: 200 });
  const run = () => {
    if (mode === 'json') {
      const r = SIT.parse(api.from_json(input.value, delim.value === 'auto' ? ',' : delim.value));
      if (!r.ok) { out.value = ''; view.replaceChildren(msg('bad', r.error)); return; }
      out.value = r.output;
      view.replaceChildren(msg('ok', `${r.rows} rows, ${r.columns} columns.`));
      return;
    }
    const v = SIT.parse(api.view(input.value, opts()));
    if (!v.ok) { out.value = ''; view.replaceChildren(msg('bad', (v.line ? `Line ${v.line}: ` : '') + v.error)); return; }
    const t = SIT.parse(api.to_json(input.value, opts()));
    out.value = t.ok ? t.output : '';
    view.replaceChildren(
      msg('ok', `${v.total_rows.toLocaleString()} rows × ${v.header.length} columns · ${v.delimiter}-separated · ${v.empty_cells} empty cell${v.empty_cells === 1 ? '' : 's'}${v.total_rows > v.rows.length ? ` · first ${v.rows.length} rows shown` : ''}`),
      ...v.warnings.map((w) => msg('bad', w)),
      h('div', { class: 'scroll', style: 'max-height:320px;overflow:auto' }, h('table', {},
        h('thead', {}, h('tr', {}, h('th', {}, '#'), v.columns.map((c) => h('th', { title: `${c.type} · ${c.filled} filled · ${c.distinct} distinct` }, c.name, h('div', { class: 'sample', style: 'font-weight:400' }, `${c.type} · ${c.filled} filled`))))),
        h('tbody', {}, v.rows.map((r, i) => h('tr', {}, h('td', { class: 'num sample' }, String(i + 1)), v.header.map((_, j) => h('td', { class: v.columns[j].type === 'number' ? 'num' : '' }, r[j] ?? ''))))))));
  };
  [input].forEach((el) => el.addEventListener('input', run));
  [delim, noHeader, shape, infer].forEach((el) => el.addEventListener('change', run));
  app.append(
    h('div', { class: 'bar' }, ...tabs, delim, csvOpts,
      SIT.fileButton('Open file', '.csv,.tsv,.txt,.json,text/csv,application/json', (f) => { input.value = f.text; mode = /\.json$/i.test(f.name) ? 'json' : 'csv'; sync(); run(); })),
    h('p', { class: 'sample' }, SIT.sampleHint('Sample data with an empty cell and a short row. Replace it with your own.')),
    input, view,
    h('div', { class: 'bar', style: 'margin-top:12px' }, h('strong', {}, 'Result'), h('span', { class: 'grow' }),
      h('button', { type: 'button', onclick: (e) => SIT.copy(out.value, e.target) }, 'Copy'),
      h('button', { type: 'button', onclick: () => SIT.save(out.value, mode === 'csv' ? 'data.json' : 'data.csv', mode === 'csv' ? 'application/json' : 'text/csv') }, 'Save')),
    out);
  sync(); run();
});
