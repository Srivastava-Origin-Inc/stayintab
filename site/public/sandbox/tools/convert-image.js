SIT.mount((app, api) => {
  const { h, msg } = SIT;
  let items = []; // {name, type, bytes, img, meta, out, error, sample}
  let run = 0;
  const LABEL = { jpeg: 'JPEG', png: 'PNG', webp: 'WebP', ico: 'ICO' };

  const tabs = [['jpeg', 'To JPG'], ['png', 'To PNG'], ['webp', 'To WebP'], ['ico', 'To ICO (favicon)']];
  const P = SIT.preset;
  let to = P.to || 'jpeg';
  const tabBtns = tabs.map(([v, l]) => h('button', { type: 'button', 'data-to': v, onclick: () => { to = v; sync(); again(); } }, l));
  const quality = h('input', { type: 'range', id: 'quality', min: '40', max: '100', value: '90', 'aria-label': 'Quality' });
  const qOut = h('span', { class: 'mono' }, '90');
  const qRow = h('span', { class: 'bar', style: 'margin:0' }, h('label', { class: 'opt', for: 'quality' }, 'Quality'), quality, qOut);
  const bg = h('input', { type: 'color', id: 'bg', value: '#ffffff', 'aria-label': 'Background for transparent areas' });
  const bgRow = h('label', { class: 'opt' }, bg, 'Background for transparent areas');
  const lossless = h('input', { type: 'checkbox', id: 'lossless', checked: !SIT.canWebp, disabled: !SIT.canWebp });
  const lossRow = h('label', { class: 'opt' }, lossless, 'Lossless' + (SIT.canWebp ? '' : ' (this browser has no lossy WebP encoder)'));
  const sizes = [16, 32, 48, 64, 128, 256].map((s) => h('input', { type: 'checkbox', value: String(s), checked: [16, 32, 48, 256].includes(s) }));
  const icoRow = h('span', { class: 'bar', style: 'margin:0' }, h('span', { class: 'opt' }, 'Sizes'), sizes.map((c) => h('label', { class: 'opt' }, c, c.value)));

  const list = h('ul', { class: 'files', 'aria-label': 'Converted images' });
  const status = h('div');
  const zipBtn = h('button', { type: 'button', onclick: () => downloadAll() }, 'Download all as ZIP');

  const opsFor = () => ({ format: to, quality: +quality.value, background: bg.value, lossless: lossless.checked, progressive: true,
    ico_sizes: sizes.filter((c) => c.checked).map((c) => +c.value) });
  const outName = (it) => it.name.replace(/\.[^.]+$/, '') + '.' + SIT.extFor[to];

  const render = () => {
    list.replaceChildren(...items.map((it) => h('li', {},
      it.thumb ? h('img', { src: it.thumb, alt: '' }) : null,
      h('span', { class: 'fn' }, it.name, it.sample ? h('span', { class: 'tag', style: 'background:var(--ok-bg);color:var(--ok)' }, 'sample') : null),
      h('span', { class: 'meta' }, it.error ? '' : `${it.meta.format || 'Image'} ${it.img ? it.img.w + ' × ' + it.img.h : ''} · ${SIT.size(it.bytes.length)}` + (it.out ? ` → ${LABEL[to]} ${SIT.size(it.out.length)}` : ' → …')),
      it.error ? h('span', { class: 'tag' }, it.error) : null,
      h('span', { class: 'ctl' },
        it.out ? h('button', { type: 'button', class: 'primary', onclick: () => SIT.save(it.out, outName(it), SIT.typeFor[to]) }, 'Download') : null,
        h('button', { type: 'button', 'aria-label': `Remove ${it.name}`, onclick: () => { items.splice(items.indexOf(it), 1); render(); } }, 'Remove')))));
    if (!items.length) list.replaceChildren(h('li', { class: 'meta' }, 'No images yet. Add some, or drop them here.'));
    const done = items.filter((it) => it.out);
    zipBtn.hidden = done.length < 2;
    const found = [...new Set(items.flatMap((it) => (it.meta ? it.meta.found : [])))];
    status.replaceChildren(...(found.length ? [msg('note', `Not copied into the converted files: ${found.join(', ')}.`)] : []));
  };

  const convertAll = async () => {
    const mine = ++run;
    items.forEach((it) => { it.out = null; });
    render();
    if (to === 'ico' && !opsFor().ico_sizes.length) { status.replaceChildren(msg('bad', 'Choose at least one icon size.')); return; }
    for (const it of items) {
      if (mine !== run) return;
      if (!it.img) continue;
      await SIT.tick();
      try { const out = await SIT.encodeImage(api, it.img, opsFor()); if (mine !== run) return; it.out = out; it.error = null; } catch (e) { it.error = SIT.err(e); }
      render();
    }
  };

  const add = async (files) => {
    if (items.length && items.every((it) => it.sample)) items = [];
    for (const f of files) {
      const it = { name: f.name, type: f.type, bytes: f.bytes, meta: SIT.parse(api.meta(f.bytes)) };
      try { it.img = await SIT.decodeImage(f.bytes, f.type); it.thumb = URL.createObjectURL(new Blob([f.bytes], { type: f.type })); } catch (e) { it.error = e.message; }
      items.push(it);
    }
    convertAll();
  };

  const downloadAll = () => {
    const done = items.filter((it) => it.out);
    const p = SIT.pack(done.map((it) => ({ name: outName(it), bytes: it.out })));
    try { SIT.save(api.zip(p.blob, p.lens, p.names), 'converted-images.zip', 'application/zip'); } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); }
  };

  const sync = () => {
    tabBtns.forEach((b) => b.classList.toggle('primary', b.dataset.to === to));
    qRow.hidden = !(to === 'jpeg' || (to === 'webp' && !lossless.checked));
    bgRow.hidden = to !== 'jpeg';
    lossRow.hidden = to !== 'webp';
    icoRow.hidden = to !== 'ico';
  };
  let timer;
  const again = () => { clearTimeout(timer); timer = setTimeout(convertAll, 200); };
  quality.addEventListener('input', () => { qOut.textContent = quality.value; again(); });
  bg.addEventListener('input', again);
  lossless.addEventListener('change', () => { sync(); again(); });
  sizes.forEach((c) => c.addEventListener('change', again));

  app.append(
    h('div', { class: 'bar' }, tabBtns),
    h('div', { class: 'bar' }, qRow, bgRow, lossRow, icoRow),
    h('div', { class: 'bar' }, SIT.filesButton('Add images', 'image/*', add), zipBtn, h('span', { class: 'sample' }, 'or drop them here')),
    list,
    status,
    h('p', { class: 'sample' }, 'Opens anything your browser can show: JPEG, PNG, WebP, GIF, BMP, AVIF, SVG, and HEIC in Safari. The result is a new file, so location and camera data in the original are not carried over. ', SIT.sampleHint('A made-up sample logo with a transparent background is loaded to try.')));
  sync();

  // Sample: a made-up logo on a transparent background, so JPG background and ICO sizes are visible.
  const c = h('canvas', { width: '512', height: '512' });
  const g = c.getContext('2d');
  if (P.from === 'jpeg') { g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 512); } // JPEG has no transparency
  g.fillStyle = '#1f3a8a'; g.beginPath(); g.arc(256, 256, 220, 0, 7); g.fill();
  g.fillStyle = '#ffd166'; g.beginPath(); g.moveTo(256, 96); g.lineTo(400, 360); g.lineTo(112, 360); g.closePath(); g.fill();
  g.fillStyle = '#ffffff'; g.font = '700 84px sans-serif'; g.textAlign = 'center'; g.fillText('Ab', 256, 430);
  // The sample is in the page's source format where the browser can write it (WebP, JPEG), else PNG.
  const want = { webp: 'image/webp', jpeg: 'image/jpeg', png: 'image/png' }[P.from] || 'image/png';
  SIT.canvasBlob(c, want, 0.92).then(async (b) => {
    if (!b || items.length) return; // no encoder, or the person already added their own
    const type = b.type || 'image/png';
    const ext = { 'image/webp': 'webp', 'image/jpeg': 'jpg' }[type] || 'png';
    await add([{ name: `sample-logo.${ext}`, type, bytes: new Uint8Array(await b.arrayBuffer()) }]);
    items.forEach((it) => (it.sample = true)); render();
  });
});
