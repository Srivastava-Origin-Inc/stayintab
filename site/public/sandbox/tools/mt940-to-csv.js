SIT.mount((app, api) => {
  const { h, msg } = SIT;
  // Synthetic sample: two days of statements for one invented account; BICs and names are invented.
  const sample = `{1:F01TESTGB2LAXXX0000000000}{2:O9400700261229DEMOBE22AXXX00000000002612290700N}{4:
:20:STMT-20261228
:25:GB00TEST12345612345678
:28C:362/1
:60F:C261227EUR10000,00
:61:2612281228C1250,00NTRFINV-2026-042//BREF-0001
:86:Payment from Example Debtor Ltd, invoice 42
:61:261228D274,50NMSCNONREF//BREF-0002
:86:Card fees December
:61:261228D1500,00NTRFPAYROLL-12//BREF-0003
:86:Salary run 12, 3 payments
:62F:C261228EUR9475,50
:64:C261228EUR9475,50
-}
{1:F01TESTGB2LAXXX0000000000}{2:O9400700261230DEMOBE22AXXX00000000002612300700N}{4:
:20:STMT-20261229
:25:GB00TEST12345612345678
:28C:363/1
:60F:C261228EUR9475,50
:61:261229C820,00NTRFINV-2026-043//BREF-0004
:86:Payment from Sample Supplies Co, invoice 43
:61:261229RC100,00NTRFINV-2026-039//BREF-0005
:86:Returned payment, invoice 39
:62F:C261229EUR10195,50
:64:C261229EUR10195,50
-}`;
  const input = h('textarea', { id: 'in', spellcheck: 'false', wrap: 'off', 'aria-label': 'MT940 statement', style: 'min-height:200px;font-family:var(--mono);font-size:12px;white-space:pre;overflow-x:auto' }, sample);
  const result = h('div');
  let rows = null, name = 'mt940';
  const exportBtn = h('button', { type: 'button', hidden: true, onclick: () => { if (rows) SIT.save(SIT.csv(rows), SIT.fileName(name, 'mt940') + '.csv', 'text/csv'); } }, 'Export CSV');
  const val = (v) => (v == null ? '' : String(v));
  const line = (c) => h('div', {}, h('span', { class: c.pass ? 'pass' : 'fail' }, c.pass ? '✓ ' : '✗ '), c.name, ' — ', h('span', { class: 'mono' }, c.detail));
  const bal = (b) => (b ? `${b.mark === 'D' ? '−' : ''}${b.amount} ${b.currency} on ${val(b.date)}` : 'not given');
  const table = (list) => h('div', { class: 'scroll' }, h('table', { class: 'withdetail' },
    h('thead', {}, h('tr', {}, ['Value date', 'Booked', 'Amount', 'Type', 'Reference', 'Bank reference'].map((t) => h('th', {}, t)))),
    h('tbody', {}, list.flatMap((e) => {
      const row = h('tr', { class: 'hasdetail' },
        h('td', {}, val(e.value_date)), h('td', {}, val(e.entry_date)),
        h('td', { class: 'num' }, (e.credit ? '' : '−') + e.amount + (e.reversal ? ' (reversal)' : '')),
        h('td', { class: 'mono' }, val(e.type)), h('td', { class: 'mono' }, val(e.customer_ref)), h('td', { class: 'mono' }, val(e.bank_ref)));
      const more = [e.info, e.details].filter(Boolean).join(' · ');
      return more ? [row, h('tr', { class: 'detail' }, h('td', { colspan: '6' }, more))] : [row];
    }))));
  const convert = () => {
    const r = SIT.parse(api.statement(input.value));
    if (!r.ok) { rows = null; exportBtn.hidden = true; result.replaceChildren(msg('bad', r.error)); return; }
    rows = [['Account', 'Statement', 'Value date', 'Booking date', 'Credit or debit', 'Amount', 'Signed amount', 'Currency', 'Type', 'Reference', 'Bank reference', 'Details', 'Information']];
    r.statements.forEach((s) => s.entries.forEach((e) => rows.push([s.account, s.number, e.value_date, e.entry_date || '', e.mark, e.amount, (e.credit ? '' : '-') + e.amount, s.currency, e.type, e.customer_ref, e.bank_ref, e.details, e.info])));
    const first = r.statements[0];
    name = [first.account, first.number].filter(Boolean).join('-').replace('/', '-') || 'mt940';
    exportBtn.hidden = rows.length < 2;
    const n = rows.length - 1;
    const out = [r.valid
      ? msg('ok', `${r.kind || 'Statement'}: ${r.statements.length} statement${r.statements.length === 1 ? '' : 's'}, ${n} entr${n === 1 ? 'y' : 'ies'}, and every balance adds up. Export CSV for a spreadsheet.`)
      : msg('bad', `${r.kind || 'Statement'}: ${r.problems.length ? `${r.problems.length} problem${r.problems.length === 1 ? '' : 's'}` : 'the balances do not add up'}. Details below.`)];
    if (r.problems.length) out.push(h('h4', {}, 'Problems'), ...r.problems.map((p) => msg('bad', `Line ${p.line}: ${p.msg}`)));
    if (r.warnings.length) out.push(h('h4', {}, 'Warnings'), ...r.warnings.map((p) => msg('note', `Line ${p.line}: ${p.msg}`)));
    if (r.chain.length) out.push(h('h4', {}, 'Statements in sequence'), ...r.chain.map(line));
    r.statements.forEach((s) => {
      out.push(h('h4', {}, `Statement ${val(s.number)} · account ${val(s.account)}${s.currency ? ' · ' + s.currency : ''}`));
      out.push(h('dl', { class: 'kv' },
        h('dt', {}, 'Opening'), h('dd', {}, bal(s.opening)),
        h('dt', {}, 'Closing'), h('dd', {}, bal(s.closing)),
        h('dt', {}, 'Entries'), h('dd', {}, `${s.entry_count}: credits ${s.credits}, debits ${s.debits}`),
        ...(s.reference ? [h('dt', {}, 'Reference'), h('dd', { class: 'mono' }, s.reference)] : [])));
      out.push(...s.checks.map(line));
      if (s.info) out.push(h('p', { class: 'sample' }, s.info));
      if (s.entries.length) out.push(table(s.entries));
    });
    result.replaceChildren(...out);
  };
  app.append(
    h('div', { class: 'bar' },
      h('button', { type: 'button', class: 'primary', onclick: convert }, 'Convert'),
      SIT.fileButton('Open file', '.sta,.940,.mt940,.942,.txt,.fin,text/plain', (f) => { input.value = f.text; convert(); }),
      h('button', { type: 'button', onclick: () => { input.value = sample; convert(); } }, 'Sample'),
      h('span', { class: 'grow' }), exportBtn),
    h('p', { class: 'sample' }, SIT.sampleHint('Synthetic sample statements: the account, BICs and names are invented.')),
    input, result);
  convert();
});
