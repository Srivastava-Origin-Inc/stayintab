SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const status = h('div');
  const grid = h('div', { class: 'imggrid' });
  const label = h('span', { class: 'fn', style: 'font-weight:600' });
  const minSel = h('select', { id: 'min', 'aria-label': 'Skip small pictures' }, [[64, 'Skip pictures under 64 px'], [150, 'Skip pictures under 150 px'], [1, 'Include every picture']].map(([v, l]) => h('option', { value: String(v) }, l)));
  const zipBtn = h('button', { type: 'button', class: 'primary', disabled: true }, 'Download all as ZIP');
  let current = null, files = [], urls = [];

  const run = (f) => {
    current = f;
    urls.forEach((u) => URL.revokeObjectURL(u)); urls = [];
    try {
      if (api.protection_of(f.bytes) === 'password') throw new Error('This PDF is password protected. Remove the password with Unlock PDF first.');
      const blob = api.extract_images(f.bytes, +minSel.value);
      const rep = SIT.parse(api.extract_report());
      let at = 0;
      files = rep.files.map((x) => { const bytes = blob.slice(at, at + x.size); at += x.size; return { ...x, bytes }; });
      const base = SIT.fileName(f.name.replace(/\.pdf$/i, ''), 'document');
      label.replaceChildren(f.name, f.sample ? h('span', { class: 'tag', style: 'background:var(--ok-bg);color:var(--ok)' }, 'sample') : null);
      zipBtn.disabled = !files.length;
      zipBtn.onclick = () => { const p = SIT.pack(files.map((x) => ({ name: x.name, bytes: x.bytes }))); SIT.save(api.zip_files(p.blob, p.lens, p.names), base + '-images.zip', 'application/zip'); };
      const extra = [rep.small ? `${rep.small} small picture${rep.small === 1 ? '' : 's'} (icons, lines) skipped` : '', rep.unsupported ? `${rep.unsupported} in a format we cannot export (such as fax-style scans)` : ''].filter(Boolean).join('; ');
      if (!files.length) {
        status.replaceChildren(msg('bad', `No pictures found${extra ? ` (${extra})` : ''}. Charts and drawings made of lines are not pictures; to save a whole page as an image, use PDF to JPG.`));
        grid.replaceChildren(); return;
      }
      const jpgs = files.filter((x) => x.name.endsWith('.jpg')).length;
      status.replaceChildren(msg('ok', `${files.length} picture${files.length === 1 ? '' : 's'} found.${jpgs ? ` ${jpgs} saved as the original JPEG, at full quality.` : ''}`), extra ? msg('note', extra[0].toUpperCase() + extra.slice(1) + '.') : null);
      grid.replaceChildren(...files.map((x) => {
        const type = x.name.endsWith('.png') ? 'image/png' : x.name.endsWith('.jp2') ? 'image/jp2' : 'image/jpeg';
        const url = URL.createObjectURL(new Blob([x.bytes], { type })); urls.push(url);
        return h('figure', { class: 'imgcard' },
          x.name.endsWith('.jp2') ? h('div', { class: 'sample' }, 'JPEG 2000') : h('img', { src: url, alt: x.name, loading: 'lazy' }),
          h('figcaption', {}, h('span', { class: 'mono' }, `Page ${x.page} · ${x.w} × ${x.h} · ${SIT.size(x.size)}`), h('button', { type: 'button', onclick: () => SIT.save(x.bytes, base + '-' + x.name, type) }, 'Download')));
      }));
    } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); grid.replaceChildren(); zipBtn.disabled = true; }
  };
  minSel.addEventListener('change', () => current && run(current));

  app.append(
    h('div', { class: 'bar' }, SIT.fileButton('Open a PDF', 'application/pdf,.pdf', (f) => run(f), true), label),
    h('div', { class: 'bar' }, minSel, zipBtn),
    status,
    grid,
    h('p', { class: 'sample' }, 'Photos stored as JPEG are saved exactly as they are in the PDF, with no loss. Other pictures are saved as PNG. The sample PDF’s photos are made up.'));
  run({ name: 'sample-photos.pdf', bytes: api.sample_scan_pdf(2), sample: true });
});
