SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const input = h('input', { type: 'text', id: 'num', value: '7992 7398 713', style: 'flex:1;min-width:240px;font-family:var(--mono)', 'aria-label': 'Number', autocomplete: 'off', spellcheck: 'false', inputmode: 'numeric' });
  const result = h('div');
  const check = () => {
    const r = SIT.parse(api.check(input.value));
    if (!r.ok) { result.replaceChildren(msg('bad', r.error)); return; }
    result.replaceChildren(
      r.valid ? msg('ok', 'Passes the Luhn check.') : msg('bad', `Fails the Luhn check. The last digit should be ${r.expected_check_digit}, not ${r.check_digit}.`),
      h('dl', { class: 'kv' },
        h('dt', {}, 'Digits'), h('dd', {}, String(r.length)),
        h('dt', {}, 'Check digit'), h('dd', {}, `${r.check_digit} (expected ${r.expected_check_digit})`),
        h('dt', {}, 'First digit means'), h('dd', {}, r.industry),
        r.hint ? h('dt', {}, 'Note') : null, r.hint ? h('dd', {}, r.hint) : null));
  };
  input.addEventListener('input', check);
  const prefix = h('input', { type: 'text', id: 'prefix', value: '99', style: 'width:110px;font-family:var(--mono)', 'aria-label': 'Prefix' });
  const len = h('input', { type: 'number', id: 'len', value: '16', min: '2', max: '32', style: 'width:80px', 'aria-label': 'Length' });
  const count = h('input', { type: 'number', id: 'count', value: '5', min: '1', max: '100', style: 'width:80px', 'aria-label': 'How many' });
  const gen = h('div');
  const generate = () => {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0] + 1;
    const r = SIT.parse(api.generate(prefix.value, +len.value, +count.value, seed));
    if (!r.ok) { gen.replaceChildren(msg('bad', r.error)); return; }
    gen.replaceChildren(h('pre', { class: 'code' }, r.numbers.join('\n')),
      h('div', { class: 'bar' }, h('button', { type: 'button', onclick: (e) => SIT.copy(r.numbers.join('\n'), e.target) }, 'Copy all'), h('span', { class: 'sample' }, r.note)));
  };
  app.append(
    h('div', { class: 'bar' }, input), result,
    h('h4', {}, 'Generate test numbers'),
    h('div', { class: 'bar' },
      h('label', { class: 'opt' }, 'Prefix', prefix), h('label', { class: 'opt' }, 'Length', len), h('label', { class: 'opt' }, 'How many', count),
      h('button', { type: 'button', class: 'primary', onclick: generate }, 'Generate')),
    h('p', { class: 'sample' }, 'Prefixes starting 2–6 are payment card ranges and are refused. Use your processor’s published test cards.'),
    gen);
  check(); generate();
});
