SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset;
  const sample = "-- Top customers this year\nselect c.id, c.name, count(o.id) as orders, sum(o.total) as spent from customers c join orders o on o.customer_id = c.id where o.created_at >= '2026-01-01' and o.status in ('paid', 'shipped') group by c.id, c.name having sum(o.total) > 1000 order by spent desc limit 20;";
  const input = h('textarea', { id: 'in', spellcheck: 'false', 'aria-label': 'SQL input' }, P.sample || sample);
  const out = h('textarea', { id: 'out', class: 'out', spellcheck: 'false', readonly: true, 'aria-label': 'Result' });
  const sel = (id, label, opts, value) => h('select', { id, 'aria-label': label }, opts.map(([v, l]) => h('option', { value: v, selected: v === value }, l)));
  const indent = sel('indent', 'Indent', [['2', '2 spaces'], ['4', '4 spaces'], ['0', 'Tabs']], '2');
  const kcase = sel('case', 'Keywords', [['1', 'KEYWORDS UPPER'], ['2', 'keywords lower'], ['0', 'Keywords as typed']], P.case || '1');
  const dialect = sel('dialect', 'SQL dialect', [['generic', 'Standard SQL'], ['postgresql', 'PostgreSQL'], ['mysql', 'MySQL / MariaDB'], ['sqlserver', 'SQL Server']], P.dialect || 'generic');
  const compact = h('input', { type: 'checkbox', id: 'compact' });
  const status = h('div');
  let mode = 'format';

  const show = (r) => {
    if (r.ok) {
      out.value = r.output;
      const n = r.statements;
      status.replaceChildren(msg('ok', `${mode === 'format' ? 'Formatted' : 'Minified'} · ${n} statement${n === 1 ? '' : 's'} · ${r.output.length.toLocaleString()} characters. Only spacing${kcase.value !== '0' && mode === 'format' ? ' and keyword case' : ''} changed.`));
    } else {
      out.value = '';
      status.replaceChildren(msg('bad', r.error));
    }
  };
  const format = () => { mode = 'format'; show(SIT.parse(api.format(input.value, +indent.value, +kcase.value, dialect.value, compact.checked))); };
  const minify = () => { mode = 'minify'; show(SIT.parse(api.minify(input.value, dialect.value))); };
  const again = () => (mode === 'format' ? format() : minify());
  [indent, kcase, dialect].forEach((el) => el.addEventListener('change', again));
  compact.addEventListener('change', format);
  // Re-format as the person types, after a pause.
  let t; input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(again, 400); });

  app.append(
    h('div', { class: 'bar' },
      h('button', { type: 'button', class: 'primary', onclick: format }, 'Format'),
      h('button', { type: 'button', onclick: minify }, 'Minify'),
      SIT.fileButton('Open file', '.sql,text/plain,application/sql', (f) => { input.value = f.text; again(); }),
      h('span', { class: 'grow' }),
      h('button', { type: 'button', onclick: (e) => SIT.copy(out.value, e.target) }, 'Copy'),
      h('button', { type: 'button', onclick: () => out.value && SIT.save(out.value, mode === 'format' ? 'formatted.sql' : 'minified.sql', 'text/plain') }, 'Save')),
    h('div', { class: 'bar' }, dialect, kcase, indent, h('label', { class: 'opt' }, compact, ' Short lists on one line')),
    h('p', { class: 'sample' }, SIT.sampleHint('A sample query is loaded. Paste your own over it.')),
    h('div', { class: 'two' }, input, out), status,
    h('p', { class: 'sample' }, 'Every result is checked against your SQL before it is shown: text in quotes, comments and names stay exactly as written, and if anything else would change, the tool says so instead.'));
  format();
});
