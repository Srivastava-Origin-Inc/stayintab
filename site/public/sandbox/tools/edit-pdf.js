SIT.mount((app, api) => {
  const { h, msg } = SIT;
  let doc = null; // {name, bytes, pdf, task, pages, sample}
  let pageNo = 1;
  let items = []; // {page, kind, x, y, w, h, text, size, color, bold} as fractions of the shown page
  // Pictures added (logos, stamps, photos): id -> {id, name, bytes, url, w, h}; image items refer to
  // them by img. lastImage is what the Image tool places when the page is clicked.
  const images = new Map();
  let imageSeq = 0, lastImage = null;
  let tool = 'text';
  let pageW = 612; // the shown page's width in points, for text sizes
  let undo = [];

  const TOOLS = [['text', 'Text', 'Click the page where the text should start, then type'], ['check', '✓ Tick', 'Click to place a tick'], ['cross', '✗ Cross', 'Click to place a cross'], ['box', 'White-out', 'Click to cover something with a white box; drag its corner to fit. It only hides it from view: the text underneath stays in the file and can be copied out. To remove private information, use Redact PDF'], ['outline', 'Box', 'Click to draw a rectangle around something'], ['sign', '✍ Signature', 'Make your signature below, then click the page where it goes; drag it to move, drag the corner to resize']];
  const toolBtns = TOOLS.map(([k, l, tip]) => h('button', { type: 'button', 'data-t': k, title: tip, onclick: () => { tool = k; syncTools(); } }, l));
  // Image: choosing a picture places it in the middle of the page; with the tool on, a click places
  // it again (a logo or stamp on several pages).
  const imageInput = h('input', { type: 'file', id: 'edimage', accept: 'image/*', hidden: true });
  const imageBtn = h('button', { type: 'button', 'data-t': 'image', title: 'Add a picture, such as a logo, a stamp or a photo', onclick: () => imageInput.click() }, '🖼 Image');
  toolBtns.push(imageBtn);
  imageInput.addEventListener('change', async () => {
    const file = imageInput.files && imageInput.files[0];
    imageInput.value = '';
    if (!file) return;
    try {
      const im = { id: ++imageSeq, ...(await SIT.pictureFromFile(file)) };
      images.set(im.id, im);
      lastImage = im.id;
      tool = 'image'; syncTools();
      if (doc) addAt(0.5, 0.5, 'image');
    } catch (e) { note.replaceChildren(msg('bad', SIT.err(e))); }
  });
  const hint = h('span', { class: 'sample' });
  const syncTools = () => {
    toolBtns.forEach((b) => b.classList.toggle('primary', b.dataset.t === tool));
    hint.textContent = tool === 'image' ? 'Click the page to place the picture again; drag to move, drag the corner to resize.' : TOOLS.find((t) => t[0] === tool)[2] + '.';
    signPanel.hidden = tool !== 'sign';
  };
  // The signature, made the same way as in Sign PDF (type, draw, or a photo of it on paper).
  // Placed signatures show the current one, so changing it updates them all.
  const maker = SIT.signatureMaker(api, { onChange: (sig) => {
    // Placed signatures take the new one's proportions (same width), so it is not stretched.
    if (sig) for (const m of items) if (m.kind === 'sign') {
      m.h = (m.w * m.aspect * sig.h) / sig.w;
      if (m.y + m.h > 1) { m.h = 1 - m.y; m.w = (m.h * sig.w) / (sig.h * m.aspect); }
    }
    if (doc) drawPage(true);
  } });
  const signPanel = h('div', { class: 'signpanel', hidden: true }, h('h4', {}, 'Your signature'), maker.el);
  const size = h('select', { id: 'size', 'aria-label': 'Text size' }, [8, 9, 10, 11, 12, 14, 16, 18, 24, 32].map((n) => h('option', { value: String(n), selected: n === 12 }, n + ' pt')));
  const color = h('input', { type: 'color', id: 'color', value: '#111111', 'aria-label': 'Colour' });
  const ts = SIT.textStyle((k, v) => { if (selected && selected.kind === 'text') { snapshot(); selected[k] = v; drawPage(); } });
  const dateBtn = h('button', { type: 'button', onclick: () => addAt(0.62, 0.82, 'text', new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'long', day: 'numeric' }).format(new Date())) }, 'Add today’s date');
  const undoBtn = h('button', { type: 'button', disabled: true, onclick: () => { const u = undo.pop(); if (u) { items = u; drawPage(); } } }, 'Undo');
  const snapshot = () => { undo.push(items.map((m) => ({ ...m }))); if (undo.length > 50) undo.shift(); undoBtn.disabled = false; };

  const stage = h('div', { class: 'stage signstage editstage' });
  const pageLabel = h('span', { class: 'mono' });
  const prev = h('button', { type: 'button', 'aria-label': 'Previous page', onclick: () => { if (pageNo > 1) { pageNo--; drawPage(); } } }, '←');
  const next = h('button', { type: 'button', 'aria-label': 'Next page', onclick: () => { if (doc && pageNo < doc.pages) { pageNo++; drawPage(); } } }, '→');
  const status = h('div');
  const note = h('div');
  const dl = h('button', { type: 'button', class: 'primary', onclick: () => save() }, 'Download edited PDF');

  // Size and colour changes apply to the selected item too.
  let selected = null;
  size.addEventListener('change', () => { if (selected && selected.kind === 'text') { snapshot(); selected.size = +size.value; drawPage(); } });
  color.addEventListener('input', () => { if (selected && selected.kind !== 'box') { selected.color = color.value; drawPage(true); } });

  const addAt = (fx, fy, kind, text) => {
    if (!doc) return;
    snapshot();
    const cw = stage.firstChild ? stage.firstChild.clientWidth : 600, ch = stage.firstChild ? stage.firstChild.clientHeight : 800;
    const m = { page: pageNo, kind, x: fx, y: fy, text: text || '', size: +size.value, color: kind === 'box' ? '#ffffff' : color.value, ...ts.get(), fresh: !text };
    if (kind === 'sign') {
      const sig = maker.sig;
      if (!sig) { note.replaceChildren(msg('bad', 'Make your signature first: type, draw or upload it below the tools.')); undo.pop(); return; }
      note.replaceChildren();
      m.aspect = cw / ch; // the page's shape, to keep the signature in proportion later
      m.w = 0.3; m.h = (m.w * m.aspect * sig.h) / sig.w; m.x -= m.w / 2; m.y -= m.h / 2;
    } else if (kind === 'image') {
      const im = images.get(lastImage);
      if (!im) { note.replaceChildren(msg('bad', 'Choose a picture first with 🖼 Image.')); undo.pop(); return; }
      note.replaceChildren();
      m.img = im.id; m.aspect = cw / ch;
      m.w = Math.min(0.4, (im.w / cw) * 0.5 || 0.4); m.h = (m.w * m.aspect * im.h) / im.w;
      if (m.h > 0.8) { m.h = 0.8; m.w = (m.h * im.w) / (im.h * m.aspect); }
      m.x -= m.w / 2; m.y -= m.h / 2;
    } else if (kind === 'text') { m.w = 0.3; m.h = 0.03; }
    else if (kind === 'box') { m.w = 0.25; m.h = 30 / ch; m.x -= 0.02; m.y -= 15 / ch; }
    else if (kind === 'outline') { m.w = 0.25; m.h = 40 / ch; m.x -= 0.02; m.y -= 0.02; }
    else { const s = 16 / cw; m.w = s; m.h = s * cw / ch; m.x -= m.w / 2; m.y -= m.h / 2; }
    m.x = Math.min(Math.max(0, m.x), 1 - m.w); m.y = Math.min(Math.max(0, m.y), 1 - m.h);
    items.push(m); selected = m;
    drawPage(true);
  };

  stage.addEventListener('pointerdown', (e) => {
    if (e.target !== stage.firstChild) return;
    // Keep the browser from moving focus to the page, which would leave the new text box.
    e.preventDefault();
    const r = e.target.getBoundingClientRect();
    addAt((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, tool);
  });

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
      pageW = r.viewport.width / r.viewport.scale;
    }
    stage.replaceChildren(canvas, ...items.filter((m) => m.page === pageNo).map(boxFor));
    const n = items.filter((m) => m.kind !== 'text' || m.text.trim()).length;
    dl.disabled = !n;
    dl.textContent = n ? `Download edited PDF (${n} change${n === 1 ? '' : 's'})` : 'Add something to download';
    const fresh = stage.querySelector('textarea[data-fresh]');
    if (fresh) { fresh.removeAttribute('data-fresh'); fresh.focus(); }
  };

  // Text boxes are typed into directly; everything else is a shape to move and resize.
  const boxFor = (m) => {
    const scale = () => (stage.firstChild ? stage.firstChild.clientWidth : 600) / pageW;
    const isText = m.kind === 'text';
    const box = h('div', { class: 'sigbox edbox' + (isText ? ' edtext' : '') + (selected === m ? ' sel' : ''), tabindex: isText ? null : '0', 'aria-label': isText ? null : `${m.kind}. Drag to move, drag the corner to resize, Delete to remove.` });
    const place = () => {
      box.style.left = m.x * 100 + '%'; box.style.top = m.y * 100 + '%';
      if (!isText) { box.style.width = m.w * 100 + '%'; box.style.height = m.h * 100 + '%'; }
    };
    if (isText) {
      const ta = h('textarea', { rows: '1', spellcheck: 'true', 'aria-label': 'Text to add', 'data-fresh': m.fresh ? '' : null, placeholder: 'Type here' });
      ta.value = m.text; m.fresh = false;
      const fit = () => {
        const px = m.size * scale();
        ta.style.cssText = `${ts.css(m, px)};color:${m.color}`;
        const lines = ta.value.split('\n');
        ta.rows = lines.length;
        const g = fit.c || (fit.c = document.createElement('canvas').getContext('2d'));
        g.font = ts.font(m, px);
        const wpx = Math.max(px * 4, ...lines.map((l) => g.measureText(l).width + px * 0.6));
        ta.style.width = wpx + 'px'; ta.style.height = lines.length * px * 1.2 + 'px';
        const cw = stage.firstChild.clientWidth, ch = stage.firstChild.clientHeight;
        m.w = Math.min(wpx / cw, 1); m.h = (lines.length * px * 1.2) / ch;
      };
      ta.addEventListener('focus', () => { selected = m; stage.querySelectorAll('.sel').forEach((x) => x.classList.remove('sel')); box.classList.add('sel'); size.value = String(m.size); color.value = m.color; ts.set(m); });
      ta.addEventListener('input', () => { m.text = ta.value; fit(); drawCount(); });
      ta.addEventListener('blur', () => { if (!m.text.trim()) { items.splice(items.indexOf(m), 1); box.remove(); drawCount(); } });
      box.append(h('i', { class: 'grip', 'aria-hidden': 'true', title: 'Drag to move' }), ta);
      requestAnimationFrame(fit);
    } else if (m.kind === 'sign') {
      box.append(h('img', { src: maker.sig ? maker.sig.url : '', alt: '' }), h('i', { 'data-h': 'se' }));
      box.addEventListener('focus', () => { selected = m; });
    } else if (m.kind === 'image') {
      const im = images.get(m.img);
      box.append(h('img', { src: im ? im.url : '', alt: '' }), h('i', { 'data-h': 'se' }));
      box.addEventListener('focus', () => { selected = m; });
    } else {
      box.append(shapeFor(m), h('i', { 'data-h': 'se' }));
      box.addEventListener('focus', () => { selected = m; });
    }
    box.append(h('button', { type: 'button', class: 'x', 'aria-label': 'Remove', onclick: (e) => { e.stopPropagation(); snapshot(); items.splice(items.indexOf(m), 1); drawPage(true); } }, '×'));
    place();
    let drag = null;
    box.addEventListener('pointerdown', (e) => {
      if (e.target.classList.contains('x') || e.target.tagName === 'TEXTAREA') return;
      e.preventDefault(); box.setPointerCapture(e.pointerId); snapshot();
      const r = stage.getBoundingClientRect();
      drag = { kind: e.target.dataset.h ? 'size' : 'move', x: e.clientX, y: e.clientY, m: { ...m }, rw: r.width, rh: r.height };
      selected = m;
    });
    box.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = (e.clientX - drag.x) / drag.rw, dy = (e.clientY - drag.y) / drag.rh;
      if (drag.kind === 'move') {
        m.x = Math.min(Math.max(0, drag.m.x + dx), 1 - Math.min(m.w, 1)); m.y = Math.min(Math.max(0, drag.m.y + dy), 1 - m.h);
      } else if (m.kind === 'check' || m.kind === 'cross' || m.kind === 'sign' || m.kind === 'image') {
        const aspect = drag.m.h / drag.m.w;
        m.w = Math.min(Math.max(0.01, drag.m.w + dx), 1 - m.x); m.h = m.w * aspect;
      } else {
        m.w = Math.min(Math.max(0.01, drag.m.w + dx), 1 - m.x); m.h = Math.min(Math.max(0.005, drag.m.h + dy), 1 - m.y);
      }
      place();
    });
    const end = () => { drag = null; };
    box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
    box.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'TEXTAREA') return;
      const d = { ArrowLeft: [-0.005, 0], ArrowRight: [0.005, 0], ArrowUp: [0, -0.005], ArrowDown: [0, 0.005] }[e.key];
      if (d) { e.preventDefault(); m.x = Math.min(Math.max(0, m.x + d[0]), 1 - m.w); m.y = Math.min(Math.max(0, m.y + d[1]), 1 - m.h); place(); }
      if (e.key === 'Delete' || e.key === 'Backspace') { snapshot(); items.splice(items.indexOf(m), 1); drawPage(true); }
    });
    return box;
  };
  const shapeFor = (m) => {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('class', 'edshape');
    const path = document.createElementNS(ns, 'path');
    if (m.kind === 'box') { path.setAttribute('d', 'M0 0H100V100H0Z'); path.setAttribute('fill', '#ffffff'); }
    else if (m.kind === 'outline') { path.setAttribute('d', 'M1 1H99V99H1Z'); path.setAttribute('fill', 'none'); path.setAttribute('stroke', m.color); path.setAttribute('stroke-width', '2'); path.setAttribute('vector-effect', 'non-scaling-stroke'); }
    else {
      path.setAttribute('d', m.kind === 'check' ? 'M12 55L40 85L88 15' : 'M15 15L85 85M85 15L15 85');
      path.setAttribute('fill', 'none'); path.setAttribute('stroke', m.color); path.setAttribute('stroke-width', '12'); path.setAttribute('stroke-linecap', 'round'); path.setAttribute('stroke-linejoin', 'round');
    }
    svg.append(path);
    return svg;
  };
  const drawCount = () => {
    const n = items.filter((m) => m.kind !== 'text' || m.text.trim()).length;
    dl.disabled = !n;
    dl.textContent = n ? `Download edited PDF (${n} change${n === 1 ? '' : 's'})` : 'Add something to download';
  };

  const save = async () => {
    const all = items.filter((m) => m.kind !== 'text' || m.text.trim());
    const list = all.filter((m) => m.kind !== 'sign' && m.kind !== 'image').map((m) => ({ page: m.page, kind: m.kind, x: m.x, y: m.y, w: m.w, h: m.h, text: m.text, size: m.size, color: m.color, bold: !!m.bold, italic: !!m.italic, underline: !!m.underline, font: m.font || 'helvetica', widths: m.kind === 'text' ? ts.widths(m) : [] }));
    const signs = all.filter((m) => m.kind === 'sign');
    const pictures = all.filter((m) => m.kind === 'image' && images.has(m.img));
    if (!all.length) return;
    if (signs.length && !maker.sig) { status.replaceChildren(msg('bad', 'Your signature is empty: make it again below the tools, or remove the placed signature.')); return; }
    try {
      const unsupported = list.length ? api.unsupported_chars(list.map((m) => m.text).join('')) : '';
      // Text and marks first, then signatures and pictures stamped on top in one pass (as Sign PDF
      // does it). Editing keeps every page's size and position, so the same geometry applies.
      let out = list.length ? api.edit(doc.bytes, JSON.stringify(list)) : doc.bytes;
      if (signs.length || pictures.length) {
        const pics = [];
        const indexOf = new Map();
        const pick = (key, bytes) => { if (!indexOf.has(key)) { indexOf.set(key, pics.length); pics.push({ name: `pic${pics.length}`, bytes }); } return indexOf.get(key); };
        const places = [];
        for (const m of [...signs, ...pictures]) {
          const page = await doc.pdf.getPage(m.page);
          const vp = page.getViewport({ scale: 1, rotation: page.rotate });
          const X = (fx) => fx * vp.width, Y = (fy) => fy * vp.height;
          const pt = (x, y) => vp.convertToPdfPoint(x, y);
          const image = m.kind === 'sign' ? pick('sign', maker.sig.png) : pick(`img${m.img}`, images.get(m.img).bytes);
          places.push({ page: m.page, image, bl: pt(X(m.x), Y(m.y + m.h)), br: pt(X(m.x + m.w), Y(m.y + m.h)), tl: pt(X(m.x), Y(m.y)) });
        }
        const p = SIT.pack(pics);
        out = api.stamp(out, p.blob, p.lens, JSON.stringify(places));
      }
      const name = SIT.fileName(doc.name.replace(/\.pdf$/i, ''), 'document') + '-edited.pdf';
      SIT.save(out, name, 'application/pdf');
      status.replaceChildren(msg('ok', `Saved ${name}: ${all.length} change${all.length === 1 ? '' : 's'} added${signs.length ? `, ${signs.length} of them signature${signs.length === 1 ? '' : 's'}` : ''}.`),
        unsupported ? msg('note', `These characters are not in the standard PDF font and were saved as “?”: ${unsupported}`) : null);
    } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); }
  };

  const load = async (f, sample) => {
    status.replaceChildren(msg('note', 'Opening…'));
    let opened;
    try { opened = await SIT.openPdf(f.bytes); } catch (e) { status.replaceChildren(msg('bad', e.message)); return; }
    if (doc && doc.task) doc.task.destroy();
    if (api.protection_of(f.bytes) === 'password') { status.replaceChildren(msg('bad', 'This PDF is password protected. Remove the password with Unlock PDF first.')); return; }
    doc = { name: f.name, bytes: f.bytes, ...opened, pages: opened.pdf.numPages, sample };
    items = []; undo = []; undoBtn.disabled = true; pageNo = 1; selected = null;
    status.replaceChildren();
    fileLabel.replaceChildren(f.name, sample ? h('span', { class: 'tag', style: 'background:var(--ok-bg);color:var(--ok)' }, 'sample') : null, h('span', { class: 'sample' }, ` · ${doc.pages} page${doc.pages === 1 ? '' : 's'}`));
    await drawPage();
  };
  const fileLabel = h('span', { class: 'fn', style: 'font-weight:600' });

  app.append(
    h('div', { class: 'bar' }, SIT.fileButton('Open a PDF', 'application/pdf,.pdf', (f) => load(f, false), true), fileLabel),
    h('div', { class: 'bar' }, toolBtns),
    h('div', { class: 'bar' }, ...ts.el, size, color, dateBtn, undoBtn),
    signPanel, imageInput,
    h('div', { class: 'bar' }, prev, pageLabel, next, hint),
    note,
    h('div', { class: 'stagewrap' }, stage),
    h('div', { class: 'bar' }, dl),
    status,
    h('p', { class: 'sample' }, 'Existing text cannot be changed in place: cover it with White-out and type the new text on top. Text uses Helvetica, which every PDF reader has. A signature is added as a picture (an electronic signature), not a certificate-based digital signature. The sample document is made up.'));
  syncTools();
  (async () => {
    await load({ name: 'sample-letter.pdf', bytes: api.sample_pdf('Letter', 2) }, true);
    // Open in a working state: a typed line and a tick on page 1.
    items.push({ page: 1, kind: 'text', x: 0.16, y: 0.36, w: 0.4, h: 0.03, text: 'Approved, with thanks.', size: 14, color: '#1a3d9e', bold: false });
    items.push({ page: 1, kind: 'check', x: 0.1, y: 0.362, w: 0.026, h: 0.026 * 612 / 792, text: '', size: 12, color: '#1a3d9e', bold: false });
    drawPage(true);
  })();
});
