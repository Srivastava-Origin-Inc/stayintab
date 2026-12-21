SIT.mount((app, api) => {
  const { h, msg } = SIT;
  let mode = 'parse';
  const SAMPLE = {
    parse: 'https://shop.example.com/search/winter%20coats?q=caf%C3%A9%20au%20lait&page=2&utm_source=newsletter&utm_campaign=dec&sort=price#results',
    encode: 'name=Zoë & Chloé / 50% off?',
    decode: 'Zo%C3%AB%20%26%20Chlo%C3%A9%20%2F%2050%25%20off%3F',
  };
  const input = h('textarea', { id: 'in', spellcheck: 'false', 'aria-label': 'Input', style: 'min-height:96px' }, SAMPLE.parse);
  const encMode = h('select', { id: 'enc', 'aria-label': 'Encoding' },
    h('option', { value: 'component' }, 'Component (encodeURIComponent)'),
    h('option', { value: 'uri' }, 'Whole URL (encodeURI)'),
    h('option', { value: 'form' }, 'Form data (space as +)'));
  const plus = h('input', { type: 'checkbox', id: 'plus' });
  const encOpts = h('span', { class: 'bar', style: 'margin:0' }, encMode);
  const decOpts = h('span', { class: 'bar', style: 'margin:0' }, h('label', { class: 'opt' }, plus, '+ as space'));
  const out = h('div');
  const tabs = [['parse', 'Parse URL'], ['encode', 'Encode'], ['decode', 'Decode']].map(([m, label]) =>
    h('button', { type: 'button', 'data-mode': m, onclick: () => { if (input.value === SAMPLE[mode]) input.value = SAMPLE[m]; mode = m; sync(); run(); } }, label));
  const sync = () => {
    tabs.forEach((t) => t.classList.toggle('primary', t.dataset.mode === mode));
    encOpts.hidden = mode !== 'encode';
    decOpts.hidden = mode !== 'decode';
  };
  const copyBtn = (get, label = 'Copy') => h('button', { type: 'button', onclick: (e) => SIT.copy(get(), e.target) }, label);
  const outBox = (value) => h('textarea', { class: 'out', readonly: true, spellcheck: 'false', 'aria-label': 'Result', style: 'min-height:96px' }, value);

  let params = [];
  const rebuilt = outBox('');
  const rebuild = () => {
    const r = SIT.parse(api.rebuild(input.value, JSON.stringify(params.map((p) => [p.key, p.value]))));
    rebuilt.value = r.ok ? r.href : '';
  };
  const paramTable = (r) => {
    params = r.params.map((p) => ({ key: p.key, value: p.value, tracking: p.tracking }));
    const body = h('tbody');
    const draw = () => {
      body.replaceChildren(...params.map((p, i) => {
        const k = h('input', { type: 'text', value: p.key, 'aria-label': `Name ${i + 1}`, spellcheck: 'false', style: 'width:100%;font-family:var(--mono)' });
        const v = h('input', { type: 'text', value: p.value, 'aria-label': `Value ${i + 1}`, spellcheck: 'false', style: 'width:100%;font-family:var(--mono)' });
        k.addEventListener('input', () => { p.key = k.value; rebuild(); });
        v.addEventListener('input', () => { p.value = v.value; rebuild(); });
        return h('tr', {}, h('td', {}, k, p.tracking ? h('span', { class: 'tag' }, 'tracking') : ''), h('td', {}, v),
          h('td', {}, h('button', { type: 'button', 'aria-label': `Remove ${p.key}`, onclick: () => { params.splice(i, 1); draw(); rebuild(); } }, 'Remove')));
      }));
    };
    draw();
    return h('div', {},
      h('h4', {}, `Query parameters (${params.length})`),
      params.length ? h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Name'), h('th', {}, 'Value (decoded)'), h('th', {}, ''))), body)) : msg('note', 'No query parameters.'),
      h('div', { class: 'bar', style: 'margin-top:8px' },
        h('button', { type: 'button', onclick: () => { params.push({ key: 'name', value: 'value' }); draw(); rebuild(); } }, 'Add parameter'),
        h('button', { type: 'button', onclick: () => { params = params.filter((p) => !p.tracking); draw(); rebuild(); } }, 'Remove tracking'),
        h('button', { type: 'button', onclick: () => { params.sort((a, b) => a.key.localeCompare(b.key)); draw(); rebuild(); } }, 'Sort by name')),
      h('h4', {}, r.kind === 'query' ? 'Query string' : 'URL with these parameters'), rebuilt,
      h('div', { class: 'bar' }, copyBtn(() => rebuilt.value, 'Copy URL')));
  };

  const run = () => {
    const v = input.value;
    if (mode === 'encode') {
      const res = api.encode(v, encMode.value);
      const box = outBox(res);
      out.replaceChildren(box, h('div', { class: 'bar' }, copyBtn(() => box.value)),
        msg('note', `${[...v].length.toLocaleString()} characters → ${res.length.toLocaleString()} characters`));
      return;
    }
    if (mode === 'decode') {
      const r = SIT.parse(api.decode(v, plus.checked));
      const box = outBox(r.result);
      out.replaceChildren(box,
        h('div', { class: 'bar' }, copyBtn(() => box.value), r.double_encoded ? h('button', { type: 'button', onclick: () => { input.value = r.result; run(); } }, 'Decode again') : ''),
        r.warnings.length ? h('div', {}, r.warnings.map((w) => msg('note', w))) : msg('ok', r.changed ? 'Decoded' : 'Nothing to decode: the text has no %XX sequences'));
      return;
    }
    const r = SIT.parse(api.parse(v));
    if (!r.ok) { out.replaceChildren(msg('bad', r.error)); return; }
    rebuilt.value = r.href || '';
    out.replaceChildren(
      r.kind === 'url' ? msg('ok', 'Valid URL') : '',
      h('div', {}, r.notes.map((n) => msg('note', n))),
      r.parts.length ? h('div', { class: 'scroll' }, h('table', {}, h('tbody', {}, r.parts.map(([k, val]) =>
        h('tr', {}, h('th', {}, k), h('td', { class: 'mono', style: 'white-space:normal;overflow-wrap:anywhere' }, val)))))) : '',
      paramTable(r));
    if (r.kind === 'query') rebuild();
  };
  input.addEventListener('input', run);
  encMode.addEventListener('change', run);
  plus.addEventListener('change', run);
  app.append(
    h('div', { class: 'bar' }, ...tabs, encOpts, decOpts),
    input,
    h('p', { class: 'sample' }, SIT.sampleHint('Sample value. Replace it with your own.')),
    out);
  sync(); run();
});
