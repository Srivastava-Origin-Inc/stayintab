SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset;
  // Files, tagged A, B, C… in the order added: {name, bytes, pages, size_name, sample, id}
  let files = [];
  let nextId = 0;
  let mode = P.mode === 'split' ? 'split' : 'extract';
  // Pages chosen by clicking, as parts: [[{f, p}, …], …]. In "one PDF" mode only parts[0] is used.
  // Typing in the Pages box replaces them; clicking rewrites the box.
  let parts = [[]];
  let active = 0;
  // The Pages text as last written from clicks: while it is unchanged, the clicked parts are used
  // as they are (a part may hold separate runs, A1-2, A5, which typed text would read as two files).
  let written = null;
  const status = h('div');
  const preview = h('div');
  const list = h('ul', { class: 'files', 'aria-label': 'PDF files' });

  const COLOURS = ['#c2185b', '#1f6feb', '#1e7a3c', '#b35c00', '#6f42c1', '#00838f', '#8a6d00', '#5c6b7a'];
  const letter = (f) => { const i = files.indexOf(f); return i < 26 ? String.fromCharCode(65 + i) : String(i + 1); };
  const badge = (f) => h('span', { class: 'fbadge', style: `background:${COLOURS[files.indexOf(f) % COLOURS.length]}`, title: f.name }, letter(f));
  const multi = () => files.length > 1;

  const spec = h('input', { type: 'text', id: 'pages', class: 'grow', value: P.pages || '1-2, 5', spellcheck: 'false', autocomplete: 'off', 'aria-label': 'Pages', style: 'font-family:var(--mono);font-size:16px' });
  const every = h('input', { type: 'number', id: 'every', min: '1', max: '1000', value: '1', 'aria-label': 'Pages per file', style: 'width:90px' });
  const byEvery = h('input', { type: 'checkbox', id: 'byevery' });
  const go = h('button', { type: 'button', class: 'primary', onclick: () => run() });
  const MODES = [['extract', 'Pick pages into one PDF'], ['split', 'Split into separate PDFs']];
  const tabs = MODES.map(([m, l]) => h('button', { type: 'button', 'data-mode': m, onclick: () => {
    // Switching mode keeps the chosen pages: as one part in split mode, all of them in one PDF.
    const cur = planned();
    if (cur.parts) { parts = m === 'extract' ? [cur.parts.flat()] : [cur.parts.flat()]; spec.value = specOf(parts); written = spec.value; }
    mode = m; active = 0; sync();
  } }, l));
  const everyRow = h('div', { class: 'bar' }, h('label', { class: 'opt' }, byEvery, 'Instead, split each file every'), every, h('span', { class: 'opt' }, 'pages'));
  const partBar = h('div', { class: 'bar' });

  // ---------- Reading the Pages box ----------
  // Comma-separated parts; with several files each part names its file: A1-3, B2, A7-last. With one
  // file the letter can be left out. Each part's range is read by the engine (1-3, 8-, last, 4-1).
  const parseSpec = (text) => {
    const out = [];
    for (const raw of text.split(',').map((s) => s.trim()).filter(Boolean)) {
      // A file letter is a single letter followed by a page, a dash or nothing: A1-3, A-, A. Words
      // the range reader knows (last, end) are not letters.
      const m = raw.match(/^([A-Za-z])(?=\s*(?:\d|-|$))\s*(.*)$/);
      let f = files[0], range = raw;
      if (m) {
        f = files[m[1].toUpperCase().charCodeAt(0) - 65];
        range = m[2] || '1-last';
        if (!f) return { error: `There is no file ${m[1].toUpperCase()}.` };
      } else if (multi()) {
        return { error: `“${raw}”: say which file, for example A${raw} or B${raw}.` };
      }
      const r = SIT.parse(api.ranges(range, f.pages));
      if (!r.ok) return { error: `${multi() ? letter(f) + ': ' : ''}${r.error}` };
      out.push(r.groups.flat().map((p) => ({ f, p })));
    }
    if (!out.length) return { error: 'Choose some pages: click them below, or type them.' };
    return { parts: out };
  };
  // Parts back to text: runs of consecutive pages of the same file.
  const specOf = (ps) => ps.map((part) => {
    const bits = [];
    for (let i = 0; i < part.length;) {
      let j = i;
      while (j + 1 < part.length && part[j + 1].f === part[i].f && part[j + 1].p === part[j].p + 1) j++;
      const L = multi() ? letter(part[i].f) : '';
      bits.push(j > i ? `${L}${part[i].p}-${part[j].p}` : `${L}${part[i].p}`);
      i = j + 1;
    }
    return bits.join(', ');
  }).filter(Boolean).join(mode === 'split' ? ' ; ' : ', ');

  // The parts the download will make.
  const planned = () => {
    if (mode === 'split' && byEvery.checked) {
      const n = Math.max(1, Math.floor(+every.value || 1));
      const out = [];
      for (const f of files) for (let i = 1; i <= f.pages; i += n) out.push(Array.from({ length: Math.min(n, f.pages - i + 1) }, (_, k) => ({ f, p: i + k })));
      return { parts: out };
    }
    if (written !== null && spec.value === written) return { parts: mode === 'extract' ? [parts.flat()] : parts.map((x) => [...x]) };
    const text = spec.value.replace(/;/g, ',');
    // In split mode the typed text lists parts separated by ";" when they came from clicking;
    // typed by hand, each comma-separated range is its own file, as before.
    if (mode === 'split' && spec.value.includes(';')) {
      const ps = [];
      for (const chunk of spec.value.split(';')) {
        const r = parseSpec(chunk);
        if (r.error) return r;
        ps.push(r.parts.flat());
      }
      return { parts: ps };
    }
    const r = parseSpec(text);
    if (r.error) return r;
    return { parts: mode === 'extract' ? [r.parts.flat()] : r.parts };
  };

  // ---------- Page board ----------
  const GRID_MAX = 300;
  const board = h('div', { class: 'pagepick', 'aria-label': 'Pages: click to choose' });
  const pageCanvas = (f, n) => {
    f.canvases ||= new Map();
    if (!f.canvases.has(n)) f.canvases.set(n, (f.pdfP ||= SIT.openPdf(f.bytes)).then(({ pdf }) => SIT.renderPage(pdf, n, 150)).then((r) => r.canvas));
    return f.canvases.get(n);
  };
  const toggle = (f, p) => {
    if (mode === 'split' && byEvery.checked) return;
    const cur = planned();
    parts = cur.parts ? cur.parts.map((x) => [...x]) : [[]];
    if (mode === 'extract') parts = [parts.flat()];
    if (active >= parts.length) { while (parts.length <= active) parts.push([]); }
    const at = parts.findIndex((part) => part.some((x) => x.f === f && x.p === p));
    if (at >= 0) parts[at] = parts[at].filter((x) => !(x.f === f && x.p === p));
    else {
      parts[active].push({ f, p });
      // In split mode a part keeps its pages in page order; in one PDF, the click order is the order.
      if (mode === 'split') parts[active].sort((a, b) => files.indexOf(a.f) - files.indexOf(b.f) || a.p - b.p);
    }
    // Drop empty parts other than the current one, and keep pointing at the same part.
    active = parts.slice(0, active).filter((x) => x.length).length;
    parts = parts.filter((x) => x.length);
    while (parts.length <= active) parts.push([]);
    spec.value = specOf(parts);
    written = spec.value;
    sync();
  };
  const drawBoard = (ps) => {
    const where = new Map(); // "fileId:page" -> label
    if (mode === 'extract') (ps[0] || []).forEach((x, i) => { const k = `${x.f.id}:${x.p}`; where.set(k, (where.has(k) ? where.get(k) + ', ' : '') + `#${i + 1}`); });
    else ps.forEach((part, i) => part.forEach((x) => where.set(`${x.f.id}:${x.p}`, `part ${i + 1}`)));
    const figs = [];
    let shown = 0;
    for (const f of files) {
      for (let p = 1; p <= f.pages && shown < GRID_MAX; p++, shown++) {
        const k = `${f.id}:${p}`;
        const on = where.has(k);
        const fig = h('button', { type: 'button', class: 'pg' + (on ? ' on' : ''), 'aria-pressed': on ? 'true' : 'false', 'aria-label': `${multi() ? letter(f) + ' ' : ''}page ${p}${on ? ', ' + where.get(k) : ''}`, onclick: () => toggle(f, p) },
          multi() ? badge(f) : null, h('span', { class: 'pic' }), h('span', { class: 'cap' }, `${multi() ? letter(f) + ' · ' : ''}Page ${p}`, on ? h('b', {}, where.get(k)) : ''));
        pageCanvas(f, p).then((c) => fig.querySelector('.pic').replaceChildren(c), () => fig.querySelector('.pic').replaceChildren('?'));
        figs.push(fig);
      }
    }
    const total = files.reduce((n, f) => n + f.pages, 0);
    board.replaceChildren(...figs, total > shown ? h('p', { class: 'sample' }, `The first ${shown} of ${total} pages are shown; type later pages in the box.`) : '');
  };

  // ---------- Files ----------
  const describe = (f) => {
    const r = SIT.parse(api.info(f.bytes));
    return r.ok ? { ...f, pages: r.pages, size_name: r.size, error: null } : { ...f, pages: 0, error: r.error };
  };
  const forget = (f) => { if (f.pdfP) f.pdfP.then(({ task }) => task.destroy()).catch(() => {}); };
  const add = (incoming) => {
    if (files.length && files.every((f) => f.sample)) { files.forEach(forget); files = []; }
    const bad = [];
    for (const f of incoming) {
      const d = describe({ name: f.name, bytes: f.bytes, id: nextId++ });
      if (d.error) bad.push(`${f.name}: ${d.error}`); else files.push(d);
    }
    status.replaceChildren(...bad.map((b) => msg('bad', b)));
    // A fresh start for the choice: every page of the first file in one PDF, or as one part.
    spec.value = files.length ? (multi() ? files.map((f) => `${letter(f)}1-last`).join(', ') : '1-last') : '';
    parts = [[]]; active = 0;
    sync();
  };
  const drawFiles = () => {
    list.replaceChildren(...files.map((f, i) => h('li', {},
      multi() ? badge(f) : null,
      h('span', { class: 'fn' }, f.name, f.sample ? h('span', { class: 'tag', style: 'background:var(--ok-bg);color:var(--ok)' }, 'sample') : null),
      h('span', { class: 'meta' }, `${f.pages} page${f.pages === 1 ? '' : 's'}${f.size_name ? ' · ' + f.size_name : ''} · ${SIT.size(f.bytes.length)}`),
      files.length > 1 ? h('span', { class: 'ctl' }, h('button', { type: 'button', 'aria-label': `Remove ${f.name}`, onclick: () => { forget(f); files.splice(i, 1); add([]); } }, 'Remove')) : null)));
  };

  // ---------- Showing what will be made ----------
  function sync() {
    tabs.forEach((t) => { const on = t.dataset.mode === mode; t.classList.toggle('primary', on); t.setAttribute('aria-pressed', String(on)); });
    everyRow.hidden = mode !== 'split';
    spec.disabled = mode === 'split' && byEvery.checked;
    drawFiles();
    if (!files.length) { board.replaceChildren(); preview.replaceChildren(); go.disabled = true; go.textContent = 'Open a PDF'; return; }
    const r = planned();
    // Part buttons (split mode): which part a clicked page goes into.
    partBar.hidden = mode !== 'split' || byEvery.checked;
    if (!partBar.hidden) {
      const n = Math.max(r.parts ? r.parts.length : 1, active + 1);
      partBar.replaceChildren(h('span', { class: 'opt' }, 'Clicked pages go into'),
        ...Array.from({ length: n }, (_, i) => h('button', { type: 'button', class: i === active ? 'primary' : '', 'aria-pressed': String(i === active), onclick: () => { active = i; sync(); } }, `Part ${i + 1}`)),
        h('button', { type: 'button', onclick: () => { active = n; sync(); } }, '+ New part'));
    }
    if (r.error) { preview.replaceChildren(msg('bad', r.error)); go.disabled = true; go.textContent = 'Download'; drawBoard([]); return; }
    const ps = r.parts.filter((x) => x.length);
    drawBoard(ps);
    const describePart = (part) => specOf([part]).replace(/ ; /g, ', ');
    if (mode === 'extract') {
      const n = ps.flat().length;
      go.disabled = !n;
      go.textContent = `Download PDF of ${n} page${n === 1 ? '' : 's'}`;
      preview.replaceChildren(msg('note', `New PDF, in this order: ${describePart(ps.flat())}.`));
    } else {
      go.disabled = !ps.length || ps.length > 500;
      go.textContent = ps.length === 1 ? 'Download 1 PDF' : `Download ${ps.length} PDFs as ZIP`;
      if (ps.length > 500) { preview.replaceChildren(msg('bad', 'That would make more than 500 files.')); return; }
      preview.replaceChildren(msg('note', `${ps.length} file${ps.length === 1 ? '' : 's'}: ` + ps.slice(0, 30).map((part, i) => `${i + 1}) ${describePart(part)}`).join(' · ') + (ps.length > 30 ? ' …' : '')));
    }
  }

  // ---------- Making the files ----------
  // All files merged into one, then each part's pages picked from it (pages are copied, not
  // re-drawn), so a part can take pages from several files in any order.
  function run() {
    const r = planned();
    if (r.error || !files.length) return;
    const ps = r.parts.filter((x) => x.length);
    try {
      let all, offset = new Map();
      if (files.length === 1) { all = files[0].bytes; offset.set(files[0], 0); }
      else {
        let at = 0;
        for (const f of files) { offset.set(f, at); at += f.pages; }
        const pk = SIT.pack(files.map((f) => ({ name: f.name, bytes: f.bytes })));
        all = api.merge(pk.blob, pk.lens, pk.names);
      }
      const make = (part) => api.arrange(all, JSON.stringify(part.map((x) => ({ p: offset.get(x.f) + x.p, r: 0 }))));
      const base = SIT.fileName(files[0].name.replace(/\.pdf$/i, ''), 'document');
      if (mode === 'extract' || ps.length === 1) {
        const out = make(ps.flat());
        const name = `${base}-${mode === 'extract' ? 'pages' : 'part-1'}.pdf`;
        SIT.save(out, name, 'application/pdf');
        status.replaceChildren(msg('ok', `Saved ${name} (${SIT.size(out.length)}).`));
      } else {
        const width = String(ps.length).length;
        const pdfs = ps.map((part, i) => ({ name: `${base}-part-${String(i + 1).padStart(width, '0')}.pdf`, bytes: make(part) }));
        const pk = SIT.pack(pdfs);
        const out = api.zip_files(pk.blob, pk.lens, pk.names);
        SIT.save(out, `${base}-split.zip`, 'application/zip');
        status.replaceChildren(msg('ok', `Saved ${base}-split.zip (${SIT.size(out.length)}): ${pdfs.length} PDFs.`));
      }
    } catch (e) {
      status.replaceChildren(msg('bad', SIT.err(e)));
    }
  }

  spec.addEventListener('input', () => { parts = [[]]; written = null; active = 0; sync(); });
  every.addEventListener('input', sync);
  byEvery.addEventListener('change', sync);

  app.append(
    h('div', { class: 'bar' }, SIT.filesButton('Open PDFs', 'application/pdf,.pdf', add), h('span', { class: 'sample' }, 'one or several, or drop them here. ', SIT.sampleHint('Two sample files are loaded to try.'))),
    list,
    h('div', { class: 'bar' }, tabs),
    h('div', { class: 'bar' }, h('label', { class: 'opt', for: 'pages' }, 'Pages'), spec),
    everyRow,
    partBar,
    preview,
    board,
    h('div', { class: 'bar' }, go),
    status,
    h('p', { class: 'sample' }, 'Click pages to choose them, or type them: 1-3, 5 · 8- (8 to the end) · last · 4-1 (reversed). With several files, start each range with the file’s letter: A1-3, B2, A7-last. When splitting, each comma-separated range becomes its own file; parts made by clicking are separated by “;”. Pages are copied as they are, so text stays selectable.'));
  files = [describe({ name: 'sample-a.pdf', bytes: api.sample_pdf('Sample A', 6), sample: true, id: nextId++ }),
    describe({ name: 'sample-b.pdf', bytes: api.sample_pdf('Sample B', 3), sample: true, id: nextId++ })];
  spec.value = P.pages || 'A1-2, B1, A5';
  sync();
});
