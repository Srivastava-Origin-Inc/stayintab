SIT.mount((app, api) => {
  const { h, msg } = SIT;
  let doc = null; // {name, bytes, pdf, task, pages, sizes: [[w, h] in points], sample}
  let pageNo = 1;
  let box = [0.08, 0.06, 0.92, 0.94]; // x0, y0, x1, y1: fractions of the page as shown
  let auto = false; // trim each page's white margins separately
  let out = null;
  const MM = 25.4 / 72;

  const canvas = h('canvas', { width: '10', height: '10', 'aria-label': 'The page' });
  const frame = h('div', { class: 'cropbox', tabindex: '0', 'aria-label': 'Area to keep. Drag to move, drag a corner to resize; arrow keys move it, Shift with arrow keys resizes it.' },
    ['nw', 'ne', 'sw', 'se'].map((k) => h('i', { 'data-h': k })));
  const stage = h('div', { class: 'stage' }, canvas, frame);
  const pageLabel = h('span', { class: 'mono' });
  const prev = h('button', { type: 'button', 'aria-label': 'Previous page', onclick: () => { if (pageNo > 1) { pageNo--; show(); } } }, '←');
  const next = h('button', { type: 'button', 'aria-label': 'Next page', onclick: () => { if (doc && pageNo < doc.pages) { pageNo++; show(); } } }, '→');
  const mmIn = (id, label) => h('input', { type: 'number', id, min: '0', step: '1', 'aria-label': label, style: 'width:78px' });
  const mTop = mmIn('mtop', 'Top margin to remove, mm'), mRight = mmIn('mright', 'Right margin to remove, mm'), mBottom = mmIn('mbottom', 'Bottom margin to remove, mm'), mLeft = mmIn('mleft', 'Left margin to remove, mm');
  const which = h('select', { id: 'which', 'aria-label': 'Pages to crop' }, [['all', 'All pages'], ['this', 'This page only'], ['odd', 'Odd pages'], ['even', 'Even pages'], ['range', 'These pages:']].map(([v, l]) => h('option', { value: v }, l)));
  const range = h('input', { type: 'text', id: 'range', placeholder: '1-3, 7', spellcheck: 'false', 'aria-label': 'Pages to crop', style: 'width:120px;font-family:var(--mono)', hidden: true });
  const media = h('input', { type: 'checkbox', id: 'media', checked: true });
  const autoBtn = h('button', { type: 'button', onclick: () => { auto = true; trimCurrent(); } }, 'Trim white margins');
  const resetBtn = h('button', { type: 'button', onclick: () => { auto = false; box = [0, 0, 1, 1]; place(); describe(); } }, 'Whole page');
  const status = h('div');
  const result = h('div');
  const preview = h('div', { class: 'thumbs' });
  const dl = h('button', { type: 'button', class: 'primary', onclick: () => save() }, 'Crop and download');
  const head = h('div');

  const size = () => (doc ? doc.sizes[pageNo - 1] || doc.sizes[0] : [612, 792]);
  const place = () => {
    const [x0, y0, x1, y1] = box;
    frame.style.cssText = `left:${x0 * 100}%;top:${y0 * 100}%;width:${(x1 - x0) * 100}%;height:${(y1 - y0) * 100}%`;
    const [w, hh] = size();
    const v = (f) => String(Math.round(f * MM));
    mTop.value = v(y0 * hh); mBottom.value = v((1 - y1) * hh); mLeft.value = v(x0 * w); mRight.value = v((1 - x1) * w);
  };
  const describe = () => {
    out = null;
    const [w, hh] = size();
    const kw = Math.round((box[2] - box[0]) * w * MM), kh = Math.round((box[3] - box[1]) * hh * MM);
    const full = box[0] <= 0.001 && box[1] <= 0.001 && box[2] >= 0.999 && box[3] >= 0.999;
    status.replaceChildren(full ? msg('note', 'The whole page is selected: drag the corners in, type margins, or trim the white margins.')
      : msg('ok', auto ? `Ready to crop: white margins are trimmed on each page separately (this page keeps ${kw} × ${kh} mm).` : `Ready to crop: keeping ${kw} × ${kh} mm of ${pagesText()}.`));
    dl.disabled = full;
  };
  const pagesText = () => ({ all: 'every page', this: `page ${pageNo}`, odd: 'the odd pages', even: 'the even pages', range: `pages ${range.value || '…'}` }[which.value]);

  // The pages the crop applies to.
  const targets = () => {
    const n = doc.pages, all = Array.from({ length: n }, (_, i) => i + 1);
    switch (which.value) {
      case 'this': return [pageNo];
      case 'odd': return all.filter((p) => p % 2 === 1);
      case 'even': return all.filter((p) => p % 2 === 0);
      case 'range': {
        const r = SIT.parse(api.ranges(range.value || '', n));
        if (!r.ok) throw new Error(r.error);
        return [...new Set(r.groups.flat())].sort((a, b) => a - b);
      }
      default: return all;
    }
  };

  // ---------- Drawing the page and dragging the box ----------
  let showRun = 0;
  const show = async () => {
    if (!doc) return;
    const mine = ++showRun;
    pageLabel.textContent = `Page ${pageNo} of ${doc.pages}`;
    prev.disabled = pageNo <= 1; next.disabled = pageNo >= doc.pages;
    const [w, hh] = size();
    const maxW = Math.min(760, Math.max(260, app.clientWidth - 48)), maxH = 620;
    const s = Math.min(maxW / w, maxH / hh);
    try {
      const r = await SIT.renderPage(doc.pdf, pageNo, Math.round(w * s));
      if (mine !== showRun) return;
      canvas.width = r.canvas.width; canvas.height = r.canvas.height;
      canvas.getContext('2d').drawImage(r.canvas, 0, 0);
    } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); return; }
    if (auto) await trimCurrent(true); else { place(); describe(); }
  };

  // The non-white part of a rendered page, with a little room around it.
  const contentBox = (c) => {
    const g = c.getContext('2d', { willReadFrequently: true });
    const { width: W, height: H } = c;
    const d = g.getImageData(0, 0, W, H).data;
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        if (d[i] < 242 || d[i + 1] < 242 || d[i + 2] < 242) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      }
    }
    if (x1 < 0) return null;
    const pad = 0.015;
    return [Math.max(0, x0 / W - pad), Math.max(0, y0 / H - pad), Math.min(1, (x1 + 1) / W + pad), Math.min(1, (y1 + 1) / H + pad)];
  };
  const trimCurrent = async (quiet) => {
    const b = contentBox(canvas);
    if (!b) { if (!quiet) status.replaceChildren(msg('note', 'This page is blank: there is nothing to trim to.')); return; }
    box = b; place(); describe();
  };

  let drag = null;
  frame.addEventListener('pointerdown', (e) => {
    e.preventDefault(); frame.setPointerCapture(e.pointerId);
    const r = stage.getBoundingClientRect();
    drag = { k: e.target.dataset.h || 'move', x: e.clientX, y: e.clientY, b: box.slice(), w: r.width, h: r.height };
  });
  frame.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = (e.clientX - drag.x) / drag.w, dy = (e.clientY - drag.y) / drag.h;
    const [a0, b0, a1, b1] = drag.b;
    const min = 0.04;
    if (drag.k === 'move') {
      const w = a1 - a0, hh = b1 - b0;
      const x = Math.min(Math.max(0, a0 + dx), 1 - w), y = Math.min(Math.max(0, b0 + dy), 1 - hh);
      box = [x, y, x + w, y + hh];
    } else {
      let [x0, y0, x1, y1] = drag.b;
      if (drag.k.includes('w')) x0 = Math.min(Math.max(0, a0 + dx), x1 - min);
      if (drag.k.includes('e')) x1 = Math.max(Math.min(1, a1 + dx), x0 + min);
      if (drag.k.includes('n')) y0 = Math.min(Math.max(0, b0 + dy), y1 - min);
      if (drag.k.includes('s')) y1 = Math.max(Math.min(1, b1 + dy), y0 + min);
      box = [x0, y0, x1, y1];
    }
    auto = false; place();
  });
  const end = () => { if (drag) { drag = null; describe(); } };
  frame.addEventListener('pointerup', end); frame.addEventListener('pointercancel', end);
  frame.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d) return;
    e.preventDefault();
    const st = 0.005;
    let [x0, y0, x1, y1] = box;
    if (e.shiftKey) { x1 = Math.min(1, Math.max(x0 + 0.04, x1 + d[0] * st)); y1 = Math.min(1, Math.max(y0 + 0.04, y1 + d[1] * st)); }
    else {
      const w = x1 - x0, hh = y1 - y0;
      x0 = Math.min(Math.max(0, x0 + d[0] * st), 1 - w); y0 = Math.min(Math.max(0, y0 + d[1] * st), 1 - hh); x1 = x0 + w; y1 = y0 + hh;
    }
    box = [x0, y0, x1, y1]; auto = false; place(); describe();
  });
  // Typed margins, in millimetres from each edge.
  const fromMargins = () => {
    const [w, hh] = size();
    const f = (el, len) => Math.max(0, (+el.value || 0) / MM / len);
    const x0 = f(mLeft, w), x1 = 1 - f(mRight, w), y0 = f(mTop, hh), y1 = 1 - f(mBottom, hh);
    if (x1 - x0 < 0.04 || y1 - y0 < 0.04) { status.replaceChildren(msg('bad', 'Those margins leave almost nothing of the page.')); return; }
    box = [x0, y0, x1, y1]; auto = false;
    frame.style.cssText = `left:${x0 * 100}%;top:${y0 * 100}%;width:${(x1 - x0) * 100}%;height:${(y1 - y0) * 100}%`;
    describe();
  };
  [mTop, mRight, mBottom, mLeft].forEach((el) => el.addEventListener('input', fromMargins));
  which.addEventListener('change', () => { range.hidden = which.value !== 'range'; if (which.value === 'range') range.focus(); describe(); });
  range.addEventListener('input', describe);

  // ---------- Saving ----------
  const save = async () => {
    if (!doc) return;
    try {
      const pages = targets();
      if (!pages.length) throw new Error('Choose at least one page to crop.');
      let boxes;
      if (auto) {
        boxes = [];
        for (const [i, p] of pages.entries()) {
          if (pages.length > 3) { status.replaceChildren(msg('note', `Finding the margins of page ${p} (${i + 1} of ${pages.length})…`)); await SIT.tick(); }
          const [w] = doc.sizes[p - 1] || doc.sizes[0];
          const { canvas: c } = await SIT.renderPage(doc.pdf, p, Math.min(700, Math.round(w)));
          const b = contentBox(c);
          if (b) boxes.push({ page: p, x0: b[0], y0: b[1], x1: b[2], y1: b[3] });
        }
        if (!boxes.length) throw new Error('These pages are blank: there are no margins to trim.');
      } else {
        boxes = pages.map((p) => ({ page: p, x0: box[0], y0: box[1], x1: box[2], y1: box[3] }));
      }
      out = api.crop(doc.bytes, JSON.stringify({ boxes, media: media.checked }));
      const name = SIT.fileName(doc.name.replace(/\.pdf$/i, ''), 'document') + '-cropped.pdf';
      SIT.save(out, name, 'application/pdf');
      const first = SIT.parse(api.page_sizes(out)).sizes[boxes[0].page - 1];
      status.replaceChildren(msg('ok', `Cropped ${boxes.length} page${boxes.length === 1 ? '' : 's'}: page ${boxes[0].page} is now ${Math.round(first[0] * MM)} × ${Math.round(first[1] * MM)} mm. Saved ${name}; done in this tab.`));
      // The result, as a reader will show it.
      const { pdf, task } = await SIT.openPdf(out);
      const cards = [];
      for (const b of boxes.slice(0, 3)) {
        const { canvas: c } = await SIT.renderPage(pdf, b.page, 220);
        cards.push(h('figure', {}, c, h('figcaption', {}, h('span', {}, `Page ${b.page}, cropped`))));
      }
      task.destroy();
      preview.replaceChildren(...cards);
    } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); }
  };

  const load = async (f, sample) => {
    let info;
    try { info = SIT.parse(api.page_sizes(f.bytes)); } catch (e) { info = { ok: false, error: SIT.err(e) }; }
    if (!info.ok) { doc = null; out = null; dl.disabled = true; head.replaceChildren(); preview.replaceChildren(); status.replaceChildren(msg('bad', info.error)); return; }
    let opened;
    try { opened = await SIT.openPdf(f.bytes); } catch (e) { status.replaceChildren(msg('bad', e.message)); return; }
    if (doc && doc.task) doc.task.destroy();
    doc = { name: f.name, bytes: f.bytes, ...opened, pages: opened.pdf.numPages, sizes: info.sizes, sample };
    pageNo = 1; preview.replaceChildren();
    const [w, hh] = doc.sizes[0];
    head.replaceChildren(SIT.fileCard(h('dl', { class: 'kv' },
      h('dt', {}, 'File'), h('dd', {}, f.name, sample ? h('span', { class: 'tag', style: 'background:var(--ok-bg);color:var(--ok)' }, 'sample') : null),
      h('dt', {}, 'Pages'), h('dd', {}, String(doc.pages)),
      h('dt', {}, 'Page 1'), h('dd', {}, `${Math.round(w * MM)} × ${Math.round(hh * MM)} mm`)), f.bytes));
    auto = !!sample;
    if (!sample) box = [0, 0, 1, 1];
    await show();
  };

  app.append(
    h('div', { class: 'bar' }, SIT.fileButton('Open a PDF', 'application/pdf,.pdf', (f) => load(f, false), true), h('span', { class: 'sample' }, SIT.sampleHint('A 2-page sample newsletter is loaded to try.'))),
    head,
    h('div', { class: 'bar' }, autoBtn, resetBtn, which, range),
    h('div', { class: 'bar' }, h('span', { class: 'opt' }, 'Remove (mm):'),
      h('label', { class: 'opt', for: 'mtop' }, 'top'), mTop, h('label', { class: 'opt', for: 'mright' }, 'right'), mRight,
      h('label', { class: 'opt', for: 'mbottom' }, 'bottom'), mBottom, h('label', { class: 'opt', for: 'mleft' }, 'left'), mLeft),
    h('div', { class: 'bar' }, prev, pageLabel, next),
    h('div', { class: 'stagewrap' }, stage),
    status,
    h('div', { class: 'bar' }, h('label', { class: 'opt' }, media, 'Make the cropped area the page size (best for printing and other apps)')),
    h('div', { class: 'bar' }, dl),
    result,
    preview,
    h('p', { class: 'sample' }, 'Cropping hides the rest of each page; what is outside the area stays in the file. To remove information for good, use Redact PDF.'));
  load({ name: 'sample-newsletter.pdf', bytes: api.sample_article_pdf() }, true);
});
