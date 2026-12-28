SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset;
  const sample = 'Order 1042: apples, pears, plums, cherries\nOrder 1043: lemons, limes, oranges\nShip to: 12 Example Street, Toronto';
  const input = h('textarea', { id: 'in', spellcheck: 'false', 'aria-label': 'Text' }, P.sample || sample);
  const find = h('input', { type: 'text', id: 'find', class: 'grow', spellcheck: 'false', autocomplete: 'off', placeholder: 'Text to find', value: P.find ?? ', ' });
  const repl = h('input', { type: 'text', id: 'repl', class: 'grow', spellcheck: 'false', autocomplete: 'off', placeholder: 'Empty deletes what is found', value: P.replace ?? '\\n' });
  const opt = (id, label, on) => { const c = h('input', { type: 'checkbox', id, checked: on }); return [c, h('label', { class: 'opt', for: id }, c, ' ' + label)]; };
  const [rx, rxL] = opt('regex', 'Regular expression', !!P.regex);
  const [ci, ciL] = opt('ci', 'Ignore case', false);
  const [word, wordL] = opt('word', 'Whole words', false);
  const [esc, escL] = opt('esc', '\\n and \\t mean new line and tab', true);
  const preview = h('div', { class: 'hl', 'aria-label': 'Result, with replacements highlighted', tabindex: '0' });
  let output = '';
  const status = h('div');
  const show = (text, marks) => {
    const parts = []; let at = 0;
    for (const [s, e] of marks) {
      if (s > at) parts.push(text.slice(at, s));
      parts.push(h('mark', {}, e > s ? text.slice(s, e) : '·'));
      at = e;
    }
    parts.push(text.slice(at));
    preview.replaceChildren(...parts);
  };
  const run = () => {
    if (!find.value) { output = input.value; preview.replaceChildren(input.value); status.replaceChildren(msg('note', 'Type what to find.')); return; }
    const r = SIT.parse(api.replace(input.value, find.value, repl.value, JSON.stringify({ regex: rx.checked, ci: ci.checked, word: word.checked, escapes: esc.checked })));
    if (!r.ok) { output = ''; preview.replaceChildren(input.value); status.replaceChildren(msg('bad', r.error)); return; }
    output = r.output;
    show(r.output, r.marks);
    status.replaceChildren(r.count ? msg('ok', `Replaced ${r.count.toLocaleString()} match${r.count === 1 ? '' : 'es'}${r.marks.length < r.count ? ` (the first ${r.marks.length.toLocaleString()} are highlighted)` : ''}.`) : msg('note', 'No matches.'));
  };
  [rx, ci, word, esc].forEach((el) => el.addEventListener('change', run));
  // The sample's Replace (a new line) belongs to the sample's Find: once you type your own Find,
  // it goes too, so your matches are not turned into line breaks. Pages made for one job keep theirs.
  let replSample = P.replace === undefined;
  find.addEventListener('input', (e) => { if (e.isTrusted && replSample && repl.value === '\\n') repl.value = ''; replSample = false; });
  repl.addEventListener('input', () => { replSample = false; });
  [find, repl].forEach((el) => el.addEventListener('input', run));
  let t; input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 150); });
  app.append(
    // Visible labels: once the boxes hold text, a placeholder no longer says which is which.
    h('div', { class: 'bar' }, h('label', { for: 'find', class: 'opt farlabel' }, 'Find'), find),
    h('div', { class: 'bar' }, h('label', { for: 'repl', class: 'opt farlabel' }, 'Replace with'), repl),
    h('div', { class: 'bar' }, ciL, wordL, rxL, escL),
    h('p', { class: 'sample' }, SIT.sampleHint('A sample is loaded: commas are being replaced with new lines.')),
    input,
    status,
    h('h4', {}, 'Result'),
    preview,
    h('div', { class: 'bar', style: 'margin-top:10px' },
      h('button', { type: 'button', class: 'primary', onclick: (e) => SIT.copy(output, e.target) }, 'Copy result'),
      h('button', { type: 'button', onclick: () => { input.value = output; run(); } }, 'Use result as text'),
      h('button', { type: 'button', onclick: () => output && SIT.save(output, 'replaced.txt', 'text/plain') }, 'Save .txt'),
      SIT.fileButton('Open file', '.txt,text/plain,.csv,.md,.json,.xml,.html,.css,.js', (f) => { input.value = f.text; run(); })),
    h('p', { class: 'sample' }, 'With Regular expression on, use groups such as (\\d+) in Find and $1 in Replace, for example (\\d+)-(\\d+) → $2-$1. Matching uses Rust’s regex engine, which never hangs on a pattern.'));
  run();
});
