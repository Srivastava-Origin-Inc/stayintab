SIT.mount((app, api) => {
  const { h, msg } = SIT;
  // Synthetic sample, built field by field: the originator, people and accounts are invented.
  const pad = (s, w) => String(s).padEnd(w).slice(0, w);
  const zp = (n, w) => String(n).padStart(w, '0');
  const head = (kind, n) => kind + zp(n, 9) + pad('EXAMPLECO1', 10) + '0042';
  const seg = (cents, routing, acct, name, xref) => '200' + zp(cents, 10) + '026365' + routing + pad(acct, 12) + zp(0, 22) + '000' + pad('EXAMPLE CO', 15) + pad(name, 30)
    + pad('EXAMPLE PAYROLL COMPANY LTD', 30) + pad('EXAMPLECO1', 10) + pad(xref, 19) + '000312345' + pad('1234567', 12) + pad('', 15 + 22 + 2 + 11);
  const sample = [
    pad(head('A', 1) + '026362' + '00310' + pad('', 20) + 'CAD', 1464),
    pad(head('C', 2) + seg(185025, '000412345', '1234567', 'JANE SAMPLE', 'PAY-2026-12-1') + seg(142060, '000367890', '7654321', 'ALEX EXAMPLE', 'PAY-2026-12-2')
      + seg(98000, '081500001', '55501234', 'SAM PLACEHOLDER', 'PAY-2026-12-3'), 1464),
    pad(head('Z', 3) + zp(0, 14) + zp(0, 8) + zp(425085, 14) + zp(3, 8) + zp(0, 44), 1464),
  ].join('\r\n');
  const input = h('textarea', { id: 'in', spellcheck: 'false', wrap: 'off', 'aria-label': 'CPA 005 file', style: 'min-height:150px;font-family:var(--mono);font-size:12px;white-space:pre;overflow-x:auto' }, sample);
  const result = h('div');
  let rows = null, fileLabel = 'cpa005';
  const exportBtn = h('button', { type: 'button', hidden: true, onclick: () => { if (rows) SIT.save(SIT.csv(rows), SIT.fileName(fileLabel, 'cpa005') + '-payments.csv', 'text/csv'); } }, 'Export CSV');
  const val = (v) => (v == null ? '' : String(v));
  const line = (c) => h('div', {}, h('span', { class: c.pass ? 'pass' : 'fail' }, c.pass ? '✓ ' : '✗ '), c.name, ' — ', h('span', { class: 'mono' }, c.detail));
  const checks = (list) => (!list.length ? [] : list.every((c) => c.pass)
    ? [h('details', {}, h('summary', {}, h('span', { class: 'pass' }, '✓ '), `All ${list.length} trailer checks pass`), ...list.map(line))]
    : [...list.filter((c) => !c.pass), ...list.filter((c) => c.pass)].map(line));
  const kinds = { C: 'credit', D: 'debit', I: 'returned credit', J: 'returned debit', E: 'credit correction', F: 'debit correction' };
  const view = () => {
    const r = SIT.parse(api.view(input.value));
    if (!r.ok) { rows = null; exportBtn.hidden = true; result.replaceChildren(msg('bad', r.error)); return; }
    const hd = r.header || {};
    fileLabel = [hd.originator, hd.file_number].filter(Boolean).join('-') || 'cpa005';
    rows = [['Record', 'Segment', 'Kind', 'Transaction type', 'Amount', 'Due date', 'Institution', 'Transit', 'Bank', 'Account', 'Name', 'Cross reference', 'Originator short name', 'Originator long name', 'Return institution', 'Return account', 'Sundry']];
    r.transactions.forEach((t) => rows.push([t.record, t.segment, kinds[t.kind] || t.kind, t.type, t.amount, t.due_date, t.institution, t.transit, t.institution_name || '', t.account, t.name, t.cross_reference, t.short_name, t.long_name, t.return_institution, t.return_account, t.sundry]));
    exportBtn.hidden = rows.length < 2;
    const out = [r.valid
      ? msg('ok', `Every total matches: ${[r.credit_count && `${r.credit_count} credit${r.credit_count === 1 ? '' : 's'} for ${r.credits}`, r.debit_count && `${r.debit_count} debit${r.debit_count === 1 ? '' : 's'} for ${r.debits}`].filter(Boolean).join(', ') || 'no payments'}.`)
      : msg('bad', `${r.problems.length} problem${r.problems.length === 1 ? '' : 's'} found${r.checks.some((c) => !c.pass) ? ', and the trailer totals do not match' : ''}. Details below.`)];
    if (r.header) out.push(h('dl', { class: 'kv' },
      h('dt', {}, 'Originator'), h('dd', { class: 'mono' }, val(hd.originator)),
      h('dt', {}, 'File'), h('dd', {}, `number ${val(hd.file_number)} · created ${val(hd.created)}${hd.currency ? ' · ' + hd.currency : ''}`),
      h('dt', {}, 'Data centre'), h('dd', { class: 'mono' }, val(hd.data_centre))));
    if (r.problems.length) out.push(h('h4', {}, 'Problems'), ...r.problems.map((p) => msg('bad', `Record ${p.record}: ${p.msg}`)));
    if (r.warnings.length) out.push(h('h4', {}, 'Warnings'), ...r.warnings.map((p) => msg('note', `Record ${p.record}: ${p.msg}`)));
    if (r.checks.length) out.push(h('h4', {}, 'Trailer'), ...checks(r.checks));
    if (r.transactions.length) out.push(h('h4', {}, `Payments (${r.transactions.length})`), h('div', { class: 'scroll' }, h('table', { class: 'withdetail' },
      h('thead', {}, h('tr', {}, ['Name', 'Institution', 'Transit', 'Account', 'Amount', 'Due'].map((t) => h('th', {}, t)))),
      h('tbody', {}, r.transactions.flatMap((t) => [
        h('tr', { class: 'hasdetail' }, h('td', {}, val(t.name)), h('td', { class: 'mono' }, t.institution + (t.institution_name ? ' ' + t.institution_name : '')),
          h('td', { class: 'mono' }, val(t.transit)), h('td', { class: 'mono' }, val(t.account)), h('td', { class: 'num' }, (t.credit ? '' : '−') + val(t.amount)), h('td', {}, val(t.due_date))),
        h('tr', { class: 'detail' }, h('td', { colspan: '6' }, [`record ${t.record}, segment ${t.segment}`, `${kinds[t.kind] || t.kind}, type ${t.type}`, t.cross_reference && `reference ${t.cross_reference}`, t.long_name || t.short_name].filter(Boolean).join(' · ')))])))));
    result.replaceChildren(...out);
  };
  app.append(
    h('div', { class: 'bar' },
      h('button', { type: 'button', class: 'primary', onclick: view }, 'Check'),
      SIT.fileButton('Open file', '.txt,.dat,.cpa,.005,.aft,text/plain', (f) => { input.value = f.text; view(); }),
      h('button', { type: 'button', onclick: () => { input.value = sample; view(); } }, 'Sample'),
      h('span', { class: 'grow' }), exportBtn),
    h('p', { class: 'sample' }, SIT.sampleHint('Synthetic sample file: the originator, people and accounts are invented.')),
    input, result);
  view();
});
