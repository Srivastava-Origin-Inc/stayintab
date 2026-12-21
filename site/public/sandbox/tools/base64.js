SIT.mount((app, api) => {
  const { h, msg } = SIT;
  let mode = 'decode';
  const input = h('textarea', { id: 'in', spellcheck: 'false', 'aria-label': 'Input', style: 'min-height:150px' }, 'eyJ1c2VyIjoic2FtcGxlIiwicm9sZSI6InZpZXdlciJ9');
  const out = h('textarea', { id: 'out', class: 'out', spellcheck: 'false', readonly: true, 'aria-label': 'Result', style: 'min-height:150px' });
  const url = h('input', { type: 'checkbox', id: 'url' });
  const pad = h('input', { type: 'checkbox', id: 'pad', checked: true });
  const wrap = h('input', { type: 'checkbox', id: 'wrap' });
  const status = h('div');
  const encOpts = h('span', { class: 'bar', style: 'margin:0' }, h('label', { class: 'opt' }, url, 'URL-safe'), h('label', { class: 'opt' }, pad, 'Padding (=)'), h('label', { class: 'opt' }, wrap, '76-character lines'));
  let lastBytes = null;
  let fileName = null; // name of the file whose encoding is shown; run() works on the text box, so it clears it
  const tabs = ['encode', 'decode'].map((m) => h('button', { type: 'button', 'data-mode': m, onclick: () => { mode = m; sync(); run(); } }, m === 'encode' ? 'Encode' : 'Decode'));
  // Encode: save the Base64 text. Decode: save the decoded bytes (text or binary).
  const saveBtn = h('button', { type: 'button', onclick: () => {
    if (mode === 'encode') { if (out.value) SIT.save(out.value, SIT.fileName(fileName, 'encoded') + '.b64.txt'); }
    else if (lastBytes) SIT.save(lastBytes, 'decoded.bin', 'application/octet-stream');
  } }, 'Save');
  const sync = () => { tabs.forEach((t) => t.classList.toggle('primary', t.dataset.mode === mode)); encOpts.hidden = mode !== 'encode'; saveBtn.textContent = mode === 'encode' ? 'Save' : 'Save bytes'; };
  const run = () => {
    lastBytes = null;
    fileName = null;
    if (mode === 'encode') {
      out.value = api.encode_text(input.value, url.checked, pad.checked, wrap.checked);
      status.replaceChildren(msg('ok', `${new TextEncoder().encode(input.value).length.toLocaleString()} bytes → ${out.value.replace(/\n/g, '').length.toLocaleString()} characters`));
      return;
    }
    const r = SIT.parse(api.decode(input.value));
    if (!r.ok) { out.value = ''; status.replaceChildren(msg('bad', r.error)); return; }
    lastBytes = api.decode_to_bytes(input.value);
    out.value = r.text != null ? r.text : r.hex + (r.truncated_hex ? ' …' : '');
    status.replaceChildren(msg(r.text != null ? 'ok' : 'note', `${r.bytes.toLocaleString()} bytes, ${r.alphabet} alphabet${r.mime ? `, data URL of type ${r.mime}` : ''}${r.text != null ? ', UTF-8 text' : '. Not text: shown as hex; use Save bytes to keep the file.'}`));
  };
  [input, url, pad, wrap].forEach((el) => el.addEventListener('input', run));
  app.append(
    h('div', { class: 'bar' }, ...tabs, encOpts,
      SIT.fileButton('Encode a file', '*/*', (f) => { mode = 'encode'; fileName = f.name; sync(); out.value = api.encode_bytes(f.bytes, url.checked, pad.checked, wrap.checked); status.replaceChildren(msg('ok', `${f.name}: ${f.bytes.length.toLocaleString()} bytes encoded`)); }, true),
      h('span', { class: 'grow' }), saveBtn,
      h('button', { type: 'button', onclick: (e) => SIT.copy(out.value, e.target) }, 'Copy')),
    h('p', { class: 'sample' }, SIT.sampleHint('Sample value. Replace it with your own.')),
    h('div', { class: 'two' }, input, out), status);
  sync(); run();
});
