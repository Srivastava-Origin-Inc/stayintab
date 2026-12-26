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
  const input = h('textarea', { id: 'in', spellcheck: 'false', 'aria-label': 'MT103 message', style: 'min-height:180px;font-family:var(--mono);font-size:12px' }, sample);
  const outXml = h('textarea', { id: 'out', spellcheck: 'false', readonly: true, wrap: 'off', 'aria-label': 'pacs.008 XML', style: 'min-height:260px;font-family:var(--mono);font-size:12px;white-space:pre;overflow-x:auto' });
  const result = h('div');
  const after = h('div');
  let xml = '', ref = 'pacs008';
  const copyBtn = h('button', { type: 'button', onclick: (e) => SIT.copy(xml, e.target) }, 'Copy XML');
  const saveBtn = h('button', { type: 'button', onclick: () => SIT.save(xml, SIT.fileName(ref, 'pacs008') + '-pacs008.xml', 'application/xml') }, 'Download .xml');
  const convert = () => {
    // The creation time is the only input from outside the message.
    const r = SIT.parse(api.to_pacs008(input.value, new Date().toISOString().replace(/\.\d+Z$/, 'Z')));
    const ok = !!r.ok;
    copyBtn.hidden = saveBtn.hidden = outXml.hidden = !ok;
    if (!ok) { result.replaceChildren(msg('bad', r.error)); after.replaceChildren(); return; }
    xml = r.xml; ref = r.reference; outXml.value = xml;
    const out = [r.warnings.length
      ? msg('note', `Converted, with ${r.warnings.length} thing${r.warnings.length === 1 ? '' : 's'} to review before sending.`)
      : msg('ok', 'Converted: every field mapped. Review the XML before sending.')];
    if (r.source_problems.length) out.push(msg('bad', `The MT103 itself has ${r.source_problems.length} problem${r.source_problems.length === 1 ? '' : 's'}; check it in the MT103 viewer first.`));
    if (r.warnings.length) out.push(h('h4', {}, 'To review'), ...r.warnings.map((w) => msg('note', w)));
    result.replaceChildren(...out);
    after.replaceChildren(h('h4', {}, 'How the fields were mapped'), h('div', { class: 'scroll' }, h('table', {},
      h('thead', {}, h('tr', {}, h('th', {}, 'MT103'), h('th', {}, 'pacs.008'))),
      h('tbody', {}, r.mapping.map((m) => h('tr', {}, h('td', { class: 'mono' }, m.mt), h('td', { class: 'mono' }, m.mx)))))));
  };
  app.append(
    h('div', { class: 'bar' },
      h('button', { type: 'button', class: 'primary', onclick: convert }, 'Convert'),
      SIT.fileButton('Open file', '.txt,.fin,.mt,.103,text/plain', (f) => { input.value = f.text; convert(); }),
      h('button', { type: 'button', onclick: () => { input.value = sample; convert(); } }, 'Sample')),
    h('p', { class: 'sample' }, SIT.sampleHint('Synthetic sample message: BICs, accounts, names and the UETR are invented.')),
    input, result,
    h('div', { class: 'bar' }, h('strong', {}, 'pacs.008.001.08'), h('span', { class: 'grow' }), copyBtn, saveBtn),
    outXml, after);
  convert();
});
