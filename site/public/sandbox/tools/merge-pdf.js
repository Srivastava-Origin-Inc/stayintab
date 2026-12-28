SIT.mount((app, api) => {
  const { h, msg } = SIT;
  // Each entry: {name, size, bytes, pages, error, spec, sample, id}
  let files = [];
  let nextId = 0;
  // The page board: every page that will be merged, in order. {f, p, r, gone}. Built from the file
  // list (its order and page ranges); moving, rotating or removing pages makes it custom.
  let cards = [];
  let custom = false;
  let dragFrom = null;
  const COLOURS = ['#c2185b', '#1f6feb', '#1e7a3c', '#b35c00', '#6f42c1', '#00838f', '#8a6d00', '#5c6b7a'];
  const letter = (f) => { const i = files.indexOf(f); return i < 26 ? String.fromCharCode(65 + i) : String(i + 1); };
  const badge = (f) => h('span', { class: 'fbadge', style: `background:${COLOURS[files.indexOf(f) % COLOURS.length]}`, title: f.name }, letter(f));
  const status = h('div');
  const list = h('ul', { class: 'files', 'aria-label': 'Files to merge' });

  const describe = (f) => {
    const r = SIT.parse(api.info(f.bytes));
    return r.ok ? { ...f, pages: r.pages, size_name: r.size, error: null } : { ...f, pages: 0, error: r.error };
  };
  const add = (incoming) => {
    if (files.length && files.every((f) => f.sample)) { files.forEach(forget); files = []; }
    for (const f of incoming) files.push(describe({ name: f.name, size: f.bytes.length, bytes: f.bytes, spec: '', id: nextId++ }));
    render();
  };
  // ---------- Previews ----------
  // Each file is opened with pdf.js once; its first page shows in the list, and Preview shows every
  // page, with the pages that will be used marked. Drawn once and kept, as the list is redrawn often.
  const PREVIEW_MAX = 60;
  const opened = (f) => (f.pdfP ||= SIT.openPdf(f.bytes));
  const pageCanvas = (f, n, width) => {
    f.canvases ||= new Map();
    const key = `${n}@${width}`;
    if (!f.canvases.has(key)) f.canvases.set(key, opened(f).then(({ pdf }) => SIT.renderPage(pdf, n, width)).then((r) => r.canvas));
    return f.canvases.get(key);
  };
  const forget = (f) => { if (f.pdfP) f.pdfP.then(({ task }) => task.destroy()).catch(() => {}); };
  // Which pages the typed range picks (all when empty), as a Set; null if the range is not valid.
  const usedPages = (f) => {
    if (!f.spec.trim()) return null;
    const r = SIT.parse(api.ranges(f.spec, f.pages));
    return r.ok ? new Set(r.groups.flat()) : null;
  };
  const thumbFor = (f) => {
    const box = h('button', { type: 'button', class: 'thumb', title: 'Show its pages', 'aria-label': `Show the pages of ${f.name}`, onclick: () => { f.open = !f.open; render(); } });
    if (!f.error) pageCanvas(f, 1, 88).then((c) => box.replaceChildren(c), () => box.replaceChildren('?'));
    return box;
  };
  const previewFor = (f) => {
    const used = usedPages(f);
    const n = Math.min(f.pages, PREVIEW_MAX);
    const figs = [];
    for (let p = 1; p <= n; p++) {
      const fig = h('figure', { class: used && !used.has(p) ? 'off' : '' }, h('span', { class: 'pg' }), h('figcaption', {}, `Page ${p}${used && !used.has(p) ? ' · not used' : ''}`));
      pageCanvas(f, p, 160).then((c) => fig.firstChild.replaceChildren(c), () => fig.firstChild.replaceChildren('?'));
      figs.push(fig);
    }
    return h('li', { class: 'preview', 'aria-label': `Pages of ${f.name}` }, figs,
      f.pages > n ? h('p', { class: 'meta' }, `The first ${n} of ${f.pages} pages are shown.`) : null);
  };

  // Moving a file keeps a custom page board as it is (its pages keep their places).
  const move = (i, d) => { const j = i + d; if (j < 0 || j >= files.length) return; [files[i], files[j]] = [files[j], files[i]]; render(); };

  const selected = (f) => {
    if (f.error) return { ok: false, error: f.error };
    const spec = f.spec.trim();
    if (!spec) return { ok: true, count: f.pages };
    return SIT.parse(api.ranges(spec, f.pages));
  };

  function render() {
    list.replaceChildren(...files.map((f, i) => {
      const spec = h('input', { type: 'text', value: f.spec, placeholder: 'All pages', 'aria-label': `Pages from ${f.name}`, spellcheck: 'false' });
      const meta = h('span', { class: 'meta' });
      const note = () => {
        const s = selected(f);
        meta.textContent = f.error ? '' : `${f.pages} page${f.pages === 1 ? '' : 's'}${f.size_name ? ' · ' + f.size_name : ''} · ${SIT.size(f.size)}` + (f.spec.trim() ? (s.ok ? ` · using ${s.count}` : '') : '');
        spec.classList.toggle('bad', !s.ok && !f.error);
      };
      // Typing a range updates which pages the open preview marks as used.
      spec.addEventListener('input', () => { f.spec = spec.value; note(); rebuild(); summary(); if (f.open) { const old = list.querySelector(`li.preview[data-i="${i}"]`); if (old) { const pv = previewFor(f); pv.dataset.i = String(i); old.replaceWith(pv); } } });
      note();
      const row = h('li', {},
        f.error ? null : thumbFor(f),
        h('span', { class: 'fn' }, f.error ? null : badge(f), ` ${f.name}`, f.sample ? h('span', { class: 'tag', style: 'background:var(--ok-bg);color:var(--ok)' }, 'sample') : null),
        meta,
        f.error ? h('span', { class: 'tag' }, f.error) : spec,
        h('span', { class: 'ctl' },
        h('button', { type: 'button', 'aria-label': `Move ${f.name} up`, disabled: i === 0, onclick: () => move(i, -1) }, '↑'),
        h('button', { type: 'button', 'aria-label': `Move ${f.name} down`, disabled: i === files.length - 1, onclick: () => move(i, 1) }, '↓'),
        f.error ? null : h('button', { type: 'button', 'aria-expanded': f.open ? 'true' : 'false', onclick: () => { f.open = !f.open; render(); } }, f.open ? 'Hide pages' : 'Preview'),
        h('button', { type: 'button', 'aria-label': `Remove ${f.name}`, onclick: () => { forget(f); files.splice(i, 1); render(); } }, 'Remove')));
      if (!f.open || f.error) return row;
      const pv = previewFor(f);
      pv.dataset.i = String(i);
      return [row, pv];
    }).flat());
    if (!files.length) list.replaceChildren(h('li', { class: 'meta' }, 'No files yet. Add PDFs or drop them here.'));
    rebuild();
    summary();
  }

  // ---------- The page board ----------
  // Pages from the file list, in file order, using each file's page range.
  // In the range's own order, repeats included (3-1 is reversed, 1, 1 twice), as the merge uses it.
  const fromFiles = () => files.filter((f) => !f.error).flatMap((f) => {
    let ps = Array.from({ length: f.pages }, (_, k) => k + 1);
    if (f.spec.trim()) { const r = SIT.parse(api.ranges(f.spec, f.pages)); ps = r.ok ? r.groups.flat() : []; }
    const seen = new Map();
    return ps.map((p) => { const occ = (seen.get(p) || 0) + 1; seen.set(p, occ); return { f, p, occ, r: 0, gone: false }; });
  });
  // Called when the file list changes. A custom order is kept for the files still there (their
  // pages, in the order chosen), with pages from new files or ranges added at the end.
  function rebuild() {
    const fresh = fromFiles();
    if (!custom) { cards = fresh; renderBoard(); return; }
    const key = (c) => `${c.f.id}:${c.p}:${c.occ}`;
    const want = new Set(fresh.map(key));
    const kept = cards.filter((c) => files.includes(c.f) && want.has(key(c)));
    const have = new Set(kept.map(key));
    cards = [...kept, ...fresh.filter((c) => !have.has(key(c)))];
    renderBoard();
  }
  const board = h('div', { class: 'pages', 'aria-label': 'Pages, in the order they will be merged' });
  const boardNote = h('p', { class: 'sample' });
  const changed = () => { custom = true; renderBoard(); summary(); };
  const moveCard = (i, j) => { if (j < 0 || j >= cards.length || i === j) return; const [c] = cards.splice(i, 1); cards.splice(j, 0, c); changed(); };
  const BOARD_MAX = 400;
  function renderBoard() {
    if (cards.length > BOARD_MAX) {
      board.replaceChildren(h('p', { class: 'meta' }, `${cards.length} pages: too many to arrange one by one here. Use the file order and page ranges above.`));
      boardNote.textContent = '';
      return;
    }
    boardNote.textContent = custom ? 'Your own page order. Reset to go back to the file order.' : 'Drag pages to change the order, even between files; ← → move a page, ↺ ↻ turn it, ✕ leaves it out.';
    board.replaceChildren(...cards.map((c, i) => {
      const pic = h('div', { class: 'thumbbox' }, h('span', { class: 'num' }, '…'));
      pageCanvas(c.f, c.p, 120).then((cv) => {
        const copy = h('canvas', { width: String(cv.width), height: String(cv.height) });
        copy.getContext('2d').drawImage(cv, 0, 0);
        copy.style.transform = `rotate(${c.r}deg)`;
        pic.replaceChildren(copy);
      }, () => pic.replaceChildren('?'));
      const label = `${letter(c.f)} page ${c.p}`;
      const card = h('div', { class: 'pagecard' + (c.gone ? ' gone' : ''), draggable: 'true', 'aria-label': `${c.f.name}, page ${c.p}${c.gone ? ', left out' : ''}` },
        badge(c.f), pic,
        h('span', { class: 'num' }, `${i + 1}. ${label}${((c.r % 360) + 360) % 360 ? ` · ${((c.r % 360) + 360) % 360}°` : ''}${c.gone ? ' · left out' : ''}`),
        h('span', { class: 'ctl' },
          h('button', { type: 'button', class: 'ico', title: 'Turn left', 'aria-label': `Turn ${label} left`, onclick: () => { c.r -= 90; changed(); } }, '↺'),
          h('button', { type: 'button', class: 'ico', title: 'Turn right', 'aria-label': `Turn ${label} right`, onclick: () => { c.r += 90; changed(); } }, '↻'),
          h('button', { type: 'button', class: c.gone ? null : 'ico', title: c.gone ? 'Put back' : 'Leave out', 'aria-label': `${c.gone ? 'Put back' : 'Leave out'} ${label}`, onclick: () => { c.gone = !c.gone; changed(); } }, c.gone ? 'Undo' : '✕')),
        h('span', { class: 'ctl' },
          h('button', { type: 'button', class: 'ico', title: 'Move earlier', 'aria-label': `Move ${label} earlier`, disabled: i === 0, onclick: () => moveCard(i, i - 1) }, '←'),
          h('button', { type: 'button', class: 'ico', title: 'Move later', 'aria-label': `Move ${label} later`, disabled: i === cards.length - 1, onclick: () => moveCard(i, i + 1) }, '→')));
      card.addEventListener('dragstart', (e) => { dragFrom = i; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', String(i)); } catch {} });
      card.addEventListener('dragover', (e) => { if (dragFrom !== null) { e.preventDefault(); e.stopPropagation(); card.classList.add('over'); } });
      card.addEventListener('dragleave', () => card.classList.remove('over'));
      // A page dropped here: handled by the board, not by the file drop on the whole tool.
      card.addEventListener('drop', (e) => { if (dragFrom === null) return; e.preventDefault(); e.stopPropagation(); card.classList.remove('over'); const from = dragFrom; dragFrom = null; moveCard(from, i); });
      card.addEventListener('dragend', () => { dragFrom = null; });
      return card;
    }));
  }
  const resetBoard = h('button', { type: 'button', onclick: () => { custom = false; rebuild(); summary(); } }, 'Reset page order');

  const go = h('button', { type: 'button', class: 'primary', onclick: () => merge() }, 'Merge and download');
  const outName = h('input', { type: 'text', id: 'outname', value: 'merged.pdf', 'aria-label': 'File name', spellcheck: 'false', style: 'width:200px' });

  function summary() {
    const good = files.filter((f) => !f.error);
    const sel = good.map(selected);
    const badAt = sel.findIndex((s) => !s.ok);
    const bad = badAt >= 0 ? { error: `${good[badAt].name}: ${sel[badAt].error}` } : null;
    const total = custom ? cards.filter((c) => !c.gone).length : sel.reduce((n, s) => n + (s.ok ? s.count : 0), 0);
    go.disabled = !good.length || !!bad || !total;
    if (bad) status.replaceChildren(msg('bad', 'Pages from ' + bad.error));
    else if (good.length) status.replaceChildren(msg('note', `${good.length} file${good.length === 1 ? '' : 's'} → one PDF of ${total} page${total === 1 ? '' : 's'}${custom ? ', in your page order' : ''}.`));
    else status.replaceChildren();
  }

  function merge() {
    try {
      let out;
      if (custom) {
        // Whole files merged, then their pages picked, ordered and turned as on the board.
        const good = files.filter((f) => !f.error);
        const offset = new Map();
        let at = 0;
        for (const f of good) { offset.set(f, at); at += f.pages; }
        const p = SIT.pack(good.map((f) => ({ name: f.name, bytes: f.bytes })));
        const all = api.merge(p.blob, p.lens, p.names);
        const plan = cards.filter((c) => !c.gone && offset.has(c.f)).map((c) => ({ p: offset.get(c.f) + c.p, r: ((c.r % 360) + 360) % 360 }));
        out = api.arrange(all, JSON.stringify(plan));
      } else {
        const parts = files.filter((f) => !f.error).map((f) => ({ name: f.name, bytes: f.spec.trim() ? api.extract(f.bytes, f.spec) : f.bytes }));
        const p = SIT.pack(parts);
        out = api.merge(p.blob, p.lens, p.names);
      }
      const name = SIT.fileName(outName.value.replace(/\.pdf$/i, ''), 'merged') + '.pdf';
      SIT.save(out, name, 'application/pdf');
      status.replaceChildren(msg('ok', `Saved ${name} (${SIT.size(out.length)}).`));
    } catch (e) {
      status.replaceChildren(msg('bad', SIT.err(e)));
    }
  }

  const clear = h('button', { type: 'button', class: 'own-only', onclick: () => { files.forEach(forget); files = []; custom = false; render(); } }, 'Clear');
  app.append(
    SIT.dropZone(h('span', { class: 'bar', style: 'margin:0;justify-content:center' }, SIT.filesButton('Add PDFs', 'application/pdf,.pdf', add), clear), 'Drop PDFs here to merge them', 'Add two or more, in any order. They are joined on this device, never uploaded.'),
    h('p', { class: 'sample sit-example' }, SIT.sampleHint('Example: two sample files')),
    list,
    h('h4', {}, 'Pages, in merge order'),
    h('div', { class: 'bar' }, resetBoard, boardNote),
    board,
    h('div', { class: 'bar' }, go, outName),
    status,
    h('p', { class: 'sample' }, 'Type pages per file to use only some of them, for example 1-3, 5 or 2-last. Password-protected PDFs need unlocking first. ', SIT.sampleHint('Two sample files are loaded so you can try it.')));

  files = [describe({ name: 'sample-a.pdf', bytes: api.sample_pdf('Sample A', 3), spec: '', sample: true, id: nextId++ }),
    describe({ name: 'sample-b.pdf', bytes: api.sample_pdf('Sample B', 2), spec: '', sample: true, id: nextId++ })];
  files.forEach((f) => (f.size = f.bytes.length));
  render();
});
