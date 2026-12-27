SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset;
  const field = (id, label, value, w) => { const i = h('input', { type: 'text', inputmode: 'numeric', id, value, 'aria-label': label, autocomplete: 'off', style: `width:${w || 130}px;font-size:16px` }); return [i, h('label', { for: id, class: 'opt' }, label)]; };
  const [min, minL] = field('min', 'From', P.min ?? '1');
  const [max, maxL] = field('max', 'To', P.max ?? '100');
  const [count, countL] = field('count', 'How many', String(P.count ?? 1), 80);
  const dec = h('select', { id: 'dec', 'aria-label': 'Decimal places' }, [0, 1, 2, 3, 4, 5, 6].map((d) => h('option', { value: String(d) }, d ? `${d} decimal place${d === 1 ? '' : 's'}` : 'Whole numbers')));
  const unique = h('input', { type: 'checkbox', id: 'unique', checked: P.unique ?? true });
  const sorted = h('input', { type: 'checkbox', id: 'sorted' });
  const result = h('div', { class: 'rnd-result rnd-empty', 'aria-live': 'polite' }, 'Press Generate');
  const copyBtn = h('button', { type: 'button', disabled: true, onclick: (e) => SIT.copy(last.join('\n'), e.target) }, 'Copy');
  const saveBtn = h('button', { type: 'button', disabled: true, onclick: () => last.length && SIT.save(last.join('\n'), 'random-numbers.txt', 'text/plain') }, 'Save .txt');
  const uniqueLabel = h('label', { class: 'opt', for: 'unique' }, unique, ' No repeats');
  const list = h('div', { class: 'rnd-list mono' });
  const status = h('div');
  const history = h('ol', { class: 'rnd-history' });
  let last = [];
  const bytes = (n) => { const b = new Uint8Array(n); for (let i = 0; i < n; i += 65536) crypto.getRandomValues(b.subarray(i, Math.min(n, i + 65536))); return b; };
  const describe = () => {
    const n = Math.max(1, Math.min(10000, parseInt(count.value, 10) || 1));
    uniqueLabel.hidden = n < 2; // "No repeats" only means something for two or more
    status.replaceChildren(msg('note', `Each number from ${min.value.trim() || '?'} to ${max.value.trim() || '?'} is equally likely${n > 1 ? `, ${unique.checked ? 'no repeats' : 'repeats allowed'}` : ''}.`));
  };
  const go = () => {
    const n = parseInt(count.value, 10);
    let size = Math.max(256, (n || 1) * 16 + 256), r;
    for (let tries = 0; tries < 12; tries++) {
      r = SIT.parse(api.random_numbers(min.value, max.value, Number.isFinite(n) ? n : 0, unique.checked, sorted.checked, +dec.value, bytes(size)));
      if (!r.more) break;
      size *= 2;
    }
    if (!r.ok) { status.replaceChildren(msg('bad', r.error || 'Try again.')); return; }
    last = r.numbers;
    result.classList.remove('rnd-empty'); copyBtn.disabled = saveBtn.disabled = false;
    result.textContent = r.numbers.length === 1 ? r.numbers[0] : `${r.numbers.length.toLocaleString()} numbers`;
    result.classList.remove('pop'); void result.offsetWidth; result.classList.add('pop');
    list.textContent = r.numbers.length > 1 ? r.numbers.join(', ') : '';
    status.replaceChildren(msg('ok', `${r.numbers.length === 1 ? 'Picked' : `Picked ${r.numbers.length.toLocaleString()} numbers`} from ${r.min} to ${r.max}, each equally likely${r.numbers.length > 1 ? `; sum ${r.sum}` : ''}.`));
    history.prepend(h('li', {}, r.numbers.length > 8 ? r.numbers.slice(0, 8).join(', ') + ', …' : r.numbers.join(', ')));
    while (history.children.length > 10) history.lastChild.remove();
  };
  [min, max, count].forEach((el) => { el.addEventListener('input', describe); el.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); }); });
  [unique, dec].forEach((el) => el.addEventListener('change', describe));
  const quick = h('div', { class: 'chips' }, [['1', '10'], ['1', '100'], ['1', '1000'], ['0', '9'], ['1', '6']].map(([a, b]) => h('button', { type: 'button', onclick: () => { min.value = a; max.value = b; describe(); go(); } }, `${a}–${b}`)));
  app.append(
    // Each label stays on the same line as its box, however narrow the screen.
    h('div', { class: 'bar' }, h('span', { class: 'nowrap' }, minL, min), h('span', { class: 'nowrap' }, maxL, max), h('span', { class: 'nowrap' }, countL, count)),
    h('div', { class: 'bar' }, dec, uniqueLabel, h('label', { class: 'opt', for: 'sorted' }, sorted, ' Sort the results')),
    quick,
    h('div', { class: 'bar' }, h('button', { type: 'button', class: 'primary rnd-go', onclick: go }, 'Generate'), copyBtn, saveBtn),
    result, list, status,
    h('h4', {}, 'Recent results'), history,
    h('p', { class: 'sample' }, 'Numbers come from your browser’s cryptographically secure random source and are made fair by rejection sampling, so no number is favoured. Nothing is sent anywhere.'));
  describe();
});
