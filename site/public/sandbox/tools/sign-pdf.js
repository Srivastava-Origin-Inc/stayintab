SIT.mount((app, api) => {
  const { h, msg } = SIT;
  let doc = null; // {name, bytes, pdf, task, pages, sample}
  let pageNo = 1;
  let dateImg = null; // same shape, for the date line
  let marks = []; // {page, kind: 'sig'|'date', x, y, w, h} as fractions of the shown page

  // ---------- Making the signature (shared with Edit PDF: SIT.signatureMaker in shell.js) ----------
  const maker = SIT.signatureMaker(api, { name: 'Alex Sample', onChange: () => drawPage() });
  const makeDate = async () => {
    const t = new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'long', day: 'numeric' }).format(new Date());
    const c = h('canvas', { width: '600', height: '80' });
    const g = c.getContext('2d'); g.fillStyle = '#111111'; g.font = '36px Georgia, "Times New Roman", serif'; g.textBaseline = 'middle'; g.fillText(t, 8, 40);
    dateImg = await SIT.pngPic(SIT.trimInk(c));
  };

  // ---------- Placing it ----------
  const stage = h('div', { class: 'stage signstage' });
  const pageLabel = h('span', { class: 'mono' });
  const prev = h('button', { type: 'button', 'aria-label': 'Previous page', onclick: () => { if (pageNo > 1) { pageNo--; drawPage(); } } }, '←');
  const next = h('button', { type: 'button', 'aria-label': 'Next page', onclick: () => { if (doc && pageNo < doc.pages) { pageNo++; drawPage(); } } }, '→');
  const withDate = h('input', { type: 'checkbox', id: 'withdate' });
  const place = h('button', { type: 'button', class: 'primary', onclick: () => addMark() }, 'Place signature on this page');
  const note = h('div');
  const status = h('div');
  const dl = h('button', { type: 'button', class: 'primary', onclick: () => save() }, 'Download signed PDF');

  const addMark = () => {
    const sig = maker.sig;
    if (!sig) { note.replaceChildren(msg('bad', 'Make your signature first: type, draw or upload it above.')); return; }
    const pw = stage.firstChild ? stage.firstChild.width : 600, ph = stage.firstChild ? stage.firstChild.height : 800;
    const w = 0.32, hh = (w * pw * sig.h / sig.w) / ph;
    marks.push({ page: pageNo, kind: 'sig', x: 0.6, y: Math.min(0.8, 0.86 - hh), w, h: hh });
    if (withDate.checked && dateImg) { const dw = 0.22; marks.push({ page: pageNo, kind: 'date', x: 0.6, y: Math.min(0.9, 0.87), w: dw, h: (dw * pw * dateImg.h / dateImg.w) / ph }); }
    note.replaceChildren(msg('note', 'Drag it where it belongs; drag the corner to resize. Add it to other pages the same way.'));
    drawPage();
  };

  let pageRun = 0;
  const drawPage = async () => {
    if (!doc) return;
    const mine = ++pageRun;
    pageLabel.textContent = `Page ${pageNo} of ${doc.pages}`;
    prev.disabled = pageNo <= 1; next.disabled = pageNo >= doc.pages;
    let r;
    try { r = await SIT.renderPage(doc.pdf, pageNo, Math.min(760, Math.max(320, app.clientWidth - 64))); } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); return; }
    if (mine !== pageRun) return;
    stage.replaceChildren(r.canvas, ...marks.filter((m) => m.page === pageNo).map(boxFor));
    const n = marks.length;
    dl.disabled = !n;
    dl.textContent = n ? `Download signed PDF (${n} mark${n === 1 ? '' : 's'})` : 'Place a signature to download';
  };

  const boxFor = (m) => {
    const pic = m.kind === 'date' ? dateImg : maker.sig;
    const box = h('div', { class: 'sigbox', tabindex: '0', 'aria-label': m.kind === 'date' ? 'Date. Drag to move.' : 'Signature. Drag to move, drag the corner to resize, Delete to remove.' },
      h('img', { src: pic ? pic.url : '', alt: '' }),
      h('i', { 'data-h': 'se' }),
      h('button', { type: 'button', class: 'x', 'aria-label': 'Remove', onclick: (e) => { e.stopPropagation(); marks.splice(marks.indexOf(m), 1); drawPage(); } }, '×'));
    const place = () => { box.style.cssText = `left:${m.x * 100}%;top:${m.y * 100}%;width:${m.w * 100}%;height:${m.h * 100}%`; };
    place();
    let drag = null;
    box.addEventListener('pointerdown', (e) => {
      if (e.target.classList.contains('x')) return;
      e.preventDefault(); box.setPointerCapture(e.pointerId);
      const r = stage.getBoundingClientRect();
      drag = { kind: e.target.dataset.h ? 'size' : 'move', x: e.clientX, y: e.clientY, m: { ...m }, rw: r.width, rh: r.height };
    });
    box.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = (e.clientX - drag.x) / drag.rw, dy = (e.clientY - drag.y) / drag.rh;
      if (drag.kind === 'move') {
        m.x = Math.min(Math.max(0, drag.m.x + dx), 1 - m.w);
        m.y = Math.min(Math.max(0, drag.m.y + dy), 1 - m.h);
      } else {
        const aspect = drag.m.h / drag.m.w;
        m.w = Math.min(Math.max(0.04, drag.m.w + dx), 1 - m.x);
        m.h = m.w * aspect;
        if (m.y + m.h > 1) { m.h = 1 - m.y; m.w = m.h / aspect; }
      }
      place();
    });
    const end = () => { drag = null; };
    box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
    box.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: [-0.005, 0], ArrowRight: [0.005, 0], ArrowUp: [0, -0.005], ArrowDown: [0, 0.005] }[e.key];
      if (d) { e.preventDefault(); m.x = Math.min(Math.max(0, m.x + d[0]), 1 - m.w); m.y = Math.min(Math.max(0, m.y + d[1]), 1 - m.h); place(); }
      if (e.key === 'Delete' || e.key === 'Backspace') { marks.splice(marks.indexOf(m), 1); drawPage(); }
    });
    return box;
  };

  const save = async () => {
    if (!marks.length) return;
    // The maker shows no signature when its Draw or Upload tab is empty: never stamp the wrong picture.
    if (marks.some((m) => m.kind === 'sig') && !maker.sig) { status.replaceChildren(msg('bad', 'Your signature is empty: make it again in step 1 (type, draw or upload), or remove the placed signature.')); return; }
    try {
      const pics = [maker.sig, dateImg].filter(Boolean);
      const index = { sig: 0, date: pics.indexOf(dateImg) };
      const places = [];
      for (const m of marks) {
        const page = await doc.pdf.getPage(m.page);
        const vp = page.getViewport({ scale: 1, rotation: page.rotate });
        const X = (fx) => fx * vp.width, Y = (fy) => fy * vp.height;
        const pt = (x, y) => vp.convertToPdfPoint(x, y);
        places.push({ page: m.page, image: index[m.kind], bl: pt(X(m.x), Y(m.y + m.h)), br: pt(X(m.x + m.w), Y(m.y + m.h)), tl: pt(X(m.x), Y(m.y)) });
      }
      const p = SIT.pack(pics.map((x, i) => ({ name: `sig${i}.png`, bytes: x.png })));
      const out = api.stamp(doc.bytes, p.blob, p.lens, JSON.stringify(places));
      const name = SIT.fileName(doc.name.replace(/\.pdf$/i, ''), 'document') + '-signed.pdf';
      SIT.save(out, name, 'application/pdf');
      status.replaceChildren(msg('ok', `Saved ${name}.`));
    } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); }
  };

  const load = async (f, sample) => {
    status.replaceChildren(msg('note', 'Opening…'));
    let opened;
    try { opened = await SIT.openPdf(f.bytes); } catch (e) { status.replaceChildren(msg('bad', e.message)); return; }
    if (doc && doc.task) doc.task.destroy();
    doc = { name: f.name, bytes: f.bytes, ...opened, pages: opened.pdf.numPages, sample };
    marks = []; pageNo = 1;
    status.replaceChildren();
    fileLabel.replaceChildren(f.name, sample ? h('span', { class: 'tag', style: 'background:var(--ok-bg);color:var(--ok)' }, 'sample') : '', h('span', { class: 'sample' }, ` · ${doc.pages} page${doc.pages === 1 ? '' : 's'}`));
    await drawPage();
  };
  const fileLabel = h('span', { class: 'fn', style: 'font-weight:600' });

  app.append(
    h('div', { class: 'bar' }, SIT.fileButton('Open a PDF', 'application/pdf,.pdf', (f) => load(f, false), true), fileLabel),
    h('h4', {}, '1. Your signature'),
    maker.el,
    h('h4', {}, '2. Place it'),
    h('div', { class: 'bar' }, prev, pageLabel, next, place, h('label', { class: 'opt' }, withDate, 'Add today’s date under it')),
    note,
    h('div', { class: 'stagewrap' }, stage),
    h('h4', {}, '3. Save'),
    h('div', { class: 'bar' }, dl),
    status,
    h('p', { class: 'sample' }, 'This adds a picture of your signature to the page (an electronic signature), as when you sign a printout and scan it. It is not a certificate-based digital signature. The sample agreement and name are made up.'));
  withDate.addEventListener('change', () => { if (withDate.checked && !dateImg) makeDate(); });
  (async () => {
    await makeDate();
    await load({ name: 'sample-agreement.pdf', bytes: api.sample_pdf('Agreement', 2) }, true);
    // Open in a working state: the sample signed on page 1, once its signature picture is made
    // (a fixed short wait was not always enough on a slow device).
    await maker.typeNow();
    if (maker.sig && !marks.length) addMark();
  })();
});
