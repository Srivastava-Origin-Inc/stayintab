SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset || {};
  let items = []; // photos: {name, bytes, type, img, thumb, out, outW, outH, fmt, url, error, sample}
  let logo = null; // {name, bitmap, w, h}
  let shown = 0;
  let pos = P.tile ? 'mc' : 'tc'; // one of the 3 × 3 grid, or 'custom'
  let custom = { x: 0.5, y: 0.5 }; // centre of the text, as fractions, when dragged

  // ---- Controls ----
  const modeBtns = [['text', 'Text'], ['logo', 'Logo or picture']].map(([k, l]) => h('button', { type: 'button', 'data-m': k, onclick: () => { mode = k; syncMode(); schedule(); } }, l));
  let mode = 'text';
  const text = h('textarea', { id: 'text', rows: '2', spellcheck: 'true', 'aria-label': 'Text to add', class: 'wmtext' });
  text.value = P.text || (P.tile ? '© Sample Studio 2026' : 'Summer at the lake');
  const FONTS = [['Arial, Helvetica, sans-serif', 'Sans serif'], ['Georgia, "Times New Roman", serif', 'Serif'], ['Impact, "Arial Black", "Helvetica Neue", sans-serif', 'Impact (bold headline)'], ['"Courier New", Courier, monospace', 'Typewriter'], ['"Segoe Script", "Brush Script MT", "Snell Roundhand", cursive', 'Script']];
  const font = h('select', { id: 'font', 'aria-label': 'Font' }, FONTS.map(([v, l]) => h('option', { value: v }, l)));
  const bold = h('input', { type: 'checkbox', id: 'bold', checked: true });
  const colour = h('input', { type: 'color', id: 'colour', value: '#ffffff', 'aria-label': 'Text colour' });
  const outline = h('select', { id: 'outline', 'aria-label': 'Outline' }, [['dark', 'Dark outline (readable anywhere)'], ['light', 'Light outline'], ['shadow', 'Soft shadow'], ['box', 'Box behind the text'], ['none', 'No outline']].map(([v, l]) => h('option', { value: v }, l)));
  const boxColour = h('input', { type: 'color', id: 'boxc', value: '#000000', 'aria-label': 'Box colour', hidden: true });
  const size = h('input', { type: 'range', id: 'size', min: '1', max: '40', step: '0.5', value: String(P.tile ? 4 : 7), 'aria-label': 'Size' });
  const sizeOut = h('span', { class: 'mono' });
  const opacity = h('input', { type: 'range', id: 'opacity', min: '5', max: '100', value: String(P.tile ? 30 : 100), 'aria-label': 'Opacity' });
  const opOut = h('span', { class: 'mono' });
  const tile = h('input', { type: 'checkbox', id: 'tile', checked: !!P.tile });
  const angle = h('input', { type: 'range', id: 'angle', min: '-90', max: '90', value: String(P.tile ? -30 : 0), 'aria-label': 'Angle in degrees' });
  const angleOut = h('span', { class: 'mono' });
  const spacing = h('input', { type: 'range', id: 'spacing', min: '0', max: '60', value: '8', 'aria-label': 'Space between repeats' });
  const margin = h('input', { type: 'range', id: 'margin', min: '0', max: '20', step: '0.5', value: '4', 'aria-label': 'Distance from the edge' });
  const logoBtn = SIT.fileButton('Choose a logo (PNG with transparency works best)', 'image/*', (f) => openLogo(f), true);
  const logoName = h('span', { class: 'sample' });
  const POS = ['tl', 'tc', 'tr', 'ml', 'mc', 'mr', 'bl', 'bc', 'br'];
  const ARROWS = { tl: '↖', tc: '↑', tr: '↗', ml: '←', mc: '•', mr: '→', bl: '↙', bc: '↓', br: '↘' };
  const posBtns = POS.map((k) => h('button', { type: 'button', 'data-p': k, 'aria-label': `Place ${k}`, title: { tl: 'Top left', tc: 'Top centre', tr: 'Top right', ml: 'Middle left', mc: 'Centre', mr: 'Middle right', bl: 'Bottom left', bc: 'Bottom centre', br: 'Bottom right' }[k], onclick: () => { pos = k; schedule(); } }, ARROWS[k]));
  const format = h('select', { id: 'format', 'aria-label': 'Format' }, [['same', 'Format: same as original'], ['jpeg', 'JPEG'], ['png', 'PNG'], ['webp', 'WebP']].map(([v, l]) => h('option', { value: v }, l)));
  const quality = h('input', { type: 'range', id: 'quality', min: '40', max: '100', value: '90', 'aria-label': 'Quality' });
  const qOut = h('span', { class: 'mono' }, '90');
  const qRow = h('span', { class: 'bar', style: 'margin:0' }, h('label', { class: 'opt', for: 'quality' }, 'Quality'), quality, qOut);
  const status = h('div');
  const list = h('ul', { class: 'files' });
  const canvas = h('canvas', { class: 'wmprev', tabindex: '0', 'aria-label': 'Preview. Drag the text or logo to move it; arrow keys move it too.' });
  const zipBtn = h('button', { type: 'button', onclick: () => saveZip() }, 'Download all as ZIP');

  const textPane = h('div', {}, text,
    h('div', { class: 'bar', style: 'margin-top:8px' }, font, h('label', { class: 'opt' }, bold, 'Bold'), colour, outline, boxColour));
  const logoPane = h('div', { hidden: true }, h('div', { class: 'bar' }, logoBtn, logoName));
  const tileRow = h('div', { class: 'bar' }, h('label', { class: 'opt', for: 'spacing' }, 'Space between'), spacing);
  const placeRow = h('div', { class: 'bar' }, h('div', { class: 'posgrid' }, posBtns), h('label', { class: 'opt', for: 'margin' }, 'From the edge'), margin);
  const syncMode = () => {
    modeBtns.forEach((b) => b.classList.toggle('primary', b.dataset.m === mode));
    textPane.hidden = mode !== 'text'; logoPane.hidden = mode !== 'logo';
  };
  const word = () => (tile.checked || mode === 'logo' ? 'Watermark' : 'Text');
  const sync = () => {
    sizeOut.textContent = `${size.value}%`; opOut.textContent = `${opacity.value}%`; angleOut.textContent = `${angle.value}°`;
    tileRow.hidden = !tile.checked; placeRow.hidden = tile.checked;
    boxColour.hidden = outline.value !== 'box';
    posBtns.forEach((b) => b.classList.toggle('primary', b.dataset.p === pos));
    const fmts = items.map(fmtOf);
    qRow.hidden = !fmts.length || fmts.every((f) => f === 'png' || (f === 'webp' && !SIT.canWebp));
  };
  const fmtOf = (it) => {
    if (format.value !== 'same') return format.value;
    const b = it.bytes;
    return b[0] === 0xff && b[1] === 0xd8 ? 'jpeg' : b[0] === 0x89 && b[1] === 0x50 ? 'png' : /webp/.test(it.type) ? 'webp' : 'jpeg';
  };

  // ---- The layer: text or logo drawn at the size it will have on a picture W pixels wide ----
  const layerFor = (W) => {
    const angleRad = (+angle.value * Math.PI) / 180;
    let c0;
    if (mode === 'logo') {
      if (!logo) return null;
      const lw = Math.max(1, Math.round((W * +size.value * 2.5) / 100));
      const lh = Math.max(1, Math.round((lw * logo.h) / logo.w));
      c0 = h('canvas', { width: String(lw), height: String(lh) });
      const g = c0.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(logo.bitmap, 0, 0, lw, lh);
    } else {
      const lines = text.value.replace(/\s+$/, '').split('\n');
      if (!lines.join('').trim()) return null;
      const px = Math.max(6, (W * +size.value) / 100);
      const f = `${bold.checked ? 'bold ' : ''}${px}px ${font.value}`;
      const m = h('canvas').getContext('2d'); m.font = f;
      const widths = lines.map((l) => m.measureText(l).width);
      const lineH = px * 1.2;
      const o = outline.value;
      const pad = o === 'box' ? px * 0.45 : o === 'none' ? 2 : px * 0.25;
      const cw = Math.ceil(Math.max(...widths) + pad * 2), ch = Math.ceil(lines.length * lineH + pad * 2);
      c0 = h('canvas', { width: String(cw), height: String(ch) });
      const g = c0.getContext('2d');
      g.font = f; g.textBaseline = 'middle'; g.lineJoin = 'round';
      if (o === 'box') { g.fillStyle = boxColour.value; g.globalAlpha = 0.75; g.fillRect(0, 0, cw, ch); g.globalAlpha = 1; }
      lines.forEach((l, i) => {
        const x = pad + (Math.max(...widths) - widths[i]) / 2, y = pad + lineH * (i + 0.5);
        if (o === 'dark' || o === 'light') { g.strokeStyle = o === 'dark' ? 'rgba(0,0,0,.85)' : 'rgba(255,255,255,.9)'; g.lineWidth = Math.max(2, px * 0.12); g.strokeText(l, x, y); }
        if (o === 'shadow') { g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = px * 0.18; g.shadowOffsetX = g.shadowOffsetY = px * 0.05; }
        g.fillStyle = colour.value; g.fillText(l, x, y);
        g.shadowColor = 'transparent';
      });
    }
    // Turned layers get a larger canvas that fits the turned box.
    if (angleRad) {
      const cos = Math.abs(Math.cos(angleRad)), sin = Math.abs(Math.sin(angleRad));
      const rw = Math.ceil(c0.width * cos + c0.height * sin), rh = Math.ceil(c0.width * sin + c0.height * cos);
      const c1 = h('canvas', { width: String(rw), height: String(rh) });
      const g = c1.getContext('2d'); g.translate(rw / 2, rh / 2); g.rotate(angleRad); g.drawImage(c0, -c0.width / 2, -c0.height / 2);
      c0 = c1;
    }
    const g = c0.getContext('2d', { willReadFrequently: true });
    return { w: c0.width, h: c0.height, rgba: new Uint8Array(g.getImageData(0, 0, c0.width, c0.height).data.buffer) };
  };
  // Where the layer goes on a W × H picture.
  const placeFor = (W, H, layer) => {
    if (tile.checked) {
      const gap = (W * +spacing.value) / 100;
      return { x: 0, y: 0, tile: true, gap_x: gap, gap_y: Math.max(gap * 0.5, (W * 2) / 100), stagger: true };
    }
    if (pos === 'custom') return { x: custom.x * W - layer.w / 2, y: custom.y * H - layer.h / 2 };
    const m = (Math.min(W, H) * +margin.value) / 100;
    const x = pos[1] === 'l' ? m : pos[1] === 'r' ? W - layer.w - m : (W - layer.w) / 2;
    const y = pos[0] === 't' ? m : pos[0] === 'b' ? H - layer.h - m : (H - layer.h) / 2;
    return { x, y };
  };
  const apply = (img) => {
    const layer = layerFor(img.w);
    if (!layer) return null;
    const place = placeFor(img.w, img.h, layer);
    const o = JSON.stringify({ ...place, opacity: +opacity.value / 100 });
    return { rgba: api.overlay_layer(img.rgba, img.w, img.h, layer.rgba, layer.w, layer.h, o), layer, place };
  };

  // ---- Preview, on a smaller copy with the same proportions ----
  let small = null, lastPlace = null;
  const makeSmall = (it) => {
    const k = Math.min(1, 900 / Math.max(it.img.w, it.img.h));
    const w = Math.max(1, Math.round(it.img.w * k)), hh = Math.max(1, Math.round(it.img.h * k));
    const c = h('canvas', { width: String(w), height: String(hh) });
    const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(it.img.bitmap, 0, 0, w, hh);
    return { w, h: hh, rgba: new Uint8Array(g.getImageData(0, 0, w, hh).data.buffer), of: it };
  };
  const drawPreview = () => {
    const it = items[shown];
    if (!it) return;
    if (!small || small.of !== it) small = makeSmall(it);
    canvas.width = small.w; canvas.height = small.h;
    try {
      const r = apply(small);
      const px = r ? r.rgba : small.rgba;
      lastPlace = r && !r.place.tile ? { ...r.place, w: r.layer.w, h: r.layer.h } : null;
      canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(px.buffer, px.byteOffset, px.length), small.w, small.h), 0, 0);
    } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); }
  };

  // Drag the text or logo on the preview.
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (tile.checked || !lastPlace) return;
    const r = canvas.getBoundingClientRect();
    const k = canvas.width / r.width;
    const x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k;
    const inside = x >= lastPlace.x - 10 && x <= lastPlace.x + lastPlace.w + 10 && y >= lastPlace.y - 10 && y <= lastPlace.y + lastPlace.h + 10;
    if (!inside) {
      // A tap elsewhere moves it there.
      custom = { x: x / canvas.width, y: y / canvas.height }; pos = 'custom'; schedule(); return;
    }
    e.preventDefault(); canvas.setPointerCapture(e.pointerId);
    drag = { sx: e.clientX, sy: e.clientY, cx: (lastPlace.x + lastPlace.w / 2) / canvas.width, cy: (lastPlace.y + lastPlace.h / 2) / canvas.height, rw: r.width, rh: r.height };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    custom = { x: Math.min(1, Math.max(0, drag.cx + (e.clientX - drag.sx) / drag.rw)), y: Math.min(1, Math.max(0, drag.cy + (e.clientY - drag.sy) / drag.rh)) };
    pos = 'custom'; sync(); drawPreview();
  });
  const endDrag = () => { if (drag) { drag = null; schedule(); } };
  canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [-0.01, 0], ArrowRight: [0.01, 0], ArrowUp: [0, -0.01], ArrowDown: [0, 0.01] }[e.key];
    if (!d || tile.checked || !lastPlace) return;
    e.preventDefault();
    if (pos !== 'custom') custom = { x: (lastPlace.x + lastPlace.w / 2) / canvas.width, y: (lastPlace.y + lastPlace.h / 2) / canvas.height };
    custom = { x: Math.min(1, Math.max(0, custom.x + d[0])), y: Math.min(1, Math.max(0, custom.y + d[1])) };
    pos = 'custom'; schedule();
  });

  // ---- Saving every picture at full size ----
  let run = 0, timer;
  const schedule = () => { sync(); drawPreview(); clearTimeout(timer); timer = setTimeout(applyAll, 400); };
  const applyAll = async () => {
    const mine = ++run;
    for (const it of items) it.out = null;
    draw();
    for (const it of items) {
      await SIT.tick();
      if (mine !== run) return;
      try {
        const r = apply(it.img);
        if (!r) { it.out = null; it.error = mode === 'logo' ? 'Choose a logo first.' : 'Type some text first.'; draw(); continue; }
        const fmt = fmtOf(it);
        it.out = await SIT.encodeImage(api, { w: it.img.w, h: it.img.h, rgba: r.rgba }, { format: fmt, quality: +quality.value, background: '#ffffff', progressive: true });
        it.outW = it.img.w; it.outH = it.img.h; it.fmt = fmt; it.error = null;
        if (it.url) URL.revokeObjectURL(it.url);
        it.url = URL.createObjectURL(new Blob([it.out], { type: SIT.typeFor[fmt] }));
      } catch (e) { it.error = SIT.err(e); }
      if (mine !== run) return;
      draw();
    }
    const ok = items.filter((x) => x.out).length;
    status.replaceChildren(ok ? msg('ok', `${word()} added to ${ok} picture${ok === 1 ? '' : 's'} in this tab.`)
      : items.length ? msg('note', mode === 'logo' && !logo ? 'Choose a logo to place on the pictures.' : 'Type the text to add.') : msg('note', 'Open one or more pictures.'));
    zipBtn.disabled = ok < 2;
  };
  const outName = (it) => `${it.name.replace(/\.[^.]+$/, '')}-${word() === 'Text' ? 'text' : 'watermarked'}.${SIT.extFor[it.fmt]}`;
  const draw = () => {
    list.replaceChildren(...items.map((it, i) => h('li', { class: i === shown ? 'sel' : null, onclick: (e) => { if (e.target.tagName !== 'BUTTON') { shown = i; drawPreview(); draw(); } } },
      h('img', { src: it.url || it.thumb, alt: '' }),
      h('span', { class: 'fn' }, it.name, it.sample ? h('span', { class: 'tag', style: 'background:var(--ok-bg);color:var(--ok)' }, 'sample') : null),
      h('span', { class: 'meta' }, it.error ? '' : it.out ? `${it.outW} × ${it.outH} · ${SIT.size(it.out.length)}` : 'Working…'),
      it.error ? msg('note', it.error) : null,
      h('span', { class: 'ctl' },
        h('button', { type: 'button', disabled: !it.out, onclick: () => SIT.save(it.out, outName(it), SIT.typeFor[it.fmt]) }, 'Download'),
        h('button', { type: 'button', 'aria-label': `Remove ${it.name}`, onclick: () => { items.splice(i, 1); shown = 0; small = null; schedule(); } }, '×')))));
  };
  const saveZip = () => {
    const ok = items.filter((x) => x.out);
    if (!ok.length) return;
    const p = SIT.pack(ok.map((it) => ({ name: outName(it), bytes: it.out })));
    try { SIT.save(api.zip(p.blob, p.lens, p.names), word() === 'Text' ? 'pictures-with-text.zip' : 'watermarked-pictures.zip', 'application/zip'); } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); }
  };

  const open = async (files, sample) => {
    if (!sample) { SIT.ownData(); items = items.filter((x) => !x.sample); }
    for (const f of files) {
      try {
        const img = await SIT.decodeImage(f.bytes, f.type);
        items.push({ name: f.name || 'image', bytes: f.bytes, type: f.type, img, sample, thumb: URL.createObjectURL(new Blob([f.bytes], { type: f.type || 'image/jpeg' })) });
      } catch (e) { status.replaceChildren(msg('bad', `${f.name}: ${SIT.err(e)}`)); }
    }
    shown = 0; small = null; schedule();
  };
  const openLogo = async (f) => {
    try {
      const d = await SIT.decodeImage(f.bytes, f.type);
      logo = { name: f.name, bitmap: d.bitmap, w: d.w, h: d.h };
      logoName.textContent = `${f.name} · ${d.w} × ${d.h}`;
      mode = 'logo'; syncMode(); schedule();
    } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); }
  };

  let typing;
  text.addEventListener('input', () => { clearTimeout(typing); typing = setTimeout(schedule, 150); });
  [font, outline, format, bold, tile].forEach((el) => el.addEventListener('change', schedule));
  [colour, boxColour, size, opacity, angle, spacing, margin].forEach((el) => el.addEventListener('input', schedule));
  quality.addEventListener('input', () => { qOut.textContent = quality.value; clearTimeout(timer); timer = setTimeout(applyAll, 400); });

  app.append(
    h('div', { class: 'bar' }, SIT.filesButton('Open pictures', 'image/*', (f) => open(f, false)), h('span', { class: 'sample' }, 'or drop them here. Every picture gets the same text, sized to fit each one. ', SIT.sampleHint('A made-up sample photo is loaded to try.'))),
    h('div', { class: 'bar' }, modeBtns),
    textPane, logoPane,
    h('div', { class: 'bar' }, h('label', { class: 'opt', for: 'size' }, 'Size'), size, sizeOut, h('label', { class: 'opt', for: 'opacity' }, 'Opacity'), opacity, opOut),
    h('div', { class: 'bar' }, h('label', { class: 'opt', for: 'angle' }, 'Angle'), angle, angleOut, h('label', { class: 'opt' }, tile, 'Repeat across the picture')),
    tileRow, placeRow,
    h('div', { class: 'stagewrap' }, canvas),
    h('p', { class: 'sample', style: 'margin:6px 0' }, 'Drag the text on the preview to move it, or tap where it should go.'),
    h('div', { class: 'bar' }, format, qRow),
    status, list,
    h('div', { class: 'bar' }, zipBtn),
    h('p', { class: 'sample' }, 'Text uses the fonts on this device. Size is a share of each picture’s width, so a batch of different sizes looks the same. Saved copies leave out location and camera data. Done in this tab; nothing is uploaded.'));
  syncMode(); sync();
  SIT.samplePhoto(1600, 1000).then((bytes) => { if (!items.length) open([{ name: 'sample-photo.jpg', type: 'image/jpeg', bytes }], true); });
});
