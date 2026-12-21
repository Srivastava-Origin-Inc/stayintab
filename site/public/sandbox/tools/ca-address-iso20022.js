SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const examples = ['5-123 Example St\nToronto ON M5V 1A1', '200 Sample Avenue Suite 1400, Calgary, Alberta, T2P 0A1', '1000 rue Exemple, bureau 300\nMontréal (Québec) H3B 0A1', 'PO Box 42 Stn A\nWhitehorse YT Y1A 0A1'];
  const input = h('textarea', { id: 'in', spellcheck: 'false', 'aria-label': 'Canadian address', style: 'min-height:110px;font-family:inherit;font-size:15px' }, examples[0]);
  const result = h('div');
  const labels = { BldgNb: 'Building number', StrtNm: 'Street name', Room: 'Unit / suite', PstBx: 'PO box', TwnNm: 'Town', CtrySubDvsn: 'Province', PstCd: 'Postal code', Ctry: 'Country' };
  const order = ['BldgNb', 'StrtNm', 'Room', 'PstBx', 'TwnNm', 'CtrySubDvsn', 'PstCd', 'Ctry'];
  const run = () => {
    const r = SIT.parse(api.structure(input.value));
    if (!r.address) { result.replaceChildren(msg('bad', (r.problems || []).join(' · '))); return; }
    const a = r.address;
    result.replaceChildren(
      r.ok ? msg('ok', 'Structured address ready.') : msg('bad', r.problems.join(' · ')),
      h('div', { class: 'scroll' }, h('table', {}, h('tbody', {}, order.filter((k) => a[k]).map((k) =>
        h('tr', {}, h('th', {}, labels[k]), h('td', { class: 'mono' }, k), h('td', {}, a[k])))))),
      ...(r.notes || []).map((n) => msg('note', n)),
      h('div', { class: 'bar', style: 'margin-top:10px' }, h('strong', {}, 'XML'), h('span', { class: 'grow' }),
        h('button', { type: 'button', onclick: (e) => SIT.copy(r.xml, e.target) }, 'Copy XML')),
      h('pre', { class: 'code' }, r.xml));
  };
  input.addEventListener('input', run);
  app.append(
    input,
    h('div', { class: 'bar', style: 'margin-top:8px' }, h('span', { class: 'sample' }, 'Examples:'),
      ...examples.map((e, i) => h('button', { type: 'button', onclick: () => { input.value = e; run(); } }, ['Unit', 'Suite', 'Québec', 'PO box'][i]))),
    h('p', { class: 'sample' }, 'Invented example addresses. Format rules only; no address database is used.'),
    result);
  run();
});
