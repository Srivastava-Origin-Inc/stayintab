SIT.mount((app, api) => {
  const { h, msg } = SIT;
  let src = null; // {name, type, bytes, img, meta, sample}
  let rot = 0, fh = false, fv = false;
  let crop = null; // [x, y, w, h] in the rotated picture
  let aspect = null; // width / height, or null for free
  let outW = 0, lock = true, outH = 0;
  let result = null;

  const rw = () => (rot % 180 ? src.img.h : src.img.w);
  const rh = () => (rot % 180 ? src.img.w : src.img.h);

  // ---- Preview with crop box ----
  const canvas = h('canvas', { 'aria-label': 'Picture preview' });
  const box = h('div', { class: 'cropbox', tabindex: '0', 'aria-label': 'Crop area. Drag to move, drag a corner to resize, or use the arrow keys.' },
    ['nw', 'ne', 'sw', 'se'].map((k) => h('i', { 'data-h': k })));
  const stage = h('div', { class: 'stage' }, canvas, box);

  const drawPreview = () => {
    const maxW = Math.min(900, app.clientWidth - 56 || 900), maxH = 460;
    const s = Math.min(1, maxW / rw(), maxH / rh());
    canvas.width = Math.max(1, Math.round(rw() * s));
    canvas.height = Math.max(1, Math.round(rh() * s));
    const g = canvas.getContext('2d');
    g.save();
    g.translate(canvas.width / 2, canvas.height / 2);
    g.scale(fh ? -1 : 1, fv ? -1 : 1);
    g.rotate((rot * Math.PI) / 180);
    g.drawImage(src.img.bitmap, (-src.img.w * s) / 2, (-src.img.h * s) / 2, src.img.w * s, src.img.h * s);
    g.restore();
    placeBox();
  };
  const placeBox = () => {
    const [x, y, w, hh] = crop;
    box.style.cssText = `left:${(x / rw()) * 100}%;top:${(y / rh()) * 100}%;width:${(w / rw()) * 100}%;height:${(hh / rh()) * 100}%`;
  };

  // The largest centred box with the chosen shape.
  const fitCrop = () => {
    let w = rw(), hh = rh();
    if (aspect) { if (w / hh > aspect) w = Math.round(hh * aspect); else hh = Math.round(w / aspect); }
    crop = [Math.round((rw() - w) / 2), Math.round((rh() - hh) / 2), w, hh];
  };

  // Dragging: move the box, or resize from a corner keeping the opposite corner fixed.
  let drag = null;
  box.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    box.setPointerCapture(e.pointerId);
    drag = { kind: e.target.dataset.h || 'move', x: e.clientX, y: e.clientY, c: crop.slice(), k: rw() / canvas.getBoundingClientRect().width };
  });
  box.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = (e.clientX - drag.x) * drag.k, dy = (e.clientY - drag.y) * drag.k;
    let [x, y, w, hh] = drag.c;
    if (drag.kind === 'move') {
      x = Math.min(Math.max(0, x + dx), rw() - w);
      y = Math.min(Math.max(0, y + dy), rh() - hh);
    } else {
      const left = drag.kind.includes('w'), top = drag.kind.includes('n');
      const ax = left ? x + w : x, ay = top ? y + hh : y; // fixed corner
      let nw = Math.max(8, left ? ax - (x + dx) : w + dx);
      let nh = Math.max(8, top ? ay - (y + dy) : hh + dy);
      nw = Math.min(nw, left ? ax : rw() - ax);
      nh = Math.min(nh, top ? ay : rh() - ay);
      if (aspect) { if (nw / nh > aspect) nw = nh * aspect; else nh = nw / aspect; }
      x = left ? ax - nw : ax; y = top ? ay - nh : ay; w = nw; hh = nh;
    }
    crop = [Math.round(x), Math.round(y), Math.round(w), Math.round(hh)];
    placeBox();
    sizeFromCrop();
  });
  const end = () => { if (drag) { drag = null; schedule(); } };
  box.addEventListener('pointerup', end);
  box.addEventListener('pointercancel', end);
  box.addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 10 : 1;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!d) return;
    e.preventDefault();
    crop[0] = Math.min(Math.max(0, crop[0] + d[0]), rw() - crop[2]);
    crop[1] = Math.min(Math.max(0, crop[1] + d[1]), rh() - crop[3]);
    placeBox(); schedule();
  });

  // ---- Controls ----
  const btn = (label, title, fn) => h('button', { type: 'button', title, 'aria-label': title, onclick: fn }, label);
  // The engine rotates first, then mirrors; with one mirror active a turn on screen is the opposite turn underneath.
  const turn = (d) => { rot = (rot + (fh !== fv ? -d : d) + 360) % 360; fitCrop(); outW = crop[2]; drawPreview(); sizeFromCrop(); schedule(); };
  const tools = h('div', { class: 'bar' },
    btn('↺ Rotate left', 'Rotate left', () => turn(-90)), btn('↻ Rotate right', 'Rotate right', () => turn(90)),
    btn('⇋ Flip', 'Flip horizontally', () => { fh = !fh; drawPreview(); schedule(); }), btn('⇵ Flip', 'Flip vertically', () => { fv = !fv; drawPreview(); schedule(); }),
    btn('Reset', 'Reset all changes', () => { rot = 0; fh = fv = false; setAspect(null); preset.value = ''; outW = rw(); lock = true; lockBox.checked = true; fitCrop(); drawPreview(); sizeFromCrop(); schedule(); }));

  const ASPECTS = [['Free', null], ['Original', 'orig'], ['1:1', 1], ['4:5', 4 / 5], ['3:2', 3 / 2], ['16:9', 16 / 9], ['9:16', 9 / 16]];
  const aspectBtns = ASPECTS.map(([l, v]) => h('button', { type: 'button', 'data-a': l, onclick: () => { setAspect(v === 'orig' ? rw() / rh() : v, l); preset.value = ''; fitCrop(); outW = crop[2]; placeBox(); sizeFromCrop(); schedule(); } }, l));
  let aspectLabel = 'Free';
  const setAspect = (v, label) => { aspect = v; aspectLabel = label || 'Free'; aspectBtns.forEach((b) => b.classList.toggle('primary', b.dataset.a === aspectLabel)); };

  const PRESETS = [
    ['Instagram square', 1080, 1080], ['Instagram portrait', 1080, 1350], ['Story or Reel', 1080, 1920], ['YouTube thumbnail', 1280, 720],
    ['X / Twitter post image', 1600, 900], ['X / Twitter header', 1500, 500], ['LinkedIn banner', 1584, 396], ['Facebook cover', 820, 312], ['Profile photo', 400, 400],
    ['Full HD', 1920, 1080], ['Passport photo, 2 × 2 in at 300 dpi', 600, 600],
  ];
  const preset = h('select', { id: 'preset', 'aria-label': 'Size for' }, h('option', { value: '' }, 'Size for…'), PRESETS.map(([n, w, hh], i) => h('option', { value: String(i) }, `${n} · ${w} × ${hh}`)));
  preset.addEventListener('change', () => {
    if (preset.value === '') return;
    const [n, w, hh] = PRESETS[+preset.value];
    setAspect(w / hh, 'preset'); fitCrop(); placeBox();
    lock = true; lockBox.checked = true; outW = w; sizeFromCrop(); schedule();
    note.replaceChildren(msg('note', `${n}: crop shape set to ${w} × ${hh}. Drag the box to choose the part to keep.`));
  });

  const wIn = h('input', { type: 'number', id: 'w', min: '1', max: '20000', 'aria-label': 'Width in pixels', style: 'width:100px' });
  const hIn = h('input', { type: 'number', id: 'h', min: '1', max: '20000', 'aria-label': 'Height in pixels', style: 'width:100px' });
  const lockBox = h('input', { type: 'checkbox', id: 'lock', checked: true });
  const pct = [25, 50, 75, 100].map((p) => btn(p + '%', `${p}% of the cropped size`, () => { lock = true; lockBox.checked = true; outW = Math.max(1, Math.round((crop[2] * p) / 100)); sizeFromCrop(); schedule(); }));
  const sizeFromCrop = () => {
    if (lock) outH = Math.max(1, Math.round((outW * crop[3]) / crop[2]));
    wIn.value = String(outW); hIn.value = String(outH);
    cropInfo.textContent = `Crop ${crop[2]} × ${crop[3]} of ${rw()} × ${rh()}`;
  };
  wIn.addEventListener('input', () => { const v = Math.round(+wIn.value); if (v > 0) { outW = v; if (lock) { outH = Math.max(1, Math.round((v * crop[3]) / crop[2])); hIn.value = String(outH); } schedule(); } });
  hIn.addEventListener('input', () => { const v = Math.round(+hIn.value); if (v > 0) { outH = v; if (lock) { outW = Math.max(1, Math.round((v * crop[2]) / crop[3])); wIn.value = String(outW); } schedule(); } });
  lockBox.addEventListener('change', () => { lock = lockBox.checked; sizeFromCrop(); schedule(); });
  const cropInfo = h('span', { class: 'sample' });

  const format = h('select', { id: 'format', 'aria-label': 'Format' }, [['same', 'Format: same as original'], ['jpeg', 'JPEG'], ['png', 'PNG'], ['webp', 'WebP']].map(([v, l]) => h('option', { value: v }, l)));
  const quality = h('input', { type: 'range', id: 'quality', min: '40', max: '100', value: '88', 'aria-label': 'Quality' });
  const qOut = h('span', { class: 'mono' }, '88');
  const qRow = h('span', { class: 'bar', style: 'margin:0' }, h('label', { class: 'opt', for: 'quality' }, 'Quality'), quality, qOut);
  quality.addEventListener('input', () => { qOut.textContent = quality.value; schedule(); });
  format.addEventListener('change', () => { syncFmt(); schedule(); });
  const fmt = () => {
    if (format.value !== 'same') return format.value;
    const b = src.bytes;
    return b[0] === 0xff && b[1] === 0xd8 ? 'jpeg' : b[0] === 0x89 && b[1] === 0x50 ? 'png' : /webp/.test(src.type) ? 'webp' : 'jpeg';
  };
  const syncFmt = () => { qRow.hidden = !src || fmt() === 'png' || (fmt() === 'webp' && !SIT.canWebp); };

  const dl = h('button', { type: 'button', class: 'primary', onclick: () => { if (result) SIT.save(result.bytes, result.name, SIT.typeFor[result.fmt]); } }, 'Download');
  const outInfo = h('span', { class: 'sample' });
  const note = h('div');

  // ---- Encoding (debounced) ----
  let timer, run = 0;
  const schedule = () => { clearTimeout(timer); dl.disabled = true; outInfo.textContent = 'Working…'; timer = setTimeout(encode, 300); };
  const encode = async () => {
    const mine = ++run;
    const f = fmt();
    const ops = { rotate: rot, flip_h: fh, flip_v: fv, crop, width: outW, height: lock ? 0 : outH, format: f, quality: +quality.value, background: '#ffffff', progressive: true };
    try {
      const bytes = await SIT.encodeImage(api, src.img, ops);
      if (mine !== run) return;
      const size = SIT.parse(api.output_size(src.img.w, src.img.h, JSON.stringify(ops)));
      result = { bytes, fmt: f, name: `${src.name.replace(/\.[^.]+$/, '')}-${size.w}x${size.h}.${SIT.extFor[f]}` };
      dl.disabled = false;
      dl.textContent = `Download ${size.w} × ${size.h}`;
      const up = size.w > crop[2] ? ' · enlarged, so it may look soft' : '';
      outInfo.textContent = `${f === 'jpeg' ? 'JPEG' : f.toUpperCase()} · ${SIT.size(bytes.length)} (original ${SIT.size(src.bytes.length)})${up}`;
      note.replaceChildren(...(src.meta.found.length ? [msg('note', `The saved copy leaves out: ${src.meta.found.join(', ')}.`)] : []));
    } catch (e) {
      if (mine !== run) return;
      result = null;
      outInfo.textContent = '';
      note.replaceChildren(msg('bad', SIT.err(e)));
    }
  };

  const open = async (f, sample) => {
    let img;
    try {
      img = await SIT.decodeImage(f.bytes, f.type);
      src = { name: f.name, type: f.type, bytes: f.bytes, img, meta: SIT.parse(api.meta(f.bytes)), sample };
    } catch (e) { note.replaceChildren(msg('bad', e.message)); return; }
    rot = 0; fh = fv = false; lock = true; lockBox.checked = true; preset.value = '';
    // A focused page (Crop image) can start with a crop shape chosen.
    const start = ASPECTS.find(([l]) => l === SIT.preset.aspect);
    if (start) setAspect(start[1] === 'orig' ? img.w / img.h : start[1], start[0]); else setAspect(null);
    fitCrop(); outW = crop[2];
    fileLabel.replaceChildren(f.name, sample ? h('span', { class: 'tag', style: 'background:var(--ok-bg);color:var(--ok)' }, 'sample') : '', h('span', { class: 'sample' }, ` ${img.w} × ${img.h} · ${SIT.size(f.bytes.length)}`));
    syncFmt(); drawPreview(); sizeFromCrop(); schedule();
    // A focused page (YouTube thumbnail, LinkedIn banner…) starts on its size.
    const sized = PRESETS.findIndex(([n]) => n === SIT.preset.size);
    if (sized >= 0) { preset.value = String(sized); preset.dispatchEvent(new Event('change')); }
  };
  const fileLabel = h('span', { class: 'fn', style: 'font-weight:600' }, h('span', { class: 'sample' }, 'Loading a sample photo…'));

  app.append(
    h('div', { class: 'bar' }, SIT.fileButton('Open an image', 'image/*', (f) => open({ ...f, type: '' }, false), true), fileLabel),
    tools,
    h('div', { class: 'stagewrap' }, stage),
    h('div', { class: 'bar', style: 'margin-top:10px' }, h('span', { class: 'opt' }, 'Crop'), aspectBtns, cropInfo),
    h('div', { class: 'bar' }, preset),
    h('div', { class: 'bar' }, h('span', { class: 'opt' }, 'Size'), wIn, h('span', { class: 'opt' }, '×'), hIn, h('label', { class: 'opt' }, lockBox, 'Keep shape'), pct),
    h('div', { class: 'bar' }, format, qRow),
    h('div', { class: 'bar' }, dl, outInfo),
    note,
    h('p', { class: 'sample' }, 'Drag the box to choose what to keep; drag a corner to resize it; arrow keys nudge it. Shrinking uses Lanczos resampling for sharp results. ', SIT.sampleHint('A made-up sample photo is loaded to try.')));
  addEventListener('resize', () => src && drawPreview());

  SIT.samplePhoto(1600, 1000).then((bytes) => { if (!src) open({ name: 'sample-photo.jpg', type: 'image/jpeg', bytes }, true); });
});
