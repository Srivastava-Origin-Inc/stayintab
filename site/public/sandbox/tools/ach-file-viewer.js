SIT.mount((app, api) => {
  const { h, msg } = SIT;
  // Synthetic sample: invented companies, people, accounts and routing numbers (check digits right).
  // Records are padded back to 94 characters here, so trailing spaces cannot be lost in editing.
  const sample = [
    '101 02888888011234567892612280930A094101SAMPLE BANK            EXAMPLE PAYROLL CO',
    '5220EXAMPLE PAYROLL                     1123456789PPDPAYROLL         261231   1028888880000001',
    '622123456780000111222333     0000185025EMP-0001       JANE SAMPLE             0028888880001001',
    '6322222222264455667788       0000142060EMP-0002       ALEX EXAMPLE            0028888880001002',
    '62211111111890011223         0000098000EMP-0003       SAM PLACEHOLDER         0028888880001003',
    '6230666666665566778899       0000000000EMP-0004       RIVER TEST              0028888880001004',
    '822000000400523456770000000000000000004250851123456789                         028888880000001',
    '5225EXAMPLE PAYROLL                     1123456789CCDSUPPLIES        261231   1028888880000002',
    '6270444444447700112233       0000042550INV-2026-118   SAMPLE SUPPLY CO        1028888880002001',
    '705INVOICE 2026-118 OFFICE SUPPLIES                                                00010002001',
    '822500000200044444440000000425500000000000001123456789                         028888880000002',
    '9000002000002000000060056790121000000042550000000425085',
    '9999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999',
    '9999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999',
    '9999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999',
    '9999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999',
    '9999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999',
    '9999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999',
    '9999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999',
    '9999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999999',
  ].map((l) => l.padEnd(94)).join('\n');
  const input = h('textarea', { id: 'in', spellcheck: 'false', wrap: 'off', 'aria-label': 'ACH file', style: 'min-height:200px;font-family:var(--mono);font-size:12px;white-space:pre;overflow-x:auto' }, sample);
  const result = h('div');
  let rows = null, fileLabel = 'ach';
  const exportBtn = h('button', { type: 'button', hidden: true, onclick: () => { if (rows) SIT.save(SIT.csv(rows), SIT.fileName(fileLabel, 'ach') + '-entries.csv', 'text/csv'); } }, 'Export CSV');
  const val = (v) => (v == null ? '' : String(v));
  const table = (cols, list) => h('div', { class: 'scroll' }, h('table', { class: 'withdetail' },
    h('thead', {}, h('tr', {}, cols.map(([label]) => h('th', {}, label)))),
    h('tbody', {}, list.flatMap((e) => {
      const row = h('tr', {}, cols.map(([, get, cls]) => h('td', { class: cls || '' }, get(e))));
      const extra = (e.addenda || []).map((a) => {
        if (a.return_reason) return `Return ${a.return_reason}${a.return_meaning ? ': ' + a.return_meaning : ''} · original trace ${a.original_trace}`;
        if (a.change_code) return `Change ${a.change_code}${a.change_meaning ? ': ' + a.change_meaning : ''} · corrected data ${a.corrected_data}`;
        return `Addenda ${a.type}: ${a.info}`;
      });
      const bits = [e.code_meaning ? `${e.code}: ${e.code_meaning}` : '', `trace ${e.trace}`, ...extra].filter(Boolean);
      row.classList.add('hasdetail');
      return [row, h('tr', { class: 'detail' }, h('td', { colspan: String(cols.length) }, bits.join(' · ')))];
    }))));
  const line = (c) => h('div', {}, h('span', { class: c.pass ? 'pass' : 'fail' }, c.pass ? '✓ ' : '✗ '), c.name, ' — ', h('span', { class: 'mono' }, c.detail));
  // All passing: one line, details on request. Any failing: every check, failures first.
  const checks = (list) => {
    list = list || [];
    if (!list.length) return [];
    if (list.every((c) => c.pass)) return [h('details', {}, h('summary', {}, h('span', { class: 'pass' }, '✓ '), `All ${list.length} control checks pass`), ...list.map(line))];
    return [...list.filter((c) => !c.pass), ...list.filter((c) => c.pass)].map(line);
  };
  const issues = (list, kind) => list.map((p) => msg(kind, `Line ${p.line}: ${p.msg}`));
  const view = () => {
    const r = SIT.parse(api.view(input.value));
    if (!r.ok) { rows = null; exportBtn.hidden = true; result.replaceChildren(msg('bad', r.error)); return; }
    const hd = r.header || {};
    fileLabel = [hd.origin_name, hd.created].filter(Boolean).join('-') || 'ach';
    rows = [['Batch', 'Company', 'SEC', 'Effective date', 'Code', 'Type', 'Credit or debit', 'Routing', 'Account', 'Amount', 'ID', 'Name', 'Trace', 'Addenda']];
    r.batches.forEach((b) => b.entries.forEach((e) => rows.push([b.header.batch_number, b.header.company_name, b.header.sec, b.header.effective_date, e.code, e.code_meaning, e.credit == null ? '' : e.credit ? 'credit' : 'debit', e.routing, e.account, e.amount, e.id, e.name, e.trace,
      (e.addenda || []).map((a) => a.return_reason || a.change_code || a.info || '').join(' | ')])));
    exportBtn.hidden = rows.length < 2;
    const out = [r.valid
      ? msg('ok', `Every count and total matches: ${r.batches.length} batch${r.batches.length === 1 ? '' : 'es'}, ${r.entries} entr${r.entries === 1 ? 'y' : 'ies'}, credits ${r.credits}, debits ${r.debits}.`)
      : msg('bad', `${r.problems.length} problem${r.problems.length === 1 ? '' : 's'} found${(r.checks || []).some((c) => !c.pass) || r.batches.some((b) => (b.checks || []).some((c) => !c.pass)) ? ', and some control totals do not match' : ''}. Details below.`)];
    if (r.header) out.push(h('dl', { class: 'kv' },
      h('dt', {}, 'From'), h('dd', {}, `${val(hd.origin_name)} (${val(hd.origin)})`),
      h('dt', {}, 'To'), h('dd', {}, `${val(hd.destination_name)} (${val(hd.destination)})`),
      h('dt', {}, 'Created'), h('dd', {}, `${val(hd.created)} ${val(hd.time)} · file ID ${val(hd.file_id_modifier)}`)));
    if (r.problems.length) out.push(h('h4', {}, 'Problems'), ...issues(r.problems, 'bad'));
    if (r.warnings.length) out.push(h('h4', {}, 'Warnings'), ...issues(r.warnings, 'note'));
    if (r.checks.length) out.push(h('h4', {}, 'File control'), ...checks(r.checks));
    r.batches.forEach((b) => {
      const bh = b.header;
      out.push(h('h4', {}, `Batch ${val(bh.batch_number)} · ${val(bh.company_name) || 'IAT'} · ${val(bh.sec)} ${val(bh.description)} · effective ${val(bh.effective_date)}`));
      out.push(h('p', { class: 'sample' }, [bh.sec_meaning, bh.service_meaning && `service class ${bh.service_class}: ${bh.service_meaning}`, `company ID ${val(bh.company_id)}`, `credits ${b.credits}, debits ${b.debits}`].filter(Boolean).join(' · ')));
      out.push(...checks(b.checks));
      out.push(table([
        ['Code', (e) => val(e.code), 'mono'], ['Name', (e) => val(e.name)], ['Routing', (e) => val(e.routing), 'mono'],
        ['Account', (e) => val(e.account), 'mono'], ['Amount', (e) => (e.amount == null ? '' : (e.credit === false ? '−' : '') + e.amount), 'num'], ['ID', (e) => val(e.id), 'mono']], b.entries));
    });
    result.replaceChildren(...out);
  };
  app.append(
    h('div', { class: 'bar' },
      h('button', { type: 'button', class: 'primary', onclick: view }, 'Check'),
      SIT.fileButton('Open file', '.ach,.txt,.dat,text/plain', (f) => { input.value = f.text; view(); }),
      h('button', { type: 'button', onclick: () => { input.value = sample; view(); } }, 'Sample'),
      h('span', { class: 'grow' }), exportBtn),
    h('p', { class: 'sample' }, SIT.sampleHint('Synthetic sample file: companies, people, accounts and routing numbers are invented.')),
    input, result);
  view();
});
