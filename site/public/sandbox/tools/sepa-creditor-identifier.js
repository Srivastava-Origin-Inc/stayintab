SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const input = h('input', { type: 'text', id: 'ci', value: 'DE98ZZZ09999999999', style: 'flex:1;min-width:220px;font-family:var(--mono);font-size:18px;letter-spacing:.04em', 'aria-label': 'Creditor identifier', autocomplete: 'off', spellcheck: 'false' });
  const result = h('div');
  const part = (label, value, note) => h('div', { style: 'border:1px solid var(--line);border-radius:8px;padding:8px 12px;background:var(--field);min-width:90px' },
    h('div', { class: 'mono', style: 'font-size:20px;font-weight:600' }, value), h('div', { class: 'sample' }, label), note ? h('div', { class: 'sample' }, note) : '');
  const check = () => {
    const r = SIT.parse(api.sepa_ci(input.value));
    const out = [r.ok ? msg('ok', 'Valid creditor identifier: the country and check digits are right.') : msg('bad', r.problems.join(' · '))];
    if (r.country) {
      out.push(h('div', { class: 'bar', style: 'align-items:stretch' },
        part('Country', r.country), part('Check digits', r.check_digits, r.check_digits === r.expected_check_digits ? '' : `expected ${r.expected_check_digits}`),
        part('Business code', r.business_code, 'not checked'), part('National identifier', r.national_id)));
    }
    (r.notes || []).forEach((n) => out.push(msg('note', n)));
    out.push(h('p', { class: 'sample' }, 'Format and check digits only. No creditor register is used, so it cannot say who holds the identifier or whether it is in use.'));
    result.replaceChildren(...out);
  };
  input.addEventListener('input', check);
  app.append(h('div', { class: 'bar' }, input), h('p', { class: 'sample' }, SIT.sampleHint('The Deutsche Bundesbank’s published test identifier. Replace it with your own.')), result);
  check();
});
