SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset || {};
  let items = []; // {name, bytes, type, img, thumb, sample}
  let layout = P.layout || 'row';
  let out = null; // {bytes, fmt, w, h}

  // ---- Controls ----
  const LAYOUTS = [['row', 'Side by side'], ['column', 'Stacked'], ['grid', 'Grid']];
  const layoutBtns = LAYOUTS.map(([k, l]) => h('button', { type: 'button', 'data-l': k, onclick: () => { layout = k; schedule(); } }, l));
  const cols = h('select', { id: 'cols', 'aria-label': 'Columns' }, [1, 2, 3, 4, 5, 6].map((n) => h('option', { value: String(n), selected: n === (P.cols || 2) }, `${n} column${n === 1 ? '' : 's'}`)));
  const cell = h('select', { id: 'cell', 'aria-label': 'Cell shape' }, [['1', 'Square cells'], ['1.3333', '4:3 cells'], ['0.75', '3:4 cells'], ['1.7778', '16:9 cells'], ['0', 'Shape of the first picture']].map(([v, l]) => h('option', { value: v }, l)));
  const fit = h('select', { id: 'fit', 'aria-label': 'Fit' }, [['cover', 'Fill each cell (crops edges)'], ['contain', 'Whole picture in each cell']].map(([v, l]) => h('option', { value: v }, l)));
  const width = h('select', { id: 'width', 'aria-label': 'Width' }, [[1080, '1080 px wide (social posts)'], [1600, '1600 px wide'], [2000, '2000 px wide'], [3000, '3000 px wide (print)'], [4000, '4000 px wide']].map(([v, l]) => h('option', { value: String(v), selected: v === 2000 }, l)));
  const gap = h('input', { type: 'range', id: 'gap', min: '0', max: '80', value: '16', 'aria-label': 'Space between pictures' });
  const gapOut = h('span', { class: 'mono' });
  const border = h('input', { type: 'checkbox', id: 'border', checked: true });
  const bgSel = h('select', { id: 'bg', 'aria-label': 'Background' }, [['#ffffff', 'White'], ['#000000', 'Black'], ['transparent', 'Transparent (PNG, WebP)'], ['custom', 'Other colour…']].map(([v, l]) => h('option', { value: v }, l)));
  const bgColour = h('input', { type: 'color', id: 'bgc', value: '#f4f1ea', 'aria-label': 'Background colour', hidden: true });
  const format = h('select', { id: 'format', 'aria-label': 'Format' }, [['jpeg', 'JPEG'], ['png', 'PNG'], ['webp', 'WebP']].map(([v, l]) => h('option', { value: v }, l)));
  const quality = h('input', { type: 'range', id: 'quality', min: '40', max: '100', value: '90', 'aria-label': 'Quality' });
  const qOut = h('span', { class: 'mono' }, '90');
  const qRow = h('span', { class: 'bar', style: 'margin:0' }, h('label', { class: 'opt', for: 'quality' }, 'Quality'), quality, qOut);
  const gridRow = h('div', { class: 'bar' }, cols, cell, fit);
  const list = h('ul', { class: 'files' });
  const canvas = h('canvas', { class: 'rotprev', 'aria-label': 'Preview of the merged picture' });
  const status = h('div');
  const dl = h('button', { type: 'button', class: 'primary', disabled: true, onclick: () => out && SIT.save(out.bytes, `merged-${out.w}x${out.h}.${SIT.extFor[out.fmt]}`, SIT.typeFor[out.fmt]) }, 'Download');
  const dlInfo = h('span', { class: 'sample' });

  const background = () => (bgSel.value === 'custom' ? bgColour.value : bgSel.value);
  const opts = (w) => {
    const g = +gap.value;
    return { layout, cols: +cols.value, width: w, gap: g, padding: border.checked ? g : 0, background: background(), fit: fit.value, cell_aspect: +cell.value };
  };
  const sync = () => {
    layoutBtns.forEach((b) => b.classList.toggle('primary', b.dataset.l === layout));
    gridRow.hidden = layout !== 'grid';
    bgColour.hidden = bgSel.value !== 'custom';
    gapOut.textContent = `${gap.value} px`;
    qRow.hidden = format.value === 'png' || (format.value === 'webp' && !SIT.canWebp);
  };

  // ---- Preview: the engine's layout, drawn quickly from the pictures ----
  const drawPreview = () => {
    if (items.length < 1) { canvas.width = 1; canvas.height = 1; return; }
    const W = +width.value;
    const plan = SIT.parse(api.collage_plan(new Uint32Array(items.flatMap((it) => [it.img.w, it.img.h])), JSON.stringify(opts(W))));
    if (!plan.ok) { status.replaceChildren(msg('bad', plan.error)); return; }
    const k = Math.min(1, 900 / Math.max(plan.w, plan.h));
    canvas.width = Math.max(1, Math.round(plan.w * k)); canvas.height = Math.max(1, Math.round(plan.h * k));
    const g = canvas.getContext('2d');
    g.clearRect(0, 0, canvas.width, canvas.height);
    if (background() !== 'transparent') { g.fillStyle = background(); g.fillRect(0, 0, canvas.width, canvas.height); }
    g.imageSmoothingQuality = 'high';
    for (const c of plan.cells) g.drawImage(items[c.i].img.bitmap, c.src[0], c.src[1], c.src[2], c.src[3], c.x * k, c.y * k, c.w * k, c.h * k);
    return plan;
  };

  // ---- The real thing: every picture shrunk to what its cell needs, then put together by the engine ----
  let run = 0, timer;
  const schedule = () => { sync(); const plan = drawPreview(); dl.disabled = true; dlInfo.textContent = items.length ? 'Working…' : ''; clearTimeout(timer); if (plan) timer = setTimeout(() => build(plan), 450); };
  const build = async (plan) => {
    const mine = ++run;
    await SIT.tick();
    if (mine !== run) return;
    try {
      // Each picture at most 1.5 × the size of its cell: keeps memory small without losing detail.
      const parts = items.map((it, i) => {
        const c = plan.cells.find((x) => x.i === i);
        const k = Math.min(1, (1.5 * Math.max(c.w / c.src[2], c.h / c.src[3])));
        const w = Math.max(1, Math.round(it.img.w * k)), hh = Math.max(1, Math.round(it.img.h * k));
        if (k >= 1) return { w: it.img.w, h: it.img.h, rgba: it.img.rgba };
        const cv = h('canvas', { width: String(w), height: String(hh) });
        const g = cv.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(it.img.bitmap, 0, 0, w, hh);
        return { w, h: hh, rgba: new Uint8Array(g.getImageData(0, 0, w, hh).data.buffer) };
      });
      const total = parts.reduce((n, p) => n + p.rgba.length, 0);
      const blob = new Uint8Array(total);
      let at = 0;
      for (const p of parts) { blob.set(p.rgba, at); at += p.rgba.length; }
      const o = JSON.stringify(opts(+width.value));
      const sizes = new Uint32Array(parts.flatMap((p) => [p.w, p.h]));
      const lay = SIT.parse(api.collage_plan(sizes, o));
      if (!lay.ok) throw new Error(lay.error);
      const px = api.collage_make(blob, sizes, o);
      const fmt = format.value;
      const bytes = await SIT.encodeImage(api, { w: lay.w, h: lay.h, rgba: px }, { format: fmt, quality: +quality.value, background: background() === 'transparent' ? '#ffffff' : background(), progressive: true });
      if (mine !== run) return;
      out = { bytes, fmt, w: lay.w, h: lay.h };
      dl.disabled = false;
      dl.textContent = `Download ${lay.w} × ${lay.h}`;
      dlInfo.textContent = `${fmt === 'jpeg' ? 'JPEG' : fmt.toUpperCase()} · ${SIT.size(bytes.length)}`;
      const n = items.length;
      status.replaceChildren(msg('ok', `${layout === 'grid' ? 'Collage' : 'Merged picture'} of ${n} picture${n === 1 ? '' : 's'} made in this tab.`),
        fmt === 'jpeg' && background() === 'transparent' ? msg('note', 'JPEG cannot be transparent: the background is white. Choose PNG or WebP to keep it clear.') : null);
    } catch (e) { if (mine === run) { out = null; dlInfo.textContent = ''; status.replaceChildren(msg('bad', SIT.err(e))); } }
  };

  const draw = () => {
    list.replaceChildren(...items.map((it, i) => h('li', {},
      h('img', { src: it.thumb, alt: '' }),
      h('span', { class: 'fn' }, `${i + 1}. ${it.name}`, it.sample ? h('span', { class: 'tag', style: 'background:var(--ok-bg);color:var(--ok)' }, 'sample') : null),
      h('span', { class: 'meta' }, `${it.img.w} × ${it.img.h}`),
      h('span', { class: 'ctl' },
        h('button', { type: 'button', 'aria-label': `Move ${it.name} earlier`, disabled: i === 0, onclick: () => { items.splice(i - 1, 0, items.splice(i, 1)[0]); draw(); schedule(); } }, '↑'),
        h('button', { type: 'button', 'aria-label': `Move ${it.name} later`, disabled: i === items.length - 1, onclick: () => { items.splice(i + 1, 0, items.splice(i, 1)[0]); draw(); schedule(); } }, '↓'),
        h('button', { type: 'button', 'aria-label': `Remove ${it.name}`, onclick: () => { items.splice(i, 1); draw(); schedule(); } }, '×')))));
    if (!items.length) status.replaceChildren(msg('note', 'Open two or more pictures to merge them.'));
  };

  const open = async (files, sample) => {
    if (!sample) { SIT.ownData(); if (items.every((x) => x.sample)) items = []; }
    for (const f of files) {
      if (items.length >= 60) { status.replaceChildren(msg('note', 'Up to 60 pictures at a time.')); break; }
      try {
        const img = await SIT.decodeImage(f.bytes, f.type);
        items.push({ name: f.name || 'image', bytes: f.bytes, type: f.type, img, sample, thumb: URL.createObjectURL(new Blob([f.bytes], { type: f.type || 'image/jpeg' })) });
      } catch (e) { status.replaceChildren(msg('bad', `${f.name}: ${SIT.err(e)}`)); }
    }
    draw(); schedule();
  };

  [cols, cell, fit, width, border, bgSel, format].forEach((el) => el.addEventListener('change', schedule));
  [gap, bgColour].forEach((el) => el.addEventListener('input', schedule));
  quality.addEventListener('input', () => { qOut.textContent = quality.value; schedule(); });

  app.append(
    h('div', { class: 'bar' }, SIT.filesButton('Add pictures', 'image/*', (f) => open(f, false)), h('span', { class: 'sample' }, 'or drop them here; add more at any time. ', SIT.sampleHint('Four made-up sample pictures are loaded to try.'))),
    h('div', { class: 'bar' }, layoutBtns),
    gridRow,
    h('div', { class: 'bar' }, width, h('label', { class: 'opt', for: 'gap' }, 'Space'), gap, gapOut, h('label', { class: 'opt' }, border, 'Border round the edge')),
    h('div', { class: 'bar' }, h('label', { class: 'opt', for: 'bg' }, 'Background'), bgSel, bgColour),
    h('div', { class: 'stagewrap' }, canvas),
    list,
    h('div', { class: 'bar' }, format, qRow),
    h('div', { class: 'bar' }, dl, dlInfo),
    status,
    h('p', { class: 'sample' }, 'Side by side gives every picture the same height; stacked gives them the same width; a grid gives each one a cell of the same shape. Use the arrows to change the order. Done in this tab; nothing is uploaded.'));
  sync();

  // Four made-up pictures of different shapes, so every layout shows something sensible.
  (async () => {
    const make = async (w, hh, hue, label) => {
      const c = h('canvas', { width: String(w), height: String(hh) });
      const g = c.getContext('2d');
      const grad = g.createLinearGradient(0, 0, w, hh);
      grad.addColorStop(0, `hsl(${hue} 70% 62%)`); grad.addColorStop(1, `hsl(${(hue + 50) % 360} 60% 38%)`);
      g.fillStyle = grad; g.fillRect(0, 0, w, hh);
      g.fillStyle = 'rgba(255,255,255,.18)';
      for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(((i * 37) % 10) / 10 * w, ((i * 53) % 10) / 10 * hh, Math.min(w, hh) * (0.08 + (i % 3) * 0.05), 0, 7); g.fill(); }
      g.fillStyle = '#fff'; g.font = `700 ${Math.round(Math.min(w, hh) / 9)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(label, w / 2, hh / 2);
      return { name: `sample-${label.toLowerCase()}.jpg`, type: 'image/jpeg', bytes: await SIT.canvasBytes(c, 'image/jpeg', 0.9) };
    };
    const files = [await make(1200, 900, 200, 'Lake'), await make(900, 900, 20, 'Market'), await make(800, 1100, 120, 'Trail'), await make(1200, 800, 280, 'Harbour')];
    if (!items.length) open(files, true);
  })();
});
