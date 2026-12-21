SIT.mount(async (app, api) => {
  const { h, msg } = SIT;
  let img = null; // {w, h, rgba, name}
  let at = null; // {x, y} last pointed pixel
  const picked = []; // hex strings, newest first

  const copyRow = (label, value) => h('div', { class: 'fmt' }, h('span', { class: 'k' }, label), h('code', {}, value),
    h('button', { type: 'button', onclick: (e) => SIT.copy(value, e.target) }, 'Copy'));

  // ---------- The picture ----------
  const canvas = h('canvas', { tabindex: '0', 'aria-label': 'Picture. Point or tap to pick a colour; with the keyboard, arrow keys move and Enter picks.', class: 'pickcanvas' });
  const loupe = h('canvas', { width: '132', height: '132', class: 'loupe', 'aria-hidden': 'true', hidden: true });
  const stage = h('div', { class: 'pickstage' }, canvas, loupe);
  const avgSel = h('select', { id: 'avg', 'aria-label': 'Colour of' },
    [[1, 'Exact pixel'], [3, 'Average of 3 × 3'], [5, 'Average of 5 × 5']].map(([v, l]) => h('option', { value: String(v) }, l)));
  const fileInfo = h('span', { class: 'sample' });

  // The colour at a pixel: that pixel, or the average of the square around it (smooths photo noise).
  const colourAt = (x, y) => {
    const n = +avgSel.value, r0 = (n - 1) / 2;
    let r = 0, g = 0, b = 0, c = 0;
    for (let yy = y - r0; yy <= y + r0; yy++) {
      for (let xx = x - r0; xx <= x + r0; xx++) {
        if (xx < 0 || yy < 0 || xx >= img.w || yy >= img.h) continue;
        const i = (yy * img.w + xx) * 4;
        r += img.rgba[i]; g += img.rgba[i + 1]; b += img.rgba[i + 2]; c++;
      }
    }
    const hx = (v) => Math.round(v / c).toString(16).padStart(2, '0');
    return `#${hx(r)}${hx(g)}${hx(b)}`;
  };
  const pixelAt = (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * img.w);
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * img.h);
    return x >= 0 && y >= 0 && x < img.w && y < img.h ? { x, y } : null;
  };
  // A magnified view of the pixels around the point, with the chosen one outlined.
  const showLoupe = (p, clientX, clientY) => {
    if (!p) { loupe.hidden = true; return; }
    const g = loupe.getContext('2d');
    const n = 11, cell = loupe.width / n;
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#888'; g.fillRect(0, 0, loupe.width, loupe.height);
    g.drawImage(canvas, p.x - 5, p.y - 5, n, n, 0, 0, loupe.width, loupe.height);
    g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(5 * cell, 5 * cell, cell, cell);
    g.strokeStyle = '#000'; g.lineWidth = 1; g.strokeRect(5 * cell - 1.5, 5 * cell - 1.5, cell + 3, cell + 3);
    const box = stage.getBoundingClientRect();
    let lx = clientX - box.left + 18, ly = clientY - box.top - loupe.height - 18;
    if (lx + loupe.width > box.width) lx = clientX - box.left - loupe.width - 18;
    if (ly < 0) ly = clientY - box.top + 18;
    loupe.style.left = `${Math.max(0, lx)}px`; loupe.style.top = `${Math.max(0, ly)}px`;
    loupe.hidden = false;
    hoverNote.replaceChildren(h('span', { class: 'dot', style: `background:${colourAt(p.x, p.y)}` }), ` ${colourAt(p.x, p.y)} at ${p.x}, ${p.y}`);
  };
  const hoverNote = h('span', { class: 'sample', 'aria-hidden': 'true' });

  let pressing = false;
  canvas.addEventListener('pointerdown', (e) => {
    if (!img) return;
    pressing = true; canvas.setPointerCapture(e.pointerId);
    at = pixelAt(e); showLoupe(at, e.clientX, e.clientY);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!img) return;
    // Touch shows the magnifier only while the finger is down; a mouse shows it on hover.
    if (e.pointerType !== 'mouse' && !pressing) return;
    at = pixelAt(e); showLoupe(at, e.clientX, e.clientY);
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!img || !pressing) return;
    pressing = false;
    const p = pixelAt(e);
    if (p) { at = p; pick(colourAt(p.x, p.y)); }
    if (e.pointerType !== 'mouse') loupe.hidden = true;
  });
  canvas.addEventListener('pointerleave', () => { if (!pressing) loupe.hidden = true; });
  canvas.addEventListener('pointercancel', () => { pressing = false; loupe.hidden = true; });
  // Keyboard: arrows move (Shift for 10 pixels), Enter or Space picks.
  canvas.addEventListener('keydown', (e) => {
    if (!img) return;
    const step = e.shiftKey ? 10 : 1;
    if (!at) at = { x: img.w >> 1, y: img.h >> 1 };
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (moves[e.key]) {
      e.preventDefault();
      at = { x: Math.min(img.w - 1, Math.max(0, at.x + moves[e.key][0])), y: Math.min(img.h - 1, Math.max(0, at.y + moves[e.key][1])) };
      const r = canvas.getBoundingClientRect();
      showLoupe(at, r.left + ((at.x + 0.5) / img.w) * r.width, r.top + ((at.y + 0.5) / img.h) * r.height);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault(); pick(colourAt(at.x, at.y));
    }
  });
  canvas.addEventListener('blur', () => { loupe.hidden = true; });

  // ---------- The picked colour ----------
  const swatch = h('div', { class: 'swatch' });
  const formats = h('div', { class: 'formats' });
  const history = h('div', { class: 'pickhist', 'aria-label': 'Colours picked so far' });
  const pickedBox = h('div', { class: 'two', hidden: true }, swatch, formats);
  const pick = (hex, fromList) => {
    const r = SIT.parse(api.convert(hex));
    if (!r.ok) return;
    swatch.style.cssText = `background:${r.hex};color:${r.text_on_it}`;
    swatch.replaceChildren(h('b', {}, r.hex), h('span', {}, r.name_exact ? `CSS name: ${r.name}` : `Closest CSS name: ${r.name}`));
    formats.replaceChildren(copyRow('HEX', r.hex), copyRow('RGB', r.rgb_legacy), copyRow('HSL', r.hsl), copyRow('OKLCH', r.oklch), copyRow('CMYK (approx.)', r.cmyk));
    pickedBox.hidden = false;
    if (!fromList) {
      const i = picked.indexOf(r.hex);
      if (i >= 0) picked.splice(i, 1);
      picked.unshift(r.hex);
      if (picked.length > 12) picked.pop();
    }
    drawHistory();
  };
  const chip = (hex, label, onclick) => h('button', { type: 'button', class: 'colchip', title: hex, 'aria-label': `${label || hex}`, onclick },
    h('span', { class: 'dot', style: `background:${hex}` }), h('code', {}, hex), label ? h('span', { class: 'share' }, label.replace(hex, '').trim()) : null);
  const drawHistory = () => {
    if (!picked.length) { history.replaceChildren(); return; }
    history.replaceChildren(h('b', {}, 'Picked'), ...picked.map((x) => chip(x, null, () => pick(x, true))),
      h('button', { type: 'button', onclick: (e) => SIT.copy(picked.join('\n'), e.target) }, 'Copy all'),
      h('button', { type: 'button', onclick: () => { picked.length = 0; drawHistory(); } }, 'Clear'));
  };

  // ---------- Main colours ----------
  const kSel = h('select', { id: 'k', 'aria-label': 'Number of main colours' }, [5, 8, 12].map((k) => h('option', { value: String(k), selected: k === 8 }, `${k} colours`)));
  const paletteOut = h('div', { class: 'palette' });
  let paletteHex = [];
  const runPalette = () => {
    if (!img) return;
    const r = SIT.parse(api.palette(img.rgba, img.w, img.h, +kSel.value));
    if (!r.ok) { paletteOut.replaceChildren(msg('note', r.error)); return; }
    paletteHex = r.colours.map((c) => c.hex);
    paletteOut.replaceChildren(
      h('div', { class: 'palbar', 'aria-hidden': 'true' }, r.colours.map((c) => h('span', { style: `background:${c.hex};flex:${Math.max(c.share, 1.5)}` }))),
      h('div', { class: 'pickhist' }, r.colours.map((c) => chip(c.hex, `${c.hex} ${c.share}%`, () => pick(c.hex)))));
  };
  kSel.addEventListener('change', runPalette);
  const copyPalette = (fmt) => (e) => SIT.copy(fmt === 'css' ? `:root {\n${paletteHex.map((x, i) => `  --colour-${i + 1}: ${x};`).join('\n')}\n}` : paletteHex.join('\n'), e.target);

  // ---------- Opening pictures ----------
  const status = h('div');
  const load = async (file, sample) => {
    status.replaceChildren(msg('note', 'Opening the picture…'));
    await SIT.tick();
    try {
      const d = await SIT.decodeImage(file.bytes, file.type);
      img = { w: d.w, h: d.h, rgba: d.rgba, name: file.name };
      canvas.width = d.w; canvas.height = d.h;
      canvas.getContext('2d').drawImage(d.bitmap, 0, 0);
      at = null; loupe.hidden = true;
      fileInfo.replaceChildren(`${file.name} · ${d.w} × ${d.h}`, sample ? h('span', { class: 'tag', style: 'background:var(--ok-bg);color:var(--ok)' }, 'sample') : null);
      status.replaceChildren();
      workArea.hidden = false;
      runPalette();
      if (paletteHex.length) pick(paletteHex[0], true);
    } catch (e) {
      status.replaceChildren(msg('bad', SIT.err(e)));
    }
  };
  const open = SIT.filesButton('Open a picture', 'image/*', (files) => load(files[0], false));
  // Paste a screenshot straight from the clipboard.
  document.addEventListener('paste', (e) => {
    const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith('image/'));
    if (!f) return;
    e.preventDefault();
    SIT.ownData();
    f.arrayBuffer().then((b) => load({ name: f.name || 'pasted image', type: f.type, bytes: new Uint8Array(b) }, false));
  });

  const workArea = h('div', { hidden: true },
    h('div', { class: 'bar' }, fileInfo, h('span', { class: 'grow' }), h('label', { class: 'opt', for: 'avg' }, 'Pick'), avgSel),
    h('p', { class: 'sample', style: 'margin:0 0 6px' }, 'Point at the picture to magnify it, then click or tap to pick a colour.'),
    stage,
    h('div', { class: 'bar', style: 'min-height:24px;margin:6px 0' }, hoverNote),
    pickedBox,
    history,
    h('h4', {}, 'Main colours'),
    h('div', { class: 'bar' }, kSel,
      h('button', { type: 'button', onclick: copyPalette('hex') }, 'Copy HEX list'),
      h('button', { type: 'button', onclick: copyPalette('css') }, 'Copy as CSS variables')),
    paletteOut);

  app.replaceChildren(
    h('div', { class: 'bar' }, open, h('span', { class: 'sample' }, 'or drop or paste a picture here. ', SIT.sampleHint('A made-up sample photo is loaded to try.'))),
    status, workArea,
    h('p', { class: 'sample' }, 'Works with JPEG, PNG, WebP, GIF, BMP and AVIF, and screenshots pasted with Ctrl+V or ⌘V. The picture is read in this tab and never uploaded.'));

  const sample = await SIT.samplePhoto(1200, 760);
  if (sample && !img) load({ name: 'sample-photo.jpg', type: 'image/jpeg', bytes: sample }, true);
});
