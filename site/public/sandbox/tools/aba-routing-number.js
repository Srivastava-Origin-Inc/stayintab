SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const input = h('input', { type: 'text', id: 'aba', value: '123456780', style: 'flex:1;min-width:200px;font-family:var(--mono);font-size:18px;letter-spacing:.06em', 'aria-label': 'ABA routing number', autocomplete: 'off', spellcheck: 'false', inputmode: 'numeric' });
  const result = h('div');
  const part = (label, value) => h('div', { style: 'border:1px solid var(--line);border-radius:8px;padding:8px 12px;background:var(--field);min-width:110px' },
    h('div', { class: 'mono', style: 'font-size:20px;font-weight:600' }, String(value)), h('div', { class: 'sample' }, label));
  const check = () => {
    const r = SIT.parse(api.aba(input.value));
    const out = [r.ok ? msg('ok', 'Valid ABA routing number: the check digit and prefix are right.') : msg('bad', r.problems.join(' · '))];
    if (r.routing_symbol) {
      out.push(h('div', { class: 'bar', style: 'align-items:stretch' },
        part('Federal Reserve routing symbol', r.routing_symbol), part('Institution identifier', r.institution_id), part('Check digit', r.check_digit)));
      if (r.prefix) out.push(h('p', {}, h('strong', {}, 'First two digits: '), r.prefix));
      out.push(h('div', { class: 'bar' }, h('span', { class: 'mono' }, r.formatted), h('button', { type: 'button', onclick: (e) => SIT.copy(r.digits, e.target) }, 'Copy')));
    }
    (r.notes || []).forEach((n) => out.push(msg('note', n)));
    out.push(h('p', { class: 'sample' }, 'Checksum and format only. No bank directory is used, so the bank is not looked up. Wire transfers can use a different routing number from direct deposit (ACH): ask the bank which one to use.'));
    result.replaceChildren(...out);
  };
  input.addEventListener('input', check);
  app.append(h('div', { class: 'bar' }, input), h('p', { class: 'sample' }, SIT.sampleHint('Invented example number. Replace it with your own.')), result);
  check();
});
