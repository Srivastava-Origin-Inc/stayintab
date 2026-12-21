SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset || {};
  let items = []; // {name, bytes, type, img, out, outW, outH, fmt, url, error, sample}
  let turn = 0; // quarter turns clockwise: 0, 90, 180, 270
  let fh = P.flip === 'h', fv = P.flip === 'v';
  let shown = 0;

  // ---- Controls ----
  const btn = (label, title, fn) => h('button', { type: 'button', title, 'aria-label': title, onclick: fn }, label);
  const angle = h('input', { type: 'range', id: 'angle', min: '-45', max: '45', step: '0.5', value: '0', 'aria-label': 'Straighten by degrees' });
  const angleIn = h('input', { type: 'number', id: 'anglenum', min: '-180', max: '180', step: '0.1', value: '0', 'aria-label': 'Angle in degrees', style: 'width:90px' });
  const fit = h('select', { id: 'fit', 'aria-label': 'Corners' }, [['crop', 'Crop to fill (no empty corners)'], ['expand', 'Show the whole picture (fill corners)'], ['same', 'Keep the original size (fill corners)']].map(([v, l]) => h('option', { value: v }, l)));
  const bgSel = h('select', { id: 'bg', 'aria-label': 'Corner fill' }, [['#ffffff', 'White corners'], ['#000000', 'Black corners'], ['transparent', 'Transparent corners (PNG, WebP)'], ['custom', 'Other colour…']].map(([v, l]) => h('option', { value: v }, l)));
  const bgColour = h('input', { type: 'color', id: 'bgc', value: '#f4f1ea', 'aria-label': 'Corner colour', hidden: true });
  const format = h('select', { id: 'format', 'aria-label': 'Format' }, [['same', 'Format: same as original'], ['jpeg', 'JPEG'], ['png', 'PNG'], ['webp', 'WebP']].map(([v, l]) => h('option', { value: v }, l)));
  const quality = h('input', { type: 'range', id: 'quality', min: '40', max: '100', value: '92', 'aria-label': 'Quality' });
  const qOut = h('span', { class: 'mono' }, '92');
  const qRow = h('span', { class: 'bar', style: 'margin:0' }, h('label', { class: 'opt', for: 'quality' }, 'Quality'), quality, qOut);
  const fitRow = h('div', { class: 'bar' }, fit, bgSel, bgColour);
  const summary = h('span', { class: 'sample' });
  const status = h('div');
  const list = h('ul', { class: 'files' });
  const canvas = h('canvas', { class: 'rotprev', 'aria-label': 'Preview of the result' });
  const zipBtn = h('button', { type: 'button', onclick: () => saveZip() }, 'Download all as ZIP');

  const deg = () => ((turn + (+angleIn.value || 0)) % 360 + 360) % 360;
  const straight = () => Math.abs((+angleIn.value || 0) % 90) > 1e-9;
  const background = () => (bgSel.value === 'custom' ? bgColour.value : bgSel.value);
  const fmtOf = (it) => {
    if (format.value !== 'same') return format.value;
    const b = it.bytes;
    return b[0] === 0xff && b[1] === 0xd8 ? 'jpeg' : b[0] === 0x89 && b[1] === 0x50 ? 'png' : /webp/.test(it.type) ? 'webp' : 'jpeg';
  };
  const opts = () => ({ angle: deg(), fit: fit.value, background: background(), flip_h: fh, flip_v: fv });
  const describe = () => {
    const parts = [];
    if (turn) parts.push(`turned ${turn}°`);
    if (+angleIn.value) parts.push(`straightened ${(+angleIn.value > 0 ? '+' : '')}${+angleIn.value}°`);
    if (fh) parts.push('flipped left to right');
    if (fv) parts.push('flipped upside down');
    return parts.length ? parts.join(', ') : 'no change yet';
  };
  const sync = () => {
    fitRow.hidden = !straight();
    bgColour.hidden = bgSel.value !== 'custom';
    const fmts = items.map(fmtOf);
    qRow.hidden = !fmts.length || fmts.every((f) => f === 'png' || (f === 'webp' && !SIT.canWebp));
    summary.textContent = describe();
  };

  // ---- Preview: the same engine on a smaller copy, so it matches the saved file ----
  let small = null; // {w, h, rgba} of the shown picture, at most 900 px
  const makeSmall = (it) => {
    const k = Math.min(1, 900 / Math.max(it.img.w, it.img.h));
    const w = Math.max(1, Math.round(it.img.w * k)), hh = Math.max(1, Math.round(it.img.h * k));
    const c = h('canvas', { width: String(w), height: String(hh) });
    const g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high';
    g.drawImage(it.img.bitmap, 0, 0, w, hh);
    return { w, h: hh, rgba: new Uint8Array(g.getImageData(0, 0, w, hh).data.buffer), of: it };
  };
  const drawPreview = () => {
    const it = items[shown];
    if (!it) return;
    if (!small || small.of !== it) small = makeSmall(it);
    try {
      const o = JSON.stringify(opts());
      const size = SIT.parse(api.rotate_size(small.w, small.h, o));
      const px = api.rotate_free(small.rgba, small.w, small.h, o);
      canvas.width = size.w; canvas.height = size.h;
      canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(px.buffer, px.byteOffset, px.length), size.w, size.h), 0, 0);
    } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); }
  };

  // ---- Saving: full size, every picture ----
  let run = 0, timer;
  const schedule = () => { sync(); drawPreview(); clearTimeout(timer); timer = setTimeout(applyAll, 350); };
  const applyAll = async () => {
    const mine = ++run;
    for (const it of items) it.out = null;
    draw();
    for (const it of items) {
      await SIT.tick();
      if (mine !== run) return;
      try {
        const o = JSON.stringify(opts());
        const size = SIT.parse(api.rotate_size(it.img.w, it.img.h, o));
        const px = api.rotate_free(it.img.rgba, it.img.w, it.img.h, o);
        const fmt = fmtOf(it);
        it.out = await SIT.encodeImage(api, { w: size.w, h: size.h, rgba: px }, { format: fmt, quality: +quality.value, background: background() === 'transparent' ? '#ffffff' : background(), progressive: true });
        it.outW = size.w; it.outH = size.h; it.fmt = fmt; it.error = null;
        if (it.url) URL.revokeObjectURL(it.url);
        it.url = URL.createObjectURL(new Blob([it.out], { type: SIT.typeFor[fmt] }));
      } catch (e) { it.error = SIT.err(e); }
      if (mine !== run) return;
      draw();
    }
    const ok = items.filter((x) => x.out).length;
    const verb = P.flip ? 'Flipped' : 'Rotated';
    status.replaceChildren(ok ? msg('ok', `${verb} ${ok} picture${ok === 1 ? '' : 's'} in this tab: ${describe()}.`) : msg('note', 'Open one or more pictures.'),
      ok && items.some((x) => x.fmt === 'jpeg') && background() === 'transparent' && straight() ? msg('note', 'JPEG cannot be transparent: its corners are white. Choose PNG or WebP to keep them clear.') : null);
    zipBtn.disabled = ok < 2;
  };
  const outName = (it) => `${it.name.replace(/\.[^.]+$/, '')}-${P.flip && !turn && !+angleIn.value ? 'flipped' : 'rotated'}.${SIT.extFor[it.fmt]}`;
  const draw = () => {
    list.replaceChildren(...items.map((it, i) => h('li', { class: i === shown ? 'sel' : null, onclick: (e) => { if (e.target.tagName !== 'BUTTON') { shown = i; drawPreview(); draw(); } } },
      h('img', { src: it.url || it.thumb, alt: '' }),
      h('span', { class: 'fn' }, it.name, it.sample ? h('span', { class: 'tag', style: 'background:var(--ok-bg);color:var(--ok)' }, 'sample') : null),
      h('span', { class: 'meta' }, it.error ? '' : it.out ? `${it.outW} × ${it.outH} · ${SIT.size(it.out.length)}` : 'Working…'),
      it.error ? msg('bad', it.error) : null,
      h('span', { class: 'ctl' },
        h('button', { type: 'button', disabled: !it.out, onclick: () => SIT.save(it.out, outName(it), SIT.typeFor[it.fmt]) }, 'Download'),
        h('button', { type: 'button', 'aria-label': `Remove ${it.name}`, onclick: () => { items.splice(i, 1); shown = 0; small = null; schedule(); } }, '×')))));
  };
  const saveZip = () => {
    const ok = items.filter((x) => x.out);
    if (!ok.length) return;
    const p = SIT.pack(ok.map((it) => ({ name: outName(it), bytes: it.out })));
    try { SIT.save(api.zip(p.blob, p.lens, p.names), P.flip ? 'flipped-images.zip' : 'rotated-images.zip', 'application/zip'); } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); }
  };

  const open = async (files, sample) => {
    if (!sample) { SIT.ownData(); items = items.filter((x) => !x.sample); }
    for (const f of files) {
      try {
        const img = await SIT.decodeImage(f.bytes, f.type);
        const it = { name: f.name || 'image', bytes: f.bytes, type: f.type, img, sample };
        it.thumb = URL.createObjectURL(new Blob([f.bytes], { type: f.type || 'image/jpeg' }));
        items.push(it);
      } catch (e) { status.replaceChildren(msg('bad', `${f.name}: ${SIT.err(e)}`)); }
    }
    shown = 0; small = null;
    schedule();
  };

  const rotateBy = (d) => { turn = (turn + d + 360) % 360; schedule(); };
  // The engine mirrors first and turns second, but a Flip button mirrors the picture as it looks
  // now. Mirroring a picture turned by an angle is the same as turning it by minus that angle and
  // then mirroring, so a flip also reverses the turn (and the straightening), for any angle.
  const mirror = (axis) => {
    if (axis === 'h') fh = !fh; else fv = !fv;
    turn = (360 - turn) % 360;
    setAngle(-(Number(angleIn.value) || 0));
  };
  const setAngle = (v, from) => {
    const x = Math.max(-180, Math.min(180, Number(v) || 0));
    if (from !== angle) angle.value = String(Math.max(-45, Math.min(45, x)));
    if (from !== angleIn) angleIn.value = String(x);
    schedule();
  };
  angle.addEventListener('input', () => setAngle(angle.value, angle));
  angleIn.addEventListener('input', () => setAngle(angleIn.value, angleIn));
  [fit, bgSel, format].forEach((el) => el.addEventListener('change', schedule));
  bgColour.addEventListener('input', schedule);
  quality.addEventListener('input', () => { qOut.textContent = quality.value; clearTimeout(timer); timer = setTimeout(applyAll, 350); });

  const tools = h('div', { class: 'bar' },
    btn('↺ Left', 'Rotate 90° left', () => rotateBy(-90)), btn('↻ Right', 'Rotate 90° right', () => rotateBy(90)), btn('180°', 'Rotate 180°', () => rotateBy(180)),
    btn('⇋ Flip', 'Flip left to right (mirror)', () => mirror('h')), btn('⇵ Flip', 'Flip upside down', () => mirror('v')),
    btn('Reset', 'Undo all changes', () => { turn = 0; fh = fv = false; setAngle(0); }));

  app.append(
    h('div', { class: 'bar' }, SIT.filesButton('Open pictures', 'image/*', (f) => open(f, false)), h('span', { class: 'sample' }, 'or drop them here. Every picture gets the same change. ', SIT.sampleHint('A made-up sample photo is loaded to try.'))),
    tools,
    h('div', { class: 'bar' }, h('label', { class: 'opt', for: 'angle' }, 'Straighten'), angle, angleIn, h('span', { class: 'opt' }, '°'), summary),
    fitRow,
    h('div', { class: 'stagewrap' }, canvas),
    h('div', { class: 'bar', style: 'margin-top:10px' }, format, qRow),
    status,
    list,
    h('div', { class: 'bar' }, zipBtn),
    h('p', { class: 'sample' }, 'Phone photos are turned upright from their orientation tag before anything else, so what you see is what you get. Saved copies leave out location and camera data. Done in this tab; nothing is uploaded.'));
  sync();

  SIT.samplePhoto(1600, 1000).then((bytes) => {
    if (items.length) return;
    // Open in a working state: the sample turned a quarter to the right (or flipped, on Flip image).
    if (!P.flip) turn = 90;
    open([{ name: 'sample-photo.jpg', type: 'image/jpeg', bytes }], true);
  });
});
