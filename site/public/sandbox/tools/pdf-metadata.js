SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset || {};
  let doc = null; // {name, bytes, sample}
  const KEYS = [['title', 'Title'], ['author', 'Author'], ['subject', 'Subject'], ['keywords', 'Keywords'], ['creator', 'Created with (application)'], ['producer', 'PDF producer']];
  const F = Object.fromEntries(KEYS.map(([k, label]) => [k, h('input', { type: 'text', id: k, 'aria-label': label, style: 'width:100%' })]));
  const fileLabel = h('span', { class: 'fn', style: 'font-weight:600' });
  const found = h('div');
  const status = h('div');
  const save = h('button', { type: 'button', class: P.focus === 'remove' ? '' : 'primary', disabled: true, onclick: () => write(false) }, 'Save PDF with these details');
  const wipe = h('button', { type: 'button', class: P.focus === 'remove' ? 'primary' : '', disabled: true, onclick: () => write(true) }, 'Remove all metadata');

  const show = (info) => {
    const items = [];
    for (const [k, label] of KEYS) if (info[k]) items.push(h('dt', {}, label), h('dd', {}, info[k]));
    if (info.created) items.push(h('dt', {}, 'Created'), h('dd', {}, info.created));
    if (info.modified) items.push(h('dt', {}, 'Changed'), h('dd', {}, info.modified));
    return items.length || info.xmp
      ? [h('dl', { class: 'kv' }, ...items), ...(info.xmp ? [msg('note', 'It also has an XMP metadata block, a second copy that can hold the same details and more (editing history, tools used). Saving here removes it.')] : [])]
      : [msg('ok', 'No metadata: the file carries no title, author, application or dates.')];
  };

  const load = (f, sample) => {
    const info = SIT.parse(api.doc_info(f.bytes));
    if (!info.ok) { status.replaceChildren(msg('bad', info.error)); return; }
    if (!sample) SIT.ownData();
    doc = { name: f.name, bytes: f.bytes, sample };
    for (const [k] of KEYS) F[k].value = info[k] || '';
    fileLabel.replaceChildren(f.name, sample ? h('span', { class: 'tag', style: 'background:var(--ok-bg);color:var(--ok)' }, 'sample') : '', h('span', { class: 'sample' }, ` ${SIT.size(f.bytes.length)}`));
    found.replaceChildren(h('h4', {}, 'What the file says about itself'), ...show(info));
    status.replaceChildren();
    save.disabled = wipe.disabled = false;
  };

  const write = (clear) => {
    if (!doc) return;
    try {
      const v = Object.fromEntries(KEYS.map(([k]) => [k, clear ? '' : F[k].value]));
      const out = api.set_info(doc.bytes, JSON.stringify({ ...v, all: true }));
      // Read the saved file back, so the message says what it really contains.
      const after = SIT.parse(api.doc_info(out));
      const name = SIT.fileName(doc.name.replace(/\.pdf$/i, ''), 'document') + (clear ? '-no-metadata.pdf' : '-edited.pdf');
      SIT.save(out, name, 'application/pdf');
      if (clear) for (const [k] of KEYS) F[k].value = '';
      status.replaceChildren(msg('ok', `Saved ${name}. Read back from the saved file:`), ...show(after));
    } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); }
  };

  app.append(
    h('div', { class: 'bar' }, SIT.fileButton('Open a PDF', 'application/pdf,.pdf', (f) => load(f, false), true), fileLabel),
    h('p', { class: 'sample' }, SIT.sampleHint('A sample PDF with made-up details is loaded to try.')),
    found,
    h('h4', {}, 'Details to save'),
    h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px' },
      ...KEYS.map(([k, label]) => h('label', { style: 'display:block;font-size:13px;color:var(--muted)' }, label, F[k]))),
    h('div', { class: 'bar', style: 'margin-top:10px' }, save, wipe),
    h('p', { class: 'sample' }, 'Saving removes the creation and change dates and the XMP copy as well, and leaves out the old values entirely, so nothing you removed stays hidden in the file. Pages, text and forms are not changed. The PDF never leaves this tab.'),
    status);

  // A made-up sample: one page with an author, application and title that give away more than intended.
  try {
    const blank = api.blank_pdf(612, 792, 1);
    const bytes = api.set_info(blank, JSON.stringify({ title: 'Draft – salary review (confidential)', author: 'Sam Example', subject: 'Internal', keywords: 'HR, 2027', creator: 'Example Word Processor 16.0', producer: 'Example PDF Library 3.2', all: true }));
    load({ name: 'sample-report.pdf', bytes }, true);
  } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); }
});
