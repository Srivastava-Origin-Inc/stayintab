SIT.mount((app, api) => {
  const { h, msg } = SIT;
  let book = null; // {name, bytes, sample, sheets}
  let index = 0;
  let csv = '';

  const delim = h('select', { id: 'delim', 'aria-label': 'Separator' },
    [[',', 'Comma ,'], [';', 'Semicolon ;'], ['tab', 'Tab'], ['|', 'Pipe |']].map(([v, l]) => h('option', { value: v }, l)));
  const bom = h('input', { type: 'checkbox', id: 'bom', checked: true });
  const head = h('div');
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Sheets' });
  const preview = h('div');
  const status = h('div');
  const dl = h('button', { type: 'button', class: 'primary', disabled: true, onclick: () => save() }, 'Download CSV');
  const copyBtn = h('button', { type: 'button', disabled: true, onclick: (e) => SIT.copy(csv, e.target) }, 'Copy CSV');
  const zipBtn = h('button', { type: 'button', hidden: true, onclick: () => saveAll() }, 'All sheets (ZIP)');

  const base = () => (book ? book.name.replace(/\.(xlsx|xlsm|xlsb|xls|ods)$/i, '') : 'sheet');
  const save = () => {
    if (!csv || !book.sheets[index]) return;
    const sheet = book.sheets[index].name;
    SIT.save((bom.checked ? '\ufeff' : '') + csv, SIT.fileName(`${base()}-${sheet}`, 'sheet') + '.csv', 'text/csv');
  };
  const saveAll = () => {
    const z = api.all_csv_zip(book.bytes, delim.value, bom.checked);
    if (!z.length) { status.replaceChildren(msg('bad', SIT.parse(api.report()).error || 'Could not make the ZIP.')); return; }
    SIT.save(z, SIT.fileName(base(), 'sheets') + '-csv.zip', 'application/zip');
  };

  const show = () => {
    const r = SIT.parse(api.read(book.bytes, index, delim.value));
    if (!r.ok) {
      // Nothing of the previous workbook may stay on screen or be copied or saved.
      csv = ''; book.sheets = [];
      chips.replaceChildren(); preview.replaceChildren();
      dl.disabled = copyBtn.disabled = true; zipBtn.hidden = true;
      status.replaceChildren(msg('bad', r.error));
      return;
    }
    book.sheets = r.sheets;
    chips.replaceChildren(...r.sheets.map((s, i) => h('button', {
      type: 'button', 'aria-pressed': String(i === index), disabled: s.cells ? undefined : true,
      onclick: () => { index = i; show(); },
    }, s.name, h('span', { class: 'opt' }, s.cells ? ` ${s.rows} × ${s.cols}` : s.kind === 'chart' ? ' chart' : ' unreadable'), s.hidden ? h('span', { class: 'tag' }, 'hidden') : null)));
    zipBtn.hidden = r.sheets.filter((s) => s.cells).length < 2;
    const sh = r.sheet;
    if (!sh) {
      csv = ''; dl.disabled = copyBtn.disabled = true;
      const s = r.sheets[index];
      preview.replaceChildren(s && s.kind === 'unreadable'
        ? msg('bad', `This sheet could not be read (${s.error}). The file may be damaged or made by a program that writes it unusually; open it in a spreadsheet and save it again.`)
        : msg('note', 'This is a chart sheet: it has no cells.'));
      return;
    }
    csv = sh.csv;
    dl.disabled = copyBtn.disabled = !csv;
    status.replaceChildren();
    if (!sh.rows) { preview.replaceChildren(msg('note', 'This sheet is empty.')); return; }
    const more = sh.rows > sh.preview.length || sh.cols > 12;
    preview.replaceChildren(
      h('div', { class: 'scroll' }, h('table', {}, h('tbody', {}, sh.preview.map((row) => h('tr', {}, row.map((c) => h('td', {}, c))))))),
      h('p', { class: 'sample' }, `${sh.rows.toLocaleString()} row${sh.rows === 1 ? '' : 's'} × ${sh.cols} column${sh.cols === 1 ? '' : 's'}${more ? '; the first rows and columns are shown' : ''}. Numbers as shown in a spreadsheet, dates as 2026-12-20, formulas as their last calculated value.`));
  };

  const load = (f, sample) => {
    // A CSV is already what this tool makes: say where the other direction is.
    if (!sample && /\.(csv|tsv|txt)$/i.test(f.name)) {
      status.replaceChildren(msg('note', `${f.name} is already a CSV file. To turn it into an Excel file, use the CSV to Excel tool.`));
      return;
    }
    book = { name: f.name, bytes: f.bytes, sample };
    index = 0;
    head.replaceChildren(h('dl', { class: 'kv' },
      h('dt', {}, 'File'), h('dd', {}, f.name, sample ? h('span', { class: 'tag', style: 'background:var(--ok-bg);color:var(--ok)' }, 'sample') : null),
      h('dt', {}, 'Size'), h('dd', {}, SIT.size(f.bytes.length))));
    show();
    // Start on the first sheet that has cells.
    const first = (book.sheets || []).findIndex((s) => s.cells);
    if (first > 0) { index = first; show(); }
  };
  delim.addEventListener('change', () => book && show());

  app.append(
    h('div', { class: 'bar' }, SIT.filesButton('Open a spreadsheet', '.xlsx,.xlsm,.xlsb,.xls,.ods,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,application/vnd.oasis.opendocument.spreadsheet', (files) => load(files[0], false)),
      h('span', { class: 'sample' }, 'or drop it here. ', SIT.sampleHint('A made-up workbook with two sheets is loaded to try.'))),
    head, chips, preview, status,
    h('div', { class: 'bar' }, h('label', { class: 'opt', for: 'delim' }, 'Separator'), delim, h('label', { class: 'opt', title: 'Starts the file with a byte-order mark (BOM), which tells Excel the text is UTF-8' }, bom, ' Excel-friendly (keeps accents)')),
    h('div', { class: 'bar' }, dl, copyBtn, zipBtn),
    h('p', { class: 'sample' }, 'Reads Excel (.xlsx, .xlsm, .xlsb, .xls) and OpenDocument (.ods) files. Use Semicolon for Excel in countries that write decimals with a comma. The file is read in this tab and never uploaded.'));

  const sampleCsv = (rows) => rows.map((r) => r.join(',')).join('\r\n');
  const sample = api.csv_to_xlsx(JSON.stringify({ types: true, header: true, delimiter: ',', files: [
    { name: 'Orders.csv', text: sampleCsv([['Order', 'Customer', 'Date', 'Total', 'Postcode'], ['1001', 'Avery Moss', '2026-11-03', '149.5', '02134'], ['1002', '"Lee, Jordan"', '2026-11-04', '89.99', '10001'], ['1003', 'Sam Okafor', '2026-11-07', '1200', '07030']]) },
    { name: 'Products.csv', text: sampleCsv([['SKU', 'Name', 'Price'], ['A-1', 'Desk lamp', '39'], ['B-7', 'Notebook, ruled', '4.25']]) },
  ] }));
  if (sample.length) load({ name: 'sample-workbook.xlsx', bytes: sample }, true);
});
