SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const sampleText = 'Order,Customer,Date,Total,Postcode,Card\r\n1001,Avery Moss,2026-11-03,149.50,02134,4111111111111111\r\n1002,"Lee, Jordan",2026-11-04,89.99,10001,5500005555555559\r\n1003,Sam Okafor,2026-11-07,1200,07030,340000000000009\r\n';
  let files = null; // [{name, text}] opened from disk; null: the text box is used
  let out = null;

  const text = h('textarea', { id: 'csv', spellcheck: 'false', 'aria-label': 'CSV text', style: 'min-height:150px' }, sampleText);
  const delim = h('select', { id: 'delim', 'aria-label': 'Separator' },
    [['auto', 'Separator: automatic'], [',', 'Comma ,'], [';', 'Semicolon ;'], ['tab', 'Tab'], ['|', 'Pipe |']].map(([v, l]) => h('option', { value: v }, l)));
  const types = h('input', { type: 'checkbox', id: 'types', checked: true });
  const header = h('input', { type: 'checkbox', id: 'header', checked: true });
  const fileList = h('div');
  const preview = h('div');
  const result = h('div');
  const dl = h('button', { type: 'button', class: 'primary', disabled: true, onclick: () => out && SIT.save(out.bytes, out.name, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') }, 'Download Excel file');

  const inputs = () => files || [{ name: 'data.csv', text: text.value }];

  const run = () => {
    out = null; dl.disabled = true;
    const list = inputs();
    if (!list.some((f) => f.text.trim())) { preview.replaceChildren(); result.replaceChildren(msg('note', 'Paste CSV text or open CSV files.')); return; }
    // How the first file is read, so a wrong separator is obvious before downloading.
    const p = SIT.parse(api.csv_preview(list[0].text, delim.value));
    const dname = { ',': 'comma', ';': 'semicolon', tab: 'tab', '|': 'pipe' }[p.delimiter] || p.delimiter;
    preview.replaceChildren(
      h('p', { class: 'sample', style: 'margin:8px 0 4px' }, `${list.length > 1 ? `${list[0].name}: read` : 'Read'} with ${dname} as the separator, ${p.cols} column${p.cols === 1 ? '' : 's'}. First rows:`),
      h('div', { class: 'scroll' }, h('table', {}, h('tbody', {}, p.preview.map((row, i) => h('tr', {}, row.map((c) => (i === 0 && header.checked ? h('th', {}, c) : h('td', {}, c)))))))));
    const bytes = api.csv_to_xlsx(JSON.stringify({ files: list, delimiter: delim.value, types: types.checked, header: header.checked }));
    const r = SIT.parse(api.report());
    if (!r.ok || !bytes.length) { result.replaceChildren(msg('bad', r.error || 'The workbook could not be made.')); return; }
    const name = (files ? list[0].name.replace(/\.(csv|tsv|txt)$/i, '') : 'data') + (list.length > 1 ? '-and-more' : '') + '.xlsx';
    out = { bytes, name: SIT.fileName(name, 'data.xlsx') };
    dl.disabled = false;
    const kept = r.sheets.reduce((n, s) => n + s.kept_text, 0);
    result.replaceChildren(
      msg('ok', r.sheets.length === 1
        ? `One sheet, “${r.sheets[0].sheet}”: ${r.sheets[0].rows.toLocaleString()} rows × ${r.sheets[0].cols} columns. ${SIT.size(bytes.length)}.`
        : `${r.sheets.length} sheets: ${r.sheets.map((s) => `“${s.sheet}” (${s.rows.toLocaleString()} rows)`).join(', ')}. ${SIT.size(bytes.length)}.`),
      types.checked && kept ? msg('note', `${kept} value${kept === 1 ? '' : 's'} that look like numbers were kept as text, so nothing is lost: leading zeros (such as 02134), and long numbers such as card or account numbers, which Excel would round or show as 4.1E+15.`) : null);
  };

  const pick = SIT.filesButton('Open CSV files', '.csv,.tsv,.txt,text/csv,text/plain', async (picked) => {
    files = picked.map((f) => ({ name: f.name, text: new TextDecoder().decode(f.bytes) }));
    text.hidden = true;
    fileList.replaceChildren(h('div', { class: 'bar' },
      h('span', {}, files.length === 1 ? files[0].name : `${files.length} files, one sheet each: ${files.map((f) => f.name).join(', ')}`),
      h('button', { type: 'button', onclick: () => { files = null; text.hidden = false; fileList.replaceChildren(); run(); } }, 'Paste text instead')));
    run();
  });
  let t;
  text.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 300); });
  [delim, types, header].forEach((el) => el.addEventListener('change', run));

  app.append(
    h('div', { class: 'bar' }, pick, h('span', { class: 'sample' }, 'or drop them here, or paste below. ', SIT.sampleHint('Sample data is loaded to try.'))),
    fileList, text,
    h('div', { class: 'bar' }, delim,
      h('label', { class: 'opt' }, types, ' Numbers and dates as Excel values'),
      h('label', { class: 'opt' }, header, ' First row is a header')),
    preview, result,
    h('div', { class: 'bar', style: 'margin-top:8px' }, dl),
    h('p', { class: 'sample' }, 'Several CSV files become one workbook with a sheet each. The header row is bold, frozen and has filters; columns are sized to fit. Nothing is uploaded.'));
  run();
});
