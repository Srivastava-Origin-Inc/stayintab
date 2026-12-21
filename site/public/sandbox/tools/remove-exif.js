SIT.mount((app, api) => {
  const { h, msg } = SIT;
  let items = []; // {name, type, bytes, meta, out, outMeta, error, sample}

  const list = h('ul', { class: 'files', 'aria-label': 'Photos' });
  const status = h('div');
  const zipBtn = h('button', { type: 'button', onclick: () => downloadAll() }, 'Download all as ZIP');
  const outName = (it) => it.name.replace(/(\.[^.]+)?$/, (ext) => '-clean' + (ext || ''));

  const process = (it) => {
    it.meta = SIT.parse(api.meta(it.bytes));
    try {
      it.out = api.strip(it.bytes);
      it.outMeta = SIT.parse(api.meta(it.out));
      it.error = null;
    } catch (e) { it.out = null; it.error = SIT.err(e); }
  };

  const render = () => {
    list.replaceChildren(...items.map((it) => {
      const found = it.meta ? it.meta.found : [];
      const left = it.outMeta ? it.outMeta.found : [];
      return h('li', { style: 'align-items:flex-start' },
        it.thumb ? h('img', { src: it.thumb, alt: '' }) : null,
        h('div', { style: 'flex:1;min-width:200px' },
          h('div', { class: 'fn' }, it.name, it.sample ? h('span', { class: 'tag', style: 'background:var(--ok-bg);color:var(--ok)' }, 'sample') : null),
          it.error ? h('div', { class: 'tag' }, it.error)
            : found.length ? h('div', { class: 'meta' }, h('strong', { style: 'color:var(--bad)' }, 'Found: '), found.join(' · '))
              : h('div', { class: 'meta' }, 'No location, camera or date found.'),
          it.out ? h('div', { class: 'meta' }, h('strong', { style: 'color:var(--ok)' }, 'Clean copy: '),
            left.length ? left.join(' · ') : 'nothing identifying left', ` · ${SIT.size(it.bytes.length)} → ${SIT.size(it.out.length)}, picture unchanged`) : null),
        h('span', { class: 'ctl' },
          it.out ? h('button', { type: 'button', class: 'primary', onclick: () => SIT.save(it.out, outName(it), it.type || 'image/jpeg') }, 'Download') : null,
          h('button', { type: 'button', 'aria-label': `Remove ${it.name} from the list`, onclick: () => { items.splice(items.indexOf(it), 1); render(); } }, 'Remove')));
    }));
    if (!items.length) list.replaceChildren(h('li', { class: 'meta' }, 'No photos yet. Add some, or drop them here.'));
    const done = items.filter((it) => it.out);
    zipBtn.hidden = done.length < 2;
    const withGps = items.filter((it) => it.meta && it.meta.gps).length;
    status.replaceChildren(...(items.length ? [msg(withGps ? 'note' : 'ok', withGps
      ? `${withGps} of ${items.length} photo${items.length === 1 ? '' : 's'} showed where ${withGps === 1 ? 'it was' : 'they were'} taken. The clean copies do not.`
      : 'None of these photos carry a location.')] : []));
  };

  const add = (files) => {
    if (items.length && items.every((it) => it.sample)) items = [];
    for (const f of files) {
      const it = { name: f.name, type: f.type, bytes: f.bytes, thumb: URL.createObjectURL(new Blob([f.bytes], { type: f.type })) };
      process(it);
      items.push(it);
    }
    render();
  };

  const downloadAll = () => {
    const done = items.filter((it) => it.out);
    const p = SIT.pack(done.map((it) => ({ name: outName(it), bytes: it.out })));
    try { SIT.save(api.zip(p.blob, p.lens, p.names), 'clean-photos.zip', 'application/zip'); } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); }
  };

  app.append(
    h('div', { class: 'bar' }, SIT.filesButton('Add photos', 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp', add), zipBtn, h('span', { class: 'sample' }, 'or drop them here · JPEG, PNG, WebP')),
    status,
    list,
    h('p', { class: 'sample' }, 'Removes GPS location, camera and phone model, dates, comments, XMP and IPTC data, and hidden preview images. The picture itself is copied byte for byte, so there is no quality loss. Orientation and colour profile are kept so the photo still looks right. The sample photo and its location are made up.'));
  zipBtn.hidden = true;

  // Sample: a made-up photo whose EXIF names a camera, a date and a location (a park in Toronto).
  const exif = () => {
    const parts = []; const le16 = (v) => [v & 255, v >> 8]; const le32 = (v) => [v & 255, (v >> 8) & 255, (v >> 16) & 255, v >>> 24];
    const str = (s) => [...new TextEncoder().encode(s), 0];
    const make = str('SampleCam'), model = str('SampleCam X2'), date = str('2026:06:21 14:05:09');
    // Layout: header(8) IFD0(2+4*12+4) strings, GPS IFD(2+4*12+4) rationals
    const ifd0 = 8, ifd0Len = 2 + 4 * 12 + 4, strAt = ifd0 + ifd0Len;
    const gpsAt = strAt + make.length + model.length + date.length, gpsLen = 2 + 4 * 12 + 4, ratAt = gpsAt + gpsLen;
    const ent = (tag, type, count, val) => [...le16(tag), ...le16(type), ...le32(count), ...val];
    parts.push(...[0x49, 0x49, 0x2a, 0], ...le32(ifd0), ...le16(4),
      ...ent(0x010f, 2, make.length, le32(strAt)), ...ent(0x0110, 2, model.length, le32(strAt + make.length)),
      ...ent(0x0132, 2, date.length, le32(strAt + make.length + model.length)), ...ent(0x8825, 4, 1, le32(gpsAt)), ...le32(0),
      ...make, ...model, ...date,
      ...le16(4), ...ent(1, 2, 2, [78, 0, 0, 0]), ...ent(2, 5, 3, le32(ratAt)), ...ent(3, 2, 2, [87, 0, 0, 0]), ...ent(4, 5, 3, le32(ratAt + 24)), ...le32(0));
    for (const [a, b] of [[43, 1], [39, 1], [1152, 100], [79, 1], [22, 1], [5952, 100]]) parts.push(...le32(a), ...le32(b));
    const body = [...new TextEncoder().encode('Exif'), 0, 0, ...parts];
    return new Uint8Array([0xff, 0xe1, (body.length + 2) >> 8, (body.length + 2) & 255, ...body]);
  };
  const c = h('canvas', { width: '960', height: '640' });
  const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 640); sky.addColorStop(0, '#7fb3e6'); sky.addColorStop(1, '#e9f1f7');
  g.fillStyle = sky; g.fillRect(0, 0, 960, 640);
  g.fillStyle = '#3f7d4a'; g.fillRect(0, 430, 960, 210);
  for (let i = 0; i < 7; i++) { g.fillStyle = '#2f5d37'; g.beginPath(); g.arc(80 + i * 140, 420, 60, 0, 7); g.fill(); }
  g.fillStyle = 'rgba(0,0,0,.6)'; g.font = '600 28px sans-serif'; g.fillText('Sample photo · made up', 30, 610);
  SIT.canvasBytes(c, 'image/jpeg', 0.85).then((jpg) => {
    if (items.length) return; // the person already added their own
    const ex = exif();
    const out = new Uint8Array(jpg.length + ex.length); out.set(jpg.subarray(0, 2)); out.set(ex, 2); out.set(jpg.subarray(2), 2 + ex.length);
    add([{ name: 'sample-photo.jpg', type: 'image/jpeg', bytes: out }]);
    items.forEach((it) => (it.sample = true)); render();
  });
});
