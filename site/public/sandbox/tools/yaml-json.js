SIT.mount((app, api) => {
  const { h, msg } = SIT;
  let mode = 'y2j';
  const SAMPLE_YAML = '# Sample deployment config\nservice: payments-api\nreplicas: 3\ncountry: NO\nzip: "01234"\ndefaults: &defaults\n  timeout: 30s\n  retries: 3\nendpoints:\n  - name: charge\n    <<: *defaults\n  - name: refund\n    path: /v1/refund\n';
  const input = h('textarea', { id: 'in', spellcheck: 'false', 'aria-label': 'Input' }, SAMPLE_YAML);
  const out = h('textarea', { id: 'out', class: 'out', spellcheck: 'false', readonly: true, 'aria-label': 'Result' });
  const status = h('div');
  const tabs = [['y2j', 'YAML → JSON'], ['j2y', 'JSON → YAML']].map(([m, t]) => h('button', { type: 'button', 'data-mode': m, onclick: () => { if (mode !== m) { if (out.value) input.value = out.value; mode = m; } sync(); run(); } }, t));
  const sync = () => tabs.forEach((t) => t.classList.toggle('primary', t.dataset.mode === mode));
  const run = () => {
    const r = SIT.parse(mode === 'y2j' ? api.yaml_to_json(input.value, 2) : api.json_to_yaml(input.value));
    if (!r.ok) { out.value = ''; status.replaceChildren(msg('bad', `${r.line ? `Line ${r.line}${r.column ? `, column ${r.column}` : ''}: ` : ''}${r.error}`)); return; }
    out.value = r.output;
    status.replaceChildren(msg('ok', mode === 'y2j' ? `Converted to JSON${r.documents > 1 ? ` (${r.documents} documents)` : ''}.` : 'Converted to YAML.'), ...(r.warnings || []).map((w) => msg('note', w)));
  };
  input.addEventListener('input', run);
  app.append(
    h('div', { class: 'bar' }, ...tabs,
      SIT.fileButton('Open file', '.yaml,.yml,.json,text/plain,application/json', (f) => { input.value = f.text; mode = /\.json$/i.test(f.name) ? 'j2y' : 'y2j'; sync(); run(); }),
      h('span', { class: 'grow' }),
      h('button', { type: 'button', onclick: (e) => SIT.copy(out.value, e.target) }, 'Copy'),
      h('button', { type: 'button', onclick: () => SIT.save(out.value, mode === 'y2j' ? 'converted.json' : 'converted.yaml') }, 'Save')),
    h('p', { class: 'sample' }, 'Sample config. Note how the unquoted NO stays a string under YAML 1.2.'),
    h('div', { class: 'two' }, input, out), status);
  sync(); run();
});
