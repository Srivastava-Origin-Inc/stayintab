SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset;
  let mode = ['compare', 'merge', 'dedupe'].includes(P.mode) ? P.mode : 'compare';
  const parse = (s) => SIT.parse(s);
  const debounce = (fn, ms = 300) => { let t; return () => { clearTimeout(t); t = setTimeout(fn, ms); }; };
  const check = (id, label, on) => h('label', { class: 'opt' }, h('input', { type: 'checkbox', id, checked: on ? true : undefined }), ' ' + label);
  const val = (id) => app.querySelector('#' + id);
  const table = (header, rows, cls) => h('div', { class: 'scroll' }, h('table', { class: cls || '' },
    header ? h('thead', {}, h('tr', {}, header.map((c) => h('th', {}, c)))) : null,
    h('tbody', {}, rows.map((r) => h('tr', {}, r.map((c) => (c instanceof Node ? h('td', {}, c) : h('td', {}, c))))))));
  const stat = (n, label, cls) => h('div', {}, h('b', { class: cls || '' }, n.toLocaleString()), h('span', {}, label));
  // A text box with an Open file button above it.
  const source = (id, label, sample) => {
    const box = h('textarea', { id, spellcheck: 'false', 'aria-label': label, style: 'min-height:130px' }, sample);
    const name = h('span', { class: 'sample' });
    const open = SIT.fileButton('Open file', '.csv,.tsv,.txt,text/csv,text/plain', (f) => { box.value = f.text; name.textContent = f.name; box.dispatchEvent(new Event('input')); });
    // Each box is its own drop zone, so with two boxes a file lands where it is dropped.
    const el = h('div', { class: 'csvsrc' }, h('div', { class: 'bar', style: 'margin-bottom:6px' }, h('b', {}, label), open, name),
      h('div', { class: 'sample finehint', style: 'margin:0 0 6px' }, 'Drop a CSV here, open a file, or paste below.'), box);
    el.addEventListener('dragover', (e) => { if (![...(e.dataTransfer?.types || [])].includes('Files')) return; e.preventDefault(); e.stopPropagation(); el.classList.add('drop'); });
    el.addEventListener('dragleave', () => el.classList.remove('drop'));
    el.addEventListener('drop', async (e) => {
      const f = e.dataTransfer?.files?.[0];
      el.classList.remove('drop');
      if (!f) return;
      e.preventDefault(); e.stopPropagation();
      if (!/\.(csv|tsv|txt)$/i.test(f.name) && !/^text\//.test(f.type)) { name.textContent = `${f.name} is not a CSV file.`; return; }
      SIT.ownData();
      box.value = await f.text(); name.textContent = f.name; box.dispatchEvent(new Event('input'));
    });
    return { box, el };
  };

  // ---------- Compare ----------
  const oldSrc = source('old', 'Old version', 'id,name,price,stock\r\n1,Desk lamp,39,12\r\n2,Standing desk,120,3\r\n3,Office chair,60,8\r\n5,Notebook,4.25,40\r\n');
  const newSrc = source('new', 'New version', 'id,name,price,stock\r\n1,Desk lamp,39,12\r\n2,Standing desk,135,3\r\n4,Coffee mug,9,30\r\n5,Notebook,4.25,38\r\n');
  const keySel = h('select', { id: 'key', 'aria-label': 'Match rows by' });
  const cmpOut = h('div');
  let cmpCsv = '';
  const fillKeys = () => {
    const a = parse(api.view(oldSrc.box.value, '{"preview":0}')), b = parse(api.view(newSrc.box.value, '{"preview":0}'));
    const prev = keySel.value;
    const common = a.ok && b.ok ? a.header.filter((c) => b.header.includes(c)) : [];
    keySel.replaceChildren(h('option', { value: 'auto' }, 'Match rows by: an ID column, found for you'), h('option', { value: '*rows*' }, 'Match rows by: whole rows'),
      ...common.map((c) => h('option', { value: c }, `Match rows by: ${c}`)));
    keySel.value = [...keySel.options].some((o) => o.value === prev) ? prev : 'auto';
  };
  const runCompare = () => {
    const opts = { columns: [keySel.value || 'auto'], ignore_case: val('cmp-case').checked, trim: val('cmp-trim').checked };
    const r = parse(api.compare(oldSrc.box.value, newSrc.box.value, JSON.stringify(opts)));
    cmpCsv = '';
    if (!r.ok) { cmpOut.replaceChildren(msg('bad', r.error)); return; }
    cmpCsv = r.csv;
    const keyName = r.key.length ? r.key.join(' + ') : null;
    const parts = [
      h('div', { class: 'stats' }, stat(r.added, 'rows added', r.added ? 'add' : ''), stat(r.removed, 'rows removed', r.removed ? 'del' : ''),
        ...(keyName ? [stat(r.changed, 'rows changed', r.changed ? 'chg' : '')] : []), stat(r.same, 'unchanged')),
      h('p', { class: 'sample' }, keyName ? `Rows matched by ${keyName}. Old: ${r.rows_a.toLocaleString()} rows; new: ${r.rows_b.toLocaleString()}.` : `Whole rows compared${r.header.length ? ', on the columns both files have' : ''}. Old: ${r.rows_a.toLocaleString()} rows; new: ${r.rows_b.toLocaleString()}.`),
    ];
    if (r.columns_added.length || r.columns_removed.length) {
      parts.push(msg('note', [r.columns_added.length ? `New column${r.columns_added.length === 1 ? '' : 's'}: ${r.columns_added.join(', ')}.` : '', r.columns_removed.length ? `Column${r.columns_removed.length === 1 ? '' : 's'} no longer there: ${r.columns_removed.join(', ')}.` : ''].join(' ').trim()));
    }
    if (r.duplicate_keys) parts.push(msg('warn', `${r.duplicate_keys} row${r.duplicate_keys === 1 ? ' has' : 's have'} the same ${keyName} as another row in the same file, so only one of them is compared. Choose a column that is unique, or whole rows.`));
    if (r.list_changed.length) {
      parts.push(h('h4', {}, 'Changed'), table([keyName || 'Row', 'Column', 'Old', 'New'],
        r.list_changed.flatMap((c) => c.cells.map((x, i) => [i === 0 ? c.key.join(' · ') : '', x.column, h('span', { class: 'del' }, x.old || '(empty)'), h('span', { class: 'add' }, x.new || '(empty)')]))));
    }
    const rowsTable = (title, list) => {
      if (!list.length) return;
      parts.push(h('h4', {}, title), table(['Line', ...r.header], list.map((x) => [String(x.line), ...x.row])));
    };
    rowsTable('Added', r.list_added);
    rowsTable('Removed', r.list_removed);
    const shown = r.list_added.length + r.list_removed.length + r.list_changed.length, total = r.added + r.removed + r.changed;
    if (shown < total) parts.push(h('p', { class: 'sample' }, `The first ${shown.toLocaleString()} of ${total.toLocaleString()} differences are shown; the download has them all.`));
    if (!total) parts.push(msg('ok', 'The files have the same rows.'));
    cmpOut.replaceChildren(...parts);
  };
  const compareSec = h('section', {},
    h('div', { class: 'two' }, oldSrc.el, newSrc.el),
    h('div', { class: 'bar', style: 'margin-top:10px' }, keySel, check('cmp-case', 'Ignore upper and lower case'), check('cmp-trim', 'Ignore spaces at the ends of values', true)),
    cmpOut,
    h('div', { class: 'bar', style: 'margin-top:10px' },
      h('button', { type: 'button', class: 'primary', onclick: () => cmpCsv && SIT.save(cmpCsv, 'differences.csv', 'text/csv') }, 'Download differences (CSV)')));
  const cmpInput = debounce(() => { fillKeys(); runCompare(); });
  [oldSrc.box, newSrc.box].forEach((b) => b.addEventListener('input', cmpInput));
  compareSec.addEventListener('change', (e) => { if (e.target.matches('select, input[type=checkbox]')) runCompare(); });

  // ---------- Merge ----------
  let mergeFiles = [
    { name: 'january.csv', text: 'date,customer,amount\r\n2026-01-04,Avery Moss,149.50\r\n2026-01-09,Sam Okafor,89.99\r\n' },
    { name: 'february.csv', text: 'customer,date,amount,coupon\r\nLee Jordan,2026-02-02,1200,WINTER\r\nSam Okafor,2026-01-09,89.99,\r\n' },
  ];
  let mergeSample = true;
  const clearBtn = h('button', { type: 'button', hidden: true, onclick: () => { mergeFiles = []; runMerge(); } }, 'Clear');
  const mergeList = h('div');
  const mergeOut = h('div');
  let mergedCsv = '';
  const runMerge = () => {
    const opts = { source_column: val('m-src').checked, dedupe: val('m-dedupe').checked };
    mergedCsv = '';
    clearBtn.hidden = mergeSample || !mergeFiles.length;
    if (!mergeFiles.length) { mergeList.replaceChildren(); mergeOut.replaceChildren(msg('note', 'Add two or more CSV files to merge them.')); return; }
    const r = parse(api.merge(JSON.stringify(mergeFiles), JSON.stringify(opts)));
    mergeList.replaceChildren(h('ul', { class: 'files' }, mergeFiles.map((f, i) => h('li', {},
      h('span', { class: 'fn' }, f.name, mergeSample ? h('span', { class: 'tag', style: 'background:var(--ok-bg);color:var(--ok)' }, 'sample') : null),
      r.ok && r.files[i] ? h('span', { class: 'meta' }, `${r.files[i].rows.toLocaleString()} rows${r.files[i].missing.length ? ` · no ${r.files[i].missing.join(', ')} column` : ''}`) : null,
      mergeSample ? null : h('button', { type: 'button', class: 'tzx', style: 'position:static', 'aria-label': `Remove ${f.name}`, title: 'Remove', onclick: () => { mergeFiles.splice(i, 1); runMerge(); } }, '×')))));
    if (!r.ok) { mergeOut.replaceChildren(msg('bad', r.error)); return; }
    if (mergeFiles.length === 1) { mergeOut.replaceChildren(msg('note', `${mergeFiles[0].name} is in. Add another CSV file to merge with it.`)); return; }
    mergedCsv = r.csv;
    mergeOut.replaceChildren(
      msg('ok', `${mergeFiles.length} files → ${r.rows.toLocaleString()} rows, ${r.header.length || '—'} columns${r.removed ? `; ${r.removed} duplicate row${r.removed === 1 ? '' : 's'} removed` : ''}. Columns are matched by name, in any order; a file without a column leaves it empty.`),
      table(r.header.length ? r.header : null, r.preview));
  };
  const mergeSec = h('section', {},
    // Files are added to the list, so they can be picked one at a time; the sample goes first.
    h('div', { class: 'bar' }, SIT.filesButton('Add CSV files', '.csv,.tsv,.txt,text/csv,text/plain', (files) => {
      if (mergeSample) mergeFiles = [];
      mergeFiles.push(...files.map((f) => ({ name: f.name, text: new TextDecoder().decode(f.bytes) })));
      mergeSample = false; runMerge();
    }), clearBtn, h('span', { class: 'sample' }, 'Add two or more files, one at a time or together, or drop them here.')),
    mergeList,
    h('div', { class: 'bar' }, check('m-src', 'Add a column with each row’s file name', true), check('m-dedupe', 'Remove duplicate rows')),
    mergeOut,
    h('div', { class: 'bar', style: 'margin-top:10px' },
      h('button', { type: 'button', class: 'primary', onclick: () => mergedCsv && SIT.save(mergedCsv, 'merged.csv', 'text/csv') }, 'Download merged CSV'),
      h('button', { type: 'button', onclick: (e) => SIT.copy(mergedCsv, e.target) }, 'Copy')));
  mergeSec.addEventListener('change', (e) => { if (e.target.matches('input[type=checkbox]')) runMerge(); });

  // ---------- Remove duplicates ----------
  const dupSrc = source('dup', 'CSV', 'email,name,city\r\nann@example.com,Ann Lee,Toronto\r\nbo@example.com,Bo Chen,Ottawa\r\nann@example.com,Ann Lee,Toronto\r\nAnn@Example.com ,Ann Lee,Toronto\r\ncy@example.com,Cy Diaz,Montreal\r\n');
  const colBox = h('div', { class: 'chips', role: 'group', 'aria-label': 'Columns that must match' });
  const dupOut = h('div');
  let dedupedCsv = '';
  let lastHeader = '';
  const fillCols = () => {
    const v = parse(api.view(dupSrc.box.value, '{"preview":0}'));
    const header = v.ok ? v.header : [];
    if (header.join('\u0000') === lastHeader) return;
    lastHeader = header.join('\u0000');
    colBox.replaceChildren(h('span', { class: 'opt' }, 'Duplicates when these match:'),
      ...header.map((c) => h('label', { class: 'opt' }, h('input', { type: 'checkbox', 'data-col': c, checked: true }), ' ' + c)));
  };
  const runDedupe = () => {
    const cols = [...colBox.querySelectorAll('input[data-col]')];
    const chosen = cols.filter((c) => c.checked).map((c) => c.dataset.col);
    if (cols.length && !chosen.length) { dupOut.replaceChildren(msg('note', 'Tick at least one column.')); dedupedCsv = ''; return; }
    const opts = { columns: chosen.length === cols.length ? [] : chosen, ignore_case: val('d-case').checked, trim: val('d-trim').checked, keep_last: val('d-keep').value === 'last' };
    const r = parse(api.dedupe(dupSrc.box.value, JSON.stringify(opts)));
    dedupedCsv = '';
    if (!r.ok) { dupOut.replaceChildren(msg('bad', r.error)); return; }
    dedupedCsv = r.csv;
    dupOut.replaceChildren(
      h('div', { class: 'stats' }, stat(r.rows, 'rows'), stat(r.removed, 'duplicates removed', r.removed ? 'del' : ''), stat(r.kept, 'rows kept', 'add')),
      r.removed ? h('div', {}, h('h4', {}, `${r.groups.toLocaleString()} group${r.groups === 1 ? '' : 's'} of copies`),
        table([...r.compared, 'Lines', 'Kept'], r.examples.map((e) => [...e.values, e.lines.join(', '), String(e.kept_line)])),
        r.examples.length < r.groups ? h('p', { class: 'sample' }, `The first ${r.examples.length} groups are shown.`) : null)
        : msg('ok', 'No duplicate rows.'));
  };
  const dedupeSec = h('section', {},
    dupSrc.el,
    colBox,
    h('div', { class: 'bar' }, check('d-case', 'Ignore upper and lower case'), check('d-trim', 'Ignore spaces at the ends of values', true),
      h('select', { id: 'd-keep', 'aria-label': 'Which copy to keep' }, h('option', { value: 'first' }, 'Keep the first copy'), h('option', { value: 'last' }, 'Keep the last copy'))),
    dupOut,
    h('div', { class: 'bar', style: 'margin-top:10px' },
      h('button', { type: 'button', class: 'primary', onclick: () => dedupedCsv && SIT.save(dedupedCsv, 'without-duplicates.csv', 'text/csv') }, 'Download CSV without duplicates'),
      h('button', { type: 'button', onclick: (e) => SIT.copy(dedupedCsv, e.target) }, 'Copy')));
  dupSrc.box.addEventListener('input', debounce(() => { fillCols(); runDedupe(); }));
  dedupeSec.addEventListener('change', (e) => { if (e.target.matches('input[type=checkbox], select')) runDedupe(); });

  // ---------- Dropping files ----------
  // The Merge button's drop handler covers the whole tool. In Compare and Remove duplicates a drop
  // goes to the box it lands on (or the first box, then the second, for two files), handled here
  // first so the hidden Merge mode does not take it.
  app.addEventListener('drop', async (e) => {
    if (mode === 'merge') return;
    e.preventDefault(); e.stopPropagation();
    app.classList.remove('drop');
    const files = [...(e.dataTransfer?.files || [])];
    if (!files.length) return;
    SIT.ownData();
    const texts = await Promise.all(files.map((f) => f.text()));
    const put = (src, i) => { src.box.value = texts[i]; src.el.querySelector('.sample').textContent = files[i].name; src.box.dispatchEvent(new Event('input')); };
    if (mode === 'dedupe') { put(dupSrc, 0); return; }
    const onto = e.target.closest && e.target.closest('.csvsrc');
    if (files.length >= 2) { put(oldSrc, 0); put(newSrc, 1); }
    else put(onto === newSrc.el ? newSrc : oldSrc, 0);
  }, true);

  // ---------- Modes ----------
  const sections = { compare: compareSec, merge: mergeSec, dedupe: dedupeSec };
  const tabs = [['compare', 'Compare two files'], ['merge', 'Merge files'], ['dedupe', 'Remove duplicates']].map(([m, l]) =>
    h('button', { type: 'button', 'data-mode': m, onclick: () => { mode = m; sync(); } }, l));
  const sync = () => {
    for (const t of tabs) { const on = t.dataset.mode === mode; SIT.pressed(t, on); t.setAttribute('aria-pressed', String(on)); }
    for (const [m, s] of Object.entries(sections)) s.hidden = m !== mode;
  };
  app.append(h('div', { class: 'bar' }, tabs), compareSec, mergeSec, dedupeSec,
    h('p', { class: 'sample' }, SIT.sampleHint('Sample data is loaded to try. '), 'Comma, semicolon, tab and pipe separated files are recognised. Nothing is uploaded.'));
  sync(); fillKeys(); runCompare(); runMerge(); fillCols(); runDedupe();
});
