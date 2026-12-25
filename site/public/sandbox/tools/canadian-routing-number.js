SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const input = h('input', { type: 'text', id: 'routing', value: '12345-003', style: 'flex:1;min-width:200px;font-family:var(--mono);font-size:18px;letter-spacing:.04em', 'aria-label': 'Routing number', autocomplete: 'off', spellcheck: 'false', inputmode: 'numeric' });
  const result = h('div');
  const part = (label, value, note) => h('div', { style: 'border:1px solid var(--line);border-radius:8px;padding:8px 12px;background:var(--field);min-width:110px' },
    h('div', { class: 'mono', style: 'font-size:20px;font-weight:600' }, value), h('div', { class: 'sample' }, label), note ? h('div', { class: 'sample' }, note) : '');
  const form = (label, value) => h('div', { class: 'bar' }, h('span', { class: 'sample', style: 'min-width:150px' }, label), h('span', { class: 'mono' }, value),
    h('button', { type: 'button', onclick: (e) => SIT.copy(value, e.target) }, 'Copy'));
  const check = () => {
    const r = SIT.parse(api.canada(input.value));
    if (!r.ok) { result.replaceChildren(msg('bad', r.problems.join(' · '))); return; }
    result.replaceChildren(
      msg('ok', `Well-formed Canadian routing number, read as ${r.read_as}.`),
      h('div', { class: 'bar', style: 'align-items:stretch' },
        part('Transit (branch)', r.transit), part('Institution', r.institution, r.institution_name || '')),
      form('On a cheque (MICR)', r.micr),
      form('Electronic (EFT)', r.eft),
      ...r.notes.map((n) => msg('note', n)),
      h('p', { class: 'sample' }, 'Format check only. Canadian routing numbers have no check digit, and no branch directory is used, so the branch is not looked up.'));
  };
  input.addEventListener('input', check);
  app.append(h('div', { class: 'bar' }, input), h('p', { class: 'sample' }, SIT.sampleHint('Invented transit number. Replace it with your own.')), result);
  check();
});
