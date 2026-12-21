SIT.mount((app, api) => {
  const { h, msg } = SIT;
  let doc = null; // {name, bytes, kind, sample}
  let card = null; // the file's details, with its first page once it can be drawn
  const pw = h('input', { type: 'password', id: 'pw', autocomplete: 'current-password', 'aria-label': 'Password', placeholder: 'The PDF’s password', style: 'min-width:240px;font-size:16px' });
  const show = h('input', { type: 'checkbox', id: 'show' });
  const pwRow = h('div', { class: 'bar' }, pw, h('label', { class: 'opt' }, show, 'Show'));
  const head = h('div');
  const status = h('div');
  const go = h('button', { type: 'button', class: 'primary', onclick: () => unlock() }, 'Unlock and download');
  show.addEventListener('change', () => { pw.type = show.checked ? 'text' : 'password'; });
  pw.addEventListener('keydown', (e) => { if (e.key === 'Enter') unlock(); });

  // A cut-off or damaged file can still open, with pages missing content: say so, rather than
  // hand back a copy that looks fine and is not.
  // Checked as decrypted, before the copy is written: writing repacks the file and would hide
  // damage in its packed objects.
  const damage = (bytes, password) => {
    let r;
    try { r = SIT.parse(password === undefined ? api.check_pages(bytes) : api.check_pages_with_password(bytes, password)); } catch { return null; }
    const pages = (v) => `Page${v.length === 1 ? '' : 's'} ${v.length > 6 ? `${v.slice(0, 6).join(', ')} and ${v.length - 6} more` : v.join(', ')}`;
    if (r.unreadable.length) return msg('warn', `${pages(r.unreadable)} ${r.unreadable.length === 1 ? 'is' : 'are'} damaged: part or all of what ${r.unreadable.length === 1 ? 'it shows' : 'they show'} may be missing or wrong, in this file and so in the saved copy. Open it and check before you rely on it.`);
    // Content intact, but fonts or pictures it uses are gone (typically a file cut off before its
    // end, where fonts are often stored): readers substitute them.
    if ((r.incomplete || []).length) return msg('note', `${pages(r.incomplete)} use fonts or pictures that are missing or damaged in this file, which may have been cut off. The text is all there, but may show in a different font, and pictures may be missing or look wrong.`);
    return null;
  };

  const unlock = () => {
    if (!doc) return;
    try {
      const used = doc.kind === 'password' ? pw.value : '';
      const out = api.unlock(doc.bytes, used);
      const warn = damage(doc.bytes, used);
      const name = SIT.fileName(doc.name.replace(/\.pdf$/i, ''), 'document') + '-unlocked.pdf';
      SIT.save(out, name, 'application/pdf');
      if (doc.kind === 'password' && card) card.show(out);
      pw.value = '';
      status.replaceChildren(msg('ok', `Saved ${name}: it opens without a password and has no restrictions.`), warn || '');
    } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); }
  };

  const load = (f, sample) => {
    // A file that cannot be used replaces the previous one, so Unlock never acts on that instead.
    const refuse = (text) => { doc = null; head.replaceChildren(); pwRow.hidden = go.hidden = true; status.replaceChildren(msg('bad', text)); };
    if (!f.bytes || !String.fromCharCode(...f.bytes.slice(0, 1024)).includes('%PDF-')) { refuse('This is not a PDF file.'); return; }
    let kind;
    try { kind = api.protection_of(f.bytes); } catch { kind = 'invalid'; }
    if (kind === 'invalid') { refuse('This file could not be read as a PDF. It may be damaged or only partly downloaded.'); return; }
    doc = { name: f.name, bytes: f.bytes, kind, sample };
    const what = { none: 'Not protected', restrictions: 'Opens without a password, but limits printing, copying or editing', password: 'Needs a password to open' }[kind];
    // A locked file cannot be drawn until it is unlocked; then its first page shows here.
    card = SIT.fileCard(h('dl', { class: 'kv' },
      h('dt', {}, 'File'), h('dd', {}, f.name, sample ? h('span', { class: 'tag', style: 'background:var(--ok-bg);color:var(--ok)' }, 'sample') : null),
      h('dt', {}, 'Protection'), h('dd', {}, what)), kind === 'password' ? null : f.bytes);
    head.replaceChildren(card);
    pwRow.hidden = kind !== 'password';
    go.hidden = kind === 'none';
    status.replaceChildren(kind === 'none' ? msg('note', 'This PDF is not protected, so there is nothing to unlock.')
      : kind === 'restrictions' ? msg('note', 'No password is needed: press Unlock to save a copy without the restrictions. Only remove them from documents you have the right to print or copy.')
        : msg('note', sample ? 'The sample’s password is “sample”. Type it and press Unlock.' : 'Type the password you use to open this PDF, then press Unlock.'));
  };

  app.append(
    h('div', { class: 'bar' }, SIT.fileButton('Open a PDF', 'application/pdf,.pdf', (f) => load(f, false), true), h('span', { class: 'sample' }, SIT.sampleHint('A protected sample is loaded to try.'))),
    head,
    pwRow,
    h('div', { class: 'bar' }, go),
    status,
    h('p', { class: 'sample' }, 'Files that need a password to open stay locked without it: this tool cannot guess or crack one. Files that open freely but limit printing or copying are saved without those limits. The password and the file stay in this tab.'));

  // Sample: a made-up PDF protected with the password "sample".
  const random = new Uint8Array(48); crypto.getRandomValues(random);
  const locked = api.protect(api.sample_pdf('Locked', 2), JSON.stringify({ password: 'sample', allow_print: true, allow_copy: true }), random);
  load({ name: 'sample-protected.pdf', bytes: locked }, true);
});
