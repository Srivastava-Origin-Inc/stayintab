SIT.mount((app, api) => {
  const { h, msg } = SIT;
  // Each item: {name, type, bytes, img, meta, out, outFmt, error}
  let items = [];
  let sel = 0;
  let run = 0;

  const fmtOf = (t, b) => (b[0] === 0xff && b[1] === 0xd8 ? 'jpeg' : b[0] === 0x89 && b[1] === 0x50 ? 'png' : /webp/.test(t) ? 'webp' : 'other');
  const LABEL = { jpeg: 'JPEG', png: 'PNG', webp: 'WebP' };

  const format = h('select', { id: 'format', 'aria-label': 'Output format' },
    [['same', 'Format: keep the same'], ['jpeg', 'JPEG'], ['webp', 'WebP' + (SIT.canWebp ? '' : ' (lossless only here)')], ['png', 'PNG']].map(([v, l]) => h('option', { value: v }, l)));
  const quality = h('input', { type: 'range', id: 'quality', min: '30', max: '95', value: '75', 'aria-label': 'Quality' });
  const qOut = h('span', { class: 'mono' }, '75');
  const colors = h('select', { id: 'colors', 'aria-label': 'PNG colours' },
    [['256', 'PNG: 256 colours (smaller)'], ['128', 'PNG: 128 colours'], ['64', 'PNG: 64 colours'], ['0', 'PNG: lossless']].map(([v, l]) => h('option', { value: v }, l)));
  // Target file size: find the best quality (and, if needed, the largest size) that fits.
  const P = SIT.preset;
  const TARGETS = [[0, 'Target size: none'], [20, 'Under 20 KB'], [50, 'Under 50 KB'], [100, 'Under 100 KB'], [200, 'Under 200 KB'], [500, 'Under 500 KB'], [1000, 'Under 1 MB'], [-1, 'Other size…']];
  const targetSel = h('select', { id: 'target', 'aria-label': 'Target file size' }, TARGETS.map(([v, l]) => h('option', { value: String(v), selected: v === (P.target || 0) }, l)));
  const targetKb = h('input', { type: 'number', id: 'targetkb', min: '5', max: '20000', value: '150', 'aria-label': 'Target size in KB', style: 'width:96px' });
  const targetRow = h('span', { class: 'bar', style: 'margin:0' }, targetKb, h('span', { class: 'opt' }, 'KB'));
  const limitKb = () => (targetSel.value === '-1' ? Math.max(5, +targetKb.value || 0) : +targetSel.value);
  const maxw = h('select', { id: 'maxw', 'aria-label': 'Largest width' },
    [['0', 'Size: keep'], ['3840', 'Max width 3840 px'], ['2560', 'Max width 2560 px'], ['1920', 'Max width 1920 px'], ['1280', 'Max width 1280 px'], ['1024', 'Max width 1024 px'], ['800', 'Max width 800 px']].map(([v, l]) => h('option', { value: v }, l)));

  const status = h('div');
  const tbody = h('tbody');
  const table = h('div', { class: 'scroll' }, h('table', { class: 'results' },
    h('thead', {}, h('tr', {}, h('th', {}, 'File'), h('th', {}, 'Before'), h('th', {}, 'After'), h('th', {}, 'Saved'), h('th', {}, ''))), tbody));
  const viewImg = h('img', { alt: 'Compressed result' });
  const viewLabel = h('span', { class: 'label' }, 'Compressed');
  const holdBtn = h('button', { type: 'button' }, 'Hold to see original');
  const info = h('div', { class: 'sample' });
  const zipBtn = h('button', { type: 'button', onclick: () => downloadAll() }, 'Download all as ZIP');
  let urls = { out: null, orig: null };
  const view = h('div', { class: 'compare', hidden: true }, viewImg, viewLabel);
  const viewBar = h('div', { class: 'bar', style: 'margin-top:8px', hidden: true }, holdBtn, info);

  const target = (it) => {
    const f = format.value === 'same' ? (it.srcFmt === 'other' ? 'jpeg' : it.srcFmt) : format.value;
    return f;
  };
  const opsFor = (it) => ({ format: target(it), quality: +quality.value, colors: +colors.value, width: +maxw.value && it.img.w > +maxw.value ? +maxw.value : 0, background: '#ffffff', progressive: true });
  const outName = (it) => it.name.replace(/\.[^.]+$/, '') + '-small.' + SIT.extFor[it.outFmt];

  const show = () => {
    const it = items[sel];
    if (urls.out) URL.revokeObjectURL(urls.out);
    if (urls.orig) URL.revokeObjectURL(urls.orig);
    urls = { out: null, orig: null };
    view.hidden = viewBar.hidden = !(it && it.out);
    if (!it || !it.out) { viewImg.removeAttribute('src'); info.textContent = ''; return; }
    urls.out = URL.createObjectURL(new Blob([it.out], { type: SIT.typeFor[it.outFmt] }));
    urls.orig = URL.createObjectURL(new Blob([it.bytes], { type: it.type }));
    viewImg.src = urls.out;
    viewLabel.textContent = `Compressed · ${LABEL[it.outFmt]} · ${SIT.size(it.out.length)}`;
    const meta = it.meta.found.length ? `Removed from the copy: ${it.meta.found.join(', ')}.` : 'The original had no location or camera data.';
    info.textContent = `${it.fitNote ? `Under ${limitKb() >= 1000 ? (limitKb() / 1000) + ' MB' : limitKb() + ' KB'}: ${it.fitNote}. ` : `${it.outW} × ${it.outH} px. `}${meta}`;
  };
  const press = (on) => () => {
    const it = items[sel];
    if (!it || !it.out) return;
    viewImg.src = on ? urls.orig : urls.out;
    viewLabel.textContent = on ? `Original · ${SIT.size(it.bytes.length)}` : `Compressed · ${LABEL[it.outFmt]} · ${SIT.size(it.out.length)}`;
  };
  holdBtn.addEventListener('pointerdown', press(true));
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((e) => holdBtn.addEventListener(e, press(false)));
  holdBtn.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') press(true)(); });
  holdBtn.addEventListener('keyup', press(false));

  const render = () => {
    tbody.replaceChildren(...items.map((it, i) => {
      let after = '…', saved = '', act = null;
      if (it.error || it.missed) { after = ''; saved = h('span', { class: 'tag' }, it.error || it.missed); }
      else if (it.out) {
        const pct = Math.round((1 - it.out.length / it.bytes.length) * 100);
        after = SIT.size(it.out.length);
        saved = pct > 0 ? h('span', { class: 'save' }, `−${pct}%`) : h('span', { class: 'worse' }, 'no smaller');
        act = h('button', { type: 'button', onclick: () => SIT.save(it.out, outName(it), SIT.typeFor[it.outFmt]) }, 'Download');
      }
      const tr = h('tr', { 'aria-selected': i === sel ? 'true' : null, style: i === sel ? 'background:var(--bg)' : '' },
        h('td', {}, h('button', { type: 'button', style: 'border:0;background:none;padding:0;min-height:0;font-weight:600;text-align:left', onclick: () => { sel = i; render(); show(); } }, it.name),
          it.sample ? h('span', { class: 'tag', style: 'background:var(--ok-bg);color:var(--ok)' }, 'sample') : null),
        h('td', { class: 'num' }, SIT.size(it.bytes.length)), h('td', { class: 'num' }, after), h('td', { class: 'num' }, saved), h('td', {}, act));
      return tr;
    }));
    const done = items.filter((it) => it.out);
    zipBtn.hidden = done.length < 2;
    const before = done.reduce((n, it) => n + it.bytes.length, 0);
    const after = done.reduce((n, it) => n + it.out.length, 0);
    if (done.length) status.replaceChildren(msg('ok', `${done.length} picture${done.length === 1 ? '' : 's'}: ${SIT.size(before)} → ${SIT.size(after)}` + (before > after ? `, ${Math.round((1 - after / before) * 100)}% smaller.` : '.')));
  };

  const compressAll = async () => {
    const mine = ++run;
    // A missed target is about the last settings, not the file: try again with the new ones.
    items.forEach((it) => { it.out = null; it.missed = null; });
    render();
    for (const it of items) {
      if (mine !== run) return;
      if (it.error) continue;
      await SIT.tick();
      try {
        if (limitKb() > 0) {
          const r = await fit(it, limitKb() * 1000, () => mine !== run);
          if (mine !== run) return;
          if (!r) { it.missed = `Could not get under ${limitKb()} KB`; }
          else { it.out = r.out; it.outFmt = r.fmt; it.outW = r.w; it.outH = r.h; it.fitNote = `${r.fmt === 'webp' ? 'WebP' : 'JPEG'} quality ${r.q}, ${r.w} × ${r.h} px${it.srcFmt === 'png' && r.fmt === 'jpeg' ? ' (a size target saves JPEG: any transparent areas become white)' : ''}`; }
        } else {
          const ops = opsFor(it);
          it.outFmt = ops.format === 'webp' ? 'webp' : ops.format;
          const out = await SIT.encodeImage(api, it.img, ops);
          if (mine !== run) return;
          const size = JSON.parse(api.output_size(it.img.w, it.img.h, JSON.stringify(ops)));
          it.out = out; it.outW = size.w; it.outH = size.h; it.fitNote = '';
        }
      } catch (e) { it.missed = SIT.err(e); }
      render();
      if (items[sel] === it) show();
    }
    // The picture on show may be one that failed: never leave an earlier one up.
    if (mine === run && !(items[sel] && items[sel].out)) show();
    if (mine === run && items.length && items.every((it) => it.error)) {
      status.replaceChildren(msg('bad', items.length === 1 ? 'This file could not be opened as an image.' : 'None of these files could be opened as images.'));
    }
  };

  // The best quality that fits `limit` bytes: search JPEG (or WebP) quality, and only if even low
  // quality is too big, scale the picture down step by step. Starts from a size estimate so
  // large photos do not need many slow attempts.
  const fit = async (it, limit, stale) => {
    const fmt = format.value === 'webp' && SIT.canWebp ? 'webp' : 'jpeg';
    const aspect = it.img.w / it.img.h;
    let w = Math.min(it.img.w, Math.max(160, Math.round(Math.sqrt((limit / 0.3) * aspect) * 1.3)));
    if (+maxw.value) w = Math.min(w, +maxw.value);
    for (let round = 0; round < 10 && w >= 48; round++) {
      let lo = 25, hi = 92, best = null;
      for (let step = 0; step < 7 && lo <= hi; step++) {
        const q = step === 0 ? hi : Math.round((lo + hi) / 2);
        const ops = { format: fmt, quality: q, width: w < it.img.w ? w : 0, background: '#ffffff', progressive: true };
        const out = await SIT.encodeImage(api, it.img, ops);
        if (stale()) return null;
        if (out.length <= limit) { best = { out, q, fmt }; lo = q + 1; if (step === 0) break; } else hi = q - 1;
        await SIT.tick();
      }
      if (best) {
        const size = JSON.parse(api.output_size(it.img.w, it.img.h, JSON.stringify({ width: w < it.img.w ? w : 0 })));
        return { ...best, w: size.w, h: size.h };
      }
      w = Math.round(w * 0.8);
    }
    return null;
  };

  const add = async (files) => {
    if (items.length && items.every((it) => it.sample)) items = [];
    status.replaceChildren(msg('note', 'Opening…'));
    for (const f of files) {
      const it = { name: f.name, type: f.type, bytes: f.bytes, srcFmt: fmtOf(f.type, f.bytes), meta: SIT.parse(api.meta(f.bytes)) };
      try { it.img = await SIT.decodeImage(f.bytes, f.type); } catch (e) { it.error = e.message; }
      items.push(it);
    }
    // Show the first new file that opened, if any.
    const first = items.length - files.length;
    const ok = items.findIndex((it, i) => i >= first && !it.error);
    sel = ok >= 0 ? ok : Math.max(0, first);
    status.replaceChildren();
    compressAll();
  };

  const downloadAll = () => {
    const done = items.filter((it) => it.out);
    const p = SIT.pack(done.map((it) => ({ name: outName(it), bytes: it.out })));
    try { SIT.save(api.zip(p.blob, p.lens, p.names), 'compressed-images.zip', 'application/zip'); } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); }
  };

  let timer;
  const again = () => { clearTimeout(timer); timer = setTimeout(compressAll, 250); };
  const sync = () => {
    const fmts = new Set(items.filter((it) => it.img).map(target));
    const targeted = limitKb() > 0;
    quality.parentElement.hidden = targeted || !(fmts.has('jpeg') || (fmts.has('webp') && SIT.canWebp));
    colors.hidden = targeted || !fmts.has('png');
    targetRow.hidden = targetSel.value !== '-1';
  };
  quality.addEventListener('input', () => { qOut.textContent = quality.value; again(); });
  [format, colors, maxw, targetSel].forEach((el) => el.addEventListener('change', () => { sync(); again(); }));
  targetKb.addEventListener('input', again);

  app.append(
    h('div', { class: 'bar' }, SIT.filesButton('Add images', 'image/*', async (f) => { await add(f); sync(); }), h('span', { class: 'sample' }, 'or drop them here · JPEG, PNG, WebP and more')),
    h('div', { class: 'bar' }, targetSel, targetRow),
    h('div', { class: 'bar' }, format, h('span', { class: 'bar', style: 'margin:0' }, h('label', { class: 'opt', for: 'quality' }, 'Quality'), quality, qOut), colors, maxw),
    status,
    table,
    h('div', { class: 'bar', style: 'margin-top:10px' }, zipBtn),
    view,
    viewBar,
    h('p', { class: 'sample' }, 'Quality 70–80 is usually indistinguishable from the original on screen. Compressed copies never include location or camera data. ', SIT.sampleHint('A made-up sample photo is loaded to try.')));

  status.replaceChildren(msg('note', 'Loading a sample photo…'));

  SIT.samplePhoto(1600, 1000).then(async (bytes) => {
    if (items.length) return; // the person already added their own
    await add([{ name: 'sample-photo.jpg', type: 'image/jpeg', bytes }]);
    items.forEach((it) => (it.sample = true)); sync(); render();
  });
});
