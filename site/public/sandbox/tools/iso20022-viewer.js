SIT.mount((app, api) => {
  const { h, msg } = SIT;
  // Synthetic sample: invented names, BICs and accounts.
  const samples = {
    'pacs.008 sample': `<?xml version="1.0" encoding="UTF-8"?>
<Document xmlns="urn:iso:std:iso:20022:tech:xsd:pacs.008.001.08">
  <FIToFICstmrCdtTrf>
    <GrpHdr>
      <MsgId>TEST-20261201-0001</MsgId><CreDtTm>2026-12-01T10:00:00Z</CreDtTm><NbOfTxs>2</NbOfTxs>
      <TtlIntrBkSttlmAmt Ccy="CAD">1500.75</TtlIntrBkSttlmAmt><IntrBkSttlmDt>2026-12-01</IntrBkSttlmDt>
      <SttlmInf><SttlmMtd>CLRG</SttlmMtd></SttlmInf>
    </GrpHdr>
    <CdtTrfTxInf>
      <PmtId><EndToEndId>INV-2026-042</EndToEndId><UETR>8a562c67-ca16-48ba-b074-65581be6f001</UETR></PmtId>
      <IntrBkSttlmAmt Ccy="CAD">1250.00</IntrBkSttlmAmt><ChrgBr>SLEV</ChrgBr>
      <Dbtr><Nm>Example Debtor Ltd</Nm><PstlAdr><AdrLine>1 Test Street</AdrLine><AdrLine>Toronto ON</AdrLine></PstlAdr></Dbtr>
      <DbtrAcct><Id><Othr><Id>000123456789</Id></Othr></Id></DbtrAcct>
      <DbtrAgt><FinInstnId><BICFI>TESTCATTXXX</BICFI></FinInstnId></DbtrAgt>
      <CdtrAgt><FinInstnId><BICFI>DEMOCAT2XXX</BICFI></FinInstnId></CdtrAgt>
      <Cdtr><Nm>Example Creditor Inc</Nm><PstlAdr><StrtNm>Sample Ave</StrtNm><BldgNb>200</BldgNb><PstCd>K1A 0B1</PstCd><TwnNm>Ottawa</TwnNm><CtrySubDvsn>ON</CtrySubDvsn><Ctry>CA</Ctry></PstlAdr></Cdtr>
      <CdtrAcct><Id><Othr><Id>000987654321</Id></Othr></Id></CdtrAcct>
      <RmtInf><Ustrd>Invoice 42</Ustrd></RmtInf>
    </CdtTrfTxInf>
    <CdtTrfTxInf>
      <PmtId><EndToEndId>INV-2026-043</EndToEndId><UETR>3f0c7c1e-9b4a-4d2e-a1f0-2b6d5e8c9a10</UETR></PmtId>
      <IntrBkSttlmAmt Ccy="CAD">250.75</IntrBkSttlmAmt><ChrgBr>SLEV</ChrgBr>
      <Dbtr><Nm>Example Debtor Ltd</Nm></Dbtr>
      <DbtrAgt><FinInstnId><BICFI>TESTCATTXXX</BICFI></FinInstnId></DbtrAgt>
      <CdtrAgt><FinInstnId><BICFI>DEMOCAT2XXX</BICFI></FinInstnId></CdtrAgt>
      <Cdtr><Nm>Sample Supplies Co</Nm></Cdtr>
    </CdtTrfTxInf>
  </FIToFICstmrCdtTrf>
</Document>`,
    'camt.053 sample': `<Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.053.001.08"><BkToCstmrStmt>
  <GrpHdr><MsgId>STMT-20261202</MsgId><CreDtTm>2026-12-02T06:00:00Z</CreDtTm></GrpHdr>
  <Stmt><Id>S-2026-336</Id><ElctrncSeqNb>336</ElctrncSeqNb>
    <Acct><Id><Othr><Id>ACC-000111</Id></Othr></Id><Ccy>CAD</Ccy></Acct>
    <Bal><Tp><CdOrPrtry><Cd>OPBD</Cd></CdOrPrtry></Tp><Amt Ccy="CAD">10000.00</Amt><CdtDbtInd>CRDT</CdtDbtInd><Dt><Dt>2026-12-01</Dt></Dt></Bal>
    <Bal><Tp><CdOrPrtry><Cd>CLBD</Cd></CdOrPrtry></Tp><Amt Ccy="CAD">10975.50</Amt><CdtDbtInd>CRDT</CdtDbtInd><Dt><Dt>2026-12-01</Dt></Dt></Bal>
    <TxsSummry><TtlNtries><NbOfNtries>3</NbOfNtries></TtlNtries></TxsSummry>
    <Ntry><Amt Ccy="CAD">1250.00</Amt><CdtDbtInd>CRDT</CdtDbtInd><Sts><Cd>BOOK</Cd></Sts><BookgDt><Dt>2026-12-01</Dt></BookgDt><ValDt><Dt>2026-12-01</Dt></ValDt><AcctSvcrRef>REF-1</AcctSvcrRef>
      <NtryDtls><TxDtls><Refs><EndToEndId>INV-2026-042</EndToEndId></Refs><RmtInf><Ustrd>Invoice 42</Ustrd></RmtInf></TxDtls></NtryDtls></Ntry>
    <Ntry><Amt Ccy="CAD">274.50</Amt><CdtDbtInd>DBIT</CdtDbtInd><Sts><Cd>BOOK</Cd></Sts><BookgDt><Dt>2026-12-01</Dt></BookgDt><AcctSvcrRef>REF-2</AcctSvcrRef></Ntry>
    <Ntry><Amt Ccy="CAD">99.00</Amt><CdtDbtInd>CRDT</CdtDbtInd><Sts><Cd>PDNG</Cd></Sts></Ntry>
  </Stmt></BkToCstmrStmt></Document>`,
  };
  const input = h('textarea', { id: 'in', spellcheck: 'false', 'aria-label': 'ISO 20022 message', style: 'min-height:180px' }, samples['pacs.008 sample']);
  const result = h('div');
  // Export the table the viewer shows: pacs transactions or camt entries, one row each.
  let exportRows = null;
  let exportName = '';
  const exportBtn = h('button', { type: 'button', hidden: true, onclick: () => { if (exportRows) SIT.save(SIT.csv(exportRows), exportName, 'text/csv'); } }, 'Export CSV');
  const toCsv = (r) => {
    const n = (v) => (v == null ? '' : typeof v === 'object' ? (v.name || v.bic || '') : v);
    if (r.kind === 'pacs.008' || r.kind === 'pacs.009') return [
      ['End-to-end ID', 'Amount', 'Currency', 'Debtor', 'Debtor agent', 'Creditor agent', 'Creditor', 'Settlement date', 'UETR', 'Remittance'],
      ...r.transactions.map((t) => [n(t.end_to_end_id), t.amount && t.amount.value, t.amount && t.amount.ccy, n(t.debtor), n(t.debtor_agent), n(t.creditor_agent), n(t.creditor), n(t.settlement_date), n(t.uetr), n(t.remittance)])];
    if (r.kind === 'camt.053') return [
      ['Statement', 'Account', 'Booking date', 'Amount', 'Currency', 'Sign', 'Status', 'Servicer ref', 'End-to-end ID', 'Remittance'],
      ...r.statements.flatMap((st) => st.entries.map((e) => [n(st.id), n(st.account), n(e.booking_date), e.amount && e.amount.value, e.amount && e.amount.ccy, n(e.sign), n(e.status), n(e.servicer_ref), n(e.end_to_end_id), n(e.remittance)]))];
    return null;
  };
  const amt = (a) => (a && a.value ? `${a.value} ${a.ccy || ''}`.trim() : '');
  const val = (v) => (v == null ? '' : typeof v === 'object' ? (v.name || v.bic || '') : String(v));
  // Columns marked 'detail' (long IDs, free text) go on a line under their row instead of
  // widening the table past the tool. Export CSV still has every column.
  const table = (cols, rows) => {
    const main = cols.filter((c) => c[3] !== 'detail');
    const extra = cols.filter((c) => c[3] === 'detail');
    return h('div', { class: 'scroll' }, h('table', { class: extra.length ? 'withdetail' : '' },
      h('thead', {}, h('tr', {}, main.map(([label]) => h('th', {}, label)))),
      h('tbody', {}, rows.flatMap((r) => {
        const row = h('tr', {}, main.map(([, get, cls]) => h('td', { class: cls || '' }, get(r))));
        const bits = extra.map(([label, get, cls]) => [label, get(r), cls]).filter(([, v]) => v);
        if (!bits.length) return [row];
        row.classList.add('hasdetail');
        return [row, h('tr', { class: 'detail' }, h('td', { colspan: String(main.length) },
          bits.flatMap(([label, v, cls], i) => [i ? ' · ' : '', h('span', { class: 'k' }, label + ' '), h('span', { class: cls || '' }, v)])))];
      }))));
  };
  const checks = (list) => (list || []).map((c) => h('div', {}, h('span', { class: c.pass ? 'pass' : 'fail' }, c.pass ? '✓ ' : '✗ '), c.name, ' — ', h('span', { class: 'mono' }, c.detail)));
  const tree = (n, depth) => {
    const label = [h('span', {}, n.n)];
    if (n.a) label.push(' ', h('span', { class: 'v' }, Object.entries(n.a).filter(([k]) => !k.startsWith('xmlns')).map(([k, v]) => `${k}=${v}`).join(' ')));
    if (!n.c) return h('div', { class: 'leaf' }, ...label, n.t ? [': ', h('span', { class: 'v' }, n.t)] : '');
    const d = h('details', { open: depth < 3 }, h('summary', {}, ...label));
    let filled = false;
    const fill = () => { if (!filled) { filled = true; n.c.forEach((c) => d.append(tree(c, depth + 1))); } };
    if (depth < 3) fill(); else d.addEventListener('toggle', fill);
    return d;
  };
  const view = () => {
    const r = SIT.parse(api.view(input.value));
    exportRows = r.ok ? toCsv(r) : null;
    exportName = SIT.fileName(r.ok && r.header && r.header.message_id, r.kind || 'iso20022') + (r.kind === 'camt.053' ? '-entries.csv' : '-transactions.csv');
    exportBtn.hidden = !exportRows || exportRows.length < 2;
    if (!r.ok) { result.replaceChildren(msg('bad', (r.line ? `Line ${r.line}: ` : '') + r.error)); return; }
    const out = [msg('note', `${r.message_definition || 'Unknown message'}${r.header && r.header.message_id ? ' · ' + r.header.message_id : ''}${r.header && r.header.created ? ' · created ' + r.header.created : ''}`)];
    if (r.kind === 'pacs.008' || r.kind === 'pacs.009') {
      out.push(h('h4', {}, 'Checks'), ...checks(r.checks));
      out.push(h('h4', {}, `Transactions (${r.transactions.length})`), table([
        ['End-to-end ID', (t) => val(t.end_to_end_id), 'mono'], ['Amount', (t) => amt(t.amount), 'num'],
        ['Debtor', (t) => val(t.debtor)], ['Debtor agent', (t) => val(t.debtor_agent), 'mono'],
        ['Creditor agent', (t) => val(t.creditor_agent), 'mono'], ['Creditor', (t) => val(t.creditor)],
        ['Settles', (t) => val(t.settlement_date)], ['UETR', (t) => val(t.uetr), 'mono', 'detail'], ['Remittance', (t) => val(t.remittance), '', 'detail']], r.transactions));
    }
    if (r.kind === 'camt.053') {
      r.statements.forEach((s) => {
        out.push(h('h4', {}, `Statement ${s.id || ''} · account ${s.account || '?'} ${s.currency || ''}`), ...checks(s.checks));
        out.push(h('h4', {}, 'Balances'), table([['Type', (b) => val(b.type), 'mono'], ['Amount', (b) => amt(b.amount), 'num'], ['Sign', (b) => val(b.sign), 'mono'], ['Date', (b) => val(b.date)]], s.balances));
        out.push(h('h4', {}, `Entries (${s.entries.length}: ${s.credits} credits, ${s.debits} debits)`), table([
          ['Booked', (e) => val(e.booking_date)], ['Amount', (e) => amt(e.amount), 'num'], ['Sign', (e) => val(e.sign), 'mono'],
          ['Status', (e) => val(e.status), 'mono'], ['Servicer ref', (e) => val(e.servicer_ref), 'mono'],
          ['End-to-end ID', (e) => val(e.end_to_end_id), 'mono'], ['Remittance', (e) => val(e.remittance), '', 'detail']], s.entries));
      });
    }
    if (r.warnings && r.warnings.length) out.push(h('h4', {}, 'Warnings'), ...r.warnings.map((w) => msg('bad', w)));
    out.push(h('h4', {}, 'Message tree'), h('details', { class: 'tree' }, h('summary', {}, 'Show every element'), tree(r.tree, 0)));
    result.replaceChildren(...out);
  };
  app.append(
    h('div', { class: 'bar' },
      h('button', { type: 'button', class: 'primary', onclick: view }, 'View'),
      SIT.fileButton('Open file', '.xml,text/xml,application/xml,text/plain', (f) => { input.value = f.text; view(); }),
      ...Object.keys(samples).map((k) => h('button', { type: 'button', onclick: () => { input.value = samples[k]; view(); } }, k)),
      h('span', { class: 'grow' }), exportBtn),
    h('p', { class: 'sample' }, 'Synthetic sample message; names, BICs and accounts are invented.'),
    input, result);
  view();
});
