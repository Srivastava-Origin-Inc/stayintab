SIT.mount((app, api) => {
  const { h, msg } = SIT;
  let mode = 'password';
  // Random bytes from the browser's cryptographic generator, 64 KiB per call at most.
  const randomBytes = (n) => {
    const b = new Uint8Array(n);
    for (let i = 0; i < n; i += 65536) crypto.getRandomValues(b.subarray(i, Math.min(n, i + 65536)));
    return b;
  };
  const withRandom = (fn, need) => {
    for (let n = need; n <= need * 64; n *= 4) {
      const r = SIT.parse(fn(randomBytes(n)));
      if (r.ok || r.error !== 'need more random bytes') return r;
    }
    return { ok: false, error: 'Could not get enough random bytes.' };
  };
  const RATING = ['very weak', 'weak', 'fair', 'strong', 'very strong'];
  const meter = (bits, rating) => {
    const idx = Math.max(0, RATING.indexOf(rating));
    return h('div', {},
      h('div', { class: `meter r${idx}`, role: 'img', 'aria-label': `Strength: ${rating}` }, h('span', { style: `width:${Math.min(100, Math.max(4, bits / 1.28))}%` })),
      h('div', { class: 'sample' }, `${rating[0].toUpperCase() + rating.slice(1)} · about ${bits} bits of entropy`));
  };

  // Password options
  const len = h('input', { type: 'range', id: 'len', min: '4', max: '128', value: '20', 'aria-label': 'Length' });
  const lenNum = h('input', { type: 'number', min: '4', max: '256', value: '20', 'aria-label': 'Length number', style: 'width:80px' });
  const box = (id, label, on) => { const c = h('input', { type: 'checkbox', id, checked: on }); return [c, h('label', { class: 'opt' }, c, label)]; };
  const [lower, lowerL] = box('lower', 'a–z', true);
  const [upper, upperL] = box('upper', 'A–Z', true);
  const [digits, digitsL] = box('digits', '0–9', true);
  const [symbols, symbolsL] = box('symbols', 'Symbols', true);
  const [ambig, ambigL] = box('ambig', 'Avoid look-alikes (I l 1 O 0)', false);
  const [each, eachL] = box('each', 'At least one of each', true);
  const symbolSet = h('input', { type: 'text', id: 'symset', value: '!@#$%^&*()-_=+[]{};:,.?/~', 'aria-label': 'Symbols to use', spellcheck: 'false', style: 'width:220px;font-family:var(--mono)' });
  const count = h('select', { id: 'count', 'aria-label': 'How many' }, [1, 5, 10, 20, 50].map((n) => h('option', { value: String(n) }, `${n} at a time`)));
  const pwOpts = h('div', {},
    h('div', { class: 'bar' }, h('span', { class: 'opt' }, 'Length'), len, lenNum),
    h('div', { class: 'bar' }, lowerL, upperL, digitsL, symbolsL, symbolSet),
    h('div', { class: 'bar' }, ambigL, eachL));

  // Passphrase options
  const words = h('input', { type: 'range', id: 'words', min: '3', max: '12', value: '6', 'aria-label': 'Words' });
  const wordsOut = h('span', { class: 'mono' }, '6');
  const sep = h('select', { id: 'sep', 'aria-label': 'Separator' }, [['-', 'Hyphen -'], [' ', 'Space'], ['.', 'Dot .'], ['_', 'Underscore _'], ['', 'None']].map(([v, l]) => h('option', { value: v }, l)));
  const [cap, capL] = box('cap', 'Capitalise', false);
  const [num, numL] = box('num', 'Add a digit', false);
  const phraseOpts = h('div', {},
    h('div', { class: 'bar' }, h('span', { class: 'opt' }, 'Words'), words, wordsOut),
    h('div', { class: 'bar' }, sep, capL, numL));

  // Strength check
  const check = h('input', { type: 'password', id: 'check', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Password to check', placeholder: 'Type a password to check', style: 'flex:1;min-width:220px;font-family:var(--mono);font-size:16px' });
  const [show, showL] = box('show', 'Show', false);
  show.addEventListener('change', () => { check.type = show.checked ? 'text' : 'password'; });
  const checkOpts = h('div', {}, h('div', { class: 'bar' }, check, showL),
    h('p', { class: 'sample' }, 'What you type is checked in this tab and never sent anywhere. Even so, prefer checking a password like yours rather than your real one.'));

  const out = h('div');
  const tabs = [['password', 'Password'], ['passphrase', 'Passphrase'], ['check', 'Check strength']].map(([m, label]) =>
    h('button', { type: 'button', 'data-mode': m, onclick: () => { mode = m; sync(); run(); } }, label));
  const again = h('button', { type: 'button', class: 'primary', onclick: () => run() }, 'Generate');
  const sync = () => {
    tabs.forEach((t) => t.classList.toggle('primary', t.dataset.mode === mode));
    pwOpts.hidden = mode !== 'password'; phraseOpts.hidden = mode !== 'passphrase'; checkOpts.hidden = mode !== 'check';
    again.hidden = count.hidden = mode === 'check';
  };
  const list = (items) => h('div', {}, items.map((p) => h('div', { class: 'pwrow' }, h('span', { class: 'pw' }, p),
    h('button', { type: 'button', onclick: (e) => SIT.copy(p, e.target) }, 'Copy'))));
  const run = () => {
    if (mode === 'check') {
      const r = SIT.parse(api.strength(check.value));
      if (!check.value) { out.replaceChildren(msg('note', 'Type a password above to see an estimate.')); return; }
      out.replaceChildren(meter(r.bits, r.rating),
        r.findings.length ? h('ul', { class: 'find' }, r.findings.map((f) => h('li', {}, f))) : msg('ok', 'No common words, sequences or patterns found.'),
        h('h4', {}, 'Time to guess it, on average'),
        h('div', { class: 'scroll' }, h('table', {}, h('tbody', {}, r.crack.map(([k, v]) => h('tr', {}, h('th', { style: 'white-space:normal' }, k), h('td', {}, v)))))),
        msg('note', `If the characters were random, ${r.length} characters from a set of ${r.pool} would give ${r.naive_bits} bits. Patterns lower that.`));
      return;
    }
    let r;
    if (mode === 'password') {
      const o = { length: +lenNum.value, count: +count.value, lower: lower.checked, upper: upper.checked, digits: digits.checked, symbols: symbols.checked, symbol_set: symbolSet.value, avoid_ambiguous: ambig.checked, require_each: each.checked };
      r = withRandom((b) => api.password(JSON.stringify(o), b), o.count * Math.max(4, o.length) * 8 + 4096);
    } else {
      const o = { words: +words.value, count: +count.value, separator: sep.value, capitalize: cap.checked, number: num.checked };
      r = withRandom((b) => api.passphrase(JSON.stringify(o), b), o.count * o.words * 8 + 1024);
    }
    if (!r.ok) { out.replaceChildren(msg('bad', r.error)); return; }
    out.replaceChildren(list(r.items), meter(r.bits, r.rating),
      r.items.length > 1 ? h('div', { class: 'bar' }, h('button', { type: 'button', onclick: (e) => SIT.copy(r.items.join('\n'), e.target) }, 'Copy all'),
        h('button', { type: 'button', onclick: () => SIT.save(r.items.join('\n') + '\n', mode === 'password' ? 'passwords.txt' : 'passphrases.txt') }, 'Save as text')) : '',
      mode === 'passphrase' ? h('p', { class: 'sample' }, `Words from the EFF Large Wordlist (${r.list_size.toLocaleString()} words), CC BY 3.0 US.`) : '');
  };
  len.addEventListener('input', () => { lenNum.value = len.value; run(); });
  lenNum.addEventListener('input', () => { if (+lenNum.value <= 128) len.value = lenNum.value; run(); });
  words.addEventListener('input', () => { wordsOut.textContent = words.value; run(); });
  [lower, upper, digits, symbols, ambig, each, count, sep, cap, num].forEach((el) => el.addEventListener('change', run));
  symbolSet.addEventListener('input', run);
  check.addEventListener('input', run);
  app.append(h('div', { class: 'bar' }, ...tabs, h('span', { class: 'grow' }), count, again), pwOpts, phraseOpts, checkOpts, out);
  sync(); run();
});
