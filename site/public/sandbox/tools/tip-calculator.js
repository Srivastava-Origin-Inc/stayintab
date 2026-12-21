SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const num = (s) => Number(String(s).replace(/[,\s$%]/g, ''));
  const bill = h('input', { type: 'text', inputmode: 'decimal', id: 'bill', value: '84.00', autocomplete: 'off', 'aria-label': 'Bill amount', style: 'width:140px;font-size:18px' });
  const pct = h('input', { type: 'text', inputmode: 'decimal', id: 'pct', value: '18', autocomplete: 'off', 'aria-label': 'Tip percent', style: 'width:80px;font-size:18px' });
  const people = h('input', { type: 'number', id: 'people', value: '3', min: '1', max: '50', step: '1', 'aria-label': 'Number of people', style: 'width:80px;font-size:18px' });
  const roundUp = h('input', { type: 'checkbox', id: 'round' });
  const quick = [10, 15, 18, 20, 25].map((p) => h('button', { type: 'button', 'data-p': String(p), onclick: () => { pct.value = String(p); run(); } }, `${p}%`));
  const big = h('div', { class: 'big', 'aria-live': 'polite' });
  const stats = h('div', { class: 'stats calcstats' });
  const note = h('div');
  const stat = (v, l) => h('div', {}, h('b', {}, v), h('span', {}, l));
  const run = () => {
    quick.forEach((b) => b.classList.toggle('primary', b.dataset.p === String(num(pct.value))));
    const n = Math.max(1, Math.round(num(people.value)) || 1);
    const r = SIT.parse(api.tip(num(bill.value), num(pct.value), n, roundUp.checked));
    if (!r.ok) { big.replaceChildren(msg('bad', r.error)); stats.replaceChildren(); note.replaceChildren(); return; }
    big.textContent = n > 1 ? `Each person pays ${r.each_text}` : `Pay ${r.total_text}`;
    stats.replaceChildren(stat(r.tip_text, 'tip'), stat(r.total_text, 'total with tip'), n > 1 ? stat(r.each_text, `each, for ${n} people`) : null);
    // Only say "rounding up" when it was asked for and changed something; a split that does not
    // divide to the cent (10.00 three ways) is explained as such.
    note.replaceChildren(r.rounded && r.extra_tip > 0.004 ? msg('note', `Rounding up collects $${r.collected.toFixed(2)}, adding $${r.extra_tip.toFixed(2)} to the tip.`)
      : r.split_extra > 0.004 ? msg('note', `The total does not split evenly to the cent, so the shares add up to $${r.collected.toFixed(2)}: $${r.split_extra.toFixed(2)} more than the total.`) : null);
  };
  [bill, pct, people, roundUp].forEach((el) => el.addEventListener('input', run));
  app.replaceChildren(
    h('div', { class: 'fields calcfields' }, h('label', {}, 'Bill ($)', bill), h('label', {}, 'Tip (%)', pct), h('label', {}, 'Split between', people)),
    h('div', { class: 'bar' }, ...quick, h('label', { class: 'opt' }, roundUp, 'Round each share up to the dollar')),
    big, stats, note,
    h('p', { class: 'sample' }, 'In Canada, 15% to 20% of the bill before tax is usual at a sit-down restaurant. Tip on the amount before tax if you prefer: type that amount as the bill.'));
  run();
});
