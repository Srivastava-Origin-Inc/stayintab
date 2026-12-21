SIT.mount((app, api) => {
  const { h, msg } = SIT;
  let doc = null; // {name, bytes, pages, sample}
  let out = null;
  let pictured = []; // pages turned into gray pictures
  const head = h('div');
  const status = h('div');
  const check = h('div');
  const fix = h('div');
  const preview = h('div', { class: 'thumbs' });
  const allPictures = h('input', { type: 'checkbox', id: 'allpics' });
  const outName = () => SIT.fileName(doc.name.replace(/\.pdf$/i, ''), 'document') + '-grayscale.pdf';
  const dl = h('button', { type: 'button', class: 'primary', disabled: true, onclick: () => { if (out) SIT.save(out, outName(), 'application/pdf'); } }, 'Download grayscale PDF');
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

  // How much colour a rendered page still shows: share of clearly coloured pixels.
  const colourShare = (c) => {
    const d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 24) n++;
    return n / (d.length / 4);
  };

  // Pages drawn, made gray pixel by pixel, and put back as pictures (their text stops being text).
  const asPictures = async (bytes, pages) => {
    const { pdf, task } = await SIT.openPdf(bytes);
    const pics = [];
    try {
      for (const [i, p] of pages.entries()) {
        status.replaceChildren(msg('note', `Turning page ${p} into a gray picture (${i + 1} of ${pages.length})…`)); await SIT.tick();
        const page = await pdf.getPage(p);
        const base = page.getViewport({ scale: 1, rotation: page.rotate });
        const { canvas } = await SIT.renderPage(pdf, p, Math.min(Math.round(base.width * 200 / 72), 3000));
        const g = canvas.getContext('2d', { willReadFrequently: true });
        const img = g.getImageData(0, 0, canvas.width, canvas.height);
        const d = img.data;
        for (let k = 0; k < d.length; k += 4) { const y = Math.round(0.299 * d[k] + 0.587 * d[k + 1] + 0.114 * d[k + 2]); d[k] = d[k + 1] = d[k + 2] = y; }
        g.putImageData(img, 0, 0);
        const jpg = await SIT.canvasBytes(canvas, 'image/jpeg', 0.9);
        if (!jpg) throw new Error('This browser could not make the page picture. Try another browser.');
        pics.push({ name: `p${p}.jpg`, bytes: jpg });
      }
    } finally { task.destroy(); }
    const pk = SIT.pack(pics);
    return api.redact_pages(bytes, pk.blob, pk.lens, new Uint32Array(pages), false);
  };

  const showResult = async (rep) => {
    const { pdf, task } = await SIT.openPdf(out);
    const { pdf: before, task: t0 } = await SIT.openPdf(doc.bytes);
    const coloured = [];
    const cards = [];
    try {
      for (let p = 1; p <= doc.pages; p++) {
        const { canvas } = await SIT.renderPage(pdf, p, 260);
        if (colourShare(canvas) > 0.0005) coloured.push(p);
        if (p <= 2) {
          const { canvas: c0 } = await SIT.renderPage(before, p, 260);
          cards.push(h('figure', {}, c0, h('figcaption', {}, h('span', {}, `Page ${p} before`))), h('figure', {}, canvas, h('figcaption', {}, h('span', {}, `Page ${p} after`))));
        }
      }
    } finally { task.destroy(); t0.destroy(); }
    preview.replaceChildren(...cards);
    const left = [...new Set([...(rep ? rep.pages_left : []), ...coloured])].filter((p) => !pictured.includes(p)).sort((a, b) => a - b);
    if (!left.length) {
      check.replaceChildren(msg('ok', `Checked: no colour left on ${doc.pages === 1 ? 'the page' : `any of the ${doc.pages} pages`}.`));
      fix.replaceChildren();
    } else {
      check.replaceChildren(msg('note', `Some colour could not be converted on page${left.length === 1 ? '' : 's'} ${left.join(', ')} (for example special inks or unusual gradients).`));
      fix.replaceChildren(h('div', { class: 'bar' }, h('button', { type: 'button', onclick: () => pictures(left) }, `Turn page${left.length === 1 ? '' : 's'} ${left.join(', ')} into gray pictures`),
        h('span', { class: 'sample' }, 'Those pages will look the same in gray, but their text can no longer be selected or searched.')));
    }
  };

  const pictures = async (pages) => {
    try {
      out = await asPictures(out, pages);
      pictured = [...new Set([...pictured, ...pages])];
      status.replaceChildren(msg('ok', `Converted to grayscale. Page${pages.length === 1 ? '' : 's'} ${pages.join(', ')} ${pages.length === 1 ? 'is' : 'are'} now a gray picture; ${pictured.length === doc.pages ? 'no page keeps selectable text' : 'the other pages keep their text as text'}.`));
      await showResult(null);
    } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); }
  };

  const run = async () => {
    if (!doc) return;
    dl.disabled = true; check.replaceChildren(); fix.replaceChildren(); pictured = [];
    try {
      if (allPictures.checked) {
        const all = Array.from({ length: doc.pages }, (_, i) => i + 1);
        out = await asPictures(doc.bytes, all);
        pictured = all;
        status.replaceChildren(msg('ok', `Converted to grayscale: every page is now a gray picture, as the option asks. Text can no longer be selected or searched.`));
        await showResult(null);
      } else {
        status.replaceChildren(msg('note', 'Converting…')); await SIT.tick();
        out = api.grayscale(doc.bytes);
        const rep = SIT.parse(api.gray_report());
        const parts = [rep.colours && plural(rep.colours, 'colour setting'), rep.images && plural(rep.images, 'picture'), rep.gradients && plural(rep.gradients, 'gradient')].filter(Boolean);
        status.replaceChildren(msg('ok', parts.length ? `Converted to grayscale: ${parts.join(', ')} on ${plural(doc.pages, 'page')}. Text is still text, and links and form fields still work.` : 'This PDF has no colour to convert: it is already in shades of gray.'));
        await showResult(rep);
      }
      dl.disabled = false;
    } catch (e) { out = null; status.replaceChildren(msg('bad', SIT.err(e))); preview.replaceChildren(); }
  };

  const load = (f, sample) => {
    let info;
    try { info = SIT.parse(api.info(f.bytes)); } catch (e) { info = { ok: false, error: SIT.err(e) }; }
    if (!info.ok) { doc = null; out = null; dl.disabled = true; head.replaceChildren(); preview.replaceChildren(); check.replaceChildren(); fix.replaceChildren(); status.replaceChildren(msg('bad', info.error)); return; }
    doc = { name: f.name, bytes: f.bytes, pages: info.pages, sample };
    head.replaceChildren(SIT.fileCard(h('dl', { class: 'kv' },
      h('dt', {}, 'File'), h('dd', {}, f.name, sample ? h('span', { class: 'tag', style: 'background:var(--ok-bg);color:var(--ok)' }, 'sample') : null),
      h('dt', {}, 'Pages'), h('dd', {}, String(info.pages))), f.bytes));
    run();
  };
  allPictures.addEventListener('change', run);

  app.append(
    h('div', { class: 'bar' }, SIT.fileButton('Open a PDF', 'application/pdf,.pdf', (f) => load(f, false), true), h('span', { class: 'sample' }, SIT.sampleHint('A colourful 2-page sample is loaded to try.'))),
    head,
    status,
    check,
    fix,
    preview,
    h('div', { class: 'bar' }, h('label', { class: 'opt' }, allPictures, 'Turn every page into a gray picture instead (text stops being selectable)')),
    h('div', { class: 'bar' }, dl),
    h('p', { class: 'sample' }, 'Colours become the shade of gray they would print as. Text, drawings and links stay as they are, so the file stays sharp and searchable.'));
  load({ name: 'sample-newsletter.pdf', bytes: api.sample_article_pdf() }, true);
});
