SIT.mount((app, api) => {
  const { h, msg } = SIT;
  let doc = null; // {name, bytes, sample}
  let out = null;
  // Several PDFs at once: [{name, bytes, out, report, fits, error}], compressed with the same
  // settings, listed with their sizes and saved one by one or together as a ZIP.
  let batch = null;
  let skipped = null; // the note naming files left out of the batch
  const LEVELS = [
    ['strong', 'Smallest file', { max_px: 1500, quality: 55 }, 'Pictures up to 1500 px, quality 55. Good for email and upload limits; photos look softer when zoomed.'],
    ['balanced', 'Balanced', { max_px: 2000, quality: 70 }, 'Pictures up to 2000 px, quality 70. Looks the same on screen and prints well for most documents.'],
    ['light', 'Best quality', { max_px: 0, quality: 82 }, 'Pictures keep their size, quality 82. Smaller savings, nearly identical to the original.'],
  ];
  let level = 'balanced';
  const fmtKb = (kb) => (kb >= 1000 ? `${kb / 1000} MB` : `${kb} KB`);
  // Target size: the best-quality step on this ladder that fits.
  const P = SIT.preset;
  const LADDER = [[0, 82], [2000, 70], [1600, 60], [1400, 50], [1200, 42], [1000, 36], [800, 30], [600, 25]].map(([max_px, quality]) => ({ max_px, quality }));
  const TARGETS = [[0, 'Target size: none'], [50, 'Under 50 KB'], [100, 'Under 100 KB'], [200, 'Under 200 KB'], [500, 'Under 500 KB'], [1000, 'Under 1 MB'], [2000, 'Under 2 MB'], [4000, 'Under 4 MB'], [5000, 'Under 5 MB'], [-1, 'Other size…']];
  const targetSel = h('select', { id: 'target', 'aria-label': 'Target file size' }, TARGETS.map(([v, l]) => h('option', { value: String(v), selected: v === (P.target || 0) }, l)));
  const targetKb = h('input', { type: 'number', id: 'targetkb', min: '20', max: '100000', value: '300', 'aria-label': 'Target size in KB', style: 'width:100px' });
  const targetRow = h('span', { class: 'bar', style: 'margin:0' }, targetKb, h('span', { class: 'opt' }, 'KB'));
  // The size limits as one-tap chips (the select underneath keeps the value). 4 MB only on its own page.
  const CHIPS = [[0, 'No limit'], [50, '50 KB'], [100, '100 KB'], [200, '200 KB'], [500, '500 KB'], [1000, '1 MB'], [2000, '2 MB'], [5000, '5 MB'], [-1, 'Other']];
  if (P.target && !CHIPS.some(([v]) => v === P.target)) CHIPS.splice(CHIPS.length - 1, 0, [P.target, fmtKb(P.target)]);
  const chips = CHIPS.map(([v, l]) => h('button', { type: 'button', 'data-kb': String(v), onclick: () => { targetSel.value = String(v); targetSel.dispatchEvent(new Event('change')); } }, l));
  const sizeRow = h('div', { class: 'bar sizechips', role: 'group', 'aria-label': 'Size limit' }, h('span', { class: 'opt' }, 'Need it under a size?'), ...chips);
  targetSel.hidden = true;
  const limitKb = () => (targetSel.value === '-1' ? Math.max(20, +targetKb.value || 0) : +targetSel.value);
  const levelRow = h('div', { class: 'bar' });
  const tabs = LEVELS.map(([k, l]) => h('button', { type: 'button', 'data-l': k, onclick: () => { level = k; sync(); run(); } }, l));
  const levelNote = h('p', { class: 'sample' });
  const head = h('div');
  const status = h('div');
  const result = h('div');
  const dl = h('button', { type: 'button', class: 'primary', disabled: true, onclick: () => {
    if (batch) {
      const done = batch.filter((b) => b.out);
      const names = done.map((b) => SIT.fileName(b.name.replace(/\.pdf$/i, ''), 'document') + '-compressed.pdf');
      const p = SIT.pack(done.map((b, i) => ({ name: names[i], bytes: b.out })));
      engine().then(({ calls }) => calls.zip_files(p.blob, p.lens, p.names))
        .then((zip) => SIT.save(zip, zipName, 'application/zip'), (e) => status.replaceChildren(msg('bad', SIT.err(e))));
    } else if (out) SIT.save(out, outName(), 'application/pdf');
  } }, 'Download compressed PDF');
  const outName = () => SIT.fileName(doc.name.replace(/\.pdf$/i, ''), 'document') + '-compressed.pdf';

  const sync = () => {
    tabs.forEach((t) => SIT.pressed(t, t.dataset.l === level));
    chips.forEach((c) => SIT.pressed(c, c.dataset.kb === targetSel.value));
    const targeted = limitKb() > 0;
    levelRow.hidden = targeted;
    targetRow.hidden = targetSel.value !== '-1';
    levelNote.textContent = targeted ? `The best quality that fits under ${fmtKb(limitKb())} is chosen for you.` : LEVELS.find((l) => l[0] === level)[3];
  };

  // The PDF work runs in a background worker (SIT.mainWorker), so the page stays usable while a
  // large PDF takes seconds, and the page's own engine never holds a copy of it.
  const engine = () => SIT.mainWorker(['compress', 'compress_report', 'sample_scan_pdf', 'info', 'zip_files']);
  const inspect = async (bytes) => {
    try { return SIT.parse(await (await engine()).calls.info(bytes)); } catch (e) { return { ok: false, error: SIT.err(e) }; }
  };
  // Returns [bytes, report]; the two calls are sent together, so the report is always this
  // file's. The worker does one thing at a time, so compressions wait their turn here rather
  // than in its queue: when the turn comes, a run already replaced by a newer one (another
  // level chosen meanwhile) sends nothing, and the newest starts as soon as the worker is free.
  let turn = Promise.resolve();
  const squeeze = (bytes, opts, mine) => {
    const mineTurn = turn.then(async () => {
      if (mine !== runId) throw new Error('superseded');
      const { calls } = await engine();
      const [b, rep] = await Promise.all([calls.compress(bytes, JSON.stringify(opts)), calls.compress_report()]);
      return [b, SIT.parse(rep)];
    });
    turn = mineTurn.catch(() => {});
    return mineTurn;
  };

  // Returns [bytes, report, step] for the best ladder step under `limit`, or the smallest step.
  const fitTarget = async (limit, mine, bytes = doc.bytes, label = '') => {
    const tried = {};
    const at = async (i) => {
      if (!tried[i]) {
        if (!batch) result.replaceChildren(msg('note', `Trying setting ${i + 1} of ${LADDER.length}… large PDFs take a few seconds each.`));
        else status.replaceChildren(msg('note', `${label}: trying setting ${i + 1} of ${LADDER.length}…`));
        await SIT.tick(); await SIT.tick();
        const [b, rep] = await squeeze(bytes, LADDER[i], mine);
        tried[i] = [b, rep, i];
      }
      return tried[i];
    };
    const last = await at(LADDER.length - 1);
    if (mine !== runId) return null;
    if (last[0].length > limit) return { ...last, fits: false };
    let lo = 0, hi = LADDER.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      const r = await at(mid);
      if (mine !== runId) return null;
      if (r[0].length <= limit) hi = mid; else lo = mid + 1;
    }
    return { ...(await at(lo)), fits: true };
  };

  // ---------- Before and after, side by side ----------
  // Both files in two scrolling panes, every page, moving together so the same spot is always
  // compared. It opens zoomed in on the part of page 1 with the most content (usually a photo or
  // scan), since at page size the two look alike. Pages are drawn as they come near view and
  // dropped when far away, so long PDFs stay light.
  const compare = h('div', { class: 'cmpview' });
  const ZOOMS = [[0, 'Fit width'], [2, '200%'], [4, '400%']];
  let zoom = 2;
  let viewer = null; // the panes now shown: { panes, destroy }

  // Where on a page the most ink is: the centre of the busiest 40% × 30% window, as fractions.
  const busiest = (canvas) => {
    const G = 24;
    const cw = canvas.width / G, rows = Math.max(1, Math.round(canvas.height / cw));
    const small = h('canvas', { width: String(G), height: String(rows) });
    const g = small.getContext('2d', { willReadFrequently: true });
    g.drawImage(canvas, 0, 0, G, rows); // smoothing averages each cell
    const d = g.getImageData(0, 0, G, rows).data;
    const ink = (x, y) => { const i = (y * G + x) * 4; return 765 - d[i] - d[i + 1] - d[i + 2]; };
    const ww = Math.max(1, Math.round(G * 0.4)), wh = Math.max(1, Math.round(rows * 0.3));
    let best = { x: (G - ww) / 2, y: (rows - wh) / 2, score: -1 };
    for (let y = 0; y + wh <= rows; y++) {
      for (let x = 0; x + ww <= G; x++) {
        let sc = 0;
        for (let yy = y; yy < y + wh; yy++) for (let xx = x; xx < x + ww; xx++) sc += ink(xx, yy);
        if (sc > best.score) best = { x, y, score: sc };
      }
    }
    return { cx: (best.x + ww / 2) / G, cy: (best.y + wh / 2) / rows };
  };

  // One pane: every page as a sized box; a page's picture is drawn when the box nears view.
  const makePane = (pdf, label, sizes) => {
    const boxes = sizes.map((_, i) => h('div', { class: 'pdfpg', 'aria-label': `Page ${i + 1}` }));
    const inner = h('div', { class: 'pdfpages' }, boxes);
    const scroller = h('div', { class: 'pdfpane', tabindex: '0', role: 'region', 'aria-label': `${label}, all pages. Scrolls together with the other copy.` }, inner);
    const near = new Set();
    const drawnAt = new Map(); // page number -> pixel width drawn
    let width = 0, queue = Promise.resolve(), dead = false;
    const layout = () => {
      const fit = Math.max(120, scroller.clientWidth - 20);
      width = zoom ? fit * zoom : fit;
      inner.style.width = `${width}px`;
      boxes.forEach((b, i) => { b.style.height = `${Math.round((width * sizes[i].h) / sizes[i].w)}px`; });
    };
    const draw = (n) => {
      queue = queue.then(async () => {
        if (dead || !near.has(n)) return;
        const want = Math.min(4096, Math.round(width * Math.min(2, devicePixelRatio || 1)));
        if (drawnAt.get(n) === want) return;
        const page = await pdf.getPage(n);
        const vp = page.getViewport({ scale: want / page.getViewport({ scale: 1 }).width });
        const c = h('canvas', { width: String(Math.floor(vp.width)), height: String(Math.floor(vp.height)) });
        const g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        await page.render({ canvasContext: g, viewport: vp }).promise;
        page.cleanup();
        if (dead || !near.has(n)) return;
        boxes[n - 1].replaceChildren(c);
        drawnAt.set(n, want);
      }).catch(() => {});
    };
    const seen = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const n = boxes.indexOf(e.target) + 1;
        if (e.isIntersecting) { near.add(n); draw(n); }
        else { near.delete(n); drawnAt.delete(n); e.target.replaceChildren(); }
      }
    }, { root: scroller, rootMargin: '60% 0px' });
    boxes.forEach((b) => seen.observe(b));
    return {
      scroller, boxes,
      relayout: () => { layout(); for (const n of near) draw(n); },
      destroy: () => { dead = true; seen.disconnect(); },
      layout,
    };
  };

  const showCompare = async (before, after, mine) => {
    let a, b;
    try {
      [a, b] = await Promise.all([SIT.openPdf(before), SIT.openPdf(after)]);
      if (mine !== runId) throw 0;
      const n = Math.min(a.pdf.numPages, b.pdf.numPages);
      const sizes = [];
      for (let i = 1; i <= n; i++) {
        const vp = (await a.pdf.getPage(i)).getViewport({ scale: 1 });
        sizes.push({ w: vp.width, h: vp.height });
      }
      // Where to start: the busiest part of page 1.
      const focus = busiest((await SIT.renderPage(a.pdf, 1, 360)).canvas);
      if (mine !== runId) throw 0;
      const panes = [makePane(a.pdf, 'Original', sizes), makePane(b.pdf, 'Compressed', sizes)];
      // Panes on a phone are narrow, so start closer in there.
      if (zoom === 2 && compare.clientWidth < 600) zoom = 4;
      // Scroll together.
      let lock = false;
      for (const p of panes) {
        p.scroller.addEventListener('scroll', () => {
          if (lock) return;
          lock = true;
          for (const q of panes) if (q !== p) { q.scroller.scrollTop = p.scroller.scrollTop; q.scroller.scrollLeft = p.scroller.scrollLeft; }
          requestAnimationFrame(() => { lock = false; });
        });
      }
      const centreOn = (fx, fy) => {
        const s = panes[0].scroller;
        const x = fx * s.scrollWidth - s.clientWidth / 2, y = fy * s.scrollHeight - s.clientHeight / 2;
        for (const p of panes) { p.scroller.scrollLeft = x; p.scroller.scrollTop = y; }
      };
      const zoomBtns = ZOOMS.map(([z, l]) => h('button', { type: 'button', 'data-z': String(z), 'aria-pressed': String(z === zoom), onclick: () => setZoom(z) }, l));
      const setZoom = (z) => {
        const s = panes[0].scroller;
        // Keep the centre of the view where it was.
        const fx = (s.scrollLeft + s.clientWidth / 2) / s.scrollWidth, fy = (s.scrollTop + s.clientHeight / 2) / s.scrollHeight;
        zoom = z;
        for (const btn of zoomBtns) { const on = +btn.dataset.z === z; SIT.pressed(btn, on); btn.setAttribute('aria-pressed', String(on)); }
        for (const p of panes) p.relayout();
        centreOn(fx, fy);
      };
      viewer?.destroy();
      viewer = { destroy: () => { panes.forEach((p) => p.destroy()); a.task.destroy(); b.task.destroy(); } };
      compare.replaceChildren(
        h('div', { class: 'bar', style: 'margin:0' }, h('b', {}, 'Compare'), h('span', { class: 'opt' }, 'Zoom'), ...zoomBtns),
        h('div', { class: 'cmppanes' },
          h('figure', {}, h('figcaption', {}, 'Original'), panes[0].scroller),
          h('figure', {}, h('figcaption', {}, 'Compressed'), panes[1].scroller)),
        h('p', { class: 'sample' }, `${n === 1 ? 'The page' : `All ${n} pages`} of both files. Scroll either one and the other follows, so you always see the same spot.`));
      for (const p of panes) p.layout();
      // Page 1's busiest spot, in the coordinates of the whole scrolling column.
      const s = panes[0].scroller, first = panes[0].boxes[0];
      centreOn((first.offsetLeft + focus.cx * first.offsetWidth) / s.scrollWidth, (first.offsetTop + focus.cy * first.offsetHeight) / s.scrollHeight);
    } catch {
      // Superseded by a newer run, or not drawable here: the numbers above still stand.
      a?.task.destroy(); b?.task.destroy();
    }
  };

  let runId = 0;
  const zipName = 'compressed-pdfs.zip';
  const runBatch = async (mine) => {
    out = null; dl.disabled = true;
    viewer?.destroy(); viewer = null; compare.replaceChildren();
    const rows = batch.map((b) => {
      const after = h('td', { class: 'num' }, '…'), pct = h('td', { class: 'num' }), act = h('td');
      return { b, tr: h('tr', {}, h('td', {}, b.name), h('td', { class: 'num' }, SIT.size(b.bytes.length)), after, pct, act), after, pct, act };
    });
    const summary = h('div');
    result.replaceChildren(summary, h('div', { class: 'scroll' }, h('table', {},
      h('thead', {}, h('tr', {}, ['File', 'Before', 'After', 'Smaller', ''].map((t) => h('th', {}, t)))),
      h('tbody', {}, rows.map((r) => r.tr)))));
    for (const [i, r] of rows.entries()) {
      status.replaceChildren(msg('note', `Compressing ${i + 1} of ${rows.length}: ${r.b.name}…`));
      await SIT.tick(); await SIT.tick();
      if (mine !== runId) return;
      try {
        if (limitKb() > 0) {
          const f = await fitTarget(limitKb() * 1000, mine, r.b.bytes, r.b.name);
          if (!f || mine !== runId) return;
          [r.b.out, r.b.report, r.b.fits] = [f[0], f[1], f.fits];
        } else {
          const [b, rep] = await squeeze(r.b.bytes, LEVELS.find((l) => l[0] === level)[2], mine);
          if (mine !== runId) return;
          [r.b.out, r.b.report, r.b.fits] = [b, rep, true];
        }
        const p = Math.round((1 - r.b.out.length / r.b.bytes.length) * 100);
        r.after.textContent = SIT.size(r.b.out.length) + (r.b.fits ? '' : ' (over the target)');
        r.pct.textContent = p > 0 ? `−${p}%` : '0%';
        const name = SIT.fileName(r.b.name.replace(/\.pdf$/i, ''), 'document') + '-compressed.pdf';
        r.act.replaceChildren(h('button', { type: 'button', onclick: () => SIT.save(r.b.out, name, 'application/pdf') }, 'Download'));
      } catch (e) {
        if (mine !== runId) return;
        r.b.error = SIT.err(e);
        r.after.textContent = '—';
        r.act.replaceChildren(h('span', { class: 'fail' }, r.b.error));
      }
    }
    status.replaceChildren(...(skipped ? [skipped] : []));
    const done = batch.filter((b) => b.out);
    const before = done.reduce((n, b) => n + b.bytes.length, 0), after = done.reduce((n, b) => n + b.out.length, 0);
    const over = done.filter((b) => !b.fits).length;
    summary.replaceChildren(h('div', { class: 'stats' },
      h('div', {}, h('b', {}, SIT.size(before)), h('span', {}, `before, ${done.length} PDFs`)),
      h('div', {}, h('b', {}, SIT.size(after)), h('span', {}, 'after')),
      h('div', {}, h('b', { style: after < before ? 'color:var(--ok)' : '' }, before ? `−${Math.max(0, Math.round((1 - after / before) * 100))}%` : '0%'), h('span', {}, 'smaller'))),
      over ? msg('bad', `${over} of them cannot get under ${fmtKb(limitKb())} by compressing pictures; their smallest version is listed.`) : '');
    dl.disabled = done.length === 0;
  };
  const run = async () => {
    if (batch) { const mine = ++runId; return runBatch(mine); }
    if (!doc) return;
    const mine = ++runId;
    out = null; dl.disabled = true;
    // Never show the last file's pages beside new numbers.
    viewer?.destroy(); viewer = null; compare.replaceChildren();
    result.replaceChildren(msg('note', 'Compressing… large files with many pictures take a few seconds.'));
    await SIT.tick(); await SIT.tick();
    try {
      let bytes, r, fitNote = null;
      if (limitKb() > 0) {
        const f = await fitTarget(limitKb() * 1000, mine);
        if (!f) return;
        [bytes, r] = [f[0], f[1]];
        const s = LADDER[f[2]];
        fitNote = f.fits
          ? msg('ok', `Under ${fmtKb(limitKb())}: ${SIT.size(bytes.length)}, with pictures ${s.max_px ? `up to ${s.max_px} px` : 'at full size'} and quality ${s.quality}, the best quality that fits.`)
          : msg('bad', `This PDF cannot get under ${fmtKb(limitKb())} by compressing pictures: the smallest is ${SIT.size(bytes.length)}. ${r.images === 0 ? 'It has no pictures; its size is text and fonts.' : 'The rest of its size is text, fonts and drawings.'} Try Split PDF to send fewer pages, or a larger target.`);
      } else {
        [bytes, r] = await squeeze(doc.bytes, LEVELS.find((l) => l[0] === level)[2], mine);
      }
      if (mine !== runId) return;
      out = bytes; dl.disabled = false;
      const pct = Math.round((1 - r.after / r.before) * 100);
      // The numbers once, in the tiles; a message only when there is something to add.
      result.replaceChildren(
        h('div', { class: 'stats' },
          h('div', {}, h('b', {}, SIT.size(r.before)), h('span', {}, 'before')),
          h('div', {}, h('b', {}, SIT.size(r.after)), h('span', {}, 'after')),
          h('div', {}, h('b', { style: pct > 0 ? 'color:var(--ok)' : '' }, pct > 0 ? `−${pct}%` : '0%'), h('span', {}, 'smaller')),
          h('div', {}, h('b', {}, `${r.recompressed} of ${r.images}`), h('span', {}, 'pictures recompressed'))),
        fitNote || (r.images === 0 ? msg('note', 'This PDF has no pictures to compress; it is mostly text and drawings, which are already compact. The file was tidied but will not get much smaller.')
          : pct < 5 ? msg('note', 'Little to gain: the pictures in this PDF are already well compressed. Try “Smallest file” for more.') : ''),
        compare);
      // Nothing recompressed: the two files look the same, so there is nothing to compare.
      if (r.recompressed > 0) showCompare(doc.bytes, bytes, mine);
    } catch (e) {
      if (mine !== runId) return;
      result.replaceChildren(msg('bad', SIT.err(e)));
    }
  };

  // Each file (or set of files) opened replaces the one before, even one still being read.
  let opened = 0;
  const load = async (f, sample) => {
    const me = ++opened;
    const info = await inspect(f.bytes);
    if (me !== opened) return;
    if (!info.ok) { status.replaceChildren(msg('bad', info.error)); return; }
    status.replaceChildren();
    batch = null;
    dl.textContent = 'Download compressed PDF';
    doc = { name: f.name, bytes: f.bytes, sample };
    head.replaceChildren(h('dl', { class: 'kv' },
      h('dt', {}, 'File'), h('dd', {}, f.name, sample ? h('span', { class: 'tag', style: 'background:var(--ok-bg);color:var(--ok)' }, 'sample') : null),
      h('dt', {}, 'Pages'), h('dd', {}, String(info.pages)),
      h('dt', {}, 'Size'), h('dd', {}, SIT.size(f.bytes.length))));
    run();
  };

  // One PDF: the full view with the side-by-side comparison. Several: a list, and a ZIP.
  const openMany = async (files) => {
    if (files.length === 1) { load(files[0], false); return; }
    const me = ++opened;
    const bad = [], ok = [];
    for (const f of files) {
      if ((await inspect(f.bytes)).ok) ok.push(f); else bad.push(f.name);
    }
    if (me !== opened) return;
    skipped = bad.length ? msg('bad', `Not readable as PDFs, left out: ${bad.join(', ')}`) : null;
    status.replaceChildren(...(skipped ? [skipped] : []));
    if (ok.length === 1) { load(ok[0], false); return; }
    if (!ok.length) return;
    doc = null;
    batch = ok.map((f) => ({ name: f.name, bytes: f.bytes }));
    head.replaceChildren(h('dl', { class: 'kv' }, h('dt', {}, 'Files'), h('dd', {}, `${batch.length} PDFs, ${SIT.size(batch.reduce((n, b) => n + b.bytes.length, 0))} in all`)));
    dl.textContent = 'Download all as ZIP';
    run();
  };

  app.append(
    SIT.dropZone(SIT.filesButton('Open PDFs', 'application/pdf,.pdf', openMany), 'Drop PDFs here to make them smaller', 'One or several at once. They are compressed on this device, never uploaded.'),
    sizeRow,
    h('div', { class: 'bar', style: 'margin:0' }, targetSel, targetRow),
    h('p', { class: 'sample sit-example' }, SIT.sampleHint('Example: a 2-page sample with large photos')),
    head,
    levelRow,
    levelNote,
    status,
    result,
    h('div', { class: 'bar', style: 'margin-top:10px' }, dl),
    h('p', { class: 'sample' }, 'Photos and scans inside the PDF are recompressed as JPEG and very large ones are scaled down. Text stays selectable. Password-protected PDFs need unlocking first.'));
  levelRow.append(h('span', { class: 'opt' }, 'Compression'), ...tabs);
  targetSel.addEventListener('change', () => { sync(); run(); });
  let tkTimer; targetKb.addEventListener('input', () => { clearTimeout(tkTimer); tkTimer = setTimeout(run, 500); });
  sync();
  status.replaceChildren(msg('note', 'Making the sample…'));
  // Made in the worker too. A file opened meanwhile (or handed over from another tool) wins.
  setTimeout(async () => {
    let bytes;
    try { bytes = await (await engine()).calls.sample_scan_pdf(2); } catch (e) { if (!opened) status.replaceChildren(msg('bad', SIT.err(e))); return; }
    if (!opened) load({ name: 'sample-photos.pdf', bytes }, true);
  }, 30);
});
