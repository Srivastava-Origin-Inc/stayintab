SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const names = { md5: 'MD5', sha1: 'SHA-1', sha224: 'SHA-224', sha256: 'SHA-256', sha384: 'SHA-384', sha512: 'SHA-512', 'sha3-256': 'SHA3-256', 'sha3-512': 'SHA3-512' };
  const weak = new Set(['md5', 'sha1']);
  const input = h('textarea', { id: 'in', spellcheck: 'false', 'aria-label': 'Text to hash', style: 'min-height:120px' }, 'hello world');
  const expected = h('input', { type: 'text', id: 'expected', placeholder: 'Paste a checksum to compare', class: 'grow', 'aria-label': 'Expected checksum' });
  const source = h('div', { class: 'sample' }, 'Hashing the text above as UTF-8.');
  const result = h('div');
  let last = null;
  let lastName = null; // file name for a hashed file; null for typed text
  // BSD-style lines, "SHA256 (name) = digest", which shasum -c and sha256sum -c can check.
  const tags = { md5: 'MD5', sha1: 'SHA1', sha224: 'SHA224', sha256: 'SHA256', sha384: 'SHA384', sha512: 'SHA512', 'sha3-256': 'SHA3-256', 'sha3-512': 'SHA3-512' };
  const saveBtn = h('button', { type: 'button', onclick: () => {
    if (!last) return;
    const name = lastName || 'text';
    const lines = Object.entries(last.digests).map(([k, v]) => `${tags[k] || k.toUpperCase()} (${name}) = ${v}`);
    SIT.save(lines.join('\n') + '\n', SIT.fileName(lastName, 'text') + '.checksums.txt');
  } }, 'Save checksums');
  const render = () => {
    if (!last) return;
    const want = expected.value.trim().toLowerCase().replace(/\s+/g, '');
    let matched = false;
    const rows = Object.entries(last.digests).map(([k, v]) => {
      const m = want && v === want;
      matched ||= m;
      return h('tr', { class: m ? 'match' : '' },
        h('th', {}, names[k], weak.has(k) ? h('span', { class: 'tag', title: 'Not collision resistant' }, 'not for security') : null),
        h('td', { class: 'mono' }, v),
        h('td', {}, h('button', { type: 'button', onclick: (e) => SIT.copy(v, e.target) }, 'Copy')));
    });
    const note = want ? (matched ? msg('ok', 'Match: the expected checksum equals the highlighted digest.') : msg('bad', 'No digest matches the expected checksum.')) : null;
    result.replaceChildren(note || '', h('div', { class: 'scroll' }, h('table', { class: 'digests' }, h('tbody', {}, rows))));
  };
  const fromText = () => { lastName = null; last = SIT.parse(api.hash_text(input.value)); source.textContent = `Hashing the text above as UTF-8 (${last.bytes.toLocaleString()} bytes).`; render(); };
  input.addEventListener('input', fromText);
  expected.addEventListener('input', render);
  app.append(
    input,
    h('div', { class: 'bar', style: 'margin-top:10px' },
      SIT.fileButton('Hash a file', '*/*', (f) => { lastName = f.name; last = SIT.parse(api.hash_bytes(f.bytes)); source.textContent = `Hashing file ${f.name} (${last.bytes.toLocaleString()} bytes).`; render(); }, true),
      expected, saveBtn),
    source, result);
  fromText();
});
