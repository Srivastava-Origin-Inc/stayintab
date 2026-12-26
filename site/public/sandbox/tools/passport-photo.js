SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset || {};
  // Photo rules from each government's own pages (sizes and chin-to-crown head height, in mm).
  // Prints are made at 300 dots per inch.
  const SPECS = {
    us: { name: 'US passport or visa (2 × 2 in)', w: 50.8, h: 50.8, head: [25.4, 34.9], bg: 'white', note: 'White or off-white background. The State Department’s digital image rules ask for a square photo of at least 600 × 600 pixels, which this is.' },
    canada: { name: 'Canada passport (50 × 70 mm)', w: 50, h: 70, head: [31, 36], bg: 'white', note: 'Plain white or light background. Paper applications need two identical prints, with the photographer’s name, address and the date on the back of one.' },
    uk: { name: 'UK passport (35 × 45 mm)', w: 35, h: 45, head: [29, 34], bg: 'grey', note: 'Plain cream or light grey background. For an online application, upload the digital photo. Printed photos for paper forms must not be cut from a larger print.' },
    // Indian missions' notices for Passport Seva 2.0 (ICAO photos, from September 2025): 630 × 810
    // pixels, white background, face 80–85% of the photo, which on 45 mm is 36–38 mm.
    india: { name: 'India passport (35 × 45 mm, 630 × 810 px)', w: 35, h: 45, head: [36, 38], bg: 'white', px: [630, 810], note: 'Plain white background, face 80–85% of the photo, head and top of the shoulders. Online applications (Passport Seva and Indian missions) take a 630 × 810 pixel photo: this file is that size, and prints at 35 × 45 mm.' },
    schengen: { name: 'Schengen visa (35 × 45 mm)', w: 35, h: 45, head: [32, 36], bg: 'grey', note: 'Light, plain background. Consulates differ in small details; check the one you apply to.' },
    generic: { name: 'Passport size (35 × 45 mm)', w: 35, h: 45, head: [32, 36], bg: 'white', note: 'The common 35 × 45 mm size used for many passports, visas and forms. Check the exact rules of the form you are filling in.' },
  };
  const DPI = 300;
  const px = (mm) => Math.round((mm / 25.4) * DPI);
  let key = SPECS[P.country] ? P.country : 'us';
  const spec = () => SPECS[key];

  let src = null; // {name, img, sample}
  let face = null; // {cx, crown, chin} in source pixels: where the head is
  let cut = null; // {bg, rgba}: the photo with its background replaced
  let alpha = null; // the AI cut-out's alpha for src
  let zoom = 1, dx = 0, dy = 0; // adjustments, dx/dy in output millimetres

  const countrySel = h('select', { id: 'country', 'aria-label': 'Which photo' }, Object.entries(SPECS).map(([k, s]) => h('option', { value: k, selected: k === key }, s.name)));
  const bgSel = h('select', { id: 'bg', 'aria-label': 'Background' }, [['keep', 'Background: keep as taken'], ['white', 'Background: white'], ['grey', 'Background: light grey']].map(([v, l]) => h('option', { value: v }, l)));
  const zoomIn = h('input', { type: 'range', id: 'zoom', min: '50', max: '200', value: '100', 'aria-label': 'Zoom', style: 'flex:1;min-width:140px' });
  const status = h('div');
  const rules = h('p', { class: 'sample' });
  const canvas = h('canvas', { id: 'preview', style: 'max-width:100%;border:1px solid var(--line);border-radius:6px;touch-action:none;cursor:grab;background:#fff', 'aria-label': 'The photo as it will be printed, with guide lines. Drag to move.' });
  const guideNote = h('p', { class: 'sample' });
  const faceBtn = h('button', { type: 'button', onclick: () => findFace() }, 'Find my face again');
  const dlPhoto = h('button', { type: 'button', class: 'primary', disabled: true, onclick: () => savePhoto() }, 'Download photo');
  const dlSheet = h('button', { type: 'button', disabled: true, onclick: () => saveSheet() }, 'Download 4 × 6 in print sheet');
  const sheetNote = h('span', { class: 'sample' });

  // Where the head goes: centred, the top of the head 35% of the free height below the top edge.
  const layout = () => {
    const s = spec();
    const head = (s.head[0] + s.head[1]) / 2;
    const top = (s.h - head) * 0.35;
    // Most documents are printed at 300 dpi; a document with its own pixel size (India) uses that.
    return { s, head, top, W: s.px ? s.px[0] : px(s.w), H: s.px ? s.px[1] : px(s.h) };
  };

  // Draw the photo at output size `W × H` pixels onto context g, at k output pixels per mm.
  const paintPhoto = (g, W, H) => {
    const { s, head, top } = layout();
    const k = W / s.w;
    const f = face || { cx: src.img.w / 2, crown: src.img.h * 0.15, chin: src.img.h * 0.65 };
    const scale = ((head * k) / Math.max(1, f.chin - f.crown)) * zoom; // output px per source px
    const ox = W / 2 + dx * k - f.cx * scale;
    const oy = (top + dy) * k - f.crown * scale;
    const fill = bgSel.value === 'grey' ? '#e6e6e6' : '#ffffff';
    g.fillStyle = fill; g.fillRect(0, 0, W, H);
    g.imageSmoothingQuality = 'high';
    g.drawImage(cut && cut.bg === bgSel.value ? cut.bitmap : src.img.bitmap, ox, oy, src.img.w * scale, src.img.h * scale);
    return scale;
  };

  const render = () => {
    if (!src) return;
    const { s, head, top } = layout();
    const W = 360, H = Math.round((360 * s.h) / s.w), k = W / s.w;
    canvas.width = W; canvas.height = H;
    const g = canvas.getContext('2d');
    const scale = paintPhoto(g, W, H);
    // Guides: the top of the head on the upper line, the chin inside the green band.
    const y0 = top * k, yMin = (top + s.head[0]) * k, yMax = (top + s.head[1]) * k;
    g.fillStyle = 'rgba(16,160,90,.18)'; g.fillRect(0, yMin, W, yMax - yMin);
    g.strokeStyle = 'rgba(16,140,80,.9)'; g.setLineDash([6, 4]); g.lineWidth = 1.5;
    for (const y of [y0, yMin, yMax]) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W / 2, H); g.stroke();
    g.setLineDash([]);
    g.strokeStyle = 'rgba(16,140,80,.6)'; g.beginPath(); g.ellipse(W / 2, (top + head / 2) * k, head * k * 0.36, (head * k) / 2, 0, 0, 7); g.stroke();
    guideNote.textContent = `Top of the head (not the hair above it) on the upper line, chin inside the green band: a head ${s.head[0]}–${s.head[1]} mm from chin to crown. Drag the photo to move it; use Zoom to size it.`;
    // Enough pixels? Each output pixel should come from at least two-thirds of a source pixel.
    const fullScale = scale * (layout().W / W);
    if (!src.sample) status.replaceChildren(...(fullScale > 1.5 ? [msg('note', 'The photo is enlarged a lot to fit, so it may print soft. A photo taken closer, or at a higher resolution, will look sharper.')] : []));
  };

  const sync = () => {
    const s = spec();
    const { W, H } = layout();
    rules.textContent = `${s.name}: printed ${s.w} × ${s.h} mm (the photo file is ${W} × ${H} pixels), head ${s.head[0]}–${s.head[1]} mm from chin to crown. ${s.note}`;
  };

  // ---- Finding the face (a model that runs in this tab) ----
  const findFace = async () => {
    if (!src || src.sample) return;
    const forSrc = src; // a different photo opened meanwhile makes this result stale
    faceBtn.disabled = true;
    status.replaceChildren(msg('note', 'Finding your face (the face finder loads once, about 3 MB)…'));
    await SIT.settle();
    try {
      const eng = await SIT.workerEngine('sit-face', 'sitFace', ['detect']);
      const kk = Math.min(1, 1600 / Math.max(src.img.w, src.img.h));
      let w = src.img.w, hh = src.img.h, rgba;
      const c = h('canvas', { width: String(Math.round(w * kk)), height: String(Math.round(hh * kk)) });
      const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(src.img.bitmap, 0, 0, c.width, c.height);
      rgba = new Uint8Array(g.getImageData(0, 0, c.width, c.height).data.buffer);
      const r = SIT.parse(await eng.calls.detect(rgba, c.width, c.height, JSON.stringify({ threshold: 0.7, tiles: false })));
      if (src !== forSrc) return;
      if (!r.ok) throw new Error(r.error);
      if (!r.faces.length) {
        face = null;
        status.replaceChildren(msg('note', 'No face found. Use Zoom and drag the photo so the head fits the lines.'));
      } else {
        const f = r.faces.slice().sort((a, b) => (b.x1 - b.x0) * (b.y1 - b.y0) - (a.x1 - a.x0) * (a.y1 - a.y0))[0];
        const fh = (f.y1 - f.y0) / kk;
        // The face finder's box runs from about the brows to the chin; the head, chin to crown,
        // is about 1.45 times its height.
        const chin = f.y1 / kk + fh * 0.03;
        face = { cx: ((f.x0 + f.x1) / 2) / kk, chin, crown: chin - fh * 1.45 };
        zoom = 1; dx = 0; dy = 0; zoomIn.value = '100';
        status.replaceChildren(msg(r.faces.length > 1 ? 'note' : 'ok', r.faces.length > 1
          ? 'More than one face found: the largest is used. A passport photo should show only you.'
          : 'Face found and placed. Check the lines and adjust if needed: the top of the head is estimated.'));
      }
    } catch (e) { if (src === forSrc) status.replaceChildren(msg('bad', SIT.err(e))); }
    faceBtn.disabled = false;
    render(); // also after a failure, so the preview always shows the photo that will be saved
  };

  // ---- Background (the AI cut-out, run once per photo) ----
  const applyBg = async () => {
    if (!src || bgSel.value === 'keep') { render(); return; }
    if (cut && cut.bg === bgSel.value) { render(); return; }
    const forSrc = src; // results for a photo that has since been replaced are dropped
    try {
      if (!alpha) {
        status.replaceChildren(msg('note', 'Separating you from the background (the AI model loads once, about 6.5 MB)…'));
        await SIT.settle();
        const { calls } = await SIT.workerEngine('sit-bgai', 'sitAi', ['warm_up', 'detect', 'compose']);
        await calls.warm_up();
        const det = await calls.detect(forSrc.img.rgba, forSrc.img.w, forSrc.img.h);
        if (src !== forSrc) return;
        const a = await calls.compose(forSrc.img.rgba, forSrc.img.w, forSrc.img.h, det, JSON.stringify({ refine: true, fill: true, level: 0.5 }));
        if (src !== forSrc) return;
        alpha = a;
      }
      const fill = bgSel.value === 'grey' ? [230, 230, 230] : [255, 255, 255];
      const out = new Uint8ClampedArray(src.img.rgba);
      for (let i = 0; i < alpha.length; i++) {
        const a = alpha[i] / 255, j = i * 4;
        out[j] = out[j] * a + fill[0] * (1 - a); out[j + 1] = out[j + 1] * a + fill[1] * (1 - a); out[j + 2] = out[j + 2] * a + fill[2] * (1 - a); out[j + 3] = 255;
      }
      const bitmap = await createImageBitmap(new ImageData(out, src.img.w, src.img.h));
      if (src !== forSrc) return;
      cut = { bg: bgSel.value, bitmap };
      status.replaceChildren(msg('ok', 'Background replaced, in this tab. Check the edges around the hair.'));
    } catch (e) { if (src === forSrc) status.replaceChildren(msg('bad', SIT.err(e))); }
    render();
  };

  // ---- Files ----
  const baseName = () => SIT.fileName((src && !src.sample ? src.name.replace(/\.[^.]+$/, '') : 'passport') + '-' + key, 'passport-photo');
  const photoCanvas = () => {
    const { W, H } = layout();
    const c = h('canvas', { width: String(W), height: String(H) });
    paintPhoto(c.getContext('2d'), W, H);
    return c;
  };
  const jpeg = (c, dpi) => {
    const g = c.getContext('2d', { willReadFrequently: true });
    const rgba = new Uint8Array(g.getImageData(0, 0, c.width, c.height).data.buffer);
    return api.process(rgba, c.width, c.height, JSON.stringify({ format: 'jpeg', quality: 95, progressive: false, dpi }));
  };
  // The resolution that makes the photo file print at the document's size in millimetres.
  const photoDpi = () => { const { s, W } = layout(); return Math.round(W / (s.w / 25.4)); };
  const savePhoto = () => {
    try { const c = photoCanvas(); SIT.save(jpeg(c, photoDpi()), `${baseName()}.jpg`, 'image/jpeg'); } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); }
  };
  // As many copies as fit on a 4 × 6 in print (portrait), up to 3 mm apart (closer when that fits
  // one more, as 2 × 2 in photos do: six exactly fill the sheet), with light cut lines.
  const sheetLayout = () => {
    const { s } = layout();
    const SW = 4 * 25.4, SH = 6 * 25.4;
    const cols = Math.max(1, Math.floor(SW / s.w + 1e-6)), rows = Math.max(1, Math.floor(SH / s.h + 1e-6));
    const gx = cols > 1 ? Math.min(3, Math.max(0, SW - cols * s.w) / (cols - 1)) : 0, gy = rows > 1 ? Math.min(3, Math.max(0, SH - rows * s.h) / (rows - 1)) : 0;
    return { SW, SH, gx, gy, cols, rows, n: cols * rows };
  };
  const saveSheet = () => {
    try {
      const { s } = layout();
      const { SW, SH, gx, gy, cols, rows } = sheetLayout();
      const c = h('canvas', { width: String(px(SW)), height: String(px(SH)) });
      const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      const one = photoCanvas();
      const x0 = (SW - cols * s.w - (cols - 1) * gx) / 2, y0 = (SH - rows * s.h - (rows - 1) * gy) / 2;
      g.strokeStyle = '#bbb'; g.lineWidth = 1;
      for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
        const x = px(x0 + q * (s.w + gx)), y = px(y0 + r * (s.h + gy));
        // Each copy at its printed size on the 300 dpi sheet, whatever the photo file's pixels.
        const w = px(s.w), hh = px(s.h);
        g.drawImage(one, x, y, w, hh);
        g.strokeRect(x - 0.5, y - 0.5, w + 1, hh + 1);
      }
      SIT.save(jpeg(c, DPI), `${baseName()}-4x6-sheet.jpg`, 'image/jpeg');
    } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); }
  };

  const open = async (f, sample) => {
    try {
      const img = await SIT.decodeImage(f.bytes, f.type || '');
      src = { name: f.name || 'photo', img, sample };
      cut = null; alpha = null; face = sample ? f.face : null; zoom = 1; dx = 0; dy = 0; zoomIn.value = '100';
      dlPhoto.disabled = dlSheet.disabled = false;
      if (!sample) { SIT.ownData(); if (bgSel.value !== 'keep') await applyBg(); await findFace(); } else render();
    } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); }
  };

  // Drag to move: pointer movement in preview pixels, turned into output millimetres.
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => { if (!src) return; drag = { x: e.clientX, y: e.clientY, dx, dy }; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing'; });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const mmPerPx = spec().w / canvas.getBoundingClientRect().width;
    dx = drag.dx + (e.clientX - drag.x) * mmPerPx; dy = drag.dy + (e.clientY - drag.y) * mmPerPx;
    render();
  });
  const endDrag = () => { drag = null; canvas.style.cursor = 'grab'; };
  canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);
  // Arrow keys move it by half a millimetre.
  canvas.tabIndex = 0;
  canvas.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: [-0.5, 0], ArrowRight: [0.5, 0], ArrowUp: [0, -0.5], ArrowDown: [0, 0.5] }[e.key];
    if (!step) return;
    e.preventDefault(); dx += step[0]; dy += step[1]; render();
  });
  zoomIn.addEventListener('input', () => { zoom = +zoomIn.value / 100; render(); });
  countrySel.addEventListener('change', () => {
    key = countrySel.value; dx = 0; dy = 0;
    sync(); sheetNote.textContent = `${sheetLayout().n} copies per sheet.`;
    if (bgSel.value !== 'keep' && bgSel.value !== spec().bg) { bgSel.value = spec().bg; applyBg(); } else render();
  });
  bgSel.addEventListener('change', () => applyBg());

  app.append(
    h('div', { class: 'bar' }, countrySel),
    rules,
    h('div', { class: 'bar' }, SIT.fileButton('Open your photo', 'image/*', (f) => open(f, false), true), bgSel, faceBtn),
    h('p', { class: 'sample' }, SIT.sampleHint('An illustrated sample is shown. Open a photo of yourself, taken straight on against a plain wall, in even light.')),
    status,
    h('div', { style: 'display:flex;gap:18px;flex-wrap:wrap;align-items:flex-start' },
      canvas,
      h('div', { style: 'flex:1;min-width:220px' },
        h('div', { class: 'bar' }, h('span', { class: 'opt' }, 'Zoom'), zoomIn),
        guideNote,
        h('div', { class: 'bar' }, dlPhoto),
        h('div', { class: 'bar' }, dlSheet), sheetNote,
        h('p', { class: 'sample' }, 'The photo file records its printed size, so it prints at the right size. Print the sheet on 4 × 6 in (10 × 15 cm) photo paper at 100%, not “fit to page”, then cut along the lines.'))),
    h('p', { class: 'sample' }, 'Your photo never leaves this tab: the face finder and the background remover run here. Rules change; check the official page for your document before you apply.'));

  // An illustrated sample (a drawn head, not a person), with its head position known.
  const sample = () => {
    const W = 900, H = 1200;
    const c = h('canvas', { width: String(W), height: String(H) });
    const g = c.getContext('2d');
    g.fillStyle = '#d9dde3'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#3b4a63'; g.beginPath(); g.ellipse(W / 2, H * 1.02, W * 0.42, H * 0.3, 0, 0, 7); g.fill(); // shoulders
    g.fillStyle = '#e0b48f'; g.fillRect(W / 2 - 55, H * 0.58, 110, 120); // neck
    g.beginPath(); g.ellipse(W / 2, H * 0.42, 170, 220, 0, 0, 7); g.fill(); // face
    g.fillStyle = '#4a3326'; g.beginPath(); g.ellipse(W / 2, H * 0.30, 185, 120, 0, Math.PI, 0); g.fill(); // hair
    g.fillStyle = '#2b2b2b'; for (const x of [-62, 62]) { g.beginPath(); g.ellipse(W / 2 + x, H * 0.41, 16, 11, 0, 0, 7); g.fill(); }
    g.strokeStyle = '#9b5d4a'; g.lineWidth = 7; g.beginPath(); g.arc(W / 2, H * 0.47, 60, 0.25 * Math.PI, 0.75 * Math.PI); g.stroke();
    g.fillStyle = 'rgba(0,0,0,.55)'; g.font = '600 34px sans-serif'; g.fillText('Illustrated sample', 30, H - 40);
    return { canvas: c, face: { cx: W / 2, crown: H * 0.42 - 220, chin: H * 0.42 + 220 } };
  };
  sync();
  sheetNote.textContent = `${sheetLayout().n} copies per sheet.`;
  const smp = sample();
  SIT.canvasBytes(smp.canvas, 'image/png').then((bytes) => { if (!src) open({ name: 'sample.png', type: 'image/png', bytes, face: smp.face }, true); });
});
