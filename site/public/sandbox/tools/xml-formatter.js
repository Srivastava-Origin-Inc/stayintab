SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const sample = '<?xml version="1.0"?>\n<order id="1042"><customer><name>Example Co</name></customer><items><item sku="A-1" qty="2"/><item sku="B-7" qty="1"/></items></order>';
  const input = h('textarea', { id: 'in', spellcheck: 'false', 'aria-label': 'XML input' }, sample);
  const out = h('textarea', { id: 'out', class: 'out', spellcheck: 'false', readonly: true, 'aria-label': 'Result' });
  const indent = h('select', { id: 'indent', 'aria-label': 'Indent' },
    h('option', { value: '2', selected: true }, '2 spaces'), h('option', { value: '4' }, '4 spaces'));
  const status = h('div');
  const show = (r) => {
    if (r.ok) { out.value = r.output; status.replaceChildren(msg('ok', 'Well-formed XML')); }
    else { out.value = ''; status.replaceChildren(msg('bad', `Line ${r.line}, column ${r.column}: ${r.error}`)); }
  };
  const format = () => show(SIT.parse(api.format(input.value, +indent.value)));
  const minify = () => show(SIT.parse(api.minify(input.value)));
  app.append(
    h('div', { class: 'bar' },
      h('button', { type: 'button', class: 'primary', onclick: format }, 'Format'),
      h('button', { type: 'button', onclick: minify }, 'Minify'), indent,
      SIT.fileButton('Open file', '.xml,text/xml,application/xml,text/plain', (f) => { input.value = f.text; format(); }),
      h('span', { class: 'grow' }),
      h('button', { type: 'button', onclick: (e) => SIT.copy(out.value, e.target) }, 'Copy'),
      h('button', { type: 'button', onclick: () => SIT.save(out.value, 'formatted.xml', 'application/xml') }, 'Save')),
    h('p', { class: 'sample' }, SIT.sampleHint('Sample data. Replace it with your own.')),
    h('div', { class: 'two' }, input, out), status);
  format();
});
