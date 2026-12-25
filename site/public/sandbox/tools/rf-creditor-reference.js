SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const field = (id, value, label) => h('input', { type: 'text', id, value, style: 'flex:1;min-width:220px;font-family:var(--mono);font-size:18px;letter-spacing:.04em', 'aria-label': label, autocomplete: 'off', spellcheck: 'false' });
  const ref = field('ref', 'RF18 5390 0754 7034', 'RF reference');
  const own = field('own', 'INV20260042', 'Your reference');
  const checked = h('div'), made = h('div');
  const copyRow = (r) => h('div', { class: 'bar' }, h('span', { class: 'mono', style: 'font-size:18px' }, r.formatted),
    h('button', { type: 'button', onclick: (e) => SIT.copy(r.formatted, e.target) }, 'Copy'),
    h('button', { type: 'button', onclick: (e) => SIT.copy(r.reference, e.target) }, 'Copy without spaces'));
  const check = () => {
    const r = SIT.parse(api.rf_check(ref.value));
    if (!r.reference) { checked.replaceChildren(msg('bad', r.problems.join(' · '))); return; }
    checked.replaceChildren(
      r.ok ? msg('ok', 'Valid RF reference: the check digits match.') : msg('bad', r.problems.join(' · ')),
      h('dl', { class: 'kv' },
        h('dt', {}, 'Check digits'), h('dd', { class: 'mono' }, r.ok ? r.check_digits : `${r.check_digits} (expected ${r.expected_check_digits})`),
        h('dt', {}, 'Your reference'), h('dd', { class: 'mono' }, r.body)),
      r.ok ? copyRow(r) : '');
  };
  const create = () => {
    const r = SIT.parse(api.rf_create(own.value));
    made.replaceChildren(r.ok ? h('div', {}, msg('ok', `RF reference made: check digits ${r.check_digits}.`), copyRow(r)) : msg('bad', r.problems.join(' · ')));
  };
  ref.addEventListener('input', check);
  own.addEventListener('input', create);
  app.append(
    h('h4', {}, 'Check an RF reference'),
    h('div', { class: 'bar' }, ref), h('p', { class: 'sample' }, SIT.sampleHint('The example from the ISO 11649 standard. Replace it with your own.')), checked,
    h('h4', {}, 'Create one from your own reference'),
    h('div', { class: 'bar' }, own), h('p', { class: 'sample' }, 'An invoice, customer or order number: up to 21 letters and digits. Spaces are left out.'), made);
  check(); create();
});
