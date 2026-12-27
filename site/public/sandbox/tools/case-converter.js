SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset;
  const MODES = [
    ['title', 'Title Case'], ['sentence', 'Sentence case'], ['upper', 'UPPER CASE'], ['lower', 'lower case'],
    ['camel', 'camelCase'], ['pascal', 'PascalCase'], ['snake', 'snake_case'], ['kebab', 'kebab-case'],
    ['constant', 'CONSTANT_CASE'], ['dot', 'dot.case'], ['alternate', 'aLtErNaTiNg'], ['inverse', 'iNVERSE'],
  ];
  const sample = 'the quick guide to writing better emails: tips from our support team\nhow to choose a subject line that people actually open';
  const input = h('textarea', { id: 'in', spellcheck: 'false', 'aria-label': 'Text to convert' }, P.sample || sample);
  const out = h('textarea', { id: 'out', class: 'out', spellcheck: 'false', readonly: true, 'aria-label': 'Converted text' });
  const status = h('div');
  let mode = P.mode || 'title';
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Case' }, MODES.map(([k, l]) => h('button', { type: 'button', 'data-mode': k, 'aria-pressed': 'false', onclick: () => { mode = k; run(); } }, l)));
  const name = () => MODES.find((m) => m[0] === mode)[1];
  const run = () => {
    chips.querySelectorAll('button').forEach((b) => { const on = b.dataset.mode === mode; SIT.pressed(b, on); b.setAttribute('aria-pressed', String(on)); });
    const r = SIT.parse(api.change_case(input.value, mode));
    if (!r.ok) { status.replaceChildren(msg('bad', r.error)); return; }
    out.value = r.output;
    const n = [...input.value].length;
    if (!n) { status.replaceChildren(msg('note', 'Type or paste text to convert.')); return; }
    status.replaceChildren(msg('ok', `Converted to ${name()} · ${n.toLocaleString()} character${n === 1 ? '' : 's'}.`));
  };
  input.addEventListener('input', run);
  app.append(
    chips,
    h('p', { class: 'sample' }, SIT.sampleHint('A sample is loaded. Paste your own text over it.')),
    h('div', { class: 'two' }, SIT.captioned('Your text', input), SIT.captioned('Result', out)),
    status,
    h('div', { class: 'bar' },
      h('button', { type: 'button', class: 'primary', onclick: (e) => SIT.copy(out.value, e.target) }, 'Copy result'),
      h('button', { type: 'button', onclick: () => { input.value = out.value; run(); } }, 'Use result as input'),
      h('button', { type: 'button', onclick: () => out.value && SIT.save(out.value, 'converted.txt', 'text/plain') }, 'Save .txt'),
      SIT.fileButton('Open file', '.txt,text/plain,.csv,.md', (f) => { input.value = f.text; run(); })),
    h('p', { class: 'sample' }, 'Title Case keeps short words such as “of”, “the” and “to” lower case unless they start or end the title, and leaves words like iPhone or NASA as written. The programming cases work line by line, so you can convert a list of names at once.'));
  run();
});
