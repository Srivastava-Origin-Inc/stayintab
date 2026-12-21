SIT.mount((app, api) => {
  const { h, msg } = SIT;
  let doc = null; // {name, bytes, pdf, task, pages, sample}
  let pageNo = 1;
  let marks = []; // {page, x, y, w, h} as fractions of the shown page
  let undo = [];
  const textCache = new Map(); // page -> [{str, x, y, w, h}] in fractions

  const stage = h('div', { class: 'stage signstage redactstage' });
  const pageLabel = h('span', { class: 'mono' });
  const prev = h('button', { type: 'button', 'aria-label': 'Previous page', onclick: () => { if (pageNo > 1) { pageNo--; drawPage(); } } }, '←');
  const next = h('button', { type: 'button', 'aria-label': 'Next page', onclick: () => { if (doc && pageNo < doc.pages) { pageNo++; drawPage(); } } }, '→');
  const find = h('input', { type: 'text', id: 'find', spellcheck: 'false', placeholder: 'Words or numbers to black out', 'aria-label': 'Text to find', style: 'min-width:220px;font-size:16px' });
  const PRESETS = [
    ['Email addresses', /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g],
    ['Phone numbers', /(?:\+?\d{1,2}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g],
    ['Account, card and ID numbers', /\b\d(?:[ -]?\d){7,18}\b/g],
  ];
  const status = h('div');
  const found = h('div');
  const strip = h('input', { type: 'checkbox', id: 'strip', checked: true });
  const undoBtn = h('button', { type: 'button', disabled: true, onclick: () => { const u = undo.pop(); if (u) { marks = u; undoBtn.disabled = !undo.length; drawPage(); } } }, 'Undo');
  const clearBtn = h('button', { type: 'button', onclick: () => { if (marks.length) { snapshot(); marks = []; drawPage(); } } }, 'Clear all');
  const dl = h('button', { type: 'button', class: 'primary', onclick: () => save() }, 'Redact and download');
  const snapshot = () => { undo.push(marks.map((m) => ({ ...m }))); if (undo.length > 50) undo.shift(); undoBtn.disabled = false; };

  // ---------- Finding text ----------
  // Each piece of text pdf.js reports, with a function giving the box (fractions of the shown
  // page) covering the part from t0 to t1 of its length. The box is worked out along the text's
  // own direction and height, in the PDF's coordinates, then turned to the screen, so vertical
  // text and rotated pages are covered too (rotated text gets the box around its slanted run).
  const pageText = async (n) => {
    if (textCache.has(n)) return textCache.get(n);
    const page = await doc.pdf.getPage(n);
    const vp = page.getViewport({ scale: 1, rotation: page.rotate });
    const tc = await page.getTextContent();
    const out = [];
    for (const it of tc.items) {
      if (!it.str) continue;
      const [a, b, c, d, e, f] = it.transform;
      const along = Math.hypot(a, b) || 1, up = Math.hypot(c, d) || it.height || 10;
      const ux = a / along, uy = b / along, vx = c / up, vy = d / up; // unit vectors: along and up
      const len = it.width || 0;
      const at = (s, t) => vp.convertToViewportPoint(e + ux * s + vx * t, f + uy * s + vy * t);
      const box = (t0, t1, padAlong) => {
        const s0 = len * t0 - padAlong, s1 = len * t1 + padAlong;
        const pts = [at(s0, -up * 0.3), at(s1, -up * 0.3), at(s0, up * 1.0), at(s1, up * 1.0)];
        const xs = pts.map((q) => q[0] / vp.width), ys = pts.map((q) => q[1] / vp.height);
        const x0 = Math.max(0, Math.min(...xs)), y0 = Math.max(0, Math.min(...ys));
        return { x: x0, y: y0, w: Math.min(1, Math.max(...xs)) - x0, h: Math.min(1, Math.max(...ys)) - y0 };
      };
      out.push({ str: it.str, box, len, up, e, f, ux, uy, eol: !!it.hasEOL });
    }
    textCache.set(n, out);
    return out;
  };
  const mctx = document.createElement('canvas').getContext('2d');
  mctx.font = '100px Helvetica, Arial, "Liberation Sans", sans-serif';
  const measure = (t) => mctx.measureText(t).width;
  // A page's text as one string, pieces on the same line joined (with a space where there is a gap),
  // so a number set digit by digit, or split over two pieces, is still found. `map` gives, for
  // every character, its piece and position in it.
  const pageString = (items) => {
    let str = '';
    const map = [];
    items.forEach((it, k) => {
      if (k) {
        const pr = items[k - 1];
        // Where this piece starts, measured along the previous piece's line.
        const dx = (it.e - pr.e) * pr.ux + (it.f - pr.f) * pr.uy, dy = -(it.e - pr.e) * pr.uy + (it.f - pr.f) * pr.ux;
        const sameLine = !pr.eol && Math.abs(dy) < pr.up * 0.5 && dx > -pr.up * 0.5;
        const gap = dx - pr.len;
        const sep = !sameLine ? '\n' : gap > pr.up * 0.15 ? ' ' : '';
        for (const ch of sep) { str += ch; map.push(null); }
      }
      for (let i = 0; i < it.str.length; i++) { str += it.str[i]; map.push([k, i]); }
    });
    return { str, map };
  };
  const markMatches = async (re, what) => {
    if (!doc) return;
    let n = 0;
    const add = [];
    for (let p = 1; p <= doc.pages; p++) {
      const items = await pageText(p);
      const { str, map } = pageString(items);
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(str))) {
        if (!m[0].length) { re.lastIndex++; continue; }
        // The pieces the match touches, and which characters of each.
        const parts = new Map();
        for (let i = m.index; i < m.index + m[0].length; i++) {
          const at = map[i];
          if (!at) continue;
          const [k, c] = at;
          const r = parts.get(k) || [c, c];
          parts.set(k, [Math.min(r[0], c), Math.max(r[1], c)]);
        }
        for (const [k, [c0, c1]] of parts) {
          const it = items[k], L = it.str.length;
          // Where the characters fall along the piece. Fonts differ, so take both estimates (by
          // Helvetica-like widths and by character count) and cover the union, plus most of a
          // character either side.
          const full = measure(it.str) || 1;
          const t0 = Math.min(measure(it.str.slice(0, c0)) / full, c0 / L), t1 = Math.max(measure(it.str.slice(0, c1 + 1)) / full, (c1 + 1) / L);
          const pad = (it.len / L) * 0.6;
          add.push({ page: p, ...it.box(Math.max(0, t0), Math.min(1, t1), pad), text: m[0] });
        }
        n++;
      }
    }
    if (n) { snapshot(); marks.push(...add); }
    found.replaceChildren(msg(n ? 'ok' : 'note', n ? `Marked ${n} match${n === 1 ? '' : 'es'} for ${what}. Check every page, then adjust or remove boxes as needed.` : `No text matched ${what}. Scanned pages are pictures with no text to search: draw boxes by hand.`));
    if (n) { const firstPage = Math.min(...add.map((m) => m.page)); if (!marks.some((m) => m.page === pageNo)) pageNo = firstPage; }
    drawPage();
  };
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const findBtn = h('button', { type: 'button', onclick: () => { const t = find.value.trim(); if (t) markMatches(new RegExp(esc(t).replace(/\s+/g, '\\s*'), 'gi'), `“${t}”`); } }, 'Find and mark');
  find.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); findBtn.click(); } });
  const presetBtns = PRESETS.map(([l, re]) => h('button', { type: 'button', onclick: () => markMatches(new RegExp(re.source, re.flags), l.toLowerCase()) }, l));

  // ---------- Drawing boxes ----------
  let drawing = null;
  stage.addEventListener('pointerdown', (e) => {
    if (e.target !== stage.firstChild) return;
    e.preventDefault(); stage.setPointerCapture(e.pointerId);
    const r = e.target.getBoundingClientRect();
    const fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
    snapshot();
    drawing = { m: { page: pageNo, x: fx, y: fy, w: 0, h: 0 }, fx, fy, r };
    marks.push(drawing.m);
    drawing.el = boxFor(drawing.m);
    stage.append(drawing.el);
  });
  stage.addEventListener('pointermove', (e) => {
    if (!drawing) return;
    const { r, fx, fy, m } = drawing;
    const x = Math.min(Math.max(0, (e.clientX - r.left) / r.width), 1), y = Math.min(Math.max(0, (e.clientY - r.top) / r.height), 1);
    m.x = Math.min(fx, x); m.y = Math.min(fy, y); m.w = Math.abs(x - fx); m.h = Math.abs(y - fy);
    drawing.el.place();
  });
  const endDraw = () => {
    if (!drawing) return;
    const { m } = drawing;
    // A click without a drag makes a box the size of a line of text.
    if (m.w < 0.01 && m.h < 0.005) { m.w = 0.2; m.h = 0.022; m.x = Math.min(m.x, 0.8); m.y = Math.max(0, Math.min(m.y - 0.011, 0.978)); }
    drawing = null; drawPage(true);
  };
  stage.addEventListener('pointerup', endDraw); stage.addEventListener('pointercancel', endDraw);

  const boxFor = (m) => {
    const box = h('div', { class: 'sigbox rbox', tabindex: '0', 'aria-label': 'Area to black out. Drag to move, drag the corner to resize, Delete to remove.' },
      h('i', { 'data-h': 'se' }),
      h('button', { type: 'button', class: 'x', 'aria-label': 'Remove', onclick: (e) => { e.stopPropagation(); snapshot(); marks.splice(marks.indexOf(m), 1); drawPage(true); } }, '×'));
    box.place = () => { box.style.cssText = `left:${m.x * 100}%;top:${m.y * 100}%;width:${m.w * 100}%;height:${m.h * 100}%`; };
    box.place();
    let drag = null;
    box.addEventListener('pointerdown', (e) => {
      if (e.target.classList.contains('x')) return;
      e.preventDefault(); e.stopPropagation(); box.setPointerCapture(e.pointerId); snapshot();
      const r = stage.getBoundingClientRect();
      drag = { kind: e.target.dataset.h ? 'size' : 'move', x: e.clientX, y: e.clientY, m: { ...m }, rw: r.width, rh: r.height };
    });
    box.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = (e.clientX - drag.x) / drag.rw, dy = (e.clientY - drag.y) / drag.rh;
      if (drag.kind === 'move') { m.x = Math.min(Math.max(0, drag.m.x + dx), 1 - m.w); m.y = Math.min(Math.max(0, drag.m.y + dy), 1 - m.h); }
      else { m.w = Math.min(Math.max(0.005, drag.m.w + dx), 1 - m.x); m.h = Math.min(Math.max(0.004, drag.m.h + dy), 1 - m.y); }
      box.place();
    });
    const end = () => { drag = null; };
    box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
    box.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: [-0.005, 0], ArrowRight: [0.005, 0], ArrowUp: [0, -0.005], ArrowDown: [0, 0.005] }[e.key];
      if (d) { e.preventDefault(); m.x = Math.min(Math.max(0, m.x + d[0]), 1 - m.w); m.y = Math.min(Math.max(0, m.y + d[1]), 1 - m.h); box.place(); }
      if (e.key === 'Delete' || e.key === 'Backspace') { snapshot(); marks.splice(marks.indexOf(m), 1); drawPage(true); }
    });
    return box;
  };

  let pageRun = 0;
  const drawPage = async (keepCanvas) => {
    if (!doc) return;
    const mine = ++pageRun;
    pageLabel.textContent = `Page ${pageNo} of ${doc.pages}`;
    prev.disabled = pageNo <= 1; next.disabled = pageNo >= doc.pages;
    let canvas = keepCanvas && stage.firstChild && stage.firstChild.dataset.page === String(pageNo) ? stage.firstChild : null;
    if (!canvas) {
      let r;
      try { r = await SIT.renderPage(doc.pdf, pageNo, Math.min(820, Math.max(320, app.clientWidth - 64))); } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); return; }
      if (mine !== pageRun) return;
      canvas = r.canvas; canvas.dataset.page = String(pageNo);
    }
    stage.replaceChildren(canvas, ...marks.filter((m) => m.page === pageNo).map(boxFor));
    const pages = new Set(marks.map((m) => m.page));
    dl.disabled = !marks.length;
    dl.textContent = marks.length ? `Redact and download (${marks.length} area${marks.length === 1 ? '' : 's'} on ${pages.size} page${pages.size === 1 ? '' : 's'})` : 'Mark something to redact';
    const others = [...pages].filter((p) => p !== pageNo).sort((a, b) => a - b);
    pageLabel.title = others.length ? 'Also marked: pages ' + others.join(', ') : '';
  };

  // ---------- Saving ----------
  const save = async () => {
    if (!marks.length) return;
    const pages = [...new Set(marks.map((m) => m.page))].sort((a, b) => a - b);
    try {
      const pics = [];
      for (const [i, p] of pages.entries()) {
        status.replaceChildren(msg('note', `Redacting page ${p} (${i + 1} of ${pages.length})…`)); await SIT.tick();
        const page = await doc.pdf.getPage(p);
        const base = page.getViewport({ scale: 1, rotation: page.rotate });
        // About 200 dpi, enough to read and print, within the browser's canvas limits.
        const width = Math.min(Math.round(base.width * 200 / 72), 3400);
        const { canvas } = await SIT.renderPage(doc.pdf, p, width);
        const g = canvas.getContext('2d');
        g.fillStyle = '#000';
        for (const m of marks.filter((x) => x.page === p)) g.fillRect(Math.floor(m.x * canvas.width), Math.floor(m.y * canvas.height), Math.ceil(m.w * canvas.width) + 1, Math.ceil(m.h * canvas.height) + 1);
        const bytes = await SIT.canvasBytes(canvas, 'image/jpeg', 0.9);
        if (!bytes) throw new Error('This browser could not make the page picture. Try a smaller page range or another browser.');
        pics.push({ name: `p${p}.jpg`, bytes });
      }
      const pk = SIT.pack(pics);
      const out = api.redact_pages(doc.bytes, pk.blob, pk.lens, new Uint32Array(pages), strip.checked);
      const terms = [...new Set(marks.map((m) => m.text).filter(Boolean).concat(find.value.trim() ? [find.value.trim()] : []))];
      // Check the result. The redacted pages must have no text left at all, and nothing that was
      // marked may be readable on any page: pdf.js decodes the page text (most PDFs store it as
      // font glyph codes, invisible to a byte search).
      const check = await SIT.openPdf(out);
      let leftover = 0;
      const onPages = new Map(); // term -> pages where it can still be read
      const norm = (t) => t.toLowerCase().replace(/\s+/g, '');
      for (let p = 1; p <= check.pdf.numPages; p++) {
        const items = (await (await check.pdf.getPage(p)).getTextContent()).items;
        if (pages.includes(p)) { leftover += items.filter((i) => i.str.trim()).length; continue; }
        const text = norm(items.map((i) => i.str).join(''));
        for (const t of terms) if (norm(t).length >= 2 && text.includes(norm(t))) onPages.set(t, [...(onPages.get(t) || []), p]);
      }
      const total = check.pdf.numPages;
      check.task.destroy();
      if (leftover) throw new Error('The check found text left on a redacted page, so nothing was saved. Please report this file’s type to us.');
      // ...and in the rest of the file: form values, document properties, bookmarks, attachments,
      // hidden data. Searched in every object, decompressed.
      const inFile = terms.length ? SIT.parse(api.redaction_leftovers(out, JSON.stringify(terms))) : [];
      const left = [...onPages.keys(), ...inFile.filter((t) => ![...onPages.keys()].some((k) => k.toLowerCase() === t))];
      const name = SIT.fileName(doc.name.replace(/\.pdf$/i, ''), 'document') + '-redacted.pdf';
      const searched = !terms.length ? '' : terms.length === 1 ? ` Searched the whole file for “${terms[0]}”: not found.` : ` Searched the whole file for the ${terms.length} marked words and numbers: none found.`;
      const done = () => {
        SIT.save(out, name, 'application/pdf');
        status.replaceChildren(msg('ok', `Saved ${name}. Page${pages.length === 1 ? '' : 's'} ${pages.join(', ')} ${pages.length === 1 ? 'is' : 'are'} now a picture with the areas blacked out and no text.${left.length ? '' : searched} Bookmarks and accessibility tags were removed, as they can repeat hidden text.${pages.length < total ? ' Other pages are unchanged.' : ''}`));
      };
      if (left.length) {
        // Usually an occurrence whose box was removed, on a page that was left as it was.
        const where = (t) => (onPages.has(t) ? ` (page ${onPages.get(t).join(', ')})` : ' (in the file’s data)');
        status.replaceChildren(msg('bad', `Not saved: the file still contains ${left.map((t) => `“${t}”${where(t)}`).join(', ')}, outside the areas you blacked out. Mark every occurrence, or tick “Also remove document properties”.`),
          h('button', { type: 'button', onclick: done }, 'Save anyway: I am keeping those on purpose'));
        return;
      }
      done();
    } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); }
  };

  const load = async (f, sample) => {
    status.replaceChildren(msg('note', 'Opening…')); found.replaceChildren();
    if (api.protection_of(f.bytes) === 'password') { status.replaceChildren(msg('bad', 'This PDF is password protected. Remove the password with Unlock PDF first.')); return; }
    let opened;
    try { opened = await SIT.openPdf(f.bytes); } catch (e) { status.replaceChildren(msg('bad', e.message)); return; }
    if (doc && doc.task) doc.task.destroy();
    doc = { name: f.name, bytes: f.bytes, ...opened, pages: opened.pdf.numPages, sample };
    marks = []; undo = []; undoBtn.disabled = true; pageNo = 1; textCache.clear();
    status.replaceChildren();
    fileLabel.replaceChildren(f.name, sample ? h('span', { class: 'tag', style: 'background:var(--ok-bg);color:var(--ok)' }, 'sample') : null, h('span', { class: 'sample' }, ` · ${doc.pages} page${doc.pages === 1 ? '' : 's'}`));
    await drawPage();
  };
  const fileLabel = h('span', { class: 'fn', style: 'font-weight:600' });

  // A made-up statement with real text in it, so finding works on the sample.
  const sampleBytes = () => {
    const lines = [['Account holder: Alex Sample', 0.3], ['Account number: 0042 7781 5530', 0.335], ['Email: alex.sample@example.com', 0.37], ['Phone: 416-555-0142', 0.405], ['Balance on 31 March: $2,418.07', 0.45]];
    const items = lines.map(([text, y]) => ({ page: 1, kind: 'text', x: 0.118, y, w: 0.6, h: 0.03, text, size: 14, color: '#222222', bold: false }));
    return api.edit(api.sample_pdf('Statement', 2), JSON.stringify(items));
  };

  app.append(
    h('div', { class: 'bar' }, SIT.fileButton('Open a PDF', 'application/pdf,.pdf', (f) => load(f, false), true), fileLabel),
    h('h4', {}, '1. Mark what to hide'),
    h('div', { class: 'bar' }, find, findBtn),
    h('div', { class: 'bar' }, h('span', { class: 'sample' }, 'Find all:'), presetBtns),
    found,
    h('div', { class: 'bar' }, prev, pageLabel, next, undoBtn, clearBtn, h('span', { class: 'sample' }, 'Or drag on the page to draw a box.')),
    h('div', { class: 'stagewrap' }, stage),
    h('h4', {}, '2. Redact'),
    h('div', { class: 'bar' }, h('label', { class: 'opt' }, strip, 'Also remove document properties (title, author, software)')),
    h('div', { class: 'bar' }, dl),
    status,
    h('p', { class: 'sample' }, 'Each page with a box is replaced by a picture of the page with the areas painted black, so the hidden text is removed from the file, not just covered. Those pages’ text can no longer be selected or searched; other pages stay as they were. Bookmarks, accessibility tags and form data tied to those pages are removed too, and the finished file is searched for everything you marked before it is saved. The sample statement is made up.'));
  (async () => {
    await load({ name: 'sample-statement.pdf', bytes: sampleBytes() }, true);
    // Open in a working state: the account number found and marked.
    await markMatches(new RegExp(PRESETS[2][1].source, 'g'), 'account, card and ID numbers');
  })();
});
