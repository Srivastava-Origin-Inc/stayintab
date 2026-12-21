SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset;
  const num = (s) => Number(String(s).replace(/[,\s$]/g, ''));
  const money = (x) => (x < 0 ? '−$' : '$') + Math.abs(x).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const whole = (x) => '$' + Math.round(x).toLocaleString('en-CA');
  const field = (id, v, label, w) => h('input', { type: 'text', inputmode: 'decimal', id, value: v, autocomplete: 'off', 'aria-label': label, style: `width:${w || 150}px;font-size:16px` });
  const PROV = [['AB', 'Alberta'], ['BC', 'British Columbia'], ['MB', 'Manitoba'], ['NB', 'New Brunswick'], ['NL', 'Newfoundland and Labrador'], ['NT', 'Northwest Territories'], ['NS', 'Nova Scotia'], ['NU', 'Nunavut'], ['ON', 'Ontario'], ['PE', 'Prince Edward Island'], ['QC', 'Quebec'], ['SK', 'Saskatchewan'], ['YT', 'Yukon']];
  const prov = h('select', { id: 'province', 'aria-label': 'Province or territory' }, PROV.map(([k, l]) => h('option', { value: k, selected: k === (P.province || 'ON') }, l)));
  const hourly = P.pay === 'hourly';
  const payType = h('select', { id: 'paytype', 'aria-label': 'How you are paid' }, [['year', 'Salary per year'], ['hour', 'Hourly wage']].map(([k, l]) => h('option', { value: k, selected: (k === 'hour') === hourly }, l)));
  const salary = field('salary', '60,000', 'Salary per year');
  const rate = field('rate', '25.00', 'Hourly wage', 110);
  const hours = field('hours', '37.5', 'Hours per week', 90);
  const other = field('other', '0', 'Other income', 130);
  const rrsp = field('rrsp', '0', 'RRSP contribution', 130);
  const big = h('div', { class: 'big', 'aria-live': 'polite' });
  const stats = h('div', { class: 'stats calcstats' });
  const split = h('div', { class: 'splitbar', role: 'img' });
  const legend = h('div', { class: 'splitlegend' });
  const table = h('dl', { class: 'kv taxkv' });
  const notes = h('div');
  const brk = h('div');
  const stat = (v, l) => h('div', {}, h('b', {}, v), h('span', {}, l));
  const wageRow = h('span', { class: 'bar', style: 'margin:0' }, rate, h('span', { class: 'sample' }, '× hours/week'), hours);

  const brackets = (title, rows) => {
    const max = Math.max(...rows.map((r) => r.income), 1);
    return h('div', { class: 'brk' }, h('h3', { class: 'brkh' }, title),
      ...rows.map((r) => h('div', { class: 'brow' + (r.income > 0 ? '' : ' off') },
        h('span', { class: 'brange' }, `${whole(r.from)}${r.to ? ` – ${whole(r.to)}` : ' and up'}`),
        h('span', { class: 'brate' }, `${+r.rate.toFixed(3)}%`),
        h('span', { class: 'abar' }, h('i', { class: 'p', style: `width:${r.income / max * 100}%` })),
        h('span', { class: 'ab' }, r.income > 0 ? money(r.tax) : '—'))));
  };

  const run = () => {
    const hourlyMode = payType.value === 'hour';
    salary.closest('label').hidden = hourlyMode;
    wageRow.closest('label').hidden = !hourlyMode;
    const employment = hourlyMode ? num(rate.value) * num(hours.value) * 52 : num(salary.value);
    const r = SIT.parse(api.income_tax(JSON.stringify({ province: prov.value, employment, other: num(other.value) || 0, rrsp: num(rrsp.value) || 0 })));
    if (!r.ok || !Number.isFinite(employment)) {
      big.replaceChildren(msg(prov.value === 'QC' ? 'note' : 'bad', r.ok ? 'Type the income as a number.' : r.error));
      [stats, split, legend, table, notes, brk].forEach((x) => x.replaceChildren());
      return;
    }
    const name = PROV.find((p) => p[0] === prov.value)[1];
    big.textContent = `${name}, ${r.year}: ${money(r.net)} a year after tax`;
    stats.replaceChildren(
      stat(money(r.net_month), 'per month'),
      stat(money(r.net_biweekly), 'every two weeks'),
      stat(money(r.income_tax), 'income tax'),
      stat(`${r.average_rate.toFixed(2)}%`, 'average tax rate'),
      stat(`${r.marginal_rate.toFixed(2)}%`, 'marginal tax rate'));
    const parts = [['net', 'Take-home', r.net], ['fed', 'Federal tax', r.federal], ['prov', `${name} tax`, r.provincial], ['cpp', 'CPP', r.cpp + r.cpp2], ['ei', 'EI', r.ei]];
    const gross = Math.max(r.gross, 1);
    split.setAttribute('aria-label', parts.map(([, l, v]) => `${l} ${money(v)}`).join(', '));
    split.replaceChildren(...parts.filter((p) => p[2] > 0).map(([k, l, v]) => { const i = h('i', { class: 's-' + k, title: `${l}: ${money(v)}` }); i.style.width = `${v / gross * 100}%`; return i; }));
    legend.replaceChildren(...parts.map(([k, l, v]) => h('span', {}, h('i', { class: 's-' + k }), `${l} ${(v / gross * 100).toFixed(1)}%`)));
    const row = (k, v, strong) => [h('dt', {}, strong ? h('b', {}, k) : k), h('dd', {}, strong ? h('b', {}, v) : v)];
    table.replaceChildren(
      ...row('Gross income', money(r.gross)),
      ...(r.rrsp > 0 ? row('RRSP deduction', money(-r.rrsp)) : []),
      ...row('Taxable income', money(r.taxable)),
      ...row('Federal tax', money(-r.federal)),
      ...row(`${name} tax`, money(-r.provincial)),
      ...r.provincial_lines.flatMap((l) => row(`· ${l.label}`, money(-l.amount))),
      ...row('CPP contributions', money(-r.cpp)),
      ...(r.cpp2 > 0 ? row('CPP2 (second additional CPP)', money(-r.cpp2)) : []),
      ...row('EI premiums', money(-r.ei)),
      ...row('Take-home pay', money(r.net), true),
      ...row('Weekly', money(r.net_week)));
    notes.replaceChildren(
      msg('ok', `Estimated take-home pay for ${r.year} in ${name}: ${money(r.net)} (${money(r.net_month)} a month). Worked out in this tab.`),
      r.rrsp_over_limit ? msg('note', `The 2026 RRSP dollar limit is ${whole(r.rrsp_limit)}; your own limit is on your notice of assessment.`) : null,
      msg('note', `Each extra $100 of pay adds about ${money(r.marginal_all)} of tax, CPP and EI combined.`));
    brk.replaceChildren(brackets('Federal brackets', r.federal_brackets), brackets(`${name} brackets`, r.provincial_brackets));
  };
  [prov, payType, salary, rate, hours, other, rrsp].forEach((el) => el.addEventListener('input', run));
  const lab = (t, ...kids) => h('label', {}, t, ...kids);
  app.replaceChildren(
    h('div', { class: 'fields calcfields' },
      lab('Province or territory', prov), lab('Pay', payType),
      lab('Salary ($ per year)', salary), lab('Hourly wage ($)', wageRow),
      lab('Other income ($ per year)', other), lab('RRSP contribution ($)', rrsp)),
    big, stats, split, legend,
    h('h2', { class: 'calch' }, 'Where the money goes'), table, notes,
    h('h2', { class: 'calch' }, 'Tax by bracket'),
    h('p', { class: 'sample' }, 'Each rate applies only to the part of taxable income inside its bracket. Credits for the basic personal amount, CPP and EI are subtracted after.'),
    brk,
    h('p', { class: 'sample' }, 'An estimate for 2026 using CRA’s published rates, brackets and payroll formulas, for income from employment. It does not include other credits or deductions (such as tuition, medical, donations, union dues or child care) or provincial low-income reductions other than Ontario’s and British Columbia’s. Your tax return is the final word.'));
  run();
});
