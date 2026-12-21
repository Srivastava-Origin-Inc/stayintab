SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset;
  const num = (s) => Number(String(s).replace(/[,\s%$]/g, ''));
  const box = (id, v, label) => h('input', { type: 'text', inputmode: 'decimal', id, value: v, 'aria-label': label, autocomplete: 'off', style: 'width:130px;font-size:18px' });
  // Each row: [mode, words before a, words between, words after, default a, default b].
  const ROWS = [
    ['of', 'What is', '% of', '?', '15', '80'],
    ['what', '', 'is what % of', '?', '30', '120'],
    ['change', 'From', 'to', ': what is the % change?', '80', '100'],
    ['increase', 'Increase', 'by', '%', '100', '13'],
    ['decrease', 'Decrease', 'by', '%', '80', '25'],
  ];
  const first = P.mode ? ROWS.findIndex((r) => r[0] === P.mode) : 0;
  const order = first > 0 ? [ROWS[first], ...ROWS.filter((_, i) => i !== first)] : ROWS;
  const cards = order.map(([mode, pre, mid, post, da, db]) => {
    // For increase/decrease the number being changed comes first on screen.
    const swap = mode === 'increase' || mode === 'decrease';
    const a = box(`${mode}-a`, swap ? db : da, swap ? 'Percent' : 'First number');
    const b = box(`${mode}-b`, swap ? da : db, swap ? 'Number' : 'Second number');
    const out = h('div', { class: 'big', 'aria-live': 'polite' });
    const how = h('div', { class: 'sample' });
    const copy = h('button', { type: 'button' }, 'Copy');
    const run = () => {
      const x = num(a.value), y = num(b.value);
      if (a.value.trim() === '' || b.value.trim() === '') { out.textContent = ''; how.textContent = ''; return; }
      const r = SIT.parse(api.percent(mode, x, y));
      if (!r.ok) { out.replaceChildren(msg('bad', r.error)); how.textContent = ''; return; }
      out.textContent = r.text; how.textContent = `Worked out: ${r.formula} = ${r.result_text}`;
      copy.onclick = (e) => SIT.copy(r.result_text, e.target);
    };
    // a is always the percent for increase/decrease; on screen the number comes first ("Increase 100 by 13%").
    const first = swap ? b : a, second = swap ? a : b;
    [a, b].forEach((el) => el.addEventListener('input', run));
    run();
    return h('section', { class: 'calcard' },
      h('div', { class: 'bar' }, pre ? h('span', {}, pre) : null, first, h('span', {}, mid), second, post ? h('span', {}, post) : null),
      h('div', { class: 'bar' }, out, copy), how);
  });
  app.replaceChildren(...cards, h('p', { class: 'sample' }, 'Results update as you type. Percentage change is measured from the first value; percentage points are a different thing, explained below.'));
});
