SIT.mount((app, api) => {
  const { h, msg } = SIT;
  // Each entry: {name, bytes (JPEG or PNG), size, url, sample, note}
  let files = [];
  const list = h('ul', { class: 'files', 'aria-label': 'Images, in page order' });
  const status = h('div');

  const isJpeg = (b) => b[0] === 0xff && b[1] === 0xd8;
  const isPng = (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  const toPng = (canvas) => SIT.canvasBytes(canvas, 'image/png');

  // JPEG and PNG go in as they are. Anything else the browser can show (WebP, GIF, BMP, AVIF)
  // is drawn once and kept as PNG, still inside this tab.
  const normalise = async (f) => {
    if (isJpeg(f.bytes) || isPng(f.bytes)) return { name: f.name, bytes: f.bytes };
    const bmp = await createImageBitmap(new Blob([f.bytes], { type: f.type || '' }));
    const c = h('canvas', { width: String(bmp.width), height: String(bmp.height) });
    c.getContext('2d').drawImage(bmp, 0, 0);
    return { name: f.name, bytes: await toPng(c), note: 'converted to PNG' };
  };

  const add = async (incoming) => {
    if (files.length && files.every((f) => f.sample)) { files.forEach((f) => URL.revokeObjectURL(f.url)); files = []; }
    const failed = [];
    for (const f of incoming) {
      try {
        const n = await normalise(f);
        files.push({ ...n, size: n.bytes.length, url: URL.createObjectURL(new Blob([n.bytes])) });
      } catch { failed.push(f.name); }
    }
    render();
    if (failed.length) status.replaceChildren(msg('bad', `This browser cannot read ${failed.join(', ')}. HEIC photos from iPhones often need converting to JPEG first.`));
  };
  const move = (i, d) => { const j = i + d; if (j < 0 || j >= files.length) return; [files[i], files[j]] = [files[j], files[i]]; render(); };

  function render() {
    list.replaceChildren(...files.map((f, i) => h('li', {},
      h('img', { src: f.url, alt: '' }),
      h('span', { class: 'fn' }, `${i + 1}. ${f.name}`, f.sample ? h('span', { class: 'tag', style: 'background:var(--ok-bg);color:var(--ok)' }, 'sample') : null),
      h('span', { class: 'meta' }, SIT.size(f.size) + (f.note ? ' · ' + f.note : '')),
      h('span', { class: 'ctl' },
      h('button', { type: 'button', 'aria-label': `Move ${f.name} up`, disabled: i === 0, onclick: () => move(i, -1) }, '↑'),
      h('button', { type: 'button', 'aria-label': `Move ${f.name} down`, disabled: i === files.length - 1, onclick: () => move(i, 1) }, '↓'),
      h('button', { type: 'button', 'aria-label': `Remove ${f.name}`, onclick: () => { URL.revokeObjectURL(f.url); files.splice(i, 1); render(); } }, 'Remove')))));
    if (!files.length) list.replaceChildren(h('li', { class: 'meta' }, 'No images yet. Add photos or scans, or drop them here.'));
    go.disabled = !files.length;
    go.textContent = files.length ? `Make PDF of ${files.length} page${files.length === 1 ? '' : 's'}` : 'Make PDF';
    status.replaceChildren();
  }

  const sel = (id, label, opts, val) => h('select', { id, 'aria-label': label }, opts.map(([v, l]) => h('option', { value: v, selected: v === val }, l)));
  const size = sel('size', 'Page size', [['a4', 'A4'], ['letter', 'US Letter'], ['fit', 'Same as each image']], 'a4');
  const orient = sel('orient', 'Orientation', [['auto', 'Orientation: match each image'], ['portrait', 'Portrait'], ['landscape', 'Landscape']], 'auto');
  const margin = sel('margin', 'Margin', [['0', 'No margin'], ['5', 'Margin 5 mm'], ['10', 'Margin 10 mm'], ['20', 'Margin 20 mm']], '10');
  size.addEventListener('change', () => { orient.disabled = margin.disabled = size.value === 'fit'; });
  const outName = h('input', { type: 'text', id: 'outname', value: 'images.pdf', 'aria-label': 'File name', spellcheck: 'false', style: 'width:200px' });
  const go = h('button', { type: 'button', class: 'primary', onclick: () => make() }, 'Make PDF');

  function make() {
    try {
      const p = SIT.pack(files);
      const out = api.images(p.blob, p.lens, p.names, JSON.stringify({ size: size.value, orientation: orient.value, margin_mm: +margin.value }));
      const name = SIT.fileName(outName.value.replace(/\.pdf$/i, ''), 'images') + '.pdf';
      SIT.save(out, name, 'application/pdf');
      status.replaceChildren(msg('ok', `Saved ${name} (${SIT.size(out.length)}). JPEG photos are placed without re-compressing, so quality is unchanged.`));
    } catch (e) {
      status.replaceChildren(msg('bad', SIT.err(e)));
    }
  }

  const clear = h('button', { type: 'button', onclick: () => { files.forEach((f) => URL.revokeObjectURL(f.url)); files = []; render(); } }, 'Clear');
  app.append(
    h('div', { class: 'bar' }, SIT.filesButton('Add images', 'image/*', add), clear, h('span', { class: 'sample' }, 'or drop them here')),
    list,
    h('div', { class: 'bar' }, size, orient, margin),
    h('div', { class: 'bar' }, go, outName),
    status,
    h('p', { class: 'sample' }, 'JPEG, PNG, WebP, GIF and most formats your browser can open. One image per page; phone photos are turned upright using their orientation tag. ', SIT.sampleHint('Two sample images are loaded to try.')));

  // Two made-up sample images, drawn here: a landscape "receipt photo" and a portrait page.
  const sample = async (name, w, hgt, colour, label) => {
    const c = h('canvas', { width: String(w), height: String(hgt) });
    const g = c.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, hgt);
    g.fillStyle = colour; g.fillRect(0, 0, w, Math.round(hgt * 0.18));
    g.fillStyle = '#0f1730'; g.font = `bold ${Math.round(w / 14)}px sans-serif`;
    g.fillText(label, Math.round(w * 0.06), Math.round(hgt * 0.36));
    g.fillStyle = '#c9cfdc';
    for (let i = 0; i < 6; i++) g.fillRect(Math.round(w * 0.06), Math.round(hgt * (0.46 + i * 0.07)), Math.round(w * (0.5 + ((i * 37) % 40) / 100)), Math.round(hgt * 0.025));
    const jpeg = SIT.preset.sample === 'jpeg';
    const bytes = jpeg ? await SIT.canvasBytes(c, 'image/jpeg', 0.9) : await toPng(c);
    if (jpeg) name = name.replace(/\.png$/, '.jpg');
    return { name, bytes, size: bytes.length, url: URL.createObjectURL(new Blob([bytes])), sample: true };
  };
  render();
  Promise.all([sample('sample-landscape.png', 1200, 800, '#1f3a8a', 'Sample image 1'), sample('sample-portrait.png', 800, 1100, '#c2185b', 'Sample image 2')])
    .then((s) => { if (!files.length) { files = s; render(); } });
});
