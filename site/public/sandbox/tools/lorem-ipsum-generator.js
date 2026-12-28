SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset;
  const count = h('input', { type: 'number', id: 'count', min: '1', max: '10000', value: String(P.count || 3), 'aria-label': 'How many', style: 'width:96px' });
  const kind = h('select', { id: 'kind', 'aria-label': 'Of what' }, [['paragraphs', 'Paragraphs'], ['sentences', 'Sentences'], ['words', 'Words']].map(([v, l]) => h('option', { value: v, selected: v === (P.kind || 'paragraphs') }, l)));
  const classic = h('input', { type: 'checkbox', id: 'classic', checked: true });
  const tags = h('input', { type: 'checkbox', id: 'tags' });
  const out = h('textarea', { id: 'out', class: 'out', spellcheck: 'false', readonly: true, 'aria-label': 'Generated text', style: 'font-family:inherit;font-size:15px;min-height:260px' });
  const status = h('div');
  const run = () => {
    const seed = crypto.getRandomValues(new Uint8Array(8));
    const r = SIT.parse(api.lorem_ipsum(kind.value, Math.max(1, +count.value || 1), classic.checked, seed));
    if (!r.ok) { status.replaceChildren(msg('bad', r.error)); return; }
    let text = r.output;
    if (tags.checked) text = kind.value === 'paragraphs' ? text.split('\n\n').map((p) => `<p>${p}</p>`).join('\n') : `<p>${text}</p>`;
    out.value = text;
    const n = Math.max(1, +count.value || 1);
    const k = kind.value.replace(/s$/, '');
    status.replaceChildren(msg('ok', `Generated ${n.toLocaleString()} ${k}${n === 1 ? '' : 's'}, ${r.words.toLocaleString()} words, ${[...text].length.toLocaleString()} characters.`));
  };
  [count, kind, classic, tags].forEach((el) => el.addEventListener('change', run));
  count.addEventListener('input', () => { if (+count.value > 0) run(); });
  app.append(
    h('div', { class: 'bar' }, h('label', { for: 'count', class: 'opt' }, 'How many'), count, kind, h('button', { type: 'button', class: 'primary', onclick: run }, 'Generate new text')),
    h('div', { class: 'bar' }, h('label', { class: 'opt', for: 'classic' }, classic, ' Start with “Lorem ipsum dolor sit amet”'), h('label', { class: 'opt', for: 'tags' }, tags, ' Wrap in <p> tags')),
    out, status,
    h('div', { class: 'bar' },
      h('button', { type: 'button', class: 'primary', onclick: (e) => SIT.copy(out.value, e.target) }, 'Copy text'),
      h('button', { type: 'button', onclick: () => out.value && SIT.save(out.value, tags.checked ? 'lorem-ipsum.html' : 'lorem-ipsum.txt', tags.checked ? 'text/html' : 'text/plain') }, 'Save')),
    h('p', { class: 'sample' }, 'The words come from the passage of Cicero’s De finibus (45 BC) that lorem ipsum was taken from, mixed into new sentences each time.'));
  run();
});
