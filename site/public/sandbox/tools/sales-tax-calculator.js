SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset;
  const num = (s) => Number(String(s).replace(/[,\s$]/g, ''));
  const RATES = SIT.parse(api.sales_tax_rates());
  const prov = h('select', { id: 'province', 'aria-label': 'Province or territory' },
    ...RATES.map((r) => h('option', { value: r.code, selected: r.code === (P.province || 'ON') }, `${r.name} (${r.label}, ${+(r.gst + r.pst).toFixed(3)}%)`)),
    h('option', { value: 'custom' }, 'Another rate…'));
  const custom = h('input', { type: 'text', inputmode: 'decimal', id: 'custom', value: '8', 'aria-label': 'Tax rate in percent', style: 'width:80px;font-size:16px' });
  const customRow = h('label', { hidden: true }, 'Tax rate (%)', custom);
  const amount = h('input', { type: 'text', inputmode: 'decimal', id: 'amount', value: '100.00', autocomplete: 'off', 'aria-label': 'Amount', style: 'width:150px;font-size:18px' });
  let mode = P.mode === 'remove' ? 'remove' : 'add';
  const modes = [['add', 'Add tax to a price'], ['remove', 'Take tax out of a total']].map(([k, l]) => h('button', { type: 'button', 'data-m': k, 'aria-pressed': 'false', onclick: () => { mode = k; run(); } }, l));
  const amountLabel = h('span');
  const big = h('div', { class: 'big', 'aria-live': 'polite' });
  const kv = h('dl', { class: 'kv taxkv' });
  const note = h('div');
  const tbody = h('tbody');

  const run = () => {
    modes.forEach((b) => { const on = b.dataset.m === mode; b.classList.toggle('primary', on); b.setAttribute('aria-pressed', String(on)); });
    amountLabel.textContent = mode === 'add' ? 'Price before tax ($)' : 'Total including tax ($)';
    customRow.hidden = prov.value !== 'custom';
    const a = num(amount.value);
    const r = SIT.parse(api.sales_tax(prov.value, Number.isFinite(a) ? a : -1, mode, num(custom.value)));
    if (!r.ok) { big.replaceChildren(msg('bad', r.error)); kv.replaceChildren(); note.replaceChildren(); return; }
    big.textContent = r.sentence;
    const row = (k, v, b) => [h('dt', {}, b ? h('b', {}, k) : k), h('dd', {}, b ? h('b', {}, v) : v)];
    kv.replaceChildren(
      ...row('Price before tax', r.before_text),
      ...r.parts.flatMap((p) => row(p.label, p.text)),
      ...(r.parts.length > 1 ? row('Total tax', r.tax_text) : []),
      ...row('Total', r.total_text, true));
    const copy = h('button', { type: 'button' }, 'Copy breakdown');
    copy.onclick = (e) => SIT.copy([`Price before tax: ${r.before_text}`, ...r.parts.map((p) => `${p.label}: ${p.text}`), `Total: ${r.total_text}`].join('\n'), e.target);
    note.replaceChildren(h('div', { class: 'bar' }, copy),
      prov.value === 'QC' ? msg('note', 'In Quebec the QST is charged on the price before GST, not on the GST.') : null,
      ['BC', 'MB', 'SK'].includes(prov.value) ? msg('note', 'PST is set and collected by the province, and some items are exempt from PST but not GST (and the other way round). Check what you sell.') : null);
  };
  [prov, amount, custom].forEach((el) => el.addEventListener('input', run));
  tbody.replaceChildren(...RATES.map((r) => h('tr', {}, h('td', {}, r.name), h('td', {}, r.label), h('td', { class: 'num' }, `${r.gst}%`), h('td', { class: 'num' }, r.pst ? `${r.pst}%` : '—'), h('td', { class: 'num' }, `${+(r.gst + r.pst).toFixed(3)}%`))));
  app.replaceChildren(
    h('div', { class: 'bar' }, ...modes),
    h('div', { class: 'fields calcfields' }, h('label', {}, 'Province or territory', prov), customRow, h('label', {}, amountLabel, amount)),
    big, kv, note,
    h('h2', { class: 'calch' }, 'Sales tax rates in Canada'),
    h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, ['Province or territory', 'Tax', 'GST or HST', 'PST, RST or QST', 'Combined'].map((t) => h('th', {}, t)))), tbody)),
    h('p', { class: 'sample' }, 'Rates from the Canada Revenue Agency’s GST/HST rate table, in effect since April 1, 2025 (Nova Scotia’s HST fell to 14% that day). Amounts are rounded to the cent for each tax, as a till would.'));
  run();
});
