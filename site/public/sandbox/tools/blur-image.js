SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset || {};
  let src = null; // {name, bytes, type, img, sample}
  let areas = []; // {x, y, w, h, ellipse} as fractions of the picture
  let mode = P.mode || 'blur';
  let small = null; // the picture at preview size {w, h, rgba}
  let out = null;

  // ---- Controls ----
  const MODES = [['blur', 'Blur'], ['pixelate', 'Pixelate'], ['fill', 'Solid box']];
  const modeBtns = MODES.map(([k, l]) => h('button', { type: 'button', 'data-m': k, onclick: () => { mode = k; schedule(); } }, l));
  const strength = h('input', { type: 'range', id: 'strength', min: '1', max: '100', value: '55', 'aria-label': 'Strength' });
  const strOut = h('span', { class: 'mono' });
  const fillColour = h('input', { type: 'color', id: 'fill', value: '#000000', 'aria-label': 'Box colour', hidden: true });
  const oval = h('input', { type: 'checkbox', id: 'oval', checked: !!P.faces });
  const invert = h('input', { type: 'checkbox', id: 'invert' });
  const facesBtn = h('button', { type: 'button', class: P.faces ? 'primary' : null, onclick: () => findFaces() }, 'Find faces');
  const clearBtn = h('button', { type: 'button', onclick: () => { areas = []; drawBoxes(); schedule(); } }, 'Clear areas');
  const format = h('select', { id: 'format', 'aria-label': 'Format' }, [['same', 'Format: same as original'], ['jpeg', 'JPEG'], ['png', 'PNG'], ['webp', 'WebP']].map(([v, l]) => h('option', { value: v }, l)));
  const quality = h('input', { type: 'range', id: 'quality', min: '40', max: '100', value: '90', 'aria-label': 'Quality' });
  const qOut = h('span', { class: 'mono' }, '90');
  const qRow = h('span', { class: 'bar', style: 'margin:0' }, h('label', { class: 'opt', for: 'quality' }, 'Quality'), quality, qOut);
  const status = h('div');
  const faceNote = h('div');
  const dl = h('button', { type: 'button', class: 'primary', disabled: true, onclick: () => out && SIT.save(out.bytes, out.name, SIT.typeFor[out.fmt]) }, 'Download');
  const dlInfo = h('span', { class: 'sample' });
  const fileLabel = h('span', { class: 'fn', style: 'font-weight:600' });

  const canvas = h('canvas', { 'aria-label': 'Preview. Drag on the picture to mark an area.' });
  const stage = h('div', { class: 'stage hidestage' }, canvas);

  const verb = () => ({ blur: 'blurred', pixelate: 'pixelated', fill: 'covered' }[mode]);
  const fmtOf = () => {
    if (format.value !== 'same') return format.value;
    const b = src.bytes;
    return b[0] === 0xff && b[1] === 0xd8 ? 'jpeg' : b[0] === 0x89 && b[1] === 0x50 ? 'png' : /webp/.test(src.type) ? 'webp' : 'jpeg';
  };
  const opts = (w, hh) => ({
    areas: areas.map((a) => ({ x: a.x * w, y: a.y * hh, w: a.w * w, h: a.h * hh, ellipse: a.ellipse })),
    mode, strength: +strength.value, color: fillColour.value, invert: invert.checked,
  });
  const sync = () => {
    modeBtns.forEach((b) => b.classList.toggle('primary', b.dataset.m === mode));
    fillColour.hidden = mode !== 'fill';
    strength.parentElement && (strength.disabled = mode === 'fill');
    strOut.textContent = mode === 'fill' ? '' : strength.value;
    qRow.hidden = !src || fmtOf() === 'png' || (fmtOf() === 'webp' && !SIT.canWebp);
  };

  // ---- Preview with the areas as boxes you can move, resize and remove ----
  const drawPreview = () => {
    if (!small) return;
    canvas.width = small.w; canvas.height = small.h;
    let px = small.rgba;
    if (areas.length || invert.checked) {
      try { px = api.hide_areas(small.rgba, small.w, small.h, JSON.stringify(opts(small.w, small.h))); } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); }
    }
    canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(px.buffer, px.byteOffset, px.length), small.w, small.h), 0, 0);
  };
  const drawBoxes = () => {
    stage.replaceChildren(canvas, ...areas.map((a, i) => {
      const box = h('div', { class: 'hidebox' + (a.ellipse ? ' oval' : ''), tabindex: '0', 'aria-label': `Area ${i + 1}. Drag to move, drag the corner to resize, Delete to remove.` },
        h('i', { 'data-h': 'se' }),
        h('button', { type: 'button', class: 'x', 'aria-label': `Remove area ${i + 1}`, onclick: (e) => { e.stopPropagation(); areas.splice(i, 1); drawBoxes(); schedule(); } }, '×'));
      const place = () => { box.style.cssText = `left:${a.x * 100}%;top:${a.y * 100}%;width:${a.w * 100}%;height:${a.h * 100}%`; };
      place();
      let d = null;
      box.addEventListener('pointerdown', (e) => {
        if (e.target.classList.contains('x')) return;
        e.preventDefault(); e.stopPropagation(); box.setPointerCapture(e.pointerId);
        const r = stage.getBoundingClientRect();
        d = { kind: e.target.dataset.h ? 'size' : 'move', x: e.clientX, y: e.clientY, a: { ...a }, rw: r.width, rh: r.height };
      });
      box.addEventListener('pointermove', (e) => {
        if (!d) return;
        const dx = (e.clientX - d.x) / d.rw, dy = (e.clientY - d.y) / d.rh;
        if (d.kind === 'move') { a.x = Math.min(Math.max(0, d.a.x + dx), 1 - a.w); a.y = Math.min(Math.max(0, d.a.y + dy), 1 - a.h); }
        else { a.w = Math.min(Math.max(0.01, d.a.w + dx), 1 - a.x); a.h = Math.min(Math.max(0.01, d.a.h + dy), 1 - a.y); }
        place(); drawPreview();
      });
      const end = () => { if (d) { d = null; schedule(); } };
      box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
      box.addEventListener('keydown', (e) => {
        const m = { ArrowLeft: [-0.01, 0], ArrowRight: [0.01, 0], ArrowUp: [0, -0.01], ArrowDown: [0, 0.01] }[e.key];
        if (m) { e.preventDefault(); a.x = Math.min(Math.max(0, a.x + m[0]), 1 - a.w); a.y = Math.min(Math.max(0, a.y + m[1]), 1 - a.h); place(); schedule(); }
        if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); areas.splice(i, 1); drawBoxes(); schedule(); }
      });
      return box;
    }));
  };

  // Drag on the picture to mark a new area; a tap marks a small one.
  let drawing = null;
  stage.addEventListener('pointerdown', (e) => {
    if (e.target !== canvas || !src) return;
    e.preventDefault(); stage.setPointerCapture(e.pointerId);
    const r = canvas.getBoundingClientRect();
    const fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
    drawing = { fx, fy, r, a: { x: fx, y: fy, w: 0, h: 0, ellipse: oval.checked } };
    areas.push(drawing.a);
  });
  stage.addEventListener('pointermove', (e) => {
    if (!drawing) return;
    const { r, fx, fy, a } = drawing;
    const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    a.x = Math.min(fx, x); a.y = Math.min(fy, y); a.w = Math.abs(x - fx); a.h = Math.abs(y - fy);
    drawBoxes(); drawPreview();
  });
  const endDraw = () => {
    if (!drawing) return;
    const { a } = drawing;
    if (a.w < 0.02 && a.h < 0.02) { a.w = 0.16; a.h = 0.16 * small.w / small.h; a.x = Math.max(0, Math.min(a.x - a.w / 2, 1 - a.w)); a.y = Math.max(0, Math.min(a.y - a.h / 2, 1 - a.h)); }
    drawing = null; drawBoxes(); schedule();
  };
  stage.addEventListener('pointerup', endDraw); stage.addEventListener('pointercancel', endDraw);

  // ---- Faces, found by a model that runs in this tab (loaded the first time it is needed) ----
  const findFaces = async () => {
    if (!src) return;
    facesBtn.disabled = true;
    faceNote.replaceChildren(msg('note', 'Loading the face finder (about 3 MB, once) and looking for faces…'));
    await SIT.settle();
    try {
      const eng = await SIT.workerEngine('sit-face', 'sitFace', ['detect']);
      // At most 2400 px on the longer side: plenty to find faces, and quick.
      const k = Math.min(1, 2400 / Math.max(src.img.w, src.img.h));
      let w = src.img.w, hh = src.img.h, rgba = src.img.rgba;
      if (k < 1) {
        w = Math.round(w * k); hh = Math.round(hh * k);
        const c = h('canvas', { width: String(w), height: String(hh) });
        const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(src.img.bitmap, 0, 0, w, hh);
        rgba = new Uint8Array(g.getImageData(0, 0, w, hh).data.buffer);
      } else rgba = rgba.slice();
      const r = SIT.parse(await eng.calls.detect(rgba, w, hh, JSON.stringify({ threshold: 0.7, tiles: true })));
      if (!r.ok) throw new Error(r.error);
      // Grow each box a little to cover hair and chin, as an oval.
      let added = 0;
      for (const f of r.faces) {
        const fw = (f.x1 - f.x0) / w, fh = (f.y1 - f.y0) / hh;
        const a = { x: f.x0 / w - fw * 0.12, y: f.y0 / hh - fh * 0.15, w: fw * 1.24, h: fh * 1.3, ellipse: true };
        a.x = Math.max(0, a.x); a.y = Math.max(0, a.y); a.w = Math.min(a.w, 1 - a.x); a.h = Math.min(a.h, 1 - a.y);
        // Skip faces already covered by an area.
        const cx = a.x + a.w / 2, cy = a.y + a.h / 2;
        if (areas.some((b) => cx > b.x && cx < b.x + b.w && cy > b.y && cy < b.y + b.h)) continue;
        areas.push(a); added++;
      }
      faceNote.replaceChildren(r.faces.length
        ? msg('ok', `Found ${r.faces.length} face${r.faces.length === 1 ? '' : 's'}${added < r.faces.length ? ` (${r.faces.length - added} already marked)` : ''}. Check the picture: remove any box that is not a face, and drag on faces that were missed.`)
        : msg('note', 'No faces found. Faces that are turned away, very small or partly hidden can be missed: drag on them to mark them by hand.'));
      drawBoxes(); schedule();
    } catch (e) { faceNote.replaceChildren(msg('bad', SIT.err(e))); }
    facesBtn.disabled = false;
  };

  // ---- Saving at full size ----
  let run = 0, timer;
  const schedule = () => { sync(); drawPreview(); dl.disabled = true; clearTimeout(timer); timer = setTimeout(save, 400); };
  const save = async () => {
    const mine = ++run;
    if (!src) return;
    const n = areas.length;
    if (!n && !invert.checked) { out = null; dlInfo.textContent = ''; status.replaceChildren(msg('note', 'Drag on the picture to mark what to hide, or press Find faces.')); return; }
    await SIT.tick();
    if (mine !== run) return;
    try {
      const { w, h: hh, rgba } = src.img;
      const px = api.hide_areas(rgba, w, hh, JSON.stringify(opts(w, hh)));
      const fmt = fmtOf();
      const bytes = await SIT.encodeImage(api, { w, h: hh, rgba: px }, { format: fmt, quality: +quality.value, background: '#ffffff', progressive: true });
      if (mine !== run) return;
      out = { bytes, fmt, name: `${src.name.replace(/\.[^.]+$/, '')}-${verb()}.${SIT.extFor[fmt]}` };
      dl.disabled = false; dl.textContent = `Download ${w} × ${hh}`;
      dlInfo.textContent = `${fmt === 'jpeg' ? 'JPEG' : fmt.toUpperCase()} · ${SIT.size(bytes.length)}`;
      status.replaceChildren(msg('ok', invert.checked
        ? `Everything except ${n} area${n === 1 ? '' : 's'} ${verb()} in this tab.`
        : `${n} area${n === 1 ? '' : 's'} ${verb()} in this tab. The original pixels are not in the saved copy.`));
    } catch (e) { if (mine === run) status.replaceChildren(msg('bad', SIT.err(e))); }
  };

  const open = async (f, sample) => {
    let img;
    try { img = await SIT.decodeImage(f.bytes, f.type); } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); return; }
    if (!sample) SIT.ownData();
    src = { name: f.name || 'image', bytes: f.bytes, type: f.type, img, sample };
    const k = Math.min(1, 1000 / Math.max(img.w, img.h));
    const w = Math.max(1, Math.round(img.w * k)), hh = Math.max(1, Math.round(img.h * k));
    const c = h('canvas', { width: String(w), height: String(hh) });
    const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(img.bitmap, 0, 0, w, hh);
    small = { w, h: hh, rgba: new Uint8Array(g.getImageData(0, 0, w, hh).data.buffer) };
    areas = []; faceNote.replaceChildren();
    fileLabel.replaceChildren(src.name, sample ? h('span', { class: 'tag', style: 'background:var(--ok-bg);color:var(--ok)' }, 'sample') : null, h('span', { class: 'sample' }, ` ${img.w} × ${img.h}`));
    if (sample) areas.push({ x: 0.03, y: 0.885, w: 0.42, h: 0.09, ellipse: false }); // the sample's caption
    drawBoxes(); schedule();
  };

  [format, invert].forEach((el) => el.addEventListener('change', schedule));
  [strength, fillColour].forEach((el) => el.addEventListener('input', schedule));
  quality.addEventListener('input', () => { qOut.textContent = quality.value; clearTimeout(timer); timer = setTimeout(save, 400); });

  app.append(
    h('div', { class: 'bar' }, SIT.fileButton('Open a picture', 'image/*', (f) => open(f, false), true), fileLabel),
    h('div', { class: 'bar' }, facesBtn, h('span', { class: 'sample' }, 'or drag on the picture to mark any area: faces, number plates, names, screens.'), clearBtn),
    faceNote,
    h('div', { class: 'bar' }, modeBtns, h('label', { class: 'opt', for: 'strength' }, 'Strength'), strength, strOut, fillColour),
    h('div', { class: 'bar' }, h('label', { class: 'opt' }, oval, 'New areas are ovals (for faces)'), h('label', { class: 'opt' }, invert, 'Blur everything except the areas')),
    h('div', { class: 'stagewrap' }, stage),
    h('div', { class: 'bar', style: 'margin-top:10px' }, format, qRow),
    h('div', { class: 'bar' }, dl, dlInfo),
    status,
    h('p', { class: 'sample' }, 'The saved picture is made from scratch with the areas changed, so the hidden details cannot be recovered from it, and it leaves out location and camera data. For documents such as statements or ID cards, a solid box is the safest choice. Faces are found by a small model that runs in this tab. ', SIT.sampleHint('A made-up sample photo is loaded, with its caption blurred.')));
  sync();
  SIT.samplePhoto(1600, 1000).then((bytes) => { if (!src) open({ name: 'sample-photo.jpg', type: 'image/jpeg', bytes }, true); });
});
