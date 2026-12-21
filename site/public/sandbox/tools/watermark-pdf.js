SIT.mount((app, api) => {
  const { h, msg } = SIT;
  let doc = null; // {name, bytes, pages, sample}
  let out = null;
  const text = h('input', { type: 'text', id: 'wmtext', value: 'CONFIDENTIAL', 'aria-label': 'Watermark text', style: 'flex:1;min-width:200px;font-size:16px' });
  const PRESETS = ['CONFIDENTIAL', 'DRAFT', 'COPY', 'SAMPLE', 'DO NOT COPY', 'PAID'];
  const presets = PRESETS.map((t) => h('button', { type: 'button', onclick: () => { text.value = t; run(); } }, t));
  const layout = h('select', { id: 'layout', 'aria-label': 'Layout' }, [['center', 'Once, across the page'], ['tiled', 'Repeated, tiled']].map(([v, l]) => h('option', { value: v }, l)));
  const angle = h('input', { type: 'range', id: 'angle', min: '-90', max: '90', value: '45', 'aria-label': 'Angle' });
  const angleOut = h('span', { class: 'mono' }, '45°');
  const opacity = h('input', { type: 'range', id: 'opacity', min: '5', max: '100', value: '18', 'aria-label': 'Opacity' });
  const opOut = h('span', { class: 'mono' }, '18%');
  const size = h('select', { id: 'size', 'aria-label': 'Text size' }, [[0, 'Size: automatic'], [24, '24 pt'], [36, '36 pt'], [48, '48 pt'], [72, '72 pt'], [96, '96 pt']].map(([v, l]) => h('option', { value: String(v) }, l)));
  const color = h('input', { type: 'color', id: 'color', value: '#c62828', 'aria-label': 'Colour' });
  const bold = h('input', { type: 'checkbox', id: 'bold', checked: true });
  const behind = h('input', { type: 'checkbox', id: 'behind' });
  const pages = h('input', { type: 'text', id: 'pages', placeholder: 'All pages', spellcheck: 'false', 'aria-label': 'Pages to watermark', style: 'width:140px;font-family:var(--mono)' });
  const head = h('div');
  const status = h('div');
  const preview = h('div', { class: 'thumbs' });
  const dl = h('button', { type: 'button', class: 'primary', disabled: true, onclick: () => { if (out) SIT.save(out, outName(), 'application/pdf'); } }, 'Download watermarked PDF');
  const outName = () => SIT.fileName(doc.name.replace(/\.pdf$/i, ''), 'document') + '-watermarked.pdf';

  let timer, runId = 0;
  // Until the new settings are applied, Download would save the previous result.
  const run = () => { clearTimeout(timer); dl.disabled = true; timer = setTimeout(go, 200); };
  const go = async () => {
    if (!doc) return;
    const mine = ++runId;
    angleOut.textContent = `${angle.value}°`; opOut.textContent = `${opacity.value}%`;
    try {
      const o = { text: text.value, size: +size.value, angle: +angle.value, opacity: +opacity.value / 100, color: color.value, bold: bold.checked, layout: layout.value, behind: behind.checked, pages: pages.value.trim() };
      out = api.watermark(doc.bytes, JSON.stringify(o));
      dl.disabled = false;
      const bad = api.unsupported_chars(text.value);
      status.replaceChildren(bad ? msg('note', `These characters cannot be shown by the standard PDF fonts and appear as “?”: ${bad}. Latin letters, accents, € and common symbols work.`)
        : msg('ok', 'Watermark added. Page text stays selectable underneath.'));
      const { pdf, task } = await SIT.openPdf(out);
      const { canvas } = await SIT.renderPage(pdf, 1, 300);
      task.destroy();
      if (mine === runId) preview.replaceChildren(h('figure', {}, canvas, h('figcaption', {}, h('span', {}, 'Page 1 preview'))));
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

  [text, angle, opacity, pages].forEach((el) => el.addEventListener('input', run));
  [layout, size, color, bold, behind].forEach((el) => el.addEventListener('input', run));
  app.append(
    h('div', { class: 'bar' }, SIT.fileButton('Open a PDF', 'application/pdf,.pdf', (f) => load(f, false), true), h('span', { class: 'sample' }, SIT.sampleHint('A 2-page sample is loaded to try.'))),
    head,
    h('div', { class: 'bar' }, h('label', { class: 'opt', for: 'wmtext' }, 'Text'), text),
    h('div', { class: 'bar' }, presets),
    h('div', { class: 'bar' }, layout, size, h('label', { class: 'opt' }, color, 'Colour'), h('label', { class: 'opt' }, bold, 'Bold')),
    h('div', { class: 'bar' }, h('label', { class: 'opt', for: 'angle' }, 'Angle'), angle, angleOut, h('label', { class: 'opt', for: 'opacity' }, 'Opacity'), opacity, opOut),
    h('div', { class: 'bar' }, h('label', { class: 'opt' }, behind, 'Put it behind the page content'), h('label', { class: 'opt', for: 'pages' }, 'Pages'), pages),
    status,
    preview,
    h('div', { class: 'bar' }, dl),
    h('p', { class: 'sample' }, 'A watermark marks a document; it does not stop someone determined from editing it out. For real protection, combine it with Protect PDF.'));
  load({ name: 'sample-draft.pdf', bytes: api.sample_pdf('Draft', 2) }, true);
});
