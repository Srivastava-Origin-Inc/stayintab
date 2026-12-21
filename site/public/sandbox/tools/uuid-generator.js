SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const kind = h('select', { id: 'kind', 'aria-label': 'Kind' }, h('option', { value: 'v4' }, 'UUID v4 (random)'), h('option', { value: 'v7', selected: true }, 'UUID v7 (time-ordered)'), h('option', { value: 'ulid' }, 'ULID'));
  const count = h('input', { type: 'number', id: 'count', value: '10', min: '1', max: '1000', style: 'width:90px', 'aria-label': 'How many' });
  const upper = h('input', { type: 'checkbox', id: 'upper' });
  const nohyph = h('input', { type: 'checkbox', id: 'nohyph' });
  const out = h('textarea', { id: 'out', class: 'out', readonly: true, spellcheck: 'false', 'aria-label': 'Generated IDs', style: 'min-height:200px' });
  let ids = [];
  const render = () => {
    out.value = ids.map((x) => { let s = nohyph.checked ? x.replace(/-/g, '') : x; return upper.checked ? s.toUpperCase() : (kind.value === 'ulid' ? s : s.toLowerCase()); }).join('\n');
  };
  const gen = () => {
    const n = Math.min(1000, Math.max(1, +count.value || 1));
    const rnd = crypto.getRandomValues(new Uint8Array(n * 16));
    const r = SIT.parse(api.generate(kind.value, n, rnd, Date.now()));
    ids = r.ok ? r.ids : [];
    render();
  };
  const insp = h('input', { type: 'text', id: 'inspect', value: '017f22e2-79b0-7cc3-98c4-dc0c0c07398f', style: 'flex:1;min-width:260px;font-family:var(--mono)', 'aria-label': 'UUID or ULID to inspect', spellcheck: 'false', autocomplete: 'off' });
  const iout = h('div');
  const inspect = () => {
    const r = SIT.parse(api.inspect(insp.value));
    if (!r.ok) { iout.replaceChildren(msg('bad', r.error)); return; }
    const rows = [['Kind', r.kind === 'ulid' ? 'ULID' : 'UUID'], ['Canonical', r.canonical], ['Description', r.description], ['Version', r.version], ['Variant', r.variant], ['Created', r.time], ['As ULID', r.as_ulid], ['As UUID', r.as_uuid]].filter(([, v]) => v != null && v !== '');
    iout.replaceChildren(h('dl', { class: 'kv' }, rows.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, String(v))])), ...(r.warnings || []).map((w) => msg('note', w)));
  };
  [upper, nohyph].forEach((c) => c.addEventListener('change', render));
  kind.addEventListener('change', gen);
  insp.addEventListener('input', inspect);
  app.append(
    h('div', { class: 'bar' }, kind, h('label', { class: 'opt' }, 'How many', count), h('button', { type: 'button', class: 'primary', onclick: gen }, 'Generate'),
      h('label', { class: 'opt' }, upper, 'Upper case'), h('label', { class: 'opt' }, nohyph, 'No hyphens'), h('span', { class: 'grow' }),
      h('button', { type: 'button', onclick: (e) => SIT.copy(out.value, e.target) }, 'Copy all'),
      h('button', { type: 'button', onclick: () => SIT.save(out.value + '\n', `${kind.value}-ids.txt`) }, 'Save')),
    out,
    h('h4', {}, 'Inspect a UUID or ULID'),
    h('div', { class: 'bar' }, insp), iout,
    h('p', { class: 'sample' }, 'The example is the UUID v7 from RFC 9562.'));
  gen(); inspect();
});
