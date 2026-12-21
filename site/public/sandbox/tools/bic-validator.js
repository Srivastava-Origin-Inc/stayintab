SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const input = h('input', { type: 'text', id: 'bic', value: 'DEMOCAT2', style: 'flex:1;min-width:200px;font-family:var(--mono);font-size:18px;letter-spacing:.06em', 'aria-label': 'BIC', autocomplete: 'off', spellcheck: 'false' });
  const result = h('div');
  const part = (label, value, note) => h('div', { style: 'border:1px solid var(--line);border-radius:8px;padding:8px 12px;background:var(--field);min-width:110px' },
    h('div', { class: 'mono', style: 'font-size:20px;font-weight:600' }, value || '—'), h('div', { class: 'sample' }, label), note ? h('div', { class: 'sample' }, note) : '');
  const check = () => {
    const r = SIT.parse(api.validate(input.value));
    const out = [r.ok ? msg('ok', 'Well-formed BIC.') : msg('bad', r.problems.join(' · '))];
    if (r.party_prefix) {
      out.push(h('div', { class: 'bar', style: 'align-items:stretch' },
        part('Party prefix', r.party_prefix), part('Country', r.country), part('Location', r.location), part('Branch', r.branch, r.branch ? '' : 'none: primary office')));
      out.push(h('div', { class: 'bar' },
        h('span', { class: 'sample' }, '8 characters'), h('span', { class: 'mono' }, r.bic8), h('button', { type: 'button', onclick: (e) => SIT.copy(r.bic8, e.target) }, 'Copy'),
        h('span', { class: 'sample', style: 'margin-left:12px' }, '11 characters'), h('span', { class: 'mono' }, r.bic11), h('button', { type: 'button', onclick: (e) => SIT.copy(r.bic11, e.target) }, 'Copy')));
    }
    (r.notes || []).forEach((n) => out.push(msg('note', n)));
    out.push(h('p', { class: 'sample' }, 'Format check only. No BIC directory is used, so the institution is not looked up.'));
    result.replaceChildren(...out);
  };
  input.addEventListener('input', check);
  app.append(h('div', { class: 'bar' }, input), h('p', { class: 'sample' }, SIT.sampleHint('Invented example code. Replace it with your own.')), result);
  check();
});
