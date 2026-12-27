SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset;
  const sample = 'Toronto\nvancouver\nMontréal\nCalgary\nOttawa\nÉdmundston\nHalifax\nWinnipeg\nottawa\n\nRegina';
  const input = h('textarea', { id: 'in', spellcheck: 'false', 'aria-label': 'Lines to sort' }, P.sample || sample);
  const out = h('textarea', { id: 'out', class: 'out', spellcheck: 'false', readonly: true, 'aria-label': 'Sorted lines' });
  const ORDERS = [['az', 'A to Z'], ['za', 'Z to A'], ['numeric', 'By number, low to high'], ['numeric_desc', 'By number, high to low'], ['length', 'Shortest first'], ['length_desc', 'Longest first'], ['reverse', 'Reverse the order'], ['shuffle', 'Shuffle randomly']];
  const order = h('select', { id: 'order', 'aria-label': 'Order' }, ORDERS.map(([v, l]) => h('option', { value: v, selected: v === (P.order || 'az') }, l)));
  const opt = (id, label, on) => { const c = h('input', { type: 'checkbox', id, checked: on }); return [c, h('label', { class: 'opt', for: id }, c, ' ' + label)]; };
  const [ci, ciL] = opt('ci', 'Ignore case', true);
  const [trim, trimL] = opt('trim', 'Trim spaces', true);
  const [blank, blankL] = opt('blank', 'Remove empty lines', true);
  const [uniq, uniqL] = opt('uniq', 'Remove duplicates', !!P.unique);
  const status = h('div');
  const randomBytes = (n) => { const b = new Uint8Array(n); for (let i = 0; i < n; i += 65536) crypto.getRandomValues(b.subarray(i, Math.min(n, i + 65536))); return b; };
  const run = () => {
    const opts = JSON.stringify({ order: order.value, ci: ci.checked, trim: trim.checked, drop_blank: blank.checked, unique: uniq.checked });
    const lines = input.value.split('\n').length;
    const r = SIT.parse(api.sort(input.value, opts, order.value === 'shuffle' ? randomBytes(lines * 16 + 256) : new Uint8Array(0)));
    if (!r.ok) { status.replaceChildren(msg('bad', r.error)); return; }
    out.value = r.output;
    const label = ORDERS.find((o) => o[0] === order.value)[1].toLowerCase();
    const extra = [r.dup_removed ? `${r.dup_removed} duplicate${r.dup_removed === 1 ? '' : 's'} removed` : '', r.blank_removed ? `${r.blank_removed} empty line${r.blank_removed === 1 ? '' : 's'} removed` : ''].filter(Boolean).join(', ');
    status.replaceChildren(msg('ok', `${order.value === 'shuffle' ? 'Shuffled' : order.value === 'reverse' ? 'Reversed' : 'Sorted'} ${r.lines} line${r.lines === 1 ? '' : 's'}${order.value === 'shuffle' || order.value === 'reverse' ? '' : ', ' + label}${extra ? ' · ' + extra : ''}.`));
  };
  [order, ci, trim, blank, uniq].forEach((el) => el.addEventListener('change', run));
  let t; input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 200); });
  app.append(
    h('div', { class: 'bar' }, order, h('button', { type: 'button', class: 'primary', onclick: run }, order.value === 'shuffle' ? 'Shuffle again' : 'Sort'), ciL, trimL, blankL, uniqL),
    h('p', { class: 'sample' }, SIT.sampleHint('A sample list is loaded. Paste your own, one item per line.')),
    h('div', { class: 'two' }, SIT.captioned('Your lines', input), SIT.captioned('Result', out)),
    status,
    h('div', { class: 'bar' },
      h('button', { type: 'button', class: 'primary', onclick: (e) => SIT.copy(out.value, e.target) }, 'Copy result'),
      h('button', { type: 'button', onclick: () => out.value && SIT.save(out.value, 'sorted.txt', 'text/plain') }, 'Save .txt'),
      SIT.fileButton('Open file', '.txt,text/plain,.csv', (f) => { input.value = f.text; run(); })),
    h('p', { class: 'sample' }, 'A to Z puts numbers in counting order (item 2 before item 10) and sorts accented letters with their plain letter, so É sits with E. Shuffle uses your browser’s secure random numbers.'));
  order.addEventListener('change', () => { app.querySelector('.bar button.primary').textContent = order.value === 'shuffle' ? 'Shuffle again' : 'Sort'; });
  run();
});
