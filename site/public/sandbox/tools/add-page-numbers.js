SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset;
  let doc = null; // {name, bytes, pages, sample}
  let out = null;
  const POS = [['top-left', '↖'], ['top-center', '↑'], ['top-right', '↗'], ['bottom-left', '↙'], ['bottom-center', '↓'], ['bottom-right', '↘']];
  let pos = P.position || 'bottom-center';
  const posBtns = POS.map(([k, l]) => h('button', { type: 'button', 'data-p': k, title: k.replace('-', ' '), 'aria-label': `Position ${k.replace('-', ' ')}`, onclick: () => { pos = k; sync(); run(); } }, l));
  const FORMATS = [['{n}', '1'], ['Page {n}', 'Page 1'], ['Page {n} of {total}', 'Page 1 of 9'], ['{n} of {total}', '1 of 9'], ['{n} / {total}', '1 / 9'], ['- {n} -', '- 1 -']];
  const format = h('select', { id: 'format', 'aria-label': 'Number format' }, FORMATS.map(([v, l]) => h('option', { value: v, selected: v === (P.format || '{n}') }, l)));
  const start = h('input', { type: 'number', id: 'start', value: '1', min: '-9999', max: '99999', 'aria-label': 'First number', style: 'width:84px' });
  const size = h('select', { id: 'size', 'aria-label': 'Text size' }, [9, 10, 11, 12, 14, 16, 20].map((n) => h('option', { value: String(n), selected: n === 11 }, `${n} pt`)));
  const margin = h('select', { id: 'margin', 'aria-label': 'Distance from the edge' }, [6, 10, 12, 15, 20, 25].map((n) => h('option', { value: String(n), selected: n === 12 }, `${n} mm from edge`)));
  const color = h('input', { type: 'color', id: 'color', value: '#000000', 'aria-label': 'Text colour' });
  const bold = h('input', { type: 'checkbox', id: 'bold' });
  const skipFirst = h('input', { type: 'checkbox', id: 'skipfirst' });
  const pages = h('input', { type: 'text', id: 'pages', placeholder: 'All pages', spellcheck: 'false', 'aria-label': 'Pages to number', style: 'width:140px;font-family:var(--mono)' });
  const head = h('div');
  const status = h('div');
  const preview = h('div', { class: 'thumbs' });
  const dl = h('button', { type: 'button', class: 'primary', disabled: true, onclick: () => { if (out) SIT.save(out, outName(), 'application/pdf'); } }, 'Download numbered PDF');
  const outName = () => SIT.fileName(doc.name.replace(/\.pdf$/i, ''), 'document') + '-numbered.pdf';

  const sync = () => { posBtns.forEach((b) => b.classList.toggle('primary', b.dataset.p === pos)); pages.disabled = skipFirst.checked; };
  const spec = () => (skipFirst.checked ? '2-last' : pages.value.trim());

  const closeUp = async (pdf, n, o) => {
    const where = o.position;
    const { canvas, page } = await SIT.renderPage(pdf, n, 1400);
    const W = canvas.width, H = canvas.height;
    // Points to pixels at this render size. The band runs from the page edge past the number:
    // its distance from the edge, the text, and a little room either side.
    const k = W / page.getViewport({ scale: 1 }).width;
    const bw = Math.round(W * 0.45), bh = Math.min(H, Math.round(((o.margin_mm / 25.4) * 72 + o.size * 2.4 + 14) * k));
    const x = where.endsWith('left') ? 0 : where.endsWith('right') ? W - bw : Math.round((W - bw) / 2);
    const y = where.startsWith('top') ? 0 : H - bh;
    const c = h('canvas', { width: String(bw), height: String(bh), 'aria-label': `Close-up of the page number on page ${n}` });
    c.getContext('2d').drawImage(canvas, x, y, bw, bh, 0, 0, bw, bh);
    const edge = where.startsWith('top') ? 'top' : 'bottom';
    const side = where.endsWith('left') ? ' left' : where.endsWith('right') ? ' right' : '';
    return h('figure', { class: 'closeup' }, c, h('figcaption', {}, h('span', {}, `Close-up: page ${n}, ${edge}${side}`)));
  };

  // 0 and negative starts are allowed; an empty or unusable box means 1.
  const startAt = () => { const v = Math.round(+start.value); return start.value.trim() !== '' && Number.isFinite(v) ? Math.max(-99999, Math.min(99999, v)) : 1; };

  let timer, runId = 0;
  // Until the new settings are applied, Download would save the previous result.
  const run = () => { clearTimeout(timer); dl.disabled = true; timer = setTimeout(go, 150); };
  const go = async () => {
    if (!doc) return;
    const mine = ++runId;
    try {
      const o = { position: pos, format: format.value, start: startAt(), size: +size.value, margin_mm: +margin.value, color: color.value, bold: bold.checked, pages: spec() };
      out = api.page_numbers(doc.bytes, JSON.stringify(o));
      dl.disabled = false;
      const chosen = o.pages ? SIT.parse(api.ranges(o.pages, doc.pages)) : { ok: true, count: doc.pages };
      status.replaceChildren(msg('ok', `${chosen.count} page${chosen.count === 1 ? '' : 's'} numbered. Text and layout are unchanged; only the numbers are added.`));
      // Preview the first two numbered pages of the result.
      const { pdf, task } = await SIT.openPdf(out);
      const first = o.pages ? SIT.parse(api.ranges(o.pages, doc.pages)).groups.flat() : [1, 2];
      const show = first.filter((n) => n <= doc.pages).slice(0, 2);
      const cards = [];
      for (const n of show) {
        const { canvas } = await SIT.renderPage(pdf, n, 260);
        cards.push(h('figure', {}, canvas, h('figcaption', {}, h('span', {}, `Page ${n}`))));
      }
      // The thumbnails show where the numbers sit; at that size the text itself is a speck. A
      // close-up of the corner or edge where the first one goes shows its font, size and colour.
      if (show.length) cards.push(await closeUp(pdf, show[0], o));
      task.destroy();
      if (mine === runId) preview.replaceChildren(...cards);
    } catch (e) { if (mine === runId) { out = null; dl.disabled = true; status.replaceChildren(msg('bad', SIT.err(e))); } }
  };

  const load = (f, sample) => {
    let info;
    try { info = SIT.parse(api.info(f.bytes)); } catch (e) { info = { ok: false, error: SIT.err(e) }; }
    // A file that cannot be used replaces the previous one: nothing of that stays downloadable.
    if (!info.ok) { doc = null; out = null; dl.disabled = true; head.replaceChildren(); status.replaceChildren(msg('bad', info.error)); return; }
    doc = { name: f.name, bytes: f.bytes, pages: info.pages, sample };
    head.replaceChildren(h('dl', { class: 'kv' },
      h('dt', {}, 'File'), h('dd', {}, f.name, sample ? h('span', { class: 'tag', style: 'background:var(--ok-bg);color:var(--ok)' }, 'sample') : null),
      h('dt', {}, 'Pages'), h('dd', {}, String(info.pages))));
    run();
  };

  [format, size, margin, bold, color].forEach((el) => el.addEventListener('input', run));
  [start, pages].forEach((el) => el.addEventListener('input', run));
  skipFirst.addEventListener('change', () => { sync(); run(); });
  app.append(
    h('div', { class: 'bar' }, SIT.fileButton('Open a PDF', 'application/pdf,.pdf', (f) => load(f, false), true), h('span', { class: 'sample' }, SIT.sampleHint('A 4-page sample is loaded to try.'))),
    head,
    h('div', { class: 'bar' }, h('span', { class: 'opt' }, 'Position'), h('span', { class: 'posgrid' }, posBtns)),
    h('div', { class: 'bar' }, format, h('label', { class: 'opt', for: 'start' }, 'Start at'), start, size, margin),
    h('div', { class: 'bar' }, h('label', { class: 'opt' }, color, 'Colour'), h('label', { class: 'opt' }, bold, 'Bold'),
      h('label', { class: 'opt' }, skipFirst, 'Leave the first page unnumbered'), h('label', { class: 'opt', for: 'pages' }, 'or only pages'), pages),
    status,
    preview,
    h('div', { class: 'bar' }, dl),
    h('p', { class: 'sample' }, 'Numbers are placed as each page is shown, so rotated pages get upright numbers too. Pages: 2-last, 1-10 or 3, 5.'));
  sync();
  load({ name: 'sample-report.pdf', bytes: api.sample_pdf('Report', 4) }, true);
});
