SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const input = h('input', { type: 'text', id: 'iban', value: 'GB82 WEST 1234 5698 7654 32', style: 'flex:1;min-width:240px;font-family:var(--mono)', 'aria-label': 'IBAN', autocomplete: 'off', spellcheck: 'false' });
  const result = h('div');
  const check = () => {
    const r = SIT.parse(api.validate(input.value));
    const parts = [];
    parts.push(r.ok ? msg('ok', 'Valid IBAN format and check digits.') : msg('bad', (r.problems || []).join(' · ')));
    if (r.grouped) {
      parts.push(h('dl', { class: 'kv' },
        h('dt', {}, 'IBAN'), h('dd', {}, r.grouped),
        h('dt', {}, 'Country'), h('dd', {}, r.country),
        h('dt', {}, 'Check digits'), h('dd', {}, r.check_digits + (r.checksum_ok ? ' ✓' : ' ✗')),
        h('dt', {}, 'Account part (BBAN)'), h('dd', {}, r.bban),
        h('dt', {}, 'Length'), h('dd', {}, String(r.iban.length))));
    }
    parts.push(h('p', { class: 'sample' }, 'A valid result means the IBAN is well formed, not that the account exists.'));
    result.replaceChildren(...parts);
  };
  input.addEventListener('input', check);

  const countries = SIT.parse(api.test_countries());
  const country = h('select', { id: 'country', 'aria-label': 'Country' }, countries.map((c) => h('option', { value: c }, c)));
  const count = h('input', { type: 'number', id: 'count', value: '5', min: '1', max: '50', style: 'width:90px', 'aria-label': 'How many' });
  const gen = h('div');
  const generate = () => {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0] + 1;
    const r = SIT.parse(api.generate(country.value, +count.value || 5, seed));
    if (!r.ok) { gen.replaceChildren(msg('bad', r.error)); return; }
    const all = r.ibans.map((x) => x.iban).join('\n');
    gen.replaceChildren(
      h('div', { class: 'scroll' }, h('table', {}, h('tbody', {}, r.ibans.map((x) => h('tr', {}, h('td', { class: 'mono' }, x.grouped)))))),
      h('div', { class: 'bar', style: 'margin-top:8px' }, h('button', { type: 'button', onclick: (e) => SIT.copy(all, e.target) }, 'Copy all'), h('span', { class: 'sample' }, r.note)));
  };
  app.append(
    h('div', { class: 'bar' }, input),
    result,
    h('h4', {}, 'Generate test IBANs'),
    h('div', { class: 'bar' }, country, count, h('button', { type: 'button', class: 'primary', onclick: generate }, 'Generate')),
    gen);
  check(); generate();
});
