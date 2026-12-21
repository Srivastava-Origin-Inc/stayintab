SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset || {};
  let items = []; // {name, text, w, h, warn, out, outW, outH, error, sample}

  // ---- Reading an SVG: its size, and anything that cannot load here ----
  const UNITS = { px: 1, pt: 96 / 72, pc: 16, in: 96, cm: 96 / 2.54, mm: 96 / 25.4, q: 96 / 101.6, em: 16, rem: 16 };
  const length = (v) => {
    const m = String(v || '').trim().match(/^([0-9.]+(?:e[-+]?\d+)?)\s*([a-z%]*)$/i);
    if (!m || m[2] === '%') return 0;
    return parseFloat(m[1]) * (UNITS[m[2].toLowerCase()] || (m[2] ? 0 : 1));
  };
  const read = (text, name) => {
    const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
    const root = doc.documentElement;
    if (doc.querySelector('parsererror') || !root || root.localName !== 'svg') throw new Error(`${name}: this is not a valid SVG file.`);
    const vb = (root.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
    const hasVb = vb.length === 4 && vb.every((n) => isFinite(n)) && vb[2] > 0 && vb[3] > 0;
    let w = length(root.getAttribute('width')), hh = length(root.getAttribute('height'));
    if (!w && !hh && hasVb) { w = vb[2]; hh = vb[3]; }
    else if (!w && hh && hasVb) w = (hh * vb[2]) / vb[3];
    else if (w && !hh && hasVb) hh = (w * vb[3]) / vb[2];
    if (!w || !hh) { w = w || 300; hh = hh || 150; }
    // Resources from other sites, or files beside the SVG, cannot load in this sandbox.
    const outside = [...doc.querySelectorAll('[href], [*|href]')].map((e) => e.getAttribute('href') || e.getAttributeNS('http://www.w3.org/1999/xlink', 'href') || '')
      .filter((u) => u && !u.startsWith('#') && !u.startsWith('data:'));
    const css = [...doc.querySelectorAll('style')].some((s) => /@import|url\(\s*['"]?(?!data:|#)/i.test(s.textContent));
    // Text in a font this device may not have (a web font, or anything beyond the common ones).
    const COMMON = /^(arial|helvetica|sans-serif|serif|monospace|times( new roman)?|georgia|verdana|courier( new)?|system-ui|cursive|fantasy|tahoma|trebuchet ms)$/i;
    const families = [...text.matchAll(/font-family\s*[:=]\s*["']?([^;"'>]+)/gi)].flatMap((m) => m[1].split(',')).map((f) => f.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
    const fonts = /@font-face/i.test(text) || families.some((f) => !COMMON.test(f));
    const warn = [];
    if (outside.length || css) warn.push('It refers to pictures or styles in other files or on other sites, which cannot load here (and would not load in most apps either); embed them in the SVG to include them.');
    if (fonts) warn.push('It contains text: fonts installed on this device are used, so text may look different if the SVG names a web font.');
    return { doc, root, w, hh, hasVb, vb, warn };
  };

  // Draw an SVG at exactly w × hh pixels: as a vector, so it stays sharp at any size.
  const render = async (it, w, hh, bg) => {
    const { doc, root, hasVb } = read(it.text, it.name);
    if (!hasVb) root.setAttribute('viewBox', `0 0 ${it.w} ${it.h}`);
    root.setAttribute('width', String(w)); root.setAttribute('height', String(hh));
    if (!root.getAttribute('preserveAspectRatio')) root.setAttribute('preserveAspectRatio', 'none');
    const src = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(doc)], { type: 'image/svg+xml' }));
    try {
      const img = new Image();
      img.src = src;
      try { await img.decode(); } catch { throw new Error(`${it.name}: this browser could not draw the SVG.`); }
      const c = h('canvas', { width: String(w), height: String(hh) });
      const g = c.getContext('2d', { willReadFrequently: true });
      if (!g) throw new Error('The picture is too large for this browser.');
      if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, hh); }
      g.drawImage(img, 0, 0, w, hh);
      let data;
      try { data = g.getImageData(0, 0, w, hh).data; } catch { throw new Error(`${it.name}: this browser will not let pages read back this SVG (it may contain HTML inside a foreignObject).`); }
      return { w, h: hh, rgba: new Uint8Array(data.buffer) };
    } finally { URL.revokeObjectURL(src); }
  };

  // ---- Options ----
  const sizeMode = h('select', { id: 'sizemode', 'aria-label': 'Size' },
    [['1', '1× (its own size)'], ['2', '2× (sharp on phones)'], ['3', '3×'], ['4', '4×'], ['w', 'Width in pixels…']].map(([v, l]) => h('option', { value: v, selected: v === String(P.scale || 2) }, l)));
  const widthIn = h('input', { type: 'number', id: 'width', min: '1', max: '16000', value: String(P.width || 1024), 'aria-label': 'Width in pixels', style: 'width:110px', hidden: true });
  const format = h('select', { id: 'format', 'aria-label': 'Format' }, [['png', 'PNG (keeps transparency)'], ['jpeg', 'JPEG'], ['webp', 'WebP']].map(([v, l]) => h('option', { value: v, selected: v === (P.to || 'png') }, l)));
  const bgSel = h('select', { id: 'bg', 'aria-label': 'Background' }, [['', 'Transparent background'], ['#ffffff', 'White background'], ['#000000', 'Black background'], ['custom', 'Other colour…']].map(([v, l]) => h('option', { value: v }, l)));
  const bgColour = h('input', { type: 'color', id: 'bgc', value: '#f4f1ea', 'aria-label': 'Background colour', hidden: true });
  const quality = h('input', { type: 'range', id: 'quality', min: '40', max: '100', value: '90', 'aria-label': 'Quality' });
  const qOut = h('span', { class: 'mono' }, '90');
  const qRow = h('span', { class: 'bar', style: 'margin:0' }, h('label', { class: 'opt', for: 'quality' }, 'Quality'), quality, qOut);
  const list = h('ul', { class: 'files' });
  const status = h('div');
  const zipBtn = h('button', { type: 'button', onclick: () => saveZip() }, 'Download all as ZIP');
  const code = h('textarea', { id: 'code', rows: '5', spellcheck: 'false', placeholder: '<svg xmlns="http://www.w3.org/2000/svg" …>', 'aria-label': 'SVG code', style: 'width:100%;font-family:var(--mono);font-size:13px' });

  const background = () => {
    const fmt = format.value;
    if (bgSel.value === 'custom') return bgColour.value;
    if (bgSel.value) return bgSel.value;
    return fmt === 'jpeg' ? '#ffffff' : '';
  };
  const target = (it) => {
    if (sizeMode.value === 'w') {
      const w = Math.max(1, Math.min(16000, Math.round(+widthIn.value || it.w)));
      return [w, Math.max(1, Math.round((w * it.h) / it.w))];
    }
    const k = +sizeMode.value;
    return [Math.max(1, Math.round(it.w * k)), Math.max(1, Math.round(it.h * k))];
  };
  const sync = () => {
    widthIn.hidden = sizeMode.value !== 'w';
    bgColour.hidden = bgSel.value !== 'custom';
    qRow.hidden = format.value === 'png' || (format.value === 'webp' && !SIT.canWebp);
    // JPEG has no transparency: say so where the choice is made.
    bgSel.options[0].textContent = format.value === 'jpeg' ? 'Background: white (JPEG has no transparency)' : 'Transparent background';
  };

  // ---- Converting ----
  let run = 0, timer;
  const schedule = () => { clearTimeout(timer); timer = setTimeout(convertAll, 200); };
  const convertAll = async () => {
    const mine = ++run;
    sync();
    for (const it of items) { it.out = null; it.error = null; }
    draw();
    for (const it of items) {
      if (mine !== run) return;
      try {
        const [w, hh] = target(it);
        if (w * hh > 100_000_000 || w > 16384 || hh > 16384) throw new Error(`${it.name}: ${w} × ${hh} is larger than browsers can draw. Choose a smaller size.`);
        const px = await render(it, w, hh, background());
        const fmt = format.value;
        it.out = await SIT.encodeImage(api, px, { format: fmt, quality: +quality.value, background: background() || '#ffffff', progressive: true });
        it.outW = w; it.outH = hh; it.fmt = fmt;
        if (it.url) URL.revokeObjectURL(it.url);
        it.url = URL.createObjectURL(new Blob([it.out], { type: SIT.typeFor[fmt] }));
      } catch (e) { it.error = SIT.err(e); }
      if (mine !== run) return;
      draw();
    }
    const ok = items.filter((x) => x.out);
    const fmtName = format.value === 'jpeg' ? 'JPEG' : format.value.toUpperCase();
    status.replaceChildren(ok.length
      ? msg('ok', `${ok.length} SVG${ok.length === 1 ? '' : 's'} converted to ${fmtName} in this tab.`)
      : items.length ? msg('bad', 'Nothing could be converted.') : msg('note', 'Open an SVG file or paste SVG code.'));
    zipBtn.disabled = ok.length < 2;
  };
  const outName = (it) => `${it.name.replace(/\.svgz?$/i, '')}${sizeMode.value === '1' ? '' : `-${it.outW}x${it.outH}`}.${SIT.extFor[it.fmt]}`;
  // A large view of one result, on a checkerboard so transparency shows.
  let shown = 0;
  const preview = h('div', { class: 'stagewrap', hidden: true });
  const showPreview = () => {
    const it = items[shown] || items.find((x) => x.out);
    if (!it || !it.url || !it.out) { preview.hidden = true; return; }
    preview.hidden = false;
    preview.replaceChildren(h('img', { src: it.url, alt: `Converted ${it.name}`, class: 'svgprev' }));
  };
  const draw = () => {
    showPreview();
    list.replaceChildren(...items.map((it, i) => h('li', { class: i === shown ? 'sel' : null, onclick: (e) => { if (e.target.tagName !== 'BUTTON') { shown = i; draw(); } } },
      it.url && it.out ? h('img', { src: it.url, alt: '' }) : h('span', { class: 'meta', style: 'width:44px;text-align:center' }, 'SVG'),
      h('span', { class: 'fn' }, it.name, it.sample ? h('span', { class: 'tag', style: 'background:var(--ok-bg);color:var(--ok)' }, 'sample') : null),
      h('span', { class: 'meta' }, it.error ? '' : it.out ? `${it.outW} × ${it.outH} · ${SIT.size(it.out.length)}` : 'Converting…'),
      it.error ? msg('bad', it.error) : null,
      ...(it.warn.length && !it.error ? it.warn.map((w) => h('span', { class: 'meta', style: 'flex-basis:100%' }, w)) : []),
      h('span', { class: 'ctl' },
        h('button', { type: 'button', disabled: !it.out, onclick: () => SIT.save(it.out, outName(it), SIT.typeFor[it.fmt]) }, 'Download'),
        h('button', { type: 'button', 'aria-label': `Remove ${it.name}`, onclick: () => { items.splice(i, 1); shown = 0; convertAll(); } }, '×')))));
  };
  const saveZip = () => {
    const ok = items.filter((x) => x.out);
    if (!ok.length) return;
    const p = SIT.pack(ok.map((it) => ({ name: outName(it), bytes: it.out })));
    try { SIT.save(api.zip(p.blob, p.lens, p.names), 'svg-converted.zip', 'application/zip'); } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); }
  };

  const add = (text, name, sample) => {
    try {
      const r = read(text, name);
      items.push({ name, text, w: r.w, h: r.hh, warn: r.warn, sample });
    } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); return false; }
    return true;
  };
  const addFiles = (files) => {
    SIT.ownData();
    items = items.filter((x) => !x.sample); shown = 0;
    for (const f of files) {
      let t = new TextDecoder().decode(f.bytes);
      if (f.bytes[0] === 0x1f && f.bytes[1] === 0x8b) { status.replaceChildren(msg('bad', `${f.name}: compressed SVG (.svgz) is not supported; unzip it first.`)); continue; }
      if (!/<svg[\s>]/i.test(t)) { status.replaceChildren(msg('bad', `${f.name}: this is not an SVG file. For other pictures, use Convert image.`)); continue; }
      add(t, f.name || 'image.svg', false);
    }
    convertAll();
  };
  const fromCode = () => {
    const t = code.value.trim();
    if (!t) return;
    SIT.ownData();
    items = items.filter((x) => !x.sample);
    if (add(t, 'pasted.svg', false)) convertAll();
  };

  [sizeMode, format, bgSel].forEach((el) => el.addEventListener('change', schedule));
  [widthIn, bgColour].forEach((el) => el.addEventListener('input', schedule));
  quality.addEventListener('input', () => { qOut.textContent = quality.value; schedule(); });

  app.append(
    h('div', { class: 'bar' }, SIT.filesButton('Open SVG files', '.svg,image/svg+xml', addFiles), h('span', { class: 'sample' }, 'or drop them here. ', SIT.sampleHint('A made-up sample logo is loaded to try.'))),
    h('details', {}, h('summary', {}, 'Paste SVG code instead'), code, h('div', { class: 'bar', style: 'margin-top:6px' }, h('button', { type: 'button', onclick: fromCode }, 'Convert this code'))),
    h('div', { class: 'bar' }, sizeMode, widthIn, format),
    h('div', { class: 'bar' }, bgSel, bgColour, qRow),
    status,
    preview,
    list,
    h('div', { class: 'bar' }, zipBtn),
    h('p', { class: 'sample' }, 'Each SVG is drawn as a vector at the size you choose, so it stays sharp at 4× or 4000 pixels wide. Scripts inside SVG files never run here. Converted in this tab; nothing is uploaded.'));
  sync();

  // A made-up logo: shapes, a gradient and text, to show transparency and scaling.
  const SAMPLE = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="120" viewBox="0 0 240 120">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c2185b"/><stop offset="1" stop-color="#6a3cc4"/></linearGradient></defs>
  <rect x="8" y="14" width="92" height="92" rx="22" fill="url(#g)"/>
  <path d="M34 62l14 14 26-30" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
  <text x="112" y="58" font-family="Arial, Helvetica, sans-serif" font-size="26" font-weight="700" fill="#1d2433">Sample</text>
  <text x="112" y="86" font-family="Arial, Helvetica, sans-serif" font-size="18" fill="#5b6272">made-up logo</text>
</svg>`;
  add(SAMPLE, P.sampleName || 'sample-logo.svg', true);
  convertAll();
});
