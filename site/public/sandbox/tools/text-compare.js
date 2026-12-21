SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const left = h('textarea', { id: 'left', spellcheck: 'false', 'aria-label': 'Original text' },
    'host = db.internal\nport = 5432\npool_size = 10\ntimeout = 30s\nretries = 3\nlog_level = info');
  const right = h('textarea', { id: 'right', spellcheck: 'false', 'aria-label': 'Changed text' },
    'host = db.internal\nport = 5433\npool_size = 10\ntimeout = 45s\nretries = 3\nlog_level = info\ntls = required');
  const trim = h('input', { type: 'checkbox', id: 'trim' });
  const icase = h('input', { type: 'checkbox', id: 'icase' });
  const fold = h('input', { type: 'checkbox', id: 'fold', checked: true });
  const result = h('div');
  const run = () => {
    const r = SIT.parse(api.compare(left.value, right.value, JSON.stringify({ trim: trim.checked, ignore_case: icase.checked, context: fold.checked ? 3 : 0 })));
    const s = r.stats;
    const head = r.identical ? msg('ok', 'The texts are identical' + (trim.checked || icase.checked ? ' (with the options chosen)' : '') + '.')
      : msg('note', `${s.removed} line${s.removed === 1 ? '' : 's'} removed, ${s.added} added, ${s.same} unchanged.`);
    const rows = r.rows.map((row) => {
      if (row.tag === 'skip') return h('tr', { class: 'skip' }, h('td', { colspan: 4 }, `… ${row.count} unchanged lines …`));
      const sign = row.tag === 'insert' ? '+' : row.tag === 'delete' ? '−' : ' ';
      const text = h('td', {}, row.parts.map((p) => (p.em ? h('em', {}, p.t) : p.t)));
      return h('tr', { class: row.tag }, h('td', { class: 'ln' }, row.old ?? ''), h('td', { class: 'ln' }, row.new ?? ''), h('td', { class: 'ln' }, sign), text);
    });
    result.replaceChildren(head, h('div', { class: 'scroll' }, h('table', { class: 'diff' }, h('tbody', {}, rows))));
  };
  app.append(
    h('p', { class: 'sample' }, SIT.sampleHint('Sample config files. Replace them with your own.')),
    h('div', { class: 'two' }, left, right),
    h('div', { class: 'bar', style: 'margin-top:10px' },
      h('button', { type: 'button', class: 'primary', onclick: run }, 'Compare'),
      h('label', { class: 'opt' }, trim, 'Ignore surrounding spaces'),
      h('label', { class: 'opt' }, icase, 'Ignore case'),
      h('label', { class: 'opt' }, fold, 'Fold unchanged lines')),
    result);
  [trim, icase, fold].forEach((c) => c.addEventListener('change', run));
  run();
});
