SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const sample = '{\n  "id": "ord_1042",\n  "amount": 125.5,\n  "currency": "CAD",\n  "items": [{"sku": "A-1", "qty": 2},],\n  "paid": true\n}';
  const input = h('textarea', { id: 'in', spellcheck: 'false', 'aria-label': 'JSON input' }, sample);
  const out = h('textarea', { id: 'out', class: 'out', spellcheck: 'false', readonly: true, 'aria-label': 'Result' });
  const indent = h('select', { id: 'indent', 'aria-label': 'Indent' },
    h('option', { value: '2', selected: true }, '2 spaces'), h('option', { value: '4' }, '4 spaces'), h('option', { value: '0' }, 'Tabs'));
  const status = h('div');
  let lastErr = null;
  const show = (r) => {
    lastErr = null;
    if (r.ok) {
      out.value = r.output;
      const d = r.duplicates || [];
      const where = (x) => `"${x.key}" in ${x.path} (line ${x.line})`;
      status.replaceChildren(msg('ok', `Valid JSON · ${r.output.length.toLocaleString()} characters`),
        d.length ? msg('warn', `Duplicate key${d.length === 1 ? '' : 's'}: ${d.slice(0, 5).map(where).join('; ')}${d.length > 5 ? `; and ${d.length - 5} more` : ''}. `
          + 'Both copies are kept here, but most programs read only the last one, so the earlier value is usually lost.') : '');
    } else {
      lastErr = r;
      out.value = '';
      status.replaceChildren(msg('bad', `Line ${r.line}, column ${r.column}: ${r.error}`),
        h('button', { type: 'button', onclick: goto }, 'Go to error'));
    }
  };
  const goto = () => {
    if (!lastErr) return;
    const lines = input.value.split('\n');
    let pos = 0;
    for (let i = 0; i < lastErr.line - 1 && i < lines.length; i++) pos += lines[i].length + 1;
    pos += Math.max(0, lastErr.column - 1);
    input.focus(); input.setSelectionRange(Math.max(0, pos - 1), pos + 1);
  };
  const format = () => show(SIT.parse(api.format(input.value, +indent.value)));
  const minify = () => show(SIT.parse(api.minify(input.value)));
  app.append(
    h('div', { class: 'bar' },
      h('button', { type: 'button', class: 'primary', onclick: format }, 'Format'),
      h('button', { type: 'button', onclick: minify }, 'Minify'), indent,
      SIT.fileButton('Open file', '.json,application/json,text/plain', (f) => { input.value = f.text; format(); }),
      h('span', { class: 'grow' }),
      h('button', { type: 'button', onclick: (e) => SIT.copy(out.value, e.target) }, 'Copy'),
      h('button', { type: 'button', onclick: () => SIT.save(out.value, 'formatted.json', 'application/json') }, 'Save')),
    h('p', { class: 'sample' }, SIT.sampleHint('Sample data with a deliberate error. Replace it with your own.')),
    h('div', { class: 'two' }, input, out), status);
  format();
});
