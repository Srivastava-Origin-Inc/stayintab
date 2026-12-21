SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset;
  const pdfjsReady = new Promise((r) => (self.pdfjsLib ? r() : addEventListener('sit-pdfjs', r, { once: true })));
  let doc = null; // {name, bytes, pdf, pages, sample}
  let outs = []; // {page, bytes, url, w, h}

  // A small made-up two-page PDF, written by hand so the tool opens working.
  const samplePdf = () => {
    const pages = [['0.122 0.227 0.541', 'Sample page 1'], ['0.761 0.094 0.357', 'Sample page 2']];
    const n = pages.length, font = 3 + n * 2;
    const objs = ['<< /Type /Catalog /Pages 2 0 R >>', `<< /Type /Pages /Kids [${pages.map((_, i) => `${3 + i * 2} 0 R`).join(' ')}] /Count ${n} >>`];
    pages.forEach(([rgb, label], i) => {
      let c = `${rgb} rg 0 672 612 120 re f 1 1 1 rg BT /F1 34 Tf 54 712 Td (${label}) Tj ET 0 0 0 rg BT /F1 14 Tf 54 630 Td (Made up by StayInTab to show PDF to image. Open your own PDF above.) Tj ET `;
      for (let r = 0; r < 4; r++) for (let k = 0; k < 5; k++) c += `${(0.2 + 0.15 * k).toFixed(2)} ${(0.5 + 0.1 * r).toFixed(2)} ${(0.9 - 0.15 * k).toFixed(2)} rg ${54 + k * 102} ${120 + r * 112} 90 96 re f `;
      objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${font} 0 R >> >> /Contents ${4 + i * 2} 0 R >>`);
      objs.push(`<< /Length ${c.length} >>\nstream\n${c}\nendstream`);
    });
    objs.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
    let s = '%PDF-1.4\n';
    const offs = objs.map((o, i) => { const at = s.length; s += `${i + 1} 0 obj\n${o}\nendobj\n`; return at; });
    const xref = s.length;
    s += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('');
    s += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    return new TextEncoder().encode(s);
  };

  // "1-3, 5, 8-", "last", "" (all)
  const parsePages = (spec, n) => {
    const t = spec.trim().toLowerCase();
    if (!t || t === 'all') return Array.from({ length: n }, (_, i) => i + 1);
    const out = [];
    for (const part of t.split(',').map((x) => x.trim()).filter(Boolean)) {
      const num = (x, d) => (x === '' ? d : x === 'last' || x === 'end' ? n : /^\d+$/.test(x) ? +x : NaN);
      const m = part.split('-').map((x) => x.trim());
      if (m.length > 2) throw new Error(`“${part}” is not a page or range.`);
      const a = num(m[0], 1), b = m.length === 2 ? num(m[1], n) : a;
      if (Number.isNaN(a) || Number.isNaN(b)) throw new Error(`“${part}” is not a page or range.`);
      if (a < 1 || b < 1 || a > n || b > n) throw new Error(`Page ${Math.max(a, b)} does not exist; this PDF has ${n}.`);
      for (let p = a; a <= b ? p <= b : p >= b; p += a <= b ? 1 : -1) out.push(p);
    }
    return out;
  };

  const format = h('select', { id: 'format', 'aria-label': 'Image format' }, [['jpeg', 'JPG'], ['png', 'PNG']].map(([v, l]) => h('option', { value: v, selected: v === (P.format || 'jpeg') }, l)));
  const dpi = h('select', { id: 'dpi', 'aria-label': 'Resolution' }, [[72, '72 dpi · screen, small'], [150, '150 dpi · sharp on screen'], [200, '200 dpi · documents'], [300, '300 dpi · print']].map(([v, l]) => h('option', { value: String(v), selected: v === 150 }, l)));
  const quality = h('input', { type: 'range', id: 'quality', min: '50', max: '100', value: '90', 'aria-label': 'JPG quality' });
  const qOut = h('span', { class: 'mono' }, '90');
  const qRow = h('span', { class: 'bar', style: 'margin:0' }, h('label', { class: 'opt', for: 'quality' }, 'Quality'), quality, qOut);
  const pagesIn = h('input', { type: 'text', id: 'pages', placeholder: 'All pages', spellcheck: 'false', 'aria-label': 'Pages', style: 'width:160px;font-family:var(--mono)' });
  const head = h('div');
  const status = h('div');
  const grid = h('div', { class: 'thumbs' });
  const zipBtn = h('button', { type: 'button', onclick: () => downloadAll() }, 'Download all as ZIP');
  const go = h('button', { type: 'button', class: 'primary', onclick: () => render() }, 'Convert pages');

  const base = () => SIT.fileName(doc.name.replace(/\.pdf$/i, ''), 'document');
  const ext = () => (format.value === 'png' ? 'png' : 'jpg');
  const fileFor = (o) => `${base()}-page-${o.page}.${o.ext}`;

  let runId = 0;
  const render = async () => {
    if (!doc) return;
    const mine = ++runId;
    outs.forEach((o) => URL.revokeObjectURL(o.url)); outs = [];
    grid.replaceChildren(); zipBtn.hidden = true;
    let list;
    try { list = parsePages(pagesIn.value, doc.pages); } catch (e) { status.replaceChildren(msg('bad', e.message)); return; }
    if (list.length > 300) { status.replaceChildren(msg('bad', 'Choose 300 pages or fewer at a time.')); return; }
    const fmt = format.value;
    for (const [i, num] of list.entries()) {
      if (mine !== runId) return;
      status.replaceChildren(msg('note', `Rendering page ${num} (${i + 1} of ${list.length})…`));
      await SIT.tick();
      try {
        const page = await doc.pdf.getPage(num);
        let scale = +dpi.value / 72;
        let vp = page.getViewport({ scale });
        const limit = 30e6; // pixels; larger canvases fail in some browsers
        if (vp.width * vp.height > limit) { scale *= Math.sqrt(limit / (vp.width * vp.height)); vp = page.getViewport({ scale }); }
        const w = Math.floor(vp.width), hh = Math.floor(vp.height);
        const c = h('canvas', { width: String(w), height: String(hh) });
        const g = c.getContext('2d', { willReadFrequently: true });
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, hh);
        await page.render({ canvasContext: g, viewport: vp, background: 'rgb(255,255,255)' }).promise;
        if (mine !== runId) return;
        const rgba = new Uint8Array(g.getImageData(0, 0, w, hh).data.buffer);
        const bytes = api.process(rgba, w, hh, JSON.stringify({ format: fmt, quality: +quality.value, progressive: true }));
        const o = { page: num, bytes, w, h: hh, ext: fmt === 'png' ? 'png' : 'jpg', url: URL.createObjectURL(new Blob([bytes], { type: SIT.typeFor[fmt] })) };
        outs.push(o);
        page.cleanup();
        grid.append(h('figure', {},
          h('img', { src: o.url, alt: `Page ${num}` }),
          h('figcaption', {}, h('span', {}, `Page ${num} · ${w} × ${hh} · ${SIT.size(bytes.length)}`),
            h('button', { type: 'button', onclick: () => SIT.save(o.bytes, fileFor(o), SIT.typeFor[fmt]) }, 'Download'))));
      } catch (e) {
        status.replaceChildren(msg('bad', `Page ${num}: ${SIT.err(e)}`));
        return;
      }
    }
    zipBtn.hidden = outs.length < 2;
    const total = outs.reduce((n, o) => n + o.bytes.length, 0);
    status.replaceChildren(msg('ok', `${outs.length} page${outs.length === 1 ? '' : 's'} converted to ${fmt === 'png' ? 'PNG' : 'JPG'} (${SIT.size(total)} in total).`));
  };

  const downloadAll = () => {
    const p = SIT.pack(outs.map((o) => ({ name: fileFor(o), bytes: o.bytes })));
    try { SIT.save(api.zip(p.blob, p.lens, p.names), `${base()}-pages.zip`, 'application/zip'); } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); }
  };

  const load = async (f, sample) => {
    status.replaceChildren(msg('note', 'Opening…'));
    await pdfjsReady;
    let pdf, task;
    try {
      task = self.pdfjsLib.getDocument({
        data: f.bytes.slice(), // pdf.js takes ownership of the buffer it is given
        isEvalSupported: false, useWasm: false, wasmUrl: self.__SIT_PDFJS_BASE, useWorkerFetch: false, useSystemFonts: true, enableXfa: false,
      });
      pdf = await task.promise;
    } catch (e) {
      const m = String(e && e.name) === 'PasswordException' ? 'This PDF is password-protected. Open it with its password and save a copy without protection first.' : 'This file could not be read as a PDF.';
      status.replaceChildren(msg('bad', m));
      return;
    }
    if (doc && doc.task) doc.task.destroy();
    doc = { name: f.name, bytes: f.bytes, pdf, task, pages: pdf.numPages, sample };
    head.replaceChildren(h('dl', { class: 'kv' },
      h('dt', {}, 'File'), h('dd', {}, f.name, sample ? h('span', { class: 'tag', style: 'background:var(--ok-bg);color:var(--ok)' }, 'sample') : null),
      h('dt', {}, 'Pages'), h('dd', {}, String(pdf.numPages)),
      h('dt', {}, 'Size'), h('dd', {}, SIT.size(f.bytes.length))));
    pagesIn.value = pdf.numPages > 20 ? '1-20' : '';
    render();
  };

  const syncQ = () => { qRow.hidden = format.value !== 'jpeg'; };
  format.addEventListener('change', () => { syncQ(); render(); });
  dpi.addEventListener('change', render);
  quality.addEventListener('input', () => { qOut.textContent = quality.value; });
  quality.addEventListener('change', render);

  app.append(
    h('div', { class: 'bar' }, SIT.fileButton('Open a PDF', 'application/pdf,.pdf', (f) => load(f, false), true), h('span', { class: 'sample' }, SIT.sampleHint('A 2-page sample is loaded to try.'))),
    head,
    h('div', { class: 'bar' }, format, dpi, qRow),
    h('div', { class: 'bar' }, h('label', { class: 'opt', for: 'pages' }, 'Pages'), pagesIn, go, zipBtn),
    status,
    grid,
    h('p', { class: 'sample' }, 'Pages: leave empty for all, or type 1-3, 5 or 8-last. Each page becomes one image. Pages are drawn by pdf.js inside this tab.'));
  syncQ();
  zipBtn.hidden = true;
  load({ name: 'sample.pdf', bytes: samplePdf() }, true);
});
