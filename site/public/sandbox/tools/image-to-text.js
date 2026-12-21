SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const LANGS = [['eng', 'English'], ['fra', 'French'], ['spa', 'Spanish'], ['deu', 'German'], ['hin', 'Hindi']];
  const lang = h('select', { id: 'lang', 'aria-label': 'Language of the text' }, LANGS.map(([v, l]) => h('option', { value: v }, l)));
  const lang2 = h('select', { id: 'lang2', 'aria-label': 'Second language' }, [h('option', { value: '' }, 'No second language'), ...LANGS.map(([v, l]) => h('option', { value: v }, '+ ' + l))]);
  const view = h('canvas', { class: 'bgview', 'aria-label': 'The picture being read' });
  const out = h('textarea', { id: 'out', rows: '12', spellcheck: 'false', 'aria-label': 'Text found in the picture', style: 'width:100%;font-size:15px' });
  const status = h('div');
  const stats = h('span', { class: 'sample' });
  const label = h('span', { class: 'fn', style: 'font-weight:600' });
  const pagesRow = h('div', { class: 'bar', hidden: true });
  const pageSel = h('input', { type: 'text', id: 'pages', value: '1-3', spellcheck: 'false', 'aria-label': 'Pages to read', style: 'width:110px;font-family:var(--mono)' });
  pagesRow.append(h('label', { class: 'opt', for: 'pages' }, 'PDF pages to read'), pageSel, h('button', { type: 'button', onclick: () => current && run(current) }, 'Read these pages'));
  let current = null, name = 'text';

  // ---------- The engine (shared, in ocr.js), loaded the first time it is needed ----------
  const engine = async (langs) => {
    if (!SIT.ocr) await SIT.addScript(`/sandbox/ocr.js?v=${app.dataset.v || ''}`);
    return SIT.ocr.engine(langs, (m) => status.replaceChildren(m));
  };
  // ---------- Reading ----------
  // Tesseract reads best with text about 30 px tall; small screenshots are enlarged first.
  const prepare = (bitmap, w, hgt) => {
    const k = Math.max(w, hgt) < 1400 ? Math.min(2.5, 2000 / Math.max(w, hgt)) : Math.min(1, 4000 / Math.max(w, hgt));
    const c = h('canvas', { width: String(Math.round(w * k)), height: String(Math.round(hgt * k)) });
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.imageSmoothingQuality = 'high'; g.drawImage(bitmap, 0, 0, c.width, c.height);
    return c;
  };
  let progressBase = '';
  const progress = (p) => { if (progressBase) status.replaceChildren(msg('note', `${progressBase} ${Math.min(100, Math.round(p))}%`)); };
  const recognise = async (eng, canvas, langs, label) => {
    progressBase = label; progress(0); await SIT.tick();
    try { return await SIT.ocr.read(eng, canvas, langs, { progress }); } finally { progressBase = ''; }
  };

  const run = async (f) => {
    current = f;
    const langs = [lang.value, lang2.value].filter((x, i, a) => x && a.indexOf(x) === i);
    out.value = ''; stats.textContent = '';
    try {
      let pages = [];
      if (/pdf$/i.test(f.type || '') || /\.pdf$/i.test(f.name)) {
        status.replaceChildren(msg('note', 'Opening the PDF…'));
        const { pdf } = await SIT.openPdf(f.bytes);
        pagesRow.hidden = false;
        const list = SIT.parse(api_pdf_ranges(pageSel.value, pdf.numPages));
        for (const n of list.slice(0, 20)) pages.push(async () => (await SIT.renderPage(pdf, n, 2400)).canvas);
        if (!pages.length) throw new Error('Type which pages to read, such as 1-3.');
        label.replaceChildren(f.name, h('span', { class: 'sample' }, ` · ${pdf.numPages} page${pdf.numPages === 1 ? '' : 's'}`));
      } else {
        pagesRow.hidden = true;
        const img = await SIT.decodeImage(f.bytes, f.type || '');
        label.replaceChildren(f.name, f.sample ? h('span', { class: 'tag', style: 'background:var(--ok-bg);color:var(--ok)' }, 'sample') : null, h('span', { class: 'sample' }, ` ${img.w} × ${img.h}`));
        pages.push(async () => prepare(img.bitmap, img.w, img.h));
      }
      const M = await engine(langs);
      const texts = []; let confSum = 0;
      for (let i = 0; i < pages.length; i++) {
        const c = await pages[i]();
        view.width = c.width; view.height = c.height; view.getContext('2d').drawImage(c, 0, 0);
        const r = await recognise(M, c, langs, pages.length > 1 ? `Reading page ${i + 1} of ${pages.length}…` : 'Reading the text…');
        texts.push(pages.length > 1 ? `--- Page ${i + 1} ---\n${r.text.trim()}` : r.text.trim());
        confSum += r.conf;
      }
      out.value = texts.join('\n\n');
      const words = (out.value.match(/[\p{L}\p{N}]+/gu) || []).length;
      const conf = Math.round(confSum / pages.length);
      if (!words) { status.replaceChildren(msg('bad', 'No text found. Try a sharper, straighter picture with more light, or choose the right language.')); return; }
      status.replaceChildren(msg(conf >= 70 ? 'ok' : 'note', `Read ${words} word${words === 1 ? '' : 's'} in this tab${conf < 70 ? `, with low confidence (${conf}%): check the text carefully` : ''}.`));
      stats.textContent = `${out.value.length} characters · confidence ${conf}%`;
      name = SIT.fileName(f.name.replace(/\.[^.]+$/, ''), 'text');
    } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); }
  };
  // Page ranges such as "1-3, 7-last", using the same rules as the PDF tools.
  const api_pdf_ranges = (spec, n) => {
    const pages = [];
    for (const part of String(spec || '1-last').split(',')) {
      const m = part.trim().toLowerCase().match(/^(\d+|last)(?:\s*-\s*(\d+|last))?$/);
      if (!m) continue;
      const a = m[1] === 'last' ? n : +m[1], b = m[2] ? (m[2] === 'last' ? n : +m[2]) : a;
      for (let p = Math.max(1, a); p <= Math.min(n, b); p++) if (!pages.includes(p)) pages.push(p);
    }
    return JSON.stringify(pages);
  };

  const use = (files) => files[0] && run(files[0]);
  addEventListener('paste', async (e) => {
    const file = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith('image/'));
    if (!file) return;
    e.preventDefault();
    run({ name: 'pasted image', type: file.type, bytes: new Uint8Array(await file.arrayBuffer()) });
  });
  [lang, lang2].forEach((s) => s.addEventListener('change', () => current && run(current)));

  // A made-up printed notice, drawn here, so the tool opens in a working state.
  const sample = async () => {
    const c = h('canvas', { width: '1100', height: '760' });
    const g = c.getContext('2d');
    g.fillStyle = '#d9d4c7'; g.fillRect(0, 0, 1100, 760);
    g.save(); g.translate(550, 380); g.rotate(-0.012); g.fillStyle = '#fdfcf8'; g.fillRect(-470, -340, 940, 680);
    g.fillStyle = '#1d1d1d'; g.textBaseline = 'top';
    g.font = 'bold 40px Georgia, "Times New Roman", serif'; g.fillText('Notice to Residents', -420, -300);
    g.font = '27px Georgia, "Times New Roman", serif';
    ['The water supply to Building B will be shut off on', 'Tuesday, 14 April, from 9:00 a.m. to 1:00 p.m.,', 'while the main valve is replaced. Please store', 'enough water for cooking and drinking before then.', '', 'If you have questions, call the building office', 'at 555-0142 or email office@example.com.', '', 'Thank you for your patience.', 'Sample notice, made up for StayInTab.'].forEach((t, i) => g.fillText(t, -420, -220 + i * 46));
    g.restore();
    const bytes = await SIT.canvasBytes(c, 'image/png');
    run({ name: 'sample-notice.png', type: 'image/png', bytes, sample: true });
  };

  app.append(
    h('div', { class: 'bar' }, SIT.filesButton('Open a picture or scanned PDF', 'image/*,application/pdf,.pdf', use), h('span', { class: 'sample' }, 'or drop it here, or paste a screenshot'), label),
    h('div', { class: 'bar' }, lang, lang2),
    pagesRow,
    status,
    h('div', { class: 'bar' }, h('button', { type: 'button', class: 'primary', onclick: (e) => SIT.copy(out.value, e.target) }, 'Copy text'), h('button', { type: 'button', onclick: () => out.value && SIT.save(new TextEncoder().encode(out.value), name + '.txt', 'text/plain') }, 'Download .txt'), stats),
    out,
    h('details', {}, h('summary', {}, 'Show the picture'), view),
    h('p', { class: 'sample' }, 'The text reader (Tesseract) and the language you choose load from this site the first time, then stay cached. Handwriting is not supported well.'));
  sample();
});
