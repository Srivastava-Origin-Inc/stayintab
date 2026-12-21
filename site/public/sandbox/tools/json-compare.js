SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const left = h('textarea', { id: 'left', spellcheck: 'false', 'aria-label': 'Original JSON' }, JSON.stringify({ order: 'A-1042', status: 'open', total: 125.5, customer: { id: 7, email: 'sample@example.com' }, items: [{ sku: 'A-1', qty: 2 }, { sku: 'B-7', qty: 1 }] }, null, 2));
  const right = h('textarea', { id: 'right', spellcheck: 'false', 'aria-label': 'Changed JSON' }, JSON.stringify({ status: 'paid', order: 'A-1042', total: '125.50', customer: { id: 7 }, items: [{ sku: 'B-7', qty: 1 }, { sku: 'A-1', qty: 3 }], paid_at: '2026-12-17T15:00:00Z' }, null, 2));
  const mode = h('select', { id: 'mode', 'aria-label': 'Array comparison' },
    h('option', { value: 'position' }, 'Arrays by position'), h('option', { value: 'unordered' }, 'Arrays ignoring order'), h('option', { value: 'key', selected: true }, 'Match array items by key'));
  const key = h('input', { type: 'text', id: 'key', value: 'sku', style: 'width:110px;font-family:var(--mono)', 'aria-label': 'Key field' });
  const result = h('div');
  const short = (v) => { if (v === undefined) return ''; const s = JSON.stringify(v); return s.length > 120 ? s.slice(0, 117) + '…' : s; };
  const label = { changed: 'changed', added: 'added', removed: 'removed', type: 'type changed' };
  const run = () => {
    key.disabled = mode.value !== 'key';
    const opts = { ignore_array_order: mode.value === 'unordered', array_key: mode.value === 'key' && key.value.trim() ? key.value.trim() : null };
    const r = SIT.parse(api.compare(left.value, right.value, JSON.stringify(opts)));
    if (!r.ok) { result.replaceChildren(msg('bad', `${r.side === 'left' ? 'Original' : 'Changed'} JSON, line ${r.line}, column ${r.column}: ${r.error}`)); return; }
    if (r.equal) { result.replaceChildren(msg('ok', 'The two documents are equal (key order and number format ignored).')); return; }
    const s = r.summary;
    result.replaceChildren(
      msg('note', `${r.total} difference${r.total === 1 ? '' : 's'}: ${s.changed} changed, ${s.type} type changed, ${s.added} added, ${s.removed} removed${r.truncated ? ' (first 2,000 shown)' : ''}.`),
      h('div', { class: 'scroll' }, h('table', {},
        h('thead', {}, h('tr', {}, h('th', {}, 'Change'), h('th', {}, 'Path'), h('th', {}, 'Original'), h('th', {}, 'Changed'))),
        h('tbody', {}, r.diffs.map((d) => h('tr', { class: d.kind === 'added' ? 'match' : '' },
          h('td', {}, h('span', { class: d.kind === 'added' ? 'pass' : d.kind === 'changed' ? '' : 'fail' }, label[d.kind])),
          h('td', { class: 'mono' }, d.path), h('td', { class: 'mono' }, d.kind === 'added' ? '' : short(d.left)), h('td', { class: 'mono' }, d.kind === 'removed' ? '' : short(d.right))))))));
  };
  [left, right, key].forEach((el) => el.addEventListener('input', run));
  mode.addEventListener('change', run);
  app.append(
    h('p', { class: 'sample' }, SIT.sampleHint('Sample documents. Replace them with your own.')),
    h('div', { class: 'two' }, left, right),
    h('div', { class: 'bar', style: 'margin-top:10px' }, mode, h('label', { class: 'opt' }, 'Key', key)),
    result);
  run();
});
