SIT.mount((app, api) => {
  const { h, msg } = SIT;
  let doc = null; // {name, bytes, pages, sample}
  const pw = h('input', { type: 'password', id: 'pw', autocomplete: 'new-password', 'aria-label': 'Password', placeholder: 'Password to open the PDF', style: 'min-width:240px;font-size:16px' });
  const pw2 = h('input', { type: 'password', id: 'pw2', autocomplete: 'new-password', 'aria-label': 'Password again', placeholder: 'Type it again', style: 'min-width:240px;font-size:16px' });
  const show = h('input', { type: 'checkbox', id: 'show' });
  const meter = h('div', { class: 'sample' });
  const allowPrint = h('input', { type: 'checkbox', id: 'print', checked: true });
  const allowCopy = h('input', { type: 'checkbox', id: 'copy', checked: true });
  const allowEdit = h('input', { type: 'checkbox', id: 'edit' });
  const owner = h('input', { type: 'password', id: 'owner', autocomplete: 'new-password', 'aria-label': 'Permissions password', placeholder: 'Optional: password to change permissions', style: 'min-width:240px;font-size:16px' });
  const head = h('div');
  const status = h('div');
  const go = h('button', { type: 'button', class: 'primary', onclick: () => protect() }, 'Protect and download');

  show.addEventListener('change', () => { for (const el of [pw, pw2, owner]) el.type = show.checked ? 'text' : 'password'; });
  const strength = () => {
    const v = pw.value;
    if (!v) { meter.textContent = ''; return; }
    const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(v)).length;
    const words = v.trim().split(/\s+/).length;
    const ok = v.length >= 12 || (words >= 4 && v.length >= 16) || (v.length >= 10 && kinds >= 3);
    meter.textContent = ok ? 'Good: long enough that guessing is impractical.' : `Weak: ${v.length} characters. Use 12 or more, or four random words, especially for sensitive files.`;
    meter.style.cssText = `color:var(${ok ? '--ok' : '--bad'})`;
  };
  pw.addEventListener('input', strength);

  // A cut-off or damaged file can still open, with pages missing content: say so, rather than
  // hand back a copy that looks fine and is not.
  const damage = (bytes) => {
    let r;
    try { r = SIT.parse(api.check_pages(bytes)); } catch { return null; }
    const pages = (v) => `Page${v.length === 1 ? '' : 's'} ${v.length > 6 ? `${v.slice(0, 6).join(', ')} and ${v.length - 6} more` : v.join(', ')}`;
    if (r.unreadable.length) return msg('warn', `${pages(r.unreadable)} ${r.unreadable.length === 1 ? 'is' : 'are'} damaged: part or all of what ${r.unreadable.length === 1 ? 'it shows' : 'they show'} may be missing or wrong, in this file and so in the saved copy. Open it and check before you rely on it.`);
    // Content intact, but fonts or pictures it uses are gone (typically a file cut off before its
    // end, where fonts are often stored): readers substitute them.
    if ((r.incomplete || []).length) return msg('note', `${pages(r.incomplete)} use fonts or pictures that are missing or damaged in this file, which may have been cut off. The text is all there, but may show in a different font, and pictures may be missing or look wrong.`);
    return null;
  };

  const protect = () => {
    if (!doc) return;
    if (!pw.value) { status.replaceChildren(msg('bad', 'Type a password.')); return; }
    if (pw.value !== pw2.value) { status.replaceChildren(msg('bad', 'The two passwords do not match.')); return; }
    try {
      const random = new Uint8Array(48); crypto.getRandomValues(random);
      const o = { password: pw.value, owner_password: owner.value, allow_print: allowPrint.checked, allow_copy: allowCopy.checked, allow_edit: allowEdit.checked };
      const out = api.protect(doc.bytes, JSON.stringify(o), random);
      random.fill(0);
      const name = SIT.fileName(doc.name.replace(/\.pdf$/i, ''), 'document') + '-protected.pdf';
      SIT.save(out, name, 'application/pdf');
      status.replaceChildren(msg('ok', `Saved ${name}, encrypted with AES-256. Keep the password safe: if it is lost, the file cannot be opened, by us or anyone.`), damage(doc.bytes) || '');
    } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); }
  };

  const load = (f, sample) => {
    // A file that cannot be used replaces the previous one, so Protect never acts on that instead.
    const refuse = (text) => { doc = null; head.replaceChildren(); go.disabled = true; status.replaceChildren(msg('bad', text)); };
    let kind;
    try { kind = api.protection_of(f.bytes); } catch { kind = 'invalid'; }
    if (kind === 'invalid') { refuse('This file could not be read as a PDF. It may be damaged or only partly downloaded.'); return; }
    if (kind !== 'none') { refuse('This PDF is already protected. Unlock it first to change its password.'); return; }
    let info;
    try { info = SIT.parse(api.info(f.bytes)); } catch (e) { info = { ok: false, error: SIT.err(e) }; }
    if (!info.ok) { refuse(info.error); return; }
    go.disabled = false;
    doc = { name: f.name, bytes: f.bytes, pages: info.pages, sample };
    status.replaceChildren(damage(f.bytes) || '');
    head.replaceChildren(SIT.fileCard(h('dl', { class: 'kv' },
      h('dt', {}, 'File'), h('dd', {}, f.name, sample ? h('span', { class: 'tag', style: 'background:var(--ok-bg);color:var(--ok)' }, 'sample') : null),
      h('dt', {}, 'Pages'), h('dd', {}, String(info.pages)), h('dt', {}, 'Size'), h('dd', {}, SIT.size(f.bytes.length))), f.bytes));
  };

  app.append(
    h('div', { class: 'bar' }, SIT.fileButton('Open a PDF', 'application/pdf,.pdf', (f) => load(f, false), true), h('span', { class: 'sample' }, SIT.sampleHint('A sample PDF is loaded to try.'))),
    head,
    h('div', { class: 'bar' }, pw, pw2, h('label', { class: 'opt' }, show, 'Show')),
    meter,
    h('h4', {}, 'What people can do after opening it'),
    h('div', { class: 'bar' }, h('label', { class: 'opt' }, allowPrint, 'Print'), h('label', { class: 'opt' }, allowCopy, 'Copy text'), h('label', { class: 'opt' }, allowEdit, 'Edit and fill in')),
    h('details', {}, h('summary', {}, 'Permissions password (optional)'),
      h('div', { class: 'bar', style: 'margin-top:8px' }, owner),
      h('p', { class: 'sample' }, 'Needed to change the permissions above. Left empty, a random one is used, so they cannot be changed later. PDF readers honour permissions; they are not a security barrier on their own.')),
    h('div', { class: 'bar', style: 'margin-top:10px' }, go),
    status,
    h('p', { class: 'sample' }, 'The password never leaves this tab, and the file is encrypted here with AES-256, which current PDF readers support (Acrobat Reader 9 and later, Preview, Chrome, Edge, Firefox).'));
  load({ name: 'sample.pdf', bytes: api.sample_pdf('Private', 2) }, true);
});
