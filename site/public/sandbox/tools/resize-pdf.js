SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset;
  let doc = null; // {name, bytes, pages, sizes, sample}
  let out = null;
  const MM = 72 / 25.4;
  // Sizes in millimetres (portrait).
  const SIZES = [['a4', 'A4 (210 × 297 mm)', 210, 297], ['letter', 'US Letter (8.5 × 11 in)', 215.9, 279.4], ['legal', 'US Legal (8.5 × 14 in)', 215.9, 355.6], ['a3', 'A3 (297 × 420 mm)', 297, 420], ['a5', 'A5 (148 × 210 mm)', 148, 210], ['tabloid', 'Tabloid (11 × 17 in)', 279.4, 431.8], ['custom', 'Custom size…', 0, 0]];
  const sizeSel = h('select', { id: 'size', 'aria-label': 'New page size' }, SIZES.map(([v, l]) => h('option', { value: v, selected: v === (P.size || 'a4') }, l)));
  const cw = h('input', { type: 'number', id: 'cw', value: '210', min: '25', max: '5000', step: '0.1', 'aria-label': 'Width', style: 'width:90px' });
  const ch = h('input', { type: 'number', id: 'ch', value: '297', min: '25', max: '5000', step: '0.1', 'aria-label': 'Height', style: 'width:90px' });
  const unit = h('select', { id: 'unit', 'aria-label': 'Unit' }, [['mm', 'mm'], ['in', 'in']].map(([v, l]) => h('option', { value: v }, l)));
  const custom = h('span', { class: 'bar', hidden: true, style: 'margin:0' }, cw, h('span', {}, '×'), ch, unit);
  const orient = h('select', { id: 'orient', 'aria-label': 'Orientation' }, [['auto', 'Orientation: follow each page'], ['portrait', 'Portrait'], ['landscape', 'Landscape']].map(([v, l]) => h('option', { value: v }, l)));
  const fit = h('select', { id: 'fit', 'aria-label': 'Content' }, [['fit', 'Scale content to fit'], ['actual', 'Keep content at actual size, centred']].map(([v, l]) => h('option', { value: v }, l)));
  const margin = h('select', { id: 'margin', 'aria-label': 'Margin' }, [[0, 'No margin'], [5, '5 mm margin'], [10, '10 mm margin'], [15, '15 mm margin'], [20, '20 mm margin']].map(([v, l]) => h('option', { value: String(v) }, l)));
  const pages = h('input', { type: 'text', id: 'pages', placeholder: 'All pages', spellcheck: 'false', 'aria-label': 'Pages to resize', style: 'width:120px;font-family:var(--mono)' });
  const head = h('div');
  const status = h('div');
  const preview = h('div', { class: 'thumbs' });
  const sizeName = () => (sizeSel.value === 'custom' ? 'custom' : sizeSel.value);
  const outName = () => SIT.fileName(doc.name.replace(/\.pdf$/i, ''), 'document') + `-${sizeName()}.pdf`;
  const dl = h('button', { type: 'button', class: 'primary', disabled: true, onclick: () => { if (out) SIT.save(out, outName(), 'application/pdf'); } }, 'Download resized PDF');

  const target = () => {
    if (sizeSel.value !== 'custom') { const s = SIZES.find((x) => x[0] === sizeSel.value); return [s[2], s[3]]; }
    const k = unit.value === 'in' ? 25.4 : 1;
    return [(+cw.value || 0) * k, (+ch.value || 0) * k];
  };
  const fmt = (mm) => (unit.value === 'in' && sizeSel.value === 'custom' ? `${(mm / 25.4).toFixed(2)} in` : `${Math.round(mm)} mm`);

  let timer, runId = 0;
  const run = () => { clearTimeout(timer); dl.disabled = true; timer = setTimeout(go, 150); };
  const go = async () => {
    if (!doc) return;
    const mine = ++runId;
    try {
      const [wmm, hmm] = target();
      if (!(wmm >= 25.4 && hmm >= 25.4 && wmm <= 5080 && hmm <= 5080)) throw new Error('Choose a page size between 1 and 200 inches (25 to 5080 mm).');
      const o = { width: wmm * MM, height: hmm * MM, orientation: orient.value, fit: fit.value, margin: +margin.value * MM, pages: pages.value.trim() };
      out = api.resize(doc.bytes, JSON.stringify(o));
      dl.disabled = false;
      const chosen = o.pages ? SIT.parse(api.ranges(o.pages, doc.pages)) : { ok: true, count: doc.pages, groups: [Array.from({ length: doc.pages }, (_, i) => i + 1)] };
      const label = sizeSel.value === 'custom' ? `${fmt(wmm)} × ${fmt(hmm)}` : SIZES.find((x) => x[0] === sizeSel.value)[1];
      status.replaceChildren(msg('ok', `${chosen.count} page${chosen.count === 1 ? '' : 's'} resized to ${label}. Text stays text and pictures keep their quality.`));
      const sizes = SIT.parse(api.page_sizes(out)).sizes;
      const { pdf, task } = await SIT.openPdf(out);
      const cards = [];
      for (const n of chosen.groups.flat().slice(0, 2)) {
        const before = doc.sizes[n - 1], after = sizes[n - 1];
        const { canvas } = await SIT.renderPage(pdf, n, 220);
        cards.push(h('figure', {}, canvas, h('figcaption', {}, h('span', {}, `Page ${n}: ${Math.round(before[0] / MM)} × ${Math.round(before[1] / MM)} → ${Math.round(after[0] / MM)} × ${Math.round(after[1] / MM)} mm`))));
      }
      task.destroy();
      if (mine === runId) preview.replaceChildren(...cards);
    } catch (e) { if (mine === runId) { out = null; dl.disabled = true; preview.replaceChildren(); status.replaceChildren(msg('bad', SIT.err(e))); } }
  };

  const load = (f, sample) => {
    let info;
    try { info = SIT.parse(api.page_sizes(f.bytes)); } catch (e) { info = { ok: false, error: SIT.err(e) }; }
    if (!info.ok) { doc = null; out = null; dl.disabled = true; head.replaceChildren(); preview.replaceChildren(); status.replaceChildren(msg('bad', info.error)); return; }
    doc = { name: f.name, bytes: f.bytes, pages: info.sizes.length, sizes: info.sizes, sample };
    const [w, hh] = info.sizes[0];
    const mixed = info.sizes.some(([a, b]) => Math.abs(a - w) > 2 || Math.abs(b - hh) > 2);
    head.replaceChildren(SIT.fileCard(h('dl', { class: 'kv' },
      h('dt', {}, 'File'), h('dd', {}, f.name, sample ? h('span', { class: 'tag', style: 'background:var(--ok-bg);color:var(--ok)' }, 'sample') : null),
      h('dt', {}, 'Pages'), h('dd', {}, String(doc.pages)),
      h('dt', {}, 'Page size'), h('dd', {}, `${Math.round(w / MM)} × ${Math.round(hh / MM)} mm${mixed ? ' (pages differ)' : ''}`)), f.bytes));
    run();
  };

  sizeSel.addEventListener('change', () => { custom.hidden = sizeSel.value !== 'custom'; run(); });
  [cw, ch, pages].forEach((el) => el.addEventListener('input', run));
  [unit, orient, fit, margin].forEach((el) => el.addEventListener('change', run));
  unit.addEventListener('change', () => {
    const k = unit.value === 'in' ? 1 / 25.4 : 25.4;
    cw.value = String(Math.round(+cw.value * k * 100) / 100); ch.value = String(Math.round(+ch.value * k * 100) / 100);
  });
  app.append(
    h('div', { class: 'bar' }, SIT.fileButton('Open a PDF', 'application/pdf,.pdf', (f) => load(f, false), true), h('span', { class: 'sample' }, SIT.sampleHint('A 2-page US Letter sample is loaded to try.'))),
    head,
    h('div', { class: 'bar' }, sizeSel, custom),
    h('div', { class: 'bar' }, orient, fit, margin),
    h('div', { class: 'bar' }, h('label', { class: 'opt', for: 'pages' }, 'Pages'), pages),
    status,
    preview,
    h('div', { class: 'bar' }, dl),
    h('p', { class: 'sample' }, 'Each page is placed whole on a page of the new size, so nothing is cut off. Rotated pages are turned upright. Links and comments move with the content.'));
  load({ name: 'sample-newsletter.pdf', bytes: api.sample_article_pdf() }, true);
});
