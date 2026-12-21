SIT.mount((app, api) => {
  const { h, msg } = SIT;
  let doc = null; // {name, bytes, pages, sample, text: [pages for the engine] | null}
  let out = null;
  const head = h('div');
  const status = h('div');
  const note = h('div');
  const prevBox = h('div', { class: 'docprev', 'aria-label': 'Preview of the Word document’s text' });
  const breaks = h('input', { type: 'checkbox', id: 'breaks', checked: true });
  const dropHf = h('input', { type: 'checkbox', id: 'drophf', checked: true });
  const pics = h('input', { type: 'checkbox', id: 'pics', checked: true });
  const outName = () => SIT.fileName(doc.name.replace(/\.pdf$/i, ''), 'document') + '.docx';
  const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  const dl = h('button', { type: 'button', class: 'primary', disabled: true, onclick: () => { if (out) SIT.save(out, outName(), DOCX); } }, 'Download Word file (.docx)');
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

  // The text of each page as pdf.js lays it out: position, size and style of every piece.
  const readText = async (bytes) => {
    const { pdf, task } = await SIT.openPdf(bytes);
    const Util = self.pdfjsLib.Util;
    const pages = [];
    try {
      for (let p = 1; p <= pdf.numPages; p++) {
        if (pdf.numPages > 4) { status.replaceChildren(msg('note', `Reading page ${p} of ${pdf.numPages}…`)); await SIT.tick(); }
        const page = await pdf.getPage(p);
        const vp = page.getViewport({ scale: 1, rotation: page.rotate });
        const tc = await page.getTextContent();
        // Loading the page's drawing instructions loads its fonts, which say bold and italic.
        await page.getOperatorList();
        // Firefox resolves the fonts only when the page is drawn: draw it once, tiny, if any are
        // missing (otherwise nothing reads as bold there, and bold headings become paragraphs).
        if (tc.items.some((it) => it.fontName && !page.commonObjs.has(it.fontName))) {
          const c = document.createElement('canvas'); c.width = 8; c.height = 8;
          await page.render({ canvasContext: c.getContext('2d'), viewport: page.getViewport({ scale: 0.02 }) }).promise.catch(() => {});
        }
        const style = new Map();
        const fontOf = (name) => {
          if (!style.has(name)) {
            let f = null;
            try { if (page.commonObjs.has(name)) f = page.commonObjs.get(name); } catch { f = null; }
            const family = (tc.styles[name] && tc.styles[name].fontFamily) || '';
            const id = ((f && (f.name || f.loadedName)) || '') + ' ' + family;
            style.set(name, { bold: !!(f && (f.bold || f.black)) || /bold|black|heavy|semibold|demi/i.test(id), italic: !!(f && f.italic) || /italic|oblique/i.test(id) });
          }
          return style.get(name);
        };
        const items = [];
        for (const it of tc.items) {
          if (!it.str || !it.str.trim()) continue;
          const m = Util.transform(vp.transform, it.transform);
          const size = Math.hypot(m[2], m[3]);
          // Text running up or down the page (margins, stamps) is left out of the flow.
          if (Math.abs(m[1]) > Math.abs(m[0]) * 0.2 || size < 1) continue;
          const st = fontOf(it.fontName);
          items.push({ s: it.str, x: m[4], y: m[5], w: it.width * Math.hypot(vp.transform[0], vp.transform[1]), size, bold: st.bold, italic: st.italic });
        }
        pages.push({ w: vp.width, h: vp.height, items });
        page.cleanup();
      }
    } finally { task.destroy(); }
    return pages;
  };

  const run = async () => {
    if (!doc) return;
    dl.disabled = true; out = null; note.replaceChildren();
    try {
      if (!doc.text) doc.text = await readText(doc.bytes);
      let blob = new Uint8Array(0), lens = new Uint32Array(0), meta = [];
      if (pics.checked) {
        status.replaceChildren(msg('note', 'Taking out the pictures…')); await SIT.tick();
        const all = api.extract_images(doc.bytes, 64);
        const rep = SIT.parse(api.extract_report());
        const parts = [];
        let at = 0;
        for (const f of rep.files) {
          const bytes = all.subarray(at, at + f.size); at += f.size;
          // Word shows JPEG and PNG; JPEG 2000 pictures are left out.
          if (f.name.endsWith('.jp2')) continue;
          parts.push({ name: f.name, bytes });
          meta.push({ page: f.page, w: f.w, h: f.h, png: f.name.endsWith('.png') });
        }
        const pk = SIT.pack(parts);
        blob = pk.blob; lens = pk.lens;
      }
      status.replaceChildren(msg('note', 'Writing the Word file…')); await SIT.tick();
      const title = doc.name.replace(/\.pdf$/i, '');
      out = api.to_docx(JSON.stringify(doc.text), blob, lens, JSON.stringify(meta), JSON.stringify({ page_breaks: breaks.checked, drop_headers: dropHf.checked, title }));
      const r = SIT.parse(api.docx_report());
      dl.disabled = false;
      const parts = [r.headings && plural(r.headings, 'heading'), r.paragraphs && plural(r.paragraphs, 'paragraph'), r.list_items && plural(r.list_items, 'list item'), r.pictures && plural(r.pictures, 'picture')].filter(Boolean);
      status.replaceChildren(msg('ok', `Converted ${plural(r.pages, 'page')} to Word: ${parts.join(', ') || 'no text'}. Made in this tab; the PDF was not uploaded.`));
      const notes = [];
      if (r.words < 5 * r.pages) notes.push(msg('note', 'There is little or no text in this PDF: it is probably scanned pages, which are pictures. Use Image to text (OCR) to read the words; the Word file holds the page pictures.'));
      if (r.column_pages) notes.push(msg('note', `${plural(r.column_pages, 'page')} with two columns ${r.column_pages === 1 ? 'was' : 'were'} read column by column. Check the order where text runs around pictures.`));
      if (r.dropped_lines) notes.push(msg('note', `${plural(r.dropped_lines, 'line')} of page numbers or repeated headers and footers ${r.dropped_lines === 1 ? 'was' : 'were'} left out.`));
      note.replaceChildren(...notes);
      // Consecutive list items go in one list, so each numbered list starts at 1 as in the Word file.
      const blocks = []; let list = null;
      for (const b of r.preview) {
        if (b.k === 'li' || b.k === 'ol') {
          const want = b.k === 'ol' ? 'ol' : 'ul';
          if (!list || list.tagName.toLowerCase() !== want) { list = h(want, {}); blocks.push(list); }
          const li = h('li', { class: want }); li.textContent = b.t.replace(/\t/g, '    '); list.append(li);
          continue;
        }
        list = null;
        const el = h({ h1: 'h3', h2: 'h4', h3: 'h5', p: 'p' }[b.k] || 'p', {});
        el.textContent = b.t.replace(/\t/g, '    ');
        blocks.push(el);
      }
      prevBox.replaceChildren(...blocks);
    } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); prevBox.replaceChildren(); }
  };

  const load = (f, sample) => {
    let info;
    try { info = SIT.parse(api.info(f.bytes)); } catch (e) { info = { ok: false, error: SIT.err(e) }; }
    if (!info.ok) { doc = null; out = null; dl.disabled = true; head.replaceChildren(); prevBox.replaceChildren(); note.replaceChildren(); status.replaceChildren(msg('bad', info.error)); return; }
    doc = { name: f.name, bytes: f.bytes, pages: info.pages, sample, text: null };
    head.replaceChildren(SIT.fileCard(h('dl', { class: 'kv' },
      h('dt', {}, 'File'), h('dd', {}, f.name, sample ? h('span', { class: 'tag', style: 'background:var(--ok-bg);color:var(--ok)' }, 'sample') : null),
      h('dt', {}, 'Pages'), h('dd', {}, String(info.pages))), f.bytes));
    run();
  };
  [breaks, dropHf, pics].forEach((el) => el.addEventListener('change', run));

  app.append(
    h('div', { class: 'bar' }, SIT.fileButton('Open a PDF', 'application/pdf,.pdf', (f) => load(f, false), true), h('span', { class: 'sample' }, SIT.sampleHint('A 2-page sample newsletter is loaded to try.'))),
    head,
    h('div', { class: 'bar' }, h('label', { class: 'opt' }, breaks, 'Start each PDF page on a new page'), h('label', { class: 'opt' }, dropHf, 'Leave out page numbers, headers and footers'), h('label', { class: 'opt' }, pics, 'Include pictures')),
    status,
    note,
    h('div', { class: 'bar' }, dl),
    h('h4', {}, 'Text in the Word file'),
    prevBox,
    h('p', { class: 'sample' }, 'You get editable text with basic layout: headings, paragraphs, bold and italic, lists and pictures. Complex layouts, tables and columns may need tidying in Word. Opens in Word, Google Docs, Pages and LibreOffice.'));
  load({ name: 'sample-newsletter.pdf', bytes: api.sample_article_pdf() }, true);
});
