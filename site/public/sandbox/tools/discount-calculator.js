SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const num = (s) => Number(String(s).replace(/[,\s$%]/g, ''));
  const field = (id, v, label, w) => h('input', { type: 'text', inputmode: 'decimal', id, value: v, autocomplete: 'off', 'aria-label': label, style: `width:${w || 120}px;font-size:18px` });
  const price = field('price', '80.00', 'Original price', 130);
  const first = field('first', '25', 'Discount percent', 80);
  const second = field('second', '10', 'Extra discount percent', 80);
  const RATES = SIT.parse(api.sales_tax_rates());
  const tax = h('select', { id: 'tax', 'aria-label': 'Sales tax' }, h('option', { value: '0' }, 'No tax'), ...RATES.map((r) => h('option', { value: String(r.gst + r.pst), 'data-p': r.code, selected: r.code === 'ON' }, `${r.name} (${+(r.gst + r.pst).toFixed(3)}%)`)));
  const big = h('div', { class: 'big', 'aria-live': 'polite' });
  const stats = h('div', { class: 'stats calcstats' });
  const note = h('div');
  const stat = (v, l) => h('div', {}, h('b', {}, v), h('span', {}, l));
  const run = () => {
    const a = num(first.value) || 0, b = num(second.value) || 0, p = num(price.value);
    const r = SIT.parse(api.discount(Number.isFinite(p) ? p : -1, a, b, +tax.value));
    if (!r.ok) { big.replaceChildren(msg('bad', r.error)); stats.replaceChildren(); note.replaceChildren(); return; }
    const pm = '$' + p.toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    big.textContent = `${pm} with ${a}%${b ? ` then ${b}%` : ''} off is ${r.sale_text}`;
    stats.replaceChildren(stat(r.saved_text, 'you save'), stat(r.effective_text, 'total discount'), +tax.value ? stat(r.final_text, 'to pay with tax') : null);
    note.replaceChildren(b ? msg('note', `Two discounts in a row do not add up: ${a}% then ${b}% off is ${r.effective_text} off, not ${a + b}%, because the second applies to the already reduced price.`) : null);
  };
  [price, first, second, tax].forEach((el) => el.addEventListener('input', run));
  app.replaceChildren(
    h('div', { class: 'fields calcfields' }, h('label', {}, 'Original price ($)', price), h('label', {}, 'Discount (%)', first), h('label', {}, 'Extra discount (%), optional', second), h('label', {}, 'Sales tax', tax)),
    big, stats, note,
    h('p', { class: 'sample' }, 'Sales tax is worked out on the discounted price, as stores charge it. Tax rates from the Canada Revenue Agency’s GST/HST table.'));
  run();
});
