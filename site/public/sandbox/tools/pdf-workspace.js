SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset;

  // ============ The document: a plan, applied only when downloading ============
  // files: everything opened, kept for the session (pages refer to them by id).
  // state: what the result will be. Every change makes a new state; undo and redo move through them.
  const files = new Map(); // id -> {id, name, bytes, pages, pdfP}
  // Pictures added to pages: id -> {id, name, bytes (PNG or JPEG), url, w, h}. Kept for the session,
  // like files; marks refer to them by id, so undo can bring a removed picture back.
  const images = new Map();
  let lastImage = null; // the picture the Image tool places when the page is clicked
  let nextId = 1;
  const uid = () => nextId++;
  let state = { pages: [], marks: [], bookmarks: [], finish: { title: '', author: '', subject: '', header: '', headerPos: 'top-center', footer: '', footerPos: 'bottom-center', bates: false, batesPrefix: 'DOC', batesStart: 1, batesDigits: 6, ocr: false, ocrLang: 'eng', numbers: false, numberFormat: 'Page {n} of {total}', numberPos: 'bottom-center', watermark: false, watermarkText: 'CONFIDENTIAL', target: 0, password: false, name: '' } };
  // pages: [{id, f (file id), p (page in that file), r (extra quarter turns, degrees)}]
  // marks: [{id, page (page id), kind, x, y, w, h, text, size, color, bold, aspect}] as fractions of
  //   the page as shown (turned). kind: text, check, cross, box (white-out), outline, ellipse, sign,
  //   image (img: the picture's id), redact; drawn through points: line, arrow, ink (points:
  //   [[x, y], …]); text markup with one area per line: highlight, underline, strike (rects:
  //   [[x0, y0, x1, y1], …]); note (text); link (target: a web address or a page number).
  //   x, y, w, h are always the mark's bounds. field: a new form field (ftype: text, multiline, date,
  //   checkbox, dropdown; name; options, comma-separated; required).
  // bookmarks: [{id, page (page id), title, level (0 or 1)}]
  const past = [], future = [];
  const clone = (s) => JSON.parse(JSON.stringify(s));
  const commit = (fn) => {
    past.push(clone(state));
    if (past.length > 100) past.shift();
    future.length = 0;
    fn(state);
    draw();
  };
  const undo = () => { if (!past.length) return; future.push(clone(state)); state = past.pop(); fixCurrent(); draw(); };
  const redo = () => { if (!future.length) return; past.push(clone(state)); state = future.pop(); fixCurrent(); draw(); };

  let mode = 'pages';
  let current = null; // the page id shown in the page view
  let tool = 'text';
  let selected = null; // mark id
  const fixCurrent = () => { if (!state.pages.some((p) => p.id === current)) current = state.pages[0] ? state.pages[0].id : null; };
  const pageIndex = (id) => state.pages.findIndex((p) => p.id === id);

  // ============ Files ============
  const COLOURS = ['#c2185b', '#1f6feb', '#1e7a3c', '#b35c00', '#6f42c1', '#00838f', '#8a6d00', '#5c6b7a'];
  const fileList = () => [...files.values()].filter((f) => !f.blank && state.pages.some((p) => p.f === f.id));
  const realIds = () => [...files.values()].filter((f) => !f.blank).map((f) => f.id);
  const letterOf = (fid) => { if (files.get(fid).blank) return '–'; const i = realIds().indexOf(fid); return i < 26 ? String.fromCharCode(65 + i) : String(i + 1); };
  const badge = (fid) => files.get(fid).blank
    ? h('span', { class: 'fbadge', style: 'background:#8a909c', title: 'Blank page' }, '–')
    : h('span', { class: 'fbadge', style: `background:${COLOURS[realIds().indexOf(fid) % COLOURS.length]}`, title: files.get(fid).name }, letterOf(fid));
  const opened = (f) => (f.pdfP ||= SIT.openPdf(f.bytes));
  const status = h('div');

  const addFiles = (incoming, sample, at) => {
    const bad = [];
    const added = [];
    for (const x of incoming) {
      if (api.protection_of(x.bytes) === 'password') { bad.push(`${x.name}: password protected. Remove the password with Unlock PDF first.`); continue; }
      const r = SIT.parse(api.info(x.bytes));
      if (!r.ok) { bad.push(`${x.name}: ${r.error}`); continue; }
      const f = { id: uid(), name: x.name, bytes: x.bytes, pages: r.pages, sample };
      // A form: its fields are filled in place on the pages (dynamic XFA forms only work in Adobe Reader).
      const fi = SIT.parse(api.form_fields(x.bytes));
      if (fi.ok && fi.form.fields.length && !fi.form.dynamic_xfa) {
        f.form = fi.form; f.values = {}; f.dirty = false;
        for (const fl of fi.form.fields) f.values[fl.name] = fl.value;
      } else if (fi.ok && fi.form.dynamic_xfa) bad.push(`${x.name}: a dynamic XFA form, which only Adobe Reader can fill. Its pages can still be arranged, but they may only say “Please wait…”.`);
      files.set(f.id, f);
      added.push(f);
    }
    if (added.length) {
      if (!sample) SIT.ownData();
      commit((s) => {
        // The made-up samples go when the person opens their own files.
        if (!sample && s.pages.some((p) => files.get(p.f).sample) && s.pages.every((p) => files.get(p.f).sample || files.get(p.f).blank)) { s.pages = []; s.marks = []; }
        // At the end, or after a given page (Insert PDF here).
        const fresh = added.flatMap((f) => Array.from({ length: f.pages }, (_, k) => ({ id: uid(), f: f.id, p: k + 1, r: 0 })));
        const where = at == null ? s.pages.length : Math.min(at, s.pages.length);
        s.pages.splice(where, 0, ...fresh);
        // Named after the first file, and renamed when your own file replaces a sample's name.
        const sampleName = s.finish.name && [...files.values()].some((x) => x.sample && x.name.replace(/\.pdf$/i, '') === s.finish.name);
        if (!s.finish.name || (!sample && sampleName)) s.finish.name = added[0].name.replace(/\.pdf$/i, '');
      });
      fixCurrent();
      if (!current || !state.pages.some((p) => p.id === current)) current = state.pages[0].id;
      draw();
    }
    status.replaceChildren(...bad.map((b) => msg('bad', b)));
  };

  // ============ Drawing pages ============
  // A page as shown: the source page turned by its own rotation plus ours.
  const pics = new Map(); // key -> Promise<{canvas, wPt, hPt}>
  const render = (pg, width) => {
    const key = `${pg.f}:${pg.p}:${pg.r}:${width}`;
    if (!pics.has(key)) {
      pics.set(key, opened(files.get(pg.f)).then(async ({ pdf }) => {
        const page = await pdf.getPage(pg.p);
        const rot = (((page.rotate + pg.r) % 360) + 360) % 360;
        const base = page.getViewport({ scale: 1, rotation: rot });
        const vp = page.getViewport({ scale: width / base.width, rotation: rot });
        const canvas = h('canvas', { width: String(Math.floor(vp.width)), height: String(Math.floor(vp.height)) });
        const g = canvas.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: g, viewport: vp }).promise;
        page.cleanup();
        return { canvas, wPt: base.width, hPt: base.height };
      }));
      if (pics.size > 400) pics.delete(pics.keys().next().value);
    }
    return pics.get(key);
  };
  // A blank page after the selected one, the same size as it (as shown).
  const blanks = new Map(); // "w×h" -> file id
  const addBlank = async () => {
    const pg = state.pages.find((p) => p.id === current) || state.pages[state.pages.length - 1];
    let w = 595.28, hh = 841.89; // A4 when there is no page to copy
    if (pg) { try { const r = await render(pg, 120); w = r.wPt; hh = r.hPt; } catch {} }
    const key = `${Math.round(w)}×${Math.round(hh)}`;
    if (!blanks.has(key)) {
      const f = { id: uid(), name: 'Blank page', bytes: api.blank_pdf(w, hh, 1), pages: 1, blank: true };
      files.set(f.id, f); blanks.set(key, f.id);
    }
    const id = uid();
    commit((s) => { const at = pg ? s.pages.findIndex((p) => p.id === pg.id) + 1 : s.pages.length; s.pages.splice(at, 0, { id, f: blanks.get(key), p: 1, r: 0 }); });
    current = id; draw();
  };
  const copyCanvas = (c) => { const d = h('canvas', { width: String(c.width), height: String(c.height) }); d.getContext('2d').drawImage(c, 0, 0); return d; };

  // ============ Page panel (thumbnails, always on the left) ============
  const panel = h('div', { class: 'ws-pages', 'aria-label': 'Pages' });
  let dragFrom = null;
  const movePage = (i, j) => commit((s) => { if (j < 0 || j >= s.pages.length) return; const [x] = s.pages.splice(i, 1); s.pages.splice(j, 0, x); });
  const turnPage = (id, d) => commit((s) => {
    const pg = s.pages.find((x) => x.id === id);
    pg.r = (((pg.r + d) % 360) + 360) % 360;
    // Marks turn with the page, so they stay on what they were placed on.
    const tp = (a, b) => (d === 90 ? [1 - b, a] : [b, 1 - a]);
    for (const m of s.marks) if (m.page === id) {
      if (m.points) { m.points = m.points.map(([a, b]) => tp(a, b)); setBounds(m); continue; }
      if (m.rects) {
        m.rects = m.rects.map(([x0, y0, x1, y1]) => { const [a, b] = tp(x0, y0), [c, e] = tp(x1, y1); return [Math.min(a, c), Math.min(b, e), Math.max(a, c), Math.max(b, e)]; });
        setBounds(m); continue;
      }
      const { x, y, w, h: hh } = m;
      if (d === 90) Object.assign(m, { x: 1 - y - hh, y: x, w: hh, h: w });
      else Object.assign(m, { x: y, y: 1 - x - w, w: hh, h: w });
      if (m.kind === 'text' || m.kind === 'note') { m.w = w; m.h = hh; } // these stay upright
      if (m.kind === 'sign' || m.kind === 'image') {
        // Pictures stay upright, the same size on the paper, around the same centre. The page's
        // width and height swap, so the fractions change by its proportions (aspect = width / height).
        const a = m.aspect || 0.77;
        const cx = m.x + m.w / 2, cy = m.y + m.h / 2;
        m.w = w * a; m.h = hh / a; m.aspect = 1 / a;
        if (m.w > 1) { m.h /= m.w; m.w = 1; }
        if (m.h > 1) { m.w /= m.h; m.h = 1; }
        m.x = Math.min(Math.max(0, cx - m.w / 2), 1 - m.w); m.y = Math.min(Math.max(0, cy - m.h / 2), 1 - m.h);
      }
    }
  });
  // A mark's bounds from its points or areas (with room for the line width).
  const setBounds = (m) => {
    const xs = [], ys = [];
    if (m.points) for (const [a, b] of m.points) { xs.push(a); ys.push(b); }
    if (m.rects) for (const [x0, y0, x1, y1] of m.rects) { xs.push(x0, x1); ys.push(y0, y1); }
    if (!xs.length) return;
    const pad = m.points ? 0.006 : 0;
    m.x = Math.min(...xs) - pad; m.y = Math.min(...ys) - pad; m.w = Math.max(...xs) - Math.min(...xs) + 2 * pad; m.h = Math.max(...ys) - Math.min(...ys) + 2 * pad;
  };
  const dupPage = (id) => commit((s) => {
    const i = s.pages.findIndex((x) => x.id === id);
    const copy = { ...s.pages[i], id: uid() };
    s.pages.splice(i + 1, 0, copy);
    for (const m of s.marks.filter((m) => m.page === id)) s.marks.push({ ...m, id: uid(), page: copy.id });
  });
  const delPage = (id) => commit((s) => { s.pages = s.pages.filter((x) => x.id !== id); s.marks = s.marks.filter((m) => m.page !== id); fixCurrentIn(s); });
  const fixCurrentIn = (s) => { if (!s.pages.some((p) => p.id === current)) current = s.pages[0] ? s.pages[0].id : null; };

  const drawPanel = () => {
    panel.replaceChildren(...state.pages.map((pg, i) => {
      const pic = h('span', { class: 'pic' });
      render(pg, 120).then((r) => pic.replaceChildren(copyCanvas(r.canvas)), () => pic.replaceChildren('?'));
      const nMarks = state.marks.filter((m) => m.page === pg.id).length;
      const label = files.get(pg.f).blank ? `Page ${i + 1}: blank` : `Page ${i + 1}: ${letterOf(pg.f)} page ${pg.p}`;
      const card = h('div', { class: 'ws-thumb' + (pg.id === current ? ' on' : ''), draggable: 'true', role: 'button', tabindex: '0', 'aria-label': label + (nMarks ? `, ${nMarks} change${nMarks === 1 ? '' : 's'}` : ''), 'aria-current': pg.id === current ? 'true' : null },
        badge(pg.f), pic,
        h('span', { class: 'cap' }, `${i + 1}`, nMarks ? h('b', {}, ` · ${nMarks}✎`) : null),
        h('span', { class: 'ctl' },
          h('button', { type: 'button', class: 'ico', title: 'Turn left', 'aria-label': `Turn page ${i + 1} left`, onclick: (e) => { e.stopPropagation(); turnPage(pg.id, -90); } }, '↺'),
          h('button', { type: 'button', class: 'ico', title: 'Turn right', 'aria-label': `Turn page ${i + 1} right`, onclick: (e) => { e.stopPropagation(); turnPage(pg.id, 90); } }, '↻'),
          h('button', { type: 'button', class: 'ico', title: 'Duplicate', 'aria-label': `Duplicate page ${i + 1}`, onclick: (e) => { e.stopPropagation(); dupPage(pg.id); } }, '⧉'),
          h('button', { type: 'button', class: 'ico', title: 'Remove', 'aria-label': `Remove page ${i + 1}`, onclick: (e) => { e.stopPropagation(); delPage(pg.id); } }, '✕')),
        h('span', { class: 'ctl' },
          h('button', { type: 'button', class: 'ico', title: 'Move earlier', 'aria-label': `Move page ${i + 1} earlier`, disabled: i === 0, onclick: (e) => { e.stopPropagation(); movePage(i, i - 1); } }, '↑'),
          h('button', { type: 'button', class: 'ico', title: 'Move later', 'aria-label': `Move page ${i + 1} later`, disabled: i === state.pages.length - 1, onclick: (e) => { e.stopPropagation(); movePage(i, i + 1); } }, '↓')));
      const show = () => { current = pg.id; if (mode === 'pages') mode = 'edit'; draw(); };
      card.addEventListener('click', show);
      card.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target === card) show(); });
      card.addEventListener('dragstart', (e) => { dragFrom = i; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', String(i)); } catch {} });
      card.addEventListener('dragover', (e) => { if (dragFrom !== null) { e.preventDefault(); e.stopPropagation(); card.classList.add('over'); } });
      card.addEventListener('dragleave', () => card.classList.remove('over'));
      card.addEventListener('drop', (e) => { if (dragFrom === null) return; e.preventDefault(); e.stopPropagation(); card.classList.remove('over'); const from = dragFrom; dragFrom = null; movePage(from, i); });
      card.addEventListener('dragend', () => { dragFrom = null; });
      return card;
    }));
    if (!state.pages.length) panel.replaceChildren(h('p', { class: 'sample' }, 'No pages. Add PDFs to start.'));
  };

  // ============ Page view ============
  const stage = h('div', { class: 'stage signstage editstage ws-stage' });
  const pageLabel = h('span', { class: 'mono' });
  const prevBtn = h('button', { type: 'button', 'aria-label': 'Previous page', onclick: () => step(-1) }, '←');
  const nextBtn = h('button', { type: 'button', 'aria-label': 'Next page', onclick: () => step(1) }, '→');
  const step = (d) => { const i = pageIndex(current); if (i + d >= 0 && i + d < state.pages.length) { current = state.pages[i + d].id; selected = null; draw(); } };
  let shown = { wPt: 612 };
  let viewRun = 0;
  const viewWidth = () => Math.min(820, Math.max(300, stageWrap.clientWidth - 24 || 600));

  const drawView = async () => {
    const pg = state.pages.find((p) => p.id === current);
    const i = pageIndex(current);
    pageLabel.textContent = pg ? `Page ${i + 1} of ${state.pages.length}` : 'No page';
    const hasFields = pg && files.get(pg.f).form && files.get(pg.f).form.fields.some((fl) => fl.widgets.some((w) => w.page === pg.p));
    formNote.replaceChildren(hasFields ? msg('note', mode === 'edit' ? 'This page has form fields: fill them in on the page. When you download, the answers become part of the page.' : 'This page has form fields: fill them in Edit.') : '');
    prevBtn.disabled = i <= 0; nextBtn.disabled = i < 0 || i >= state.pages.length - 1;
    if (!pg) { stage.replaceChildren(); return; }
    const mine = ++viewRun;
    // Drawn at the screen's pixel density (up to 2×) so text is sharp on phones and Retina screens.
    const css = viewWidth(), dpr = Math.min(2, devicePixelRatio || 1);
    let r;
    try { r = await render(pg, Math.round(css * dpr)); } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); return; }
    if (mine !== viewRun) return;
    shown = r;
    const c = copyCanvas(r.canvas);
    c.style.width = css + 'px';
    stage.replaceChildren(c, ...(mode === 'edit' ? fieldsFor(pg, r, css) : []), ...state.marks.filter((m) => m.page === pg.id).map(boxFor));
    const fresh = stage.querySelector('textarea[data-fresh]');
    if (fresh) { fresh.removeAttribute('data-fresh'); fresh.focus(); }
  };

  // ============ Form fields ============
  // A form's fields, as controls over the page, kept in step with the file's values.
  const fieldLabel = (f) => f.label || f.name.split('.').pop().replace(/[_-]+/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
  const turnRect = ([x0, y0, x1, y1], r) => {
    // Our extra turn (clockwise, in quarter turns) applied to a rectangle as fractions.
    let a = [x0, y0], b = [x1, y1];
    for (let k = 0; k < ((r / 90) % 4 + 4) % 4; k++) { a = [1 - a[1], a[0]]; b = [1 - b[1], b[0]]; }
    return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])];
  };
  const fieldsFor = (pg, r, css) => {
    const file = files.get(pg.f);
    if (!file.form) return [];
    const scale = css / r.wPt;
    const set = (fl, v) => { file.values[fl.name] = v; file.dirty = true; summary(); };
    const out = [];
    for (const fl of file.form.fields) for (const w of fl.widgets) {
      if (w.page !== pg.p || fl.kind === 'signature') continue;
      const v = file.values[fl.name];
      const attrs = { 'aria-label': fieldLabel(fl), title: fieldLabel(fl), disabled: fl.readonly ? true : null, 'data-field': fl.name };
      let c;
      if (fl.kind === 'checkbox') { c = h('input', { type: 'checkbox', ...attrs, checked: v === true }); c.addEventListener('change', () => set(fl, c.checked)); }
      else if (fl.kind === 'radio') { c = h('input', { type: 'radio', name: `ws-${pg.id}-${fl.name}`, ...attrs, 'aria-label': `${fieldLabel(fl)}: ${w.on}`, checked: v === w.on }); c.addEventListener('change', () => { if (c.checked) set(fl, w.on); }); }
      else if (fl.kind === 'dropdown' || fl.kind === 'list') { c = h('select', attrs, h('option', { value: '' }, ''), ...fl.options.map(([e, d]) => h('option', { value: e, selected: v === e }, d))); c.addEventListener('change', () => set(fl, c.value)); }
      else {
        c = fl.multiline ? h('textarea', attrs) : h('input', { type: fl.password ? 'password' : 'text', ...attrs, maxlength: fl.maxlen > 0 ? String(fl.maxlen) : null, autocomplete: 'off' });
        c.value = v || '';
        c.addEventListener('input', () => set(fl, c.value));
        c.style.fontSize = Math.max(11, Math.min(16, w.h * scale * (fl.multiline ? 0.25 : 0.62))) + 'px';
      }
      const [x0, y0, x1, y1] = turnRect(w.rect, pg.r);
      out.push(h('div', { class: 'fbox ws-field fk-' + fl.kind, style: `left:${x0 * 100}%;top:${y0 * 100}%;width:${(x1 - x0) * 100}%;height:${(y1 - y0) * 100}%` }, c));
    }
    return out;
  };

  // Placing: a click puts the current tool's mark there. Drag tools (Redact, text markup, links,
  // pen and shapes) draw while the pointer is down, with a preview.
  const DRAG = new Set(['highlight', 'underline', 'strike', 'link', 'line', 'arrow', 'ellipse', 'ink', 'f-text', 'f-multi', 'f-date', 'f-drop']);
  const FTYPES = { 'f-text': 'text', 'f-multi': 'multiline', 'f-date': 'date', 'f-check': 'checkbox', 'f-drop': 'dropdown' };
  const FNAMES = { text: 'Text', multiline: 'Paragraph', date: 'Date', checkbox: 'Checkbox', dropdown: 'Choice' };
  // A new form field's details, named so each name is unique.
  const newField = (tool, m) => {
    const ftype = FTYPES[tool];
    const used = new Set(state.marks.filter((x) => x.kind === 'field').map((x) => x.name));
    let n = 1; while (used.has(`${FNAMES[ftype]} ${n}`)) n++;
    return Object.assign(m, { kind: 'field', ftype, name: `${FNAMES[ftype]} ${n}`, options: ftype === 'dropdown' ? 'Yes, No' : '', required: false, fresh: true });
  };
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const fracOf = (e, rc) => [clamp01((e.clientX - rc.left) / rc.width), clamp01((e.clientY - rc.top) / rc.height)];
  const SVGNS = 'http://www.w3.org/2000/svg';
  const svgEl = (tag, attrs) => { const el = document.createElementNS(SVGNS, tag); for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v)); return el; };
  let drawing = null;
  stage.addEventListener('pointerdown', (e) => {
    if (e.target !== stage.firstChild || !current) return;
    e.preventDefault();
    const rc = e.target.getBoundingClientRect();
    const [fx, fy] = fracOf(e, rc);
    const kind = mode === 'redact' ? 'redact' : mode === 'edit' && DRAG.has(tool) ? tool : null;
    if (kind) { drawing = { kind, rc, pts: [[fx, fy], [fx, fy]] }; e.target.setPointerCapture(e.pointerId); drawGhost(); return; }
    if (mode === 'sign') return place('sign', fx, fy);
    if (mode === 'edit') return place(tool, fx, fy);
  });
  const ghostSvg = svgEl('svg', { class: 'ws-ghostsvg', viewBox: '0 0 1000 1000', preserveAspectRatio: 'none' });
  const drawGhost = () => {
    if (!drawing) { ghostSvg.remove(); return; }
    if (!ghostSvg.isConnected) stage.append(ghostSvg);
    const k = drawing.kind, P = drawing.pts.map(([a, b]) => [a * 1000, b * 1000]);
    const [a, b] = [P[0], P[P.length - 1]];
    const col = k === 'redact' ? '#000' : k === 'highlight' ? '#e6b800' : k === 'link' ? '#1f6feb' : colour.value;
    let el;
    if (k === 'ink') el = svgEl('polyline', { points: P.map((q) => q.join(',')).join(' '), fill: 'none', stroke: col, 'stroke-width': +strokeSel.value + 1, 'vector-effect': 'non-scaling-stroke', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    else if (k === 'line' || k === 'arrow') el = svgEl('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: col, 'stroke-width': +strokeSel.value + 1, 'vector-effect': 'non-scaling-stroke' });
    else if (k === 'ellipse') el = svgEl('ellipse', { cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2, rx: Math.abs(b[0] - a[0]) / 2, ry: Math.abs(b[1] - a[1]) / 2, fill: 'none', stroke: col, 'stroke-width': +strokeSel.value + 1, 'vector-effect': 'non-scaling-stroke' });
    else el = svgEl('rect', { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), width: Math.abs(b[0] - a[0]), height: Math.abs(b[1] - a[1]), fill: k === 'redact' ? 'rgba(0,0,0,.55)' : k === 'highlight' ? 'rgba(255,212,0,.35)' : 'none', stroke: col, 'stroke-dasharray': '6 4', 'vector-effect': 'non-scaling-stroke' });
    ghostSvg.replaceChildren(el);
  };
  stage.addEventListener('pointermove', (e) => {
    if (!drawing) return;
    const q = fracOf(e, drawing.rc);
    if (drawing.kind === 'ink') { const last = drawing.pts[drawing.pts.length - 1]; if (Math.hypot(q[0] - last[0], q[1] - last[1]) > 0.002) drawing.pts.push(q); }
    else drawing.pts[1] = q;
    drawGhost();
  });
  stage.addEventListener('pointerup', async (e) => {
    if (!drawing) return;
    const d = drawing; drawing = null; drawGhost();
    if (d.kind !== 'ink') d.pts[1] = fracOf(e, d.rc);
    const [[ax, ay], [bx, by]] = [d.pts[0], d.pts[d.pts.length - 1]];
    let x = Math.min(ax, bx), y = Math.min(ay, by), w = Math.abs(bx - ax), hh = Math.abs(by - ay);
    const tiny = w < 0.01 && hh < 0.01;
    const id = uid();
    const pageId = current;
    let m = null;
    if (d.kind === 'redact' || d.kind === 'link') {
      // A click without a drag: an area the size of a line of text.
      if (w < 0.01 || hh < 0.005) { w = 0.25; hh = 0.03; x = Math.min(x, 1 - w); y = Math.min(y, 1 - hh); }
      m = { id, page: pageId, kind: d.kind, x, y, w, h: hh, target: '' };
    } else if (d.kind.startsWith('f-')) {
      const sizes = { 'f-multi': [0.4, 0.08], 'f-drop': [0.25, 0.03], 'f-date': [0.18, 0.03], 'f-text': [0.3, 0.03] };
      if (w < 0.02 || hh < 0.01) { [w, hh] = sizes[d.kind]; x = Math.min(x, 1 - w); y = Math.min(y, 1 - hh); }
      m = newField(d.kind, { id, page: pageId, x, y, w, h: hh });
    } else if (d.kind === 'ellipse') {
      if (tiny) { w = 0.15; hh = 0.08; x = Math.min(x, 1 - w); y = Math.min(y, 1 - hh); }
      m = { id, page: pageId, kind: 'ellipse', x, y, w, h: hh, color: colour.value, stroke: +strokeSel.value };
    } else if (d.kind === 'line' || d.kind === 'arrow') {
      if (tiny) return;
      m = { id, page: pageId, kind: d.kind, points: [d.pts[0], d.pts[1]], color: colour.value, stroke: +strokeSel.value };
    } else if (d.kind === 'ink') {
      if (d.pts.length < 3 && tiny) return;
      m = { id, page: pageId, kind: 'ink', points: d.pts.slice(1), color: colour.value, stroke: +strokeSel.value };
      if (m.points.length < 2) m.points.unshift(d.pts[0]);
    } else {
      // Highlight, underline, strikeout: fitted to the lines of text under the drag.
      const pg = state.pages.find((p) => p.id === pageId);
      const rects = await snapToText(pg, [x, y, x + Math.max(w, 0.002), y + Math.max(hh, 0.002)]);
      if (!rects.length) {
        if (tiny) { note.replaceChildren(msg('note', 'Drag across the text to mark it.')); return; }
        rects.push([x, y, x + w, y + Math.max(hh, 0.012)]); // no text here (a scan): the area itself
      }
      const c = colour.value.toLowerCase();
      m = { id, page: pageId, kind: d.kind, rects, color: d.kind === 'highlight' && (c === '#111111' || c === '#000000') ? '#ffd400' : colour.value };
    }
    if (m.points || m.rects) setBounds(m);
    note.replaceChildren();
    commit((s) => s.marks.push(m));
    selected = id;
    if (m.kind === 'link' || m.kind === 'field') requestAnimationFrame(() => { const i = stage.querySelector('.ws-link.sel input, .ws-newfield.sel input'); if (i) { i.focus(); i.select(); } });
  });

  // The lines of text on a page as shown: one box per piece of text, as fractions. Cached.
  const textCache = new Map();
  const textOf = (pg) => {
    const key = `${pg.f}:${pg.p}:${pg.r}`;
    if (!textCache.has(key)) textCache.set(key, opened(files.get(pg.f)).then(async ({ pdf }) => {
      const page = await pdf.getPage(pg.p);
      const rot = (((page.rotate + pg.r) % 360) + 360) % 360;
      const vp = page.getViewport({ scale: 1, rotation: rot });
      const tc = await page.getTextContent();
      const U = self.pdfjsLib.Util;
      const out = [];
      for (const it of tc.items) {
        if (!it.str || !it.str.trim()) continue;
        const t = U.transform(vp.transform, it.transform);
        const size = Math.hypot(t[2], t[3]);
        // Only text that runs left to right as shown.
        if (t[0] <= 0 || Math.abs(t[1]) > Math.abs(t[0]) * 0.2 || size < 1) continue;
        const wpx = it.width * Math.hypot(vp.transform[0], vp.transform[1]);
        out.push({ x0: t[4] / vp.width, x1: (t[4] + wpx) / vp.width, y0: (t[5] - size * 0.9) / vp.height, y1: (t[5] + size * 0.22) / vp.height });
      }
      return out;
    }).catch(() => []));
    return textCache.get(key);
  };
  // The text under an area, one rectangle per line, cut to the area's left and right edges.
  const snapToText = async (pg, [x0, y0, x1, y1]) => {
    const boxes = await textOf(pg);
    const hits = boxes.filter((b) => {
      const vo = Math.min(b.y1, y1) - Math.max(b.y0, y0);
      return vo > (b.y1 - b.y0) * 0.4 && Math.min(b.x1, x1) > Math.max(b.x0, x0);
    }).map((b) => ({ x0: Math.max(b.x0, x0), x1: Math.min(b.x1, x1), y0: b.y0, y1: b.y1 }));
    const lines = [];
    for (const b of hits.sort((a, c) => a.y0 - c.y0)) {
      const line = lines.find((l) => Math.abs(l.y0 - b.y0) < (b.y1 - b.y0) * 0.4);
      if (line) { line.x0 = Math.min(line.x0, b.x0); line.x1 = Math.max(line.x1, b.x1); line.y0 = Math.min(line.y0, b.y0); line.y1 = Math.max(line.y1, b.y1); }
      else lines.push({ ...b });
    }
    return lines.map((l) => [l.x0, l.y0, l.x1, l.y1]);
  };

  const size = h('select', { id: 'size', 'aria-label': 'Text size' }, [8, 9, 10, 11, 12, 14, 16, 18, 24, 32].map((n) => h('option', { value: String(n), selected: n === 12 }, n + ' pt')));
  const colour = h('input', { type: 'color', id: 'color', value: '#111111', 'aria-label': 'Colour' });
  // Font, bold, italic, underline: for new text, and for the selected text.
  const ts = SIT.textStyle((k, v) => { const m = live(selected); if (m && m.kind === 'text') commit(() => { m[k] = v; }); });
  const strokeSel = h('select', { id: 'stroke', 'aria-label': 'Line width' }, [1, 2, 3, 5, 8].map((n) => h('option', { value: String(n), selected: n === 2 }, `${n} pt line`)));
  const place = (kind, fx, fy, text) => {
    const cw = stage.firstChild ? stage.firstChild.clientWidth : 600, ch = stage.firstChild ? stage.firstChild.clientHeight : 800;
    const m = { id: uid(), page: current, kind, x: fx, y: fy, text: text || '', size: +size.value, color: kind === 'box' ? '#ffffff' : colour.value, ...ts.get(), fresh: kind === 'text' && !text };
    if (kind === 'sign') {
      const sig = maker.sig;
      if (!sig) { note.replaceChildren(msg('bad', 'Make your signature first: type, draw or upload it in the panel.')); return; }
      m.aspect = cw / ch; m.w = 0.3; m.h = (m.w * m.aspect * sig.h) / sig.w; m.x -= m.w / 2; m.y -= m.h / 2;
    } else if (kind === 'image') {
      const im = images.get(lastImage);
      if (!im) { note.replaceChildren(msg('bad', 'Choose a picture first with Image.')); return; }
      m.img = im.id; m.aspect = cw / ch;
      m.w = Math.min(0.4, (im.w / cw) * 0.5 || 0.4); m.h = (m.w * m.aspect * im.h) / im.w;
      if (m.h > 0.8) { m.h = 0.8; m.w = (m.h * im.w) / (im.h * m.aspect); }
      m.x -= m.w / 2; m.y -= m.h / 2;
    } else if (kind === 'f-check') {
      newField(kind, m); m.w = 14 / (shown.wPt || 612); m.h = 14 / (shown.hPt || 792); m.x -= m.w / 2; m.y -= m.h / 2;
    } else if (kind === 'note') {
      // A note icon, 20 points square in the file.
      m.w = 20 / (shown.wPt || 612); m.h = 20 / (shown.hPt || 792); m.x -= m.w / 2; m.y -= m.h / 2; m.fresh = true; m.color = '#ffd400';
    } else if (kind === 'text') { m.w = 0.3; m.h = 0.03; }
    else if (kind === 'box') { m.w = 0.25; m.h = 30 / ch; m.x -= 0.02; m.y -= 15 / ch; }
    else if (kind === 'outline') { m.w = 0.25; m.h = 40 / ch; m.x -= 0.02; m.y -= 0.02; }
    else { const s = 16 / cw; m.w = s; m.h = (s * cw) / ch; m.x -= m.w / 2; m.y -= m.h / 2; }
    m.x = Math.min(Math.max(0, m.x), 1 - m.w); m.y = Math.min(Math.max(0, m.y), 1 - m.h);
    note.replaceChildren();
    commit((s) => s.marks.push(m));
    selected = m.id;
    if (m.kind === 'field') requestAnimationFrame(() => { const i = stage.querySelector('.ws-newfield.sel input'); if (i) { i.focus(); i.select(); } });
  };

  // A mark on the page view. Changes are made to the live state while dragging or typing, and one
  // undo step is recorded when the gesture or the typing starts.
  const live = (id) => state.marks.find((m) => m.id === id);
  const boxFor = (m0) => {
    const id = m0.id;
    const isText = m0.kind === 'text';
    const box = h('div', { class: 'sigbox edbox ws-mark ws-' + m0.kind + (isText ? ' edtext' : '') + (selected === id ? ' sel' : ''), tabindex: isText ? null : '0', 'aria-label': isText ? null : `${m0.kind === 'redact' ? 'Redaction' : m0.kind}. Drag to move, drag the corner to resize, Delete to remove.` });
    const placeBox = () => { const m = live(id); if (!m) return; box.style.left = m.x * 100 + '%'; box.style.top = m.y * 100 + '%'; if (!isText) { box.style.width = m.w * 100 + '%'; box.style.height = m.h * 100 + '%'; } };
    if (isText) {
      const ta = h('textarea', { rows: '1', spellcheck: 'true', 'aria-label': 'Text to add', 'data-fresh': m0.fresh ? '' : null, placeholder: 'Type here' });
      ta.value = m0.text;
      if (m0.fresh) live(id).fresh = false;
      let typing = false;
      const fit = () => {
        const m = live(id); if (!m || !stage.firstChild) return;
        const px = m.size * (stage.firstChild.clientWidth / shown.wPt);
        ta.style.cssText = `${ts.css(m, px)};color:${m.color}`;
        const lines = ta.value.split('\n');
        ta.rows = lines.length;
        const g = fit.c || (fit.c = document.createElement('canvas').getContext('2d'));
        g.font = ts.font(m, px);
        const wpx = Math.max(px * 4, ...lines.map((l) => g.measureText(l).width + px * 0.6));
        ta.style.width = wpx + 'px'; ta.style.height = lines.length * px * 1.2 + 'px';
        m.w = Math.min(wpx / stage.firstChild.clientWidth, 1); m.h = (lines.length * px * 1.2) / stage.firstChild.clientHeight;
      };
      ta.addEventListener('focus', () => { selected = id; stage.querySelectorAll('.sel').forEach((x) => x.classList.remove('sel')); box.classList.add('sel'); const m = live(id); if (m) { size.value = String(m.size); colour.value = m.color; ts.set(m); } });
      ta.addEventListener('input', () => { if (!typing) { typing = true; past.push(clone(state)); future.length = 0; syncUndo(); } const m = live(id); if (m) m.text = ta.value; fit(); summary(); });
      ta.addEventListener('blur', () => { typing = false; const m = live(id); if (m && !m.text.trim()) { state.marks = state.marks.filter((x) => x.id !== id); box.remove(); drawPanel(); summary(); } });
      box.append(h('i', { class: 'grip', 'aria-hidden': 'true', title: 'Drag to move' }), ta);
      requestAnimationFrame(fit);
    } else if (m0.kind === 'sign') {
      box.append(h('img', { src: maker.sig ? maker.sig.url : '', alt: '' }), h('i', { 'data-h': 'se' }));
    } else if (m0.kind === 'image') {
      const im = images.get(m0.img);
      box.append(h('img', { src: im ? im.url : '', alt: '' }), h('i', { 'data-h': 'se' }));
    } else if (m0.points || m0.rects) {
      box.classList.add(m0.points ? 'ws-pts' : 'ws-markup');
      box.append(drawnFor(m0), h('i', { 'data-h': 'se' }));
    } else if (m0.kind === 'note') {
      // The icon, and the note's text below it while selected.
      const ta = h('textarea', { class: 'ws-notetext', rows: '3', 'aria-label': 'Note text', placeholder: 'Your note' });
      ta.value = m0.text || '';
      let typing = false;
      ta.addEventListener('input', () => { if (!typing) { typing = true; past.push(clone(state)); future.length = 0; syncUndo(); } const m = live(id); if (m) m.text = ta.value; });
      ta.addEventListener('blur', () => { typing = false; });
      box.append(h('span', { class: 'ws-noteicon', 'aria-hidden': 'true' }, '🗨'), ta);
      if (m0.fresh) { live(id).fresh = false; requestAnimationFrame(() => ta.focus()); }
    } else if (m0.kind === 'field') {
      // The field's area, its name, and (while selected) its details.
      const typed = (key, el, get) => {
        let typing = false;
        el.addEventListener('input', () => { if (!typing) { typing = true; past.push(clone(state)); future.length = 0; syncUndo(); } const m = live(id); if (m) m[key] = get(); if (key === 'name') tag.textContent = el.value || '(no name)'; summary(); });
        el.addEventListener('blur', () => { typing = false; });
        return el;
      };
      const tag = h('span', { class: 'ws-fieldtag' }, m0.name || '(no name)');
      const nameIn = h('input', { type: 'text', 'aria-label': 'Field name', placeholder: 'Field name', value: m0.name });
      typed('name', nameIn, () => nameIn.value);
      const opts = m0.ftype === 'dropdown' ? h('input', { type: 'text', 'aria-label': 'Choices, separated by commas', placeholder: 'Choices, separated by commas', value: m0.options || '' }) : null;
      if (opts) typed('options', opts, () => opts.value);
      const req = h('input', { type: 'checkbox', 'aria-label': 'Required', checked: m0.required ? true : undefined });
      req.addEventListener('change', () => commit((s) => { const m = s.marks.find((x) => x.id === id); if (m) m.required = req.checked; }));
      box.classList.add('ws-newfield', 'ws-f-' + m0.ftype);
      box.append(tag, h('span', { class: 'ws-fielddetails' }, nameIn, opts, h('label', {}, req, ' Required')), m0.ftype === 'checkbox' ? null : h('i', { 'data-h': 'se' }));
    } else if (m0.kind === 'link') {
      const inp = h('input', { type: 'text', class: 'ws-linkto', 'aria-label': 'Link to: a web address or a page number', placeholder: 'https://… or page 3', value: m0.target || '' });
      let typing = false;
      inp.addEventListener('input', () => { if (!typing) { typing = true; past.push(clone(state)); future.length = 0; syncUndo(); } const m = live(id); if (m) m.target = inp.value; summary(); });
      inp.addEventListener('blur', () => { typing = false; });
      box.append(inp, h('i', { 'data-h': 'se' }));
    } else {
      box.append(shapeFor(m0), h('i', { 'data-h': 'se' }));
    }
    box.addEventListener('focus', () => { selected = id; });
    box.append(h('button', { type: 'button', class: 'x', 'aria-label': 'Remove', onclick: (e) => { e.stopPropagation(); commit((s) => { s.marks = s.marks.filter((x) => x.id !== id); }); } }, '×'));
    placeBox();
    let drag = null;
    box.addEventListener('pointerdown', (e) => {
      if (e.target.classList.contains('x') || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
      e.preventDefault(); e.stopPropagation(); box.setPointerCapture(e.pointerId);
      past.push(clone(state)); future.length = 0; syncUndo();
      const r = stage.getBoundingClientRect();
      drag = { kind: e.target.dataset.h ? 'size' : 'move', x: e.clientX, y: e.clientY, m: { ...live(id) }, rw: r.width, rh: r.height };
      selected = id;
      stage.querySelectorAll('.ws-mark.sel').forEach((x) => x !== box && x.classList.remove('sel')); box.classList.add('sel');
    });
    box.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const m = live(id); if (!m) return;
      const dx = (e.clientX - drag.x) / drag.rw, dy = (e.clientY - drag.y) / drag.rh;
      if (drag.kind === 'move') { m.x = Math.min(Math.max(0, drag.m.x + dx), 1 - Math.min(m.w, 1)); m.y = Math.min(Math.max(0, drag.m.y + dy), 1 - m.h); }
      else if (['check', 'cross', 'sign', 'image'].includes(m.kind)) { const aspect = drag.m.h / drag.m.w; m.w = Math.min(Math.max(0.01, drag.m.w + dx), 1 - m.x); m.h = m.w * aspect; }
      else { m.w = Math.min(Math.max(0.01, drag.m.w + dx), 1 - m.x); m.h = Math.min(Math.max(0.005, drag.m.h + dy), 1 - m.y); }
      // Lines, pen strokes and text markup move and stretch with their bounds.
      const X = (v) => m.x + ((v - drag.m.x) / drag.m.w) * m.w, Y = (v) => m.y + ((v - drag.m.y) / drag.m.h) * m.h;
      if (drag.m.points) m.points = drag.m.points.map(([a, b]) => [X(a), Y(b)]);
      if (drag.m.rects) m.rects = drag.m.rects.map(([a, b, c, d]) => [X(a), Y(b), X(c), Y(d)]);
      placeBox();
    });
    const end = () => { if (drag) { const redraw = drag.kind === 'size' && (drag.m.points || drag.m.rects); drag = null; drawPanel(); if (redraw) drawView(); } };
    box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
    box.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
      const d = { ArrowLeft: [-0.005, 0], ArrowRight: [0.005, 0], ArrowUp: [0, -0.005], ArrowDown: [0, 0.005] }[e.key];
      if (d) {
        e.preventDefault();
        commit((s) => {
          const m = s.marks.find((x) => x.id === id);
          const nx = Math.min(Math.max(0, m.x + d[0]), 1 - m.w), ny = Math.min(Math.max(0, m.y + d[1]), 1 - m.h);
          const [ddx, ddy] = [nx - m.x, ny - m.y];
          if (m.points) m.points = m.points.map(([a, b]) => [a + ddx, b + ddy]);
          if (m.rects) m.rects = m.rects.map(([a, b, c, e2]) => [a + ddx, b + ddy, c + ddx, e2 + ddy]);
          m.x = nx; m.y = ny;
        });
      }
      if (e.key === 'Delete' || e.key === 'Backspace') commit((s) => { s.marks = s.marks.filter((x) => x.id !== id); });
    });
    return box;
  };
  const shapeFor = (m) => {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('class', 'edshape');
    const path = document.createElementNS(ns, 'path');
    if (m.kind === 'box') { path.setAttribute('d', 'M0 0H100V100H0Z'); path.setAttribute('fill', '#ffffff'); }
    else if (m.kind === 'redact') { path.setAttribute('d', 'M0 0H100V100H0Z'); path.setAttribute('fill', '#000000'); }
    else if (m.kind === 'ellipse') { path.setAttribute('d', 'M50 1A49 49 0 1 1 49.99 1Z'); path.setAttribute('fill', 'none'); path.setAttribute('stroke', m.color); path.setAttribute('stroke-width', String(strokePx(m))); path.setAttribute('vector-effect', 'non-scaling-stroke'); }
    else if (m.kind === 'outline') { path.setAttribute('d', 'M1 1H99V99H1Z'); path.setAttribute('fill', 'none'); path.setAttribute('stroke', m.color); path.setAttribute('stroke-width', '2'); path.setAttribute('vector-effect', 'non-scaling-stroke'); }
    else {
      path.setAttribute('d', m.kind === 'check' ? 'M12 55L40 85L88 15' : 'M15 15L85 85M85 15L15 85');
      path.setAttribute('fill', 'none'); path.setAttribute('stroke', m.color); path.setAttribute('stroke-width', '12'); path.setAttribute('stroke-linecap', 'round'); path.setAttribute('stroke-linejoin', 'round');
    }
    svg.append(path);
    return svg;
  };
  // A mark's line width on screen: its width in points at the page view's scale.
  const strokePx = (m) => Math.max(1, (m.stroke || 2) * ((stage.firstChild && stage.firstChild.clientWidth) || 600) / (shown.wPt || 612));
  // Lines, pen strokes and text markup, drawn inside their bounds.
  const drawnFor = (m) => {
    const svg = svgEl('svg', { viewBox: '0 0 1000 1000', preserveAspectRatio: 'none', class: 'edshape' });
    const X = (v) => ((v - m.x) / m.w) * 1000, Y = (v) => ((v - m.y) / m.h) * 1000;
    if (m.points) {
      const pts = m.points.map(([a, b]) => `${X(a)},${Y(b)}`).join(' ');
      const common = { points: pts, fill: 'none', 'vector-effect': 'non-scaling-stroke', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
      svg.append(svgEl('polyline', { ...common, stroke: 'transparent', 'stroke-width': 14, class: 'hit' }), svgEl('polyline', { ...common, stroke: m.color, 'stroke-width': strokePx(m) }));
      if (m.kind === 'arrow') {
        // The head, in screen pixels (the box may be stretched), as a separate small SVG.
        const [a, b] = m.points.slice(-2);
        const W = (stage.firstChild && stage.firstChild.clientWidth) || 600, H = (stage.firstChild && stage.firstChild.clientHeight) || 800;
        const ang = Math.atan2((b[1] - a[1]) * H, (b[0] - a[0]) * W), len = (7 + 3 * (m.stroke || 2)) * W / (shown.wPt || 612);
        const wing = (t) => [b[0] * W - len * Math.cos(ang + t), b[1] * H - len * Math.sin(ang + t)];
        const toBox = ([px, py]) => `${X(px / W)},${Y(py / H)}`;
        svg.append(svgEl('polygon', { points: [toBox([b[0] * W, b[1] * H]), toBox(wing(0.45)), toBox(wing(-0.45))].join(' '), fill: m.color }));
      }
    } else {
      for (const [x0, y0, x1, y1] of m.rects) {
        const [a, b, c, d] = [X(x0), Y(y0), X(x1), Y(y1)];
        if (m.kind === 'highlight') svg.append(svgEl('rect', { x: a, y: b, width: c - a, height: d - b, fill: m.color, 'fill-opacity': 0.4 }));
        else { const yy = m.kind === 'underline' ? b + (d - b) * 0.92 : (b + d) / 2; svg.append(svgEl('line', { x1: a, y1: yy, x2: c, y2: yy, stroke: m.color, 'stroke-width': Math.max(1.5, strokePx({ stroke: 1.2 })), 'vector-effect': 'non-scaling-stroke' })); }
      }
    }
    return svg;
  };
  // Size, colour and bold apply to the selected mark too.
  size.addEventListener('change', () => { const m = live(selected); if (m && m.kind === 'text') commit(() => { m.size = +size.value; }); });
  colour.addEventListener('change', () => { const m = live(selected); if (m && !['box', 'redact', 'sign', 'image', 'link'].includes(m.kind)) commit(() => { m.color = colour.value; }); });
  strokeSel.addEventListener('change', () => { const m = live(selected); if (m && (m.points || m.kind === 'ellipse' || m.kind === 'outline')) commit(() => { m.stroke = +strokeSel.value; }); });

  // ============ Signature ============
  const maker = SIT.signatureMaker(api, { onChange: (sig) => {
    if (sig) for (const m of state.marks) if (m.kind === 'sign' && m.aspect) {
      m.h = (m.w * m.aspect * sig.h) / sig.w;
      if (m.y + m.h > 1) { m.h = 1 - m.y; m.w = (m.h * sig.w) / (sig.h * m.aspect); }
    }
    if (mode !== 'pages') drawView();
  } });

  // ============ Finish options ============
  const F = () => state.finish;
  const finishPanel = h('div', { class: 'ws-finish' });
  const drawFinish = () => {
    const ck = (key, label) => { const b = h('input', { type: 'checkbox', checked: F()[key] ? true : undefined, onchange: (e) => commit((s) => { s.finish[key] = e.target.checked; }) }); return h('label', { class: 'opt' }, b, ' ' + label); };
    const sel = (key, opts, label) => h('select', { 'aria-label': label, onchange: (e) => commit((s) => { s.finish[key] = isNaN(+e.target.value) ? e.target.value : +e.target.value; }) },
      opts.map(([v, l]) => h('option', { value: String(v), selected: String(F()[key]) === String(v) ? true : undefined }, l)));
    const txt = (key, label, attrs = {}) => { const i = h('input', { type: 'text', value: F()[key], 'aria-label': label, ...attrs }); i.addEventListener('change', () => commit((s) => { s.finish[key] = i.value; })); return i; };
    const num = (key, label) => { const i = h('input', { type: 'number', min: '0', max: '99999999', value: String(F()[key]), 'aria-label': label, style: 'width:100px' }); i.addEventListener('change', () => commit((s) => { s.finish[key] = Math.min(99999999, Math.max(0, Math.round(+i.value || 0))); })); return i; };
    const pw = h('input', { type: 'password', id: 'wspw', autocomplete: 'new-password', 'aria-label': 'Password', placeholder: 'Password', value: pwValue });
    pw.addEventListener('input', () => { pwValue = pw.value; summary(); });
    finishPanel.replaceChildren(
      h('div', { class: 'bar' }, ck('numbers', 'Page numbers'), sel('numberFormat', [['{n}', '1'], ['Page {n}', 'Page 1'], ['Page {n} of {total}', 'Page 1 of 9'], ['{n} of {total}', '1 of 9']], 'Number format'),
        sel('numberPos', [['bottom-center', 'Bottom centre'], ['bottom-right', 'Bottom right'], ['top-right', 'Top right'], ['top-center', 'Top centre']], 'Number position')),
      h('div', { class: 'bar' }, h('span', { class: 'opt' }, 'Header'), txt('header', 'Header text', { style: 'width:220px', placeholder: 'e.g. Exhibit A' }), sel('headerPos', [['top-left', 'Left'], ['top-center', 'Centre'], ['top-right', 'Right']], 'Header position')),
      h('div', { class: 'bar' }, h('span', { class: 'opt' }, 'Footer'), txt('footer', 'Footer text', { style: 'width:220px', placeholder: 'e.g. Page {n} of {total}' }), sel('footerPos', [['bottom-left', 'Left'], ['bottom-center', 'Centre'], ['bottom-right', 'Right']], 'Footer position')),
      h('div', { class: 'bar' }, ck('bates', 'Bates numbers'), F().bates ? [txt('batesPrefix', 'Bates prefix', { style: 'width:90px' }), h('span', { class: 'opt' }, 'from'), num('batesStart', 'First Bates number'), sel('batesDigits', [[4, '4 digits'], [5, '5 digits'], [6, '6 digits'], [7, '7 digits'], [8, '8 digits']], 'Digits'), h('span', { class: 'sample' }, `${batesLabel(F().batesStart)}, ${batesLabel(F().batesStart + 1)}…`)] : null),
      h('div', { class: 'bar' }, ck('watermark', 'Watermark'), txt('watermarkText', 'Watermark text', { style: 'width:200px' })),
      h('div', { class: 'bar' }, ck('ocr', 'Make scanned pages searchable (OCR)'), F().ocr ? sel('ocrLang', OCR_LANGS, 'Language of the scanned text') : null),
      h('div', { class: 'bar' }, h('span', { class: 'opt' }, 'File size'), sel('target', [[0, 'As it is'], [5000, 'Under 5 MB'], [4000, 'Under 4 MB'], [2000, 'Under 2 MB'], [1000, 'Under 1 MB'], [500, 'Under 500 KB'], [200, 'Under 200 KB']], 'Target file size')),
      h('div', { class: 'bar' }, ck('password', 'Password'), F().password ? pw : null),
      h('div', { class: 'bar' }, h('span', { class: 'opt' }, 'File name'), txt('name', 'File name', { style: 'width:240px' }), h('span', { class: 'opt' }, '.pdf')),
      bookmarksPart(),
      h('details', { class: 'ws-info' }, h('summary', {}, 'Document properties (title, author, subject)'),
        h('div', { class: 'bar' }, h('span', { class: 'opt' }, 'Title'), txt('title', 'Title', { style: 'width:260px' })),
        h('div', { class: 'bar' }, h('span', { class: 'opt' }, 'Author'), txt('author', 'Author', { style: 'width:200px' }), h('span', { class: 'opt' }, 'Subject'), txt('subject', 'Subject', { style: 'width:200px' }))));
  };
  // Bookmarks: a list of titles, each going to a page (they follow the page when it moves).
  let bmOpen = false;
  const bookmarksPart = () => {
    const nOf = (id) => pageIndex(id) + 1;
    const rows = state.bookmarks.filter((b) => state.pages.some((p) => p.id === b.page)).map((b) => {
      const t = h('input', { type: 'text', value: b.title, 'aria-label': `Bookmark title, page ${nOf(b.page)}`, style: 'width:220px' });
      t.addEventListener('change', () => commit((s) => { const x = s.bookmarks.find((y) => y.id === b.id); if (x) x.title = t.value; }));
      const pg = h('select', { 'aria-label': 'Bookmark page', onchange: (e) => commit((s) => { const x = s.bookmarks.find((y) => y.id === b.id); if (x) x.page = +e.target.value; }) },
        state.pages.map((p, i) => h('option', { value: String(p.id), selected: p.id === b.page ? true : undefined }, `Page ${i + 1}`)));
      const lv = h('input', { type: 'checkbox', checked: b.level ? true : undefined, 'aria-label': 'Under the bookmark above', onchange: (e) => commit((s) => { const x = s.bookmarks.find((y) => y.id === b.id); if (x) x.level = e.target.checked ? 1 : 0; }) });
      return h('div', { class: 'bar' }, t, pg, h('label', { class: 'opt' }, lv, ' indent'), h('button', { type: 'button', class: 'ico', 'aria-label': 'Remove bookmark', onclick: () => commit((s) => { s.bookmarks = s.bookmarks.filter((y) => y.id !== b.id); }) }, '✕'));
    });
    const add = () => { const pg = state.pages.find((p) => p.id === current) || state.pages[0]; if (!pg) return; bmOpen = true; commit((s) => s.bookmarks.push({ id: uid(), page: pg.id, title: `Page ${pageIndex(pg.id) + 1}`, level: 0 })); };
    const perFile = () => {
      bmOpen = true;
      commit((s) => {
        let last = null;
        for (const p of s.pages) {
          const file = files.get(p.f);
          if (file.blank || p.f === last) { if (!file.blank) last = p.f; continue; }
          last = p.f;
          if (!s.bookmarks.some((b) => b.page === p.id)) s.bookmarks.push({ id: uid(), page: p.id, title: file.name.replace(/\.pdf$/i, ''), level: 0 });
        }
      });
    };
    const d = h('details', { class: 'ws-info', open: bmOpen || rows.length ? true : undefined }, h('summary', {}, `Bookmarks${rows.length ? ` (${rows.length})` : ''}`), ...rows,
      h('div', { class: 'bar' }, h('button', { type: 'button', onclick: add }, '+ Bookmark the selected page'), h('button', { type: 'button', onclick: perFile }, 'One for each file')),
      h('p', { class: 'sample' }, 'Bookmarks show in the side panel of PDF readers, in this order, to jump to each part of a long document. Indent puts a bookmark under the one above it.'));
    d.addEventListener('toggle', () => { bmOpen = d.open; });
    return d;
  };
  // The password is never kept in the undo history.
  let pwValue = '';

  // ============ Mode panels ============
  const note = h('div');
  const formNote = h('div');
  const TOOLS = [['text', 'Text'], ['check', '✓ Tick'], ['cross', '✗ Cross'], ['box', 'White-out'], ['outline', 'Box']];
  const MARKUP = [['highlight', 'Highlight'], ['underline', 'Underline'], ['strike', 'Strikeout'], ['note', '🗨 Note'], ['link', '🔗 Link']];
  const DRAWS = [['ink', '✎ Pen'], ['line', 'Line'], ['arrow', 'Arrow'], ['ellipse', 'Circle']];
  const FORMS = [['f-text', 'Text field'], ['f-multi', 'Paragraph'], ['f-date', 'Date'], ['f-check', 'Checkbox'], ['f-drop', 'Dropdown']];
  const toolBtn = ([k, l]) => h('button', { type: 'button', 'data-t': k, onclick: () => { tool = k; syncTools(); } }, l);
  const toolBtns = TOOLS.map(toolBtn);
  const markupBtns = MARKUP.map(toolBtn), drawBtns = DRAWS.map(toolBtn), formBtns = FORMS.map(toolBtn);
  const HINTS = {
    text: 'Click the page where the text goes, then type. To change existing text, cover it with White-out and type on top.',
    check: 'Click to place a tick.', cross: 'Click to place a cross.',
    box: 'Click to cover something with white. White-out hides but does not remove: use Redact for private details.',
    outline: 'Click to draw a box around something; drag its corner to resize.',
    image: 'Choose a picture, such as a logo, a stamp or a photo: it goes in the middle of the page. With Image selected, a click on another page places it there too.',
    highlight: 'Drag across the text to highlight it; the highlight fits the lines of text. Highlights, underlines, strikeouts, notes and links are saved as real PDF comments, which other PDF readers can show, edit and remove.',
    underline: 'Drag across the text to underline it.', strike: 'Drag across the text to strike it out.',
    note: 'Click where the note goes and type it. Readers show it as a comment icon that opens.',
    link: 'Drag over the area to make clickable, then type a web address, an email address or a page number.',
    'f-text': 'Drag where the answer goes to add a fillable text field, then name it. Whoever receives the PDF can type in it in any PDF reader.',
    'f-multi': 'Drag a larger area for a paragraph answer (several lines).', 'f-date': 'Drag where the date goes.',
    'f-check': 'Click where the checkbox goes.', 'f-drop': 'Drag where the choice goes, then type the choices, separated by commas.',
    ink: 'Draw on the page with the pointer.', line: 'Drag from one end of the line to the other.', arrow: 'Drag from the tail to the point.', ellipse: 'Drag to draw a circle or oval, for example around something important.',
  };
  const toolHint = h('p', { class: 'sample ws-hint', 'aria-live': 'polite' });
  // Image: choosing a picture places it in the middle of the page; with the tool on, a click on a
  // page places it again (a logo or stamp on several pages).
  const imageInput = h('input', { type: 'file', id: 'wsimage', accept: 'image/*', hidden: true });
  const imageBtn = h('button', { type: 'button', 'data-t': 'image', onclick: () => imageInput.click() }, '🖼 Image');
  toolBtns.push(imageBtn);
  imageInput.addEventListener('change', async () => {
    const file = imageInput.files && imageInput.files[0];
    imageInput.value = '';
    if (!file) return;
    try {
      const im = { id: uid(), ...(await SIT.pictureFromFile(file)) };
      images.set(im.id, im);
      lastImage = im.id;
      tool = 'image'; syncTools();
      if (current) place('image', 0.5, 0.5);
    } catch (e) { note.replaceChildren(msg('bad', SIT.err(e))); }
  });

  const dateBtn = h('button', { type: 'button', title: 'Adds today’s date as text', onclick: () => place('text', 0.62, 0.82, new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'long', day: 'numeric' }).format(new Date())) }, '📅 Today’s date');
  // Tools in four groups; only the chosen group's tools show, and only the settings that apply.
  const GROUPS = [['add', 'Add', [...toolBtns, dateBtn]], ['markup', 'Mark up', markupBtns], ['draw', 'Draw', drawBtns], ['form', 'Form', formBtns]];
  const groupOf = (t) => (GROUPS.find(([, , bs]) => bs.some((b) => b.dataset.t === t)) || GROUPS[0])[0];
  let group = 'add';
  const groupBtns = GROUPS.map(([k, l, bs]) => h('button', { type: 'button', 'data-g': k, onclick: () => { if (group === k) return; group = k; tool = bs[0].dataset.t || 'text'; syncTools(); } }, l));
  const toolRow = h('div', { class: 'ws-toolrow' });
  const propsRow = h('div', { class: 'ws-toolrow ws-props' });
  const PROPS = (t) => (t === 'text' ? [...ts.el, size, colour] : ['check', 'cross', 'outline', 'highlight', 'underline', 'strike'].includes(t) ? [colour] : ['ink', 'line', 'arrow', 'ellipse'].includes(t) ? [colour, strokeSel] : []);
  const syncTools = () => {
    group = groupOf(tool);
    groupBtns.forEach((b) => { const on = b.dataset.g === group; SIT.pressed(b, on); b.setAttribute('aria-pressed', String(on)); });
    toolRow.replaceChildren(...GROUPS.find(([k]) => k === group)[2]);
    [...toolBtns, ...markupBtns, ...drawBtns, ...formBtns].forEach((b) => { const on = b.dataset.t === tool; SIT.pressed(b, on); b.setAttribute('aria-pressed', String(on)); });
    const props = PROPS(tool);
    propsRow.replaceChildren(...props);
    propsRow.hidden = !props.length;
    toolHint.textContent = HINTS[tool] || '';
  };
  const panels = {
    pages: h('div', {},
      h('div', { class: 'bar' },
        h('button', { type: 'button', onclick: () => addBlank() }, '+ Blank page'),
        SIT.filesButton('Insert PDFs after the selected page', 'application/pdf,.pdf', (fs) => addFiles(fs, false, pageIndex(current) + 1))),
      h('p', { class: 'sample ws-hint' }, 'Drag pages to reorder them, even between files. Blank pages and inserted PDFs go after the selected page. Click a page to edit it.')),
    edit: h('div', { class: 'ws-toolbox' },
      h('div', { class: 'ws-groups', role: 'group', 'aria-label': 'Tool groups' }, groupBtns),
      toolRow, propsRow, imageInput, toolHint),
    sign: h('div', { class: 'ws-toolbox' }, maker.el, h('p', { class: 'sample ws-hint' }, 'Click the page where the signature goes; drag to move, drag the corner to resize. It is a picture of your signature (an electronic signature), not a certificate-based digital signature.')),
    redact: h('div', { class: 'ws-toolbox' }, h('p', { class: 'sample ws-hint' }, 'Drag over what must go. Marked pages are rebuilt as pictures with those areas painted black, so the hidden text is removed from the file, not just covered.')),
    finish: finishPanel,
  };
  const MODES = [['pages', 'Pages'], ['edit', 'Edit'], ['sign', 'Sign'], ['redact', 'Redact'], ['finish', 'Finish']];
  const modeBtns = MODES.map(([k, l]) => h('button', { type: 'button', 'data-m': k, onclick: () => { mode = k; draw(); } }, l));

  // ============ Presets ============
  const PRESETS = {
    package: { label: 'Application package', steps: 'Add your documents, put the pages in order, then download: pages are numbered and the file is kept under 2 MB.', apply: (s) => Object.assign(s.finish, { numbers: true, numberFormat: 'Page {n} of {total}', numberPos: 'bottom-right', target: 2000 }), mode: 'pages' },
    sign: { label: 'Sign a document', steps: 'Make your signature, click where it goes, add the date if needed, then download.', apply: () => {}, mode: 'sign' },
    form: { label: 'Create a fillable form', steps: 'Choose Text field, Date, Checkbox or Dropdown under Form, drag on the page where each answer goes and name it, then download. The fields can be filled in any PDF reader.', apply: () => {}, mode: 'edit', tool: 'f-text' },
    scan: { label: 'Make a scan searchable', steps: 'Add your scanned PDF, choose the language of its text, then download: the text on the scanned pages can then be searched, selected and copied.', apply: (s) => { s.finish.ocr = true; }, mode: 'finish' },
    redact: { label: 'Share a statement safely', steps: 'Drag over account numbers and other private details on each page, then download. Document properties are removed too.', apply: () => {}, mode: 'redact' },
  };
  const presetSel = h('select', { 'aria-label': 'Start from a task', onchange: () => { const p = PRESETS[presetSel.value]; if (!p) { presetNote.replaceChildren(); return; } commit(p.apply); mode = p.mode; if (p.tool) { tool = p.tool; syncTools(); } presetNote.replaceChildren(msg('note', `${p.label}: ${p.steps}`)); draw(); } },
    h('option', { value: '' }, 'Start from a task…'), ...Object.entries(PRESETS).map(([k, p]) => h('option', { value: k }, p.label)));
  const presetNote = h('div');

  // ============ Summary and download ============
  const sumLine = h('p', { class: 'sample ws-sum', 'aria-live': 'polite' });
  const dl = h('button', { type: 'button', class: 'primary', onclick: () => exportPdf() }, 'Download PDF');
  const undoBtn = h('button', { type: 'button', title: 'Undo (Ctrl+Z)', onclick: undo }, '↶ Undo');
  const redoBtn = h('button', { type: 'button', title: 'Redo (Ctrl+Shift+Z)', onclick: redo }, '↷ Redo');
  const syncUndo = () => { undoBtn.disabled = !past.length; redoBtn.disabled = !future.length; };
  const counts = () => {
    const by = (k) => state.marks.filter((m) => m.kind === k && (k !== 'text' || m.text.trim())).length;
    return { pages: state.pages.length, files: fileList().length, edits: EDIT_KINDS.reduce((n, k) => n + by(k), 0), signs: by('sign'), images: by('image'), redact: by('redact'),
      markup: by('highlight') + by('underline') + by('strike'), notes: by('note'), links: by('link'), fields: by('field'), blank: state.pages.filter((p) => files.get(p.f).blank).length };
  };
  // The searchable layer uses the standard PDF font, which holds Western European letters only.
  const OCR_LANGS = SIT.OCR_LANGS.filter(([v]) => v !== 'hin');
  const batesLabel = (n) => `${F().batesPrefix}${String(Math.max(0, n)).padStart(F().batesDigits, '0')}`;
  const summary = () => {
    saveSoon();
    const c = counts();
    const f = F();
    const bits = [`${c.pages} page${c.pages === 1 ? '' : 's'}${c.files > 1 ? ` from ${c.files} files` : ''}`];
    if (c.edits) bits.push(`${c.edits} edit${c.edits === 1 ? '' : 's'}`);
    if (c.signs) bits.push(`${c.signs} signature${c.signs === 1 ? '' : 's'}`);
    if (c.images) bits.push(`${c.images} image${c.images === 1 ? '' : 's'}`);
    if (c.markup) bits.push(`${c.markup} highlight${c.markup === 1 ? '' : 's'}`);
    if (c.notes) bits.push(`${c.notes} note${c.notes === 1 ? '' : 's'}`);
    if (c.links) bits.push(`${c.links} link${c.links === 1 ? '' : 's'}`);
    if (c.fields) bits.push(`${c.fields} new form field${c.fields === 1 ? '' : 's'}`);
    const forms = fileList().filter((x) => x.form);
    if (forms.length) {
      const n = forms.reduce((t, x) => t + x.form.fields.filter((fl) => { const v = x.values[fl.name]; return fl.kind === 'checkbox' ? v === true : v && String(v).length; }).length, 0);
      const all = forms.reduce((t, x) => t + x.form.fields.length, 0);
      bits.push(`${n} of ${all} form fields filled`);
    }
    if (c.redact) bits.push(`${c.redact} redaction${c.redact === 1 ? '' : 's'}`);
    if (f.numbers) bits.push('page numbers');
    if (f.header.trim()) bits.push('header');
    if (f.footer.trim()) bits.push('footer');
    if (f.bates) bits.push(`Bates numbers from ${batesLabel(f.batesStart)}`);
    const nb = state.bookmarks.filter((b) => b.title.trim() && state.pages.some((p) => p.id === b.page)).length;
    if (nb) bits.push(`${nb} bookmark${nb === 1 ? '' : 's'}`);
    if (f.ocr) bits.push('scanned pages made searchable');
    if (f.watermark && f.watermarkText.trim()) bits.push(`watermark “${f.watermarkText.trim()}”`);
    if (f.target) bits.push(`under ${f.target >= 1000 ? f.target / 1000 + ' MB' : f.target + ' KB'}`);
    if (f.title.trim()) bits.push(`title “${f.title.trim()}”`);
    if (f.password) bits.push(pwValue ? 'password' : 'password (not set yet)');
    sumLine.textContent = 'Your PDF: ' + bits.join(' · ') + '.';
    dl.disabled = !c.pages || (f.password && !pwValue);
  };

  const EDIT_KINDS = ['text', 'check', 'cross', 'box', 'outline', 'ellipse', 'line', 'arrow', 'ink'];
  const ANNOT_KINDS = ['highlight', 'underline', 'strike', 'note', 'link'];
  // A link's target as typed: a page number ("3", "page 3"), an email address or a web address.
  const linkTarget = (t, pages) => {
    const v = (t || '').trim();
    const n = v.match(/^(?:p(?:age|\.)?\s*)?(\d+)$/i);
    if (n) { const p = +n[1]; if (p < 1 || p > pages) throw new Error(`A link points to page ${p}, but the PDF has ${pages} pages.`); return { dest_page: p }; }
    if (!v) throw new Error('A link has no address yet: type a web address or a page number in it, or remove it.');
    if (/^mailto:/i.test(v) || /^https?:\/\//i.test(v)) return { url: v };
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return { url: 'mailto:' + v };
    if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(v)) return { url: 'https://' + v };
    throw new Error(`“${v.slice(0, 40)}” is not a web address or a page number.`);
  };
  const LADDER = [[0, 82], [2000, 70], [1600, 60], [1400, 50], [1200, 42], [1000, 36], [800, 30], [600, 25]].map(([max_px, quality]) => ({ max_px, quality }));
  const progress = (t) => { status.replaceChildren(msg('note', t)); return SIT.tick(); };
  const exportPdf = async () => {
    const f = F();
    if (!state.pages.length) return;
    dl.disabled = true;
    try {
      // 1. The pages: files merged (only those used), then picked, ordered and turned.
      await progress('Putting the pages together…');
      const used = [...files.values()].filter((x) => state.pages.some((p) => p.f === x.id)); // blank pages included
      const offset = new Map();
      let at = 0, bytes;
      for (const x of used) { offset.set(x.id, at); at += x.pages; }
      // Forms that were filled in are filled and flattened first: the answers become part of the
      // pages, since putting pages together keeps the pages but not the form around them.
      const src = (x) => {
        if (!x.form || !x.dirty) return x.bytes;
        return api.fill(x.bytes, JSON.stringify(x.values), true);
      };
      if (used.length === 1) bytes = src(used[0]);
      else { const pk = SIT.pack(used.map((x) => ({ name: x.name, bytes: src(x) }))); bytes = api.merge(pk.blob, pk.lens, pk.names); }
      bytes = api.arrange(bytes, JSON.stringify(state.pages.map((pg) => ({ p: offset.get(pg.f) + pg.p, r: pg.r }))));
      const idx = new Map(state.pages.map((pg, i) => [pg.id, i + 1]));
      const marksOf = (kinds) => state.marks.filter((m) => kinds.includes(m.kind) && idx.has(m.page) && (m.kind !== 'text' || m.text.trim()));
      // 2. Redaction first: the marked pages become pictures with the areas painted black.
      const red = marksOf(['redact']);
      if (red.length) {
        const pages = [...new Set(red.map((m) => idx.get(m.page)))].sort((a, b) => a - b);
        const { pdf, task } = await SIT.openPdf(bytes);
        const picsOut = [];
        try {
          for (const [k, p] of pages.entries()) {
            await progress(`Redacting page ${p} (${k + 1} of ${pages.length})…`);
            const page = await pdf.getPage(p);
            const base = page.getViewport({ scale: 1, rotation: page.rotate });
            const width = Math.min(Math.round((base.width * 200) / 72), 3400);
            const { canvas } = await SIT.renderPage(pdf, p, width);
            const g = canvas.getContext('2d');
            g.fillStyle = '#000';
            for (const m of red.filter((x) => idx.get(x.page) === p)) g.fillRect(Math.floor(m.x * canvas.width), Math.floor(m.y * canvas.height), Math.ceil(m.w * canvas.width) + 1, Math.ceil(m.h * canvas.height) + 1);
            const jpg = await SIT.canvasBytes(canvas, 'image/jpeg', 0.9);
            if (!jpg) throw new Error('This browser could not make the page picture for redaction.');
            picsOut.push({ name: `p${p}.jpg`, bytes: jpg });
          }
        } finally { task.destroy(); }
        const pk = SIT.pack(picsOut);
        bytes = api.redact_pages(bytes, pk.blob, pk.lens, new Uint32Array(pages), true);
      }
      // 2b. Scanned pages (no text of their own, not redacted) get a searchable text layer.
      let ocrNote = null;
      if (f.ocr) {
        if (!OCR_LANGS.some(([v]) => v === f.ocrLang)) f.ocrLang = 'eng';
        const redacted = new Set(marksOf(['redact']).map((m) => idx.get(m.page)));
        const { pdf, task } = await SIT.openPdf(bytes);
        const layers = [];
        let words = 0;
        try {
          const todo = [];
          for (let p = 1; p <= pdf.numPages; p++) {
            if (redacted.has(p)) continue;
            const tc = await (await pdf.getPage(p)).getTextContent();
            if (!tc.items.some((i) => i.str && i.str.trim())) todo.push(p);
          }
          if (todo.length) {
            if (!SIT.ocr) await SIT.addScript(`/sandbox/ocr.js?v=${app.dataset.v || ''}`);
            const langs = [f.ocrLang || 'eng'];
            const eng = await SIT.ocr.engine(langs, (m) => status.replaceChildren(m));
            for (const [k, p] of todo.entries()) {
              const label = `Reading scanned page ${p} (${k + 1} of ${todo.length})…`;
              await progress(label);
              const page = await pdf.getPage(p);
              const base = page.getViewport({ scale: 1, rotation: page.rotate });
              const { canvas } = await SIT.renderPage(pdf, p, Math.min(Math.round((base.width * 300) / 72), 3000));
              const r = await SIT.ocr.read(eng, canvas, langs, { words: true, progress: (x) => status.replaceChildren(msg('note', `${label} ${Math.round(x)}%`)) });
              const ws = r.words.filter((w) => w.conf > 15 && !api.unsupported_chars(w.text)).map((w) => ({ t: w.text, b: [w.l / canvas.width, w.t / canvas.height, (w.l + w.w) / canvas.width, (w.t + w.h) / canvas.height] }));
              words += ws.length;
              layers.push({ page: p, words: ws });
            }
          }
          ocrNote = msg('note', todo.length ? `Read ${words} word${words === 1 ? '' : 's'} on ${todo.length} scanned page${todo.length === 1 ? '' : 's'}: they can now be searched and copied. Check important details, as text recognition can misread.` : 'No scanned pages to read: every page already has text.');
        } finally { task.destroy(); }
        if (layers.some((l) => l.words.length)) bytes = api.ocr_layer(bytes, JSON.stringify(layers));
      }
      // 3. Text, ticks, crosses, white-out, boxes, circles, lines and pen strokes.
      const edits = marksOf(EDIT_KINDS);
      if (edits.length) {
        await progress('Adding your edits…');
        bytes = api.edit(bytes, JSON.stringify(edits.map((m) => ({ page: idx.get(m.page), kind: m.kind, x: m.x, y: m.y, w: m.w, h: m.h, text: m.text || '', size: m.size || 12, color: m.color || '#111111', bold: !!m.bold, italic: !!m.italic, underline: !!m.underline, font: m.font || 'helvetica', widths: m.kind === 'text' ? ts.widths(m) : [], points: m.points || [], stroke: m.stroke || 0 }))));
      }
      // 4. Signatures and pictures, stamped on top (one pass; each placement names its picture).
      const signs = marksOf(['sign']);
      const pictures = marksOf(['image']).filter((m) => images.has(m.img));
      if (signs.length || pictures.length) {
        if (signs.length && !maker.sig) throw new Error('Your signature is empty: make it again in Sign, or remove the placed signatures.');
        await progress(signs.length ? 'Adding your signature…' : 'Adding your pictures…');
        const list = [];
        const indexOf = new Map(); // picture key -> index in list
        const pick = (key, bytes) => { if (!indexOf.has(key)) { indexOf.set(key, list.length); list.push({ name: `pic${list.length}`, bytes }); } return indexOf.get(key); };
        const { pdf, task } = await SIT.openPdf(bytes);
        const places = [];
        try {
          for (const m of [...signs, ...pictures]) {
            const page = await pdf.getPage(idx.get(m.page));
            const vp = page.getViewport({ scale: 1, rotation: page.rotate });
            const pt = (x, y) => vp.convertToPdfPoint(x * vp.width, y * vp.height);
            const image = m.kind === 'sign' ? pick('sign', maker.sig.png) : pick(`img${m.img}`, images.get(m.img).bytes);
            places.push({ page: idx.get(m.page), image, bl: pt(m.x, m.y + m.h), br: pt(m.x + m.w, m.y + m.h), tl: pt(m.x, m.y) });
          }
        } finally { task.destroy(); }
        const pk = SIT.pack(list);
        bytes = api.stamp(bytes, pk.blob, pk.lens, JSON.stringify(places));
      }
      // 4b. Highlights, notes and links: real PDF comments, which other readers can change.
      const annots = marksOf(ANNOT_KINDS);
      if (annots.length) {
        await progress('Adding highlights, notes and links…');
        bytes = api.annotate(bytes, JSON.stringify(annots.map((m) => ({
          page: idx.get(m.page), kind: m.kind, color: m.color || '#ffd400', contents: m.kind === 'note' ? (m.text || '') : '',
          rects: m.rects || [[m.x, m.y, m.x + m.w, m.y + m.h]],
          ...(m.kind === 'link' ? linkTarget(m.target, state.pages.length) : {}),
        }))));
      }
      // 4c. New form fields, fillable in any PDF reader.
      const nf = marksOf(['field']);
      if (nf.length) {
        await progress('Adding form fields…');
        bytes = api.add_fields(bytes, JSON.stringify(nf.map((m) => ({ page: idx.get(m.page), kind: m.ftype, name: m.name, rect: [m.x, m.y, m.x + m.w, m.y + m.h], options: (m.options || '').split(',').map((o) => o.trim()).filter(Boolean), required: !!m.required }))));
      }
      // 5 and 6. Page numbers, header and footer, Bates numbers and watermark, over the finished pages.
      // Lines at the same place are stacked (each further from the edge), never printed over each other.
      const nextMargin = {};
      const line = (format, position, extra = {}) => {
        const margin_mm = nextMargin[position] || 10;
        nextMargin[position] = margin_mm + 5;
        return api.page_numbers(bytes, JSON.stringify({ position, format, start: 1, size: 9, margin_mm, color: '#333333', bold: false, pages: '', pad: 0, ...extra }));
      };
      if (f.numbers) bytes = line(f.numberFormat, f.numberPos, { size: 10 });
      if (f.header.trim()) bytes = line(f.header.trim(), f.headerPos);
      if (f.footer.trim()) bytes = line(f.footer.trim(), f.footerPos);
      if (f.bates) bytes = line(`${f.batesPrefix.replace(/[{}]/g, '')}{n}`, 'bottom-right', { start: Math.max(0, f.batesStart | 0), pad: f.batesDigits, bold: true, size: 10 });
      if (f.watermark && f.watermarkText.trim()) bytes = api.watermark(bytes, JSON.stringify({ text: f.watermarkText.trim(), size: 0, angle: 45, opacity: 0.18, color: '#888888', bold: true, layout: 'center', behind: false, pages: '' }));
      // Bookmarks, in page order.
      const bms = state.bookmarks.filter((b) => idx.has(b.page) && b.title.trim()).map((b) => ({ title: b.title.trim(), page: idx.get(b.page), level: b.level ? 1 : 0 })); // in the list's order: indent means under the one above
      if (bms.length) bytes = api.set_outline(bytes, JSON.stringify(bms));
      // 7. Size: the gentlest compression that fits.
      let sizeNote = null;
      if (f.target) {
        const limit = f.target * 1000;
        if (bytes.length > limit) {
          const tried = {};
          const tryAt = async (i) => { if (!tried[i]) { await progress(`Fitting under ${f.target >= 1000 ? f.target / 1000 + ' MB' : f.target + ' KB'} (setting ${i + 1} of ${LADDER.length})…`); tried[i] = api.compress(bytes, JSON.stringify(LADDER[i])); } return tried[i]; };
          const last = await tryAt(LADDER.length - 1);
          if (last.length > limit) { bytes = last; sizeNote = msg('warn', `It could not get under the size limit: the smallest is ${SIT.size(last.length)}. Its size is mostly text and fonts, or remove some pages.`); }
          else {
            let lo = 0, hi = LADDER.length - 1;
            while (lo < hi) { const mid = (lo + hi) >> 1; if ((await tryAt(mid)).length <= limit) hi = mid; else lo = mid + 1; }
            bytes = await tryAt(lo);
          }
        }
      }
      // Document information (title, author, subject), when given.
      if (f.title.trim() || f.author.trim() || f.subject.trim()) bytes = api.set_info(bytes, JSON.stringify({ title: f.title, author: f.author, subject: f.subject, keywords: '' }));
      // 8. Password, last.
      if (f.password) {
        const random = new Uint8Array(48); crypto.getRandomValues(random);
        bytes = api.protect(bytes, JSON.stringify({ password: pwValue, owner_password: '', allow_print: true, allow_copy: true, allow_edit: false }), random);
        random.fill(0);
      }
      // Text drawn with the standard PDF font (typed text, form answers, header, footer, watermark)
      // cannot hold every character: say which became "?".
      const drawnText = [
        ...marksOf(['text']).map((m) => m.text),
        ...used.filter((x) => x.form && x.dirty).flatMap((x) => Object.values(x.values).filter((v) => typeof v === 'string')),
        f.header, f.footer, f.watermark ? f.watermarkText : '',
      ].join('');
      const odd = drawnText ? api.unsupported_chars(drawnText) : '';
      const oddNote = odd ? msg('warn', `These characters are not in the standard PDF font and were saved as “?”: ${odd}`) : null;
      const name = SIT.fileName((f.name || 'document').replace(/\.pdf$/i, ''), 'document') + '.pdf';
      SIT.save(bytes, name, 'application/pdf');
      status.replaceChildren(msg('ok', `Saved ${name}: ${SIT.size(bytes.length)}. ${sumLine.textContent.replace(/^Your PDF: /, '')}`), sizeNote, ocrNote, oddNote);
    } catch (e) {
      status.replaceChildren(msg('bad', SIT.err(e)));
    } finally { summary(); }
  };

  // A made-up scanned letter: a picture of a page, with no text in the file, for trying OCR.
  const sampleScan = async () => {
    const c = h('canvas', { width: '1275', height: '1650' });
    const g = c.getContext('2d');
    g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, 1275, 1650);
    g.save(); g.translate(637, 825); g.rotate(-0.006); g.translate(-637, -825);
    g.fillStyle = '#1b1b1b'; g.textBaseline = 'top';
    g.font = 'bold 44px Georgia, "Times New Roman", serif'; g.fillText('Notice of Rent Increase', 130, 160);
    g.font = '30px Georgia, "Times New Roman", serif';
    ['Dear Tenant,', '', 'This letter is to inform you that the monthly rent for', 'Apartment 4B will increase from $1,450 to $1,520,', 'starting on the first day of March.', '', 'Please contact the building office at 555-0142', 'if you have any questions about this notice.', '', 'Sincerely,', 'The Building Office', '', 'Sample letter, made up for StayInTab.'].forEach((t, i) => g.fillText(t, 130, 290 + i * 52));
    g.restore();
    const jpg = await SIT.canvasBytes(c, 'image/jpeg', 0.85);
    const blank = api.blank_pdf(612, 792, 1);
    const pk = SIT.pack([{ name: 'scan.jpg', bytes: jpg }]);
    return api.stamp(blank, pk.blob, pk.lens, JSON.stringify([{ page: 1, image: 0, bl: [0, 0], br: [612, 0], tl: [0, 792] }]));
  };

  // ============ Keep my work in this browser ============
  // Opt-in. The page that holds this frame saves it in this browser's own storage (IndexedDB) for
  // this site; nothing is sent anywhere. Files and pictures are saved once each; the plan on every
  // change. Not saved: the signature and the password.
  let keep = false, saveTimer = 0, saving = Promise.resolve();
  const stored = new Set();
  const keepBox = h('input', { type: 'checkbox', id: 'wskeep' });
  const keepNote = h('span', { class: 'sample' });
  const clearBtn = h('button', { type: 'button', hidden: true, onclick: () => forget('Saved work removed from this browser.') }, 'Clear saved work');
  const keepRow = h('div', { class: 'bar', hidden: true }, h('label', { class: 'opt', for: 'wskeep' }, keepBox, ' Keep my work in this browser'), clearBtn, keepNote);
  const restoreRow = h('div');
  const saveSoon = () => { if (!keep) return; clearTimeout(saveTimer); saveTimer = setTimeout(() => { saving = saving.then(persist, persist); }, 700); };
  const persist = async () => {
    if (!keep) return;
    try {
      for (const f of files.values()) if (!stored.has('file:' + f.id)) { await SIT.store('put', 'file:' + f.id, { id: f.id, name: f.name, bytes: f.bytes, pages: f.pages, sample: !!f.sample, blank: !!f.blank }); stored.add('file:' + f.id); }
      for (const im of images.values()) if (!stored.has('img:' + im.id)) { await SIT.store('put', 'img:' + im.id, { id: im.id, name: im.name, bytes: im.bytes, w: im.w, h: im.h, type: im.type || '' }); stored.add('img:' + im.id); }
      const values = {};
      for (const f of files.values()) if (f.form) values[f.id] = { values: f.values, dirty: f.dirty };
      await SIT.store('put', 'work', { v: 1, savedAt: Date.now(), state: clone(state), nextId, current, lastImage, files: [...files.keys()], images: [...images.keys()], values });
      keepNote.textContent = `Saved in this browser at ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`;
    } catch (e) { keepNote.textContent = 'Could not save in this browser: ' + SIT.err(e); }
  };
  const forget = async (text) => {
    keep = false; keepBox.checked = false; clearBtn.hidden = true; stored.clear(); clearTimeout(saveTimer);
    try { await saving; await SIT.store('clear'); keepNote.textContent = text; } catch (e) { keepNote.textContent = SIT.err(e); }
  };
  keepBox.addEventListener('change', () => {
    if (keepBox.checked) { keep = true; clearBtn.hidden = false; keepNote.textContent = 'Saving…'; saving = saving.then(persist, persist); }
    else forget('Not kept: saved work removed from this browser.');
  });
  const restore = async (w) => {
    try {
      const fl = [];
      for (const id of w.files) { const x = await SIT.store('get', 'file:' + id); if (!x) throw new Error('Part of the saved work is missing.'); fl.push(x); }
      const ims = [];
      for (const id of w.images) { const x = await SIT.store('get', 'img:' + id); if (x) ims.push(x); }
      files.clear(); images.clear(); pics.clear(); textCache.clear(); blanks.clear();
      for (const x of fl) {
        const f = { ...x };
        if (!f.blank) {
          const fi = SIT.parse(api.form_fields(f.bytes));
          if (fi.ok && fi.form.fields.length && !fi.form.dynamic_xfa) { f.form = fi.form; f.values = (w.values[f.id] && w.values[f.id].values) || {}; f.dirty = !!(w.values[f.id] && w.values[f.id].dirty); }
        }
        files.set(f.id, f); stored.add('file:' + f.id);
      }
      for (const x of ims) { images.set(x.id, { ...x, url: URL.createObjectURL(new Blob([x.bytes], { type: x.type || 'image/png' })) }); stored.add('img:' + x.id); }
      state = w.state; state.bookmarks ||= [];
      SIT.ownData(); // your saved work is your own: the drop box gives way to the normal bar
      nextId = w.nextId; current = w.current; lastImage = w.lastImage;
      past.length = 0; future.length = 0; fixCurrent();
      keep = true; keepBox.checked = true; clearBtn.hidden = false;
      restoreRow.replaceChildren(msg('ok', 'Your saved work is back. Make your signature again if you had placed one; the password is never saved.'));
      draw();
    } catch (e) { restoreRow.replaceChildren(msg('bad', SIT.err(e))); }
  };
  const offerRestore = async () => {
    if (!(await SIT.storeReady(2000))) return;
    keepRow.hidden = false;
    let w = null;
    try { w = await SIT.store('get', 'work'); } catch { return; }
    if (!w || w.v !== 1) return;
    const when = new Date(w.savedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
    const n = w.state.pages.length;
    restoreRow.replaceChildren(h('div', { class: 'msg note' }, `You have work saved in this browser from ${when} (${n} page${n === 1 ? '' : 's'}). `,
      h('button', { type: 'button', class: 'primary', onclick: () => restore(w) }, 'Continue where I left off'), ' ',
      h('button', { type: 'button', onclick: () => { restoreRow.replaceChildren(); forget('Saved work removed from this browser.'); } }, 'Discard it')));
  };

  // ============ Layout ============
  const stageWrap = h('div', { class: 'stagewrap ws-view' }, stage);
  const viewBar = h('div', { class: 'bar' }, prevBtn, pageLabel, nextBtn);
  const center = h('div', { class: 'ws-center' });
  const main = h('div', { class: 'ws-main' }, h('div', { class: 'ws-side' }, panel), center);
  // Before your own file: one large drop box. After: the slim bar with Add PDFs and the rest.
  const zone = SIT.dropZone(SIT.filesButton('Open PDFs', 'application/pdf,.pdf', (fs) => addFiles(fs, false)), 'Drop PDFs here to edit, sign, merge or organize them', 'One or several. Everything happens on this device; nothing is uploaded.', { once: true });
  const fileBar = h('div', { class: 'bar' }, h('span', { class: 'own-only' }, SIT.filesButton('Add PDFs', 'application/pdf,.pdf', (fs) => addFiles(fs, false))), presetSel, h('span', { class: 'grow' }), undoBtn, redoBtn, dl);
  function draw() {
    modeBtns.forEach((b) => { const on = b.dataset.m === mode; SIT.pressed(b, on); b.setAttribute('aria-pressed', String(on)); });
    for (const [k, p] of Object.entries(panels)) p.hidden = k !== mode;
    if (mode === 'finish') drawFinish();
    drawPanel();
    // The page view in every mode but Pages, where the list is the work area.
    center.replaceChildren(...(mode === 'pages' ? [] : [viewBar, note, formNote, stageWrap]));
    main.classList.toggle('ws-pagesmode', mode === 'pages');
    if (mode !== 'pages') drawView();
    syncUndo();
    summary();
  }
  addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
    if (e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    if (e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
  });

  app.append(
    zone, h('p', { class: 'sample sit-example' }, SIT.sampleHint('Example: two made-up sample files')),
    fileBar, restoreRow, presetNote,
    h('div', { class: 'ws-tabs', role: 'group', 'aria-label': 'What to do' }, modeBtns),
    h('div', { class: 'ws-tools' }, ...Object.values(panels)),
    main,
    sumLine, status, keepRow,
    h('p', { class: 'sample' }, 'Nothing changes until you download, so undo and redo work across everything. ', SIT.sampleHint('Two made-up sample files are loaded to try.')));
  syncTools();
  maker.typeNow();
  addFiles([{ name: 'sample-agreement.pdf', bytes: api.sample_pdf('Agreement', 3) }, { name: 'sample-id.pdf', bytes: api.sample_pdf('Attachment', 2) }], true);
  past.length = 0; // opening the samples is not something to undo
  if (P.mode && panels[P.mode]) mode = P.mode;
  // A page that starts from a task (Create a fillable form, OCR PDF).
  if (P.task && PRESETS[P.task]) {
    const p = PRESETS[P.task];
    if (P.task === 'scan') { state.pages = []; current = null; }
    p.apply(state); mode = p.mode; if (p.tool) tool = p.tool; syncTools();
    presetSel.value = P.task;
    presetNote.replaceChildren(msg('note', `${p.label}: ${p.steps}`));
    past.length = 0;
  }
  draw();
  if (P.task === 'scan') sampleScan().then((bytes) => { addFiles([{ name: 'sample-scanned-letter.pdf', bytes }], true); past.length = 0; draw(); });
  offerRestore();
});
