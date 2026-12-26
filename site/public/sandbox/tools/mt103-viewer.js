SIT.mount((app, api) => {
  const { h, msg } = SIT;
  // Synthetic sample: BICs, accounts, names and the UETR are invented.
  const sample = `{1:F01TESTGB2LAXXX0000000000}{2:I103DEMOBE22XXXXN}{3:{121:8a562c67-ca16-48ba-b074-65581be6f001}}{4:
:20:REF-2026-042
:23B:CRED
:32A:261228EUR1250,00
:33B:EUR1250,00
:50K:/GB00TEST12345612345678
EXAMPLE DEBTOR LTD
1 TEST STREET
LONDON
:52A:TESTGB2L
:57A:DEMOBE22
:59:/BE00DEMO000000000000
EXAMPLE CREDITOR SA
RUE DE L'EXEMPLE 2
1000 BRUXELLES
:70:INVOICE 42
:71A:SHA
-}{5:{CHK:000000000000}}`;
  const input = h('textarea', { id: 'in', spellcheck: 'false', 'aria-label': 'MT103 message', style: 'min-height:200px;font-family:var(--mono);font-size:12px' }, sample);
  const result = h('div');
  const val = (v) => (v == null ? '' : String(v));
  const line = (c) => h('div', {}, h('span', { class: c.pass ? 'pass' : 'fail' }, c.pass ? '✓ ' : '✗ '), c.name, ' — ', h('span', { class: 'mono' }, c.detail));
  const view = () => {
    const r = SIT.parse(api.message(input.value));
    if (!r.ok) { result.replaceChildren(msg('bad', r.error)); return; }
    const s = r.summary || {}, hd = r.header || {};
    const out = [];
    if (r.kind === 'MT103') {
      out.push(r.valid ? msg('ok', 'MT103 reads cleanly: mandatory fields, field formats and the rules between fields all pass.')
        : msg('bad', `MT103 with ${r.problems.length} problem${r.problems.length === 1 ? '' : 's'}${r.checks.some((c) => !c.pass) ? ' and failed rule checks' : ''}. Details below.`));
    } else {
      out.push(msg('note', `${r.kind === 'MT' ? 'This message' : r.kind} is shown as a list of fields. Payment checks run on MT103 only.`));
    }
    const kv = [];
    const add = (k, v, mono) => { if (v) kv.push(h('dt', {}, k), h('dd', { class: mono ? 'mono' : '' }, v)); };
    add('From → to', [hd.sender, hd.receiver].filter(Boolean).join(' → '), true);
    add('Reference', s.reference, true);
    add('Amount', s.amount && `${s.amount} ${s.currency} · value date ${val(s.value_date)}`);
    add('Instructed', s.instructed);
    add('Payer', s.ordering_customer);
    add('Payer’s bank', s.ordering_institution);
    add('Intermediary', s.intermediary);
    add('Payee’s bank', s.account_with);
    add('Payee', s.beneficiary);
    add('Charges', s.charges);
    add('Remittance', s.remittance);
    add('UETR', hd.uetr, true);
    if (kv.length) out.push(h('dl', { class: 'kv' }, ...kv));
    if (r.checks.length) out.push(h('h4', {}, 'Checks'), ...[...r.checks.filter((c) => !c.pass), ...r.checks.filter((c) => c.pass)].map(line));
    if (r.problems.length) out.push(h('h4', {}, 'Problems'), ...r.problems.map((p) => msg('bad', `Line ${p.line}: ${p.msg}`)));
    if (r.warnings.length) out.push(h('h4', {}, 'Warnings'), ...r.warnings.map((p) => msg('note', `Line ${p.line}: ${p.msg}`)));
    out.push(h('h4', {}, `Fields (${r.fields.length})`), h('div', { class: 'scroll' }, h('table', {},
      h('thead', {}, h('tr', {}, h('th', {}, 'Tag'), h('th', {}, 'Field'), h('th', {}, 'Value'))),
      h('tbody', {}, r.fields.map((f) => h('tr', {}, h('td', { class: 'mono' }, f.tag), h('td', {}, f.name), h('td', { class: 'mono', style: 'white-space:pre-wrap' }, f.value)))))));
    result.replaceChildren(...out);
  };
  app.append(
    h('div', { class: 'bar' },
      h('button', { type: 'button', class: 'primary', onclick: view }, 'View'),
      SIT.fileButton('Open file', '.txt,.fin,.mt,.103,text/plain', (f) => { input.value = f.text; view(); }),
      h('button', { type: 'button', onclick: () => { input.value = sample; view(); } }, 'Sample')),
    h('p', { class: 'sample' }, SIT.sampleHint('Synthetic sample message: BICs, accounts, names and the UETR are invented.')),
    input, result);
  view();
});
