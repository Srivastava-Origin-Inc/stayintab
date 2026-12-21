SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset;
  const loan = P.mode === 'loan';
  const num = (s) => Number(String(s).replace(/[,\s$%]/g, ''));
  const money = (x) => '$' + x.toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const whole = (x) => '$' + Math.round(x).toLocaleString('en-CA');
  const field = (id, v, label, w) => h('input', { type: 'text', inputmode: 'decimal', id, value: v, autocomplete: 'off', 'aria-label': label, style: `width:${w || 150}px;font-size:16px` });
  const select = (id, label, opts, v) => h('select', { id, 'aria-label': label }, opts.map(([k, l]) => h('option', { value: String(k), selected: String(k) === String(v) }, l)));

  const price = field('price', '625,000', 'Home price');
  const down = field('down', '125,000', 'Down payment');
  const downPct = h('span', { class: 'sample' });
  const principal = field('principal', '30,000', 'Amount borrowed');
  const rate = field('rate', loan ? '7' : '5', 'Interest rate', 90);
  const years = loan
    ? select('years', 'Loan length', [1, 2, 3, 4, 5, 6, 7, 8, 10, 15, 20, 25, 30].map((y) => [y, `${y} year${y > 1 ? 's' : ''}`]), 5)
    : select('years', 'Amortization', [5, 10, 15, 20, 25, 30].map((y) => [y, `${y} years`]), 25);
  const freq = select('freq', 'Payment frequency', loan
    ? [['monthly', 'Monthly'], ['bi-weekly', 'Every two weeks'], ['weekly', 'Weekly']]
    : [['monthly', 'Monthly'], ['semi-monthly', 'Twice a month'], ['bi-weekly', 'Bi-weekly'], ['accelerated-bi-weekly', 'Accelerated bi-weekly'], ['weekly', 'Weekly'], ['accelerated-weekly', 'Accelerated weekly']], 'monthly');
  const term = select('term', 'Mortgage term', [1, 2, 3, 4, 5, 7, 10].map((y) => [y, `${y}-year term`]), 5);
  const extra = field('extra', '0', 'Extra payment each time', 110);
  const big = h('div', { class: 'big', 'aria-live': 'polite' });
  const stats = h('div', { class: 'stats calcstats' });
  const termBox = h('div');
  const notes = h('div');
  const chart = h('div', { class: 'amort', 'aria-label': 'Principal and interest paid each year' });
  const tbody = h('tbody');
  const FREQ = { monthly: 'month', 'semi-monthly': 'half-month', 'bi-weekly': 'two weeks', 'accelerated-bi-weekly': 'two weeks', weekly: 'week', 'accelerated-weekly': 'week' };
  const stat = (v, l) => h('div', {}, h('b', {}, v), h('span', {}, l));

  const run = () => {
    const pr = num(price.value), dn = num(down.value);
    if (!loan) downPct.textContent = pr > 0 && Number.isFinite(dn) ? `${(dn / pr * 100).toFixed(1)}% down` : '';
    const opts = loan
      ? { mode: 'loan', principal: num(principal.value), rate: num(rate.value), years: +years.value, frequency: freq.value, extra: num(extra.value) || 0 }
      : { mode: 'canada', price: pr, down: dn, rate: num(rate.value), years: +years.value, frequency: freq.value, term: +term.value, extra: num(extra.value) || 0 };
    const r = SIT.parse(api.mortgage(JSON.stringify(opts)));
    if (!r.ok) { big.replaceChildren(msg('bad', r.error)); stats.replaceChildren(); termBox.replaceChildren(); notes.replaceChildren(); chart.replaceChildren(); tbody.replaceChildren(); return; }
    big.textContent = `${r.payment_text} every ${FREQ[freq.value]}${opts.extra > 0 ? ` (${r.payment_with_extra_text} with the extra payment)` : ''}`;
    stats.replaceChildren(
      stat(whole(r.principal), loan ? 'borrowed' : 'mortgage amount'),
      stat(whole(r.total_interest), 'total interest'),
      stat(whole(r.principal + r.total_interest), 'total of all payments'),
      stat(r.payoff_text, 'to pay it off'),
      stat(`${r.effective_annual.toFixed(3)}%`, 'effective annual rate'));
    termBox.replaceChildren(loan ? null : h('dl', { class: 'kv' },
      h('dt', {}, `After the ${term.value}-year term`), h('dd', {}, `${r.term_balance_text} still owed`),
      h('dt', {}, 'Paid during the term'), h('dd', {}, `${r.term_paid_text}: ${r.term_principal_text} principal, ${r.term_interest_text} interest`)));
    notes.replaceChildren(...r.notes.map((n) => msg('note', n)),
      msg('ok', loan ? `Loan payment worked out: ${r.payment_text}, interest compounded with each payment.` : `Mortgage payment worked out: ${r.payment_text}, compounded semi-annually as Canadian fixed-rate mortgages are.`));
    const max = Math.max(...r.rows.map((x) => x.paid));
    chart.replaceChildren(...r.rows.map((x) => h('div', { class: 'arow' },
      h('span', { class: 'ay' }, `Year ${x.year}`),
      h('span', { class: 'abar' }, h('i', { class: 'p', style: `width:${x.principal / max * 100}%` }), h('i', { class: 'n', style: `width:${x.interest / max * 100}%` })),
      h('span', { class: 'ab' }, whole(x.balance)))));
    tbody.replaceChildren(...r.rows.map((x) => h('tr', {}, h('td', {}, String(x.year)), h('td', { class: 'num' }, money(x.paid)), h('td', { class: 'num' }, money(x.principal)), h('td', { class: 'num' }, money(x.interest)), h('td', { class: 'num' }, money(x.balance)))));
  };
  [price, down, principal, rate, years, freq, term, extra].forEach((el) => el.addEventListener('input', run));
  const lab = (t, ...kids) => h('label', {}, t, ...kids);
  app.replaceChildren(
    h('div', { class: 'fields calcfields' }, ...(loan
      ? [lab('Amount borrowed ($)', principal), lab('Interest rate (%)', rate), lab('Length', years), lab('Payments', freq), lab('Extra per payment ($)', extra)]
      : [lab('Home price ($)', price), lab('Down payment ($)', h('span', { class: 'bar', style: 'margin:0' }, down, downPct)), lab('Interest rate (%)', rate), lab('Amortization', years), lab('Payments', freq), lab('Term', term), lab('Extra per payment ($)', extra)])),
    big, stats, termBox, notes,
    h('h2', { class: 'calch' }, 'Each year: principal and interest'),
    h('p', { class: 'sample' }, h('span', { class: 'key p' }), ' principal repaid  ', h('span', { class: 'key n' }), ' interest. The figure on the right is what is still owed at the end of the year.'),
    chart,
    h('details', {}, h('summary', {}, 'Year-by-year table'), h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, ['Year', 'Paid', 'Principal', 'Interest', 'Balance'].map((t) => h('th', {}, t)))), tbody))),
    h('p', { class: 'sample' }, loan ? 'An estimate: lenders may round differently or add fees.' : 'An estimate for a fixed-rate mortgage. Insurance premiums and rules follow CMHC’s published figures; check with your lender for the exact amounts.'));
  run();
});
