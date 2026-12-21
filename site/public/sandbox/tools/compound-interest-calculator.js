SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset;
  const MODE = P.mode === 'tfsa' || P.mode === 'rrsp' ? P.mode : 'growth';
  const num = (s) => Number(String(s).replace(/[,\s$%]/g, ''));
  const money = (x) => (x < 0 ? '−$' : '$') + Math.abs(x).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const whole = (x) => (x < 0 ? '−$' : '$') + Math.round(Math.abs(x)).toLocaleString('en-CA');
  const field = (id, v, label, w) => h('input', { type: 'text', inputmode: 'decimal', id, value: v, autocomplete: 'off', 'aria-label': label, style: `width:${w || 140}px;font-size:16px` });
  const select = (id, label, opts, v) => h('select', { id, 'aria-label': label }, opts.map(([k, l]) => h('option', { value: String(k), selected: String(k) === String(v) }, l)));
  const lab = (t, ...kids) => h('label', {}, t, ...kids);
  const stat = (v, l) => h('div', {}, h('b', {}, v), h('span', {}, l));
  const YEAR = 2026;

  // ---------- Growth (shared by all three pages) ----------
  const D = { growth: ['10,000', '200', '6', '10'], tfsa: ['0', '7,000', '5', '20'], rrsp: ['0', '5,000', '5', '25'] }[MODE];
  const start = field('start', D[0], 'Starting amount');
  const contrib = field('contrib', D[1], 'Regular contribution');
  const per = select('per', 'How often you add money', [[12, 'Every month'], [26, 'Every two weeks'], [52, 'Every week'], [4, 'Every three months'], [1, 'Once a year']], MODE === 'growth' ? 12 : 1);
  const timing = select('timing', 'When you add it', [['end', 'At the end of each period'], ['start', 'At the start of each period']], 'end');
  const rate = field('rate', D[2], 'Yearly interest rate', 90);
  const comp = select('comp', 'Compounding', [[12, 'Monthly'], [1, 'Yearly'], [2, 'Twice a year'], [4, 'Quarterly'], [52, 'Weekly'], [365, 'Daily']], 12);
  const years = field('years', D[3], 'Years', 80);
  const raise = field('raise', '0', 'Yearly increase in contributions', 80);
  const infl = field('infl', '0', 'Inflation', 80);
  const big = h('div', { class: 'big', 'aria-live': 'polite' });
  const stats = h('div', { class: 'stats calcstats' });
  const done = h('div');
  const chart = h('div', { class: 'amort', 'aria-label': 'Balance at the end of each year: money paid in and interest earned' });
  const tbody = h('tbody');

  const grow = () => {
    const o = { start: num(start.value), contribution: num(contrib.value), per_year: +per.value, at_start: timing.value === 'start', rate: num(rate.value), compound: +comp.value, years: Math.round(num(years.value)), raise: num(raise.value) || 0, inflation: num(infl.value) || 0 };
    const r = SIT.parse(api.growth(JSON.stringify(o)));
    if (!r.ok) { big.replaceChildren(msg('bad', r.error)); [stats, done, chart, tbody].forEach((x) => x.replaceChildren()); return; }
    const label = MODE === 'tfsa' ? 'tax-free' : MODE === 'rrsp' ? 'before tax on withdrawal' : '';
    big.textContent = `${r.balance_text} after ${o.years} year${o.years === 1 ? '' : 's'}${label ? ` (${label})` : ''}`;
    stats.replaceChildren(stat(whole(r.contributed), 'paid in'), stat(whole(r.interest), 'interest earned'), stat(`${r.effective_rate.toFixed(3)}%`, 'effective yearly rate'),
      r.real != null ? stat(whole(r.real), `in today’s dollars at ${o.inflation}% inflation`) : null);
    done.replaceChildren(msg('ok', `Compound growth worked out: ${r.balance_text}, of which ${r.interest_text} is interest.`));
    const max = Math.max(...r.rows.map((x) => x.balance), 1);
    chart.replaceChildren(...r.rows.map((x) => h('div', { class: 'arow' },
      h('span', { class: 'ay' }, `Year ${x.year}`),
      h('span', { class: 'abar' }, h('i', { class: 'p', style: `width:${Math.max(0, x.contributed) / max * 100}%` }), h('i', { class: 'n', style: `width:${Math.max(0, x.interest) / max * 100}%` })),
      h('span', { class: 'ab' }, whole(x.balance)))));
    tbody.replaceChildren(...r.rows.map((x) => h('tr', {}, h('td', {}, String(x.year)), h('td', { class: 'num' }, money(x.contributed)), h('td', { class: 'num' }, money(x.interest)), h('td', { class: 'num' }, money(x.balance)))));
  };

  // ---------- TFSA room ----------
  const birth = field('birth', '1990', 'Year of birth', 90);
  const tContrib = field('tcontrib', '0', 'Contributed so far', 130);
  const tWithdrawn = field('twithdrawn', '0', 'Withdrawn before this year', 130);
  const roomBig = h('div', { class: 'big', 'aria-live': 'polite' });
  const roomNote = h('div');
  const room = () => {
    const r = SIT.parse(api.tfsa_room(Math.round(num(birth.value)) || 0, YEAR, num(tContrib.value) || 0, num(tWithdrawn.value) || 0));
    if (!r.ok) { roomBig.replaceChildren(msg('bad', r.error)); roomNote.replaceChildren(); return; }
    if (r.note) { roomBig.textContent = r.note; roomNote.replaceChildren(); return; }
    roomBig.textContent = r.over ? `Over-contributed by ${whole(-r.room)} in ${YEAR}` : `${r.room_text.replace('.00', '')} of TFSA room in ${YEAR}`;
    roomNote.replaceChildren(
      msg(r.over ? 'bad' : 'ok', r.over ? 'An excess TFSA amount is taxed at 1% a month until it is withdrawn or new room covers it.' : `${whole(r.limit_total)} of limits since ${r.first_year} (${r.years} year${r.years === 1 ? '' : 's'}), less what you put in, plus what you took out in earlier years.`),
      msg('note', `The ${YEAR} limit is ${whole(r.this_year)}; it rises to $7,500 in 2027. Room counts only from the year you turned 18 and were a resident of Canada. Your exact room is in your CRA account.`));
  };

  // ---------- RRSP refund ----------
  const PROV = [['AB', 'Alberta'], ['BC', 'British Columbia'], ['MB', 'Manitoba'], ['NB', 'New Brunswick'], ['NL', 'Newfoundland and Labrador'], ['NT', 'Northwest Territories'], ['NS', 'Nova Scotia'], ['NU', 'Nunavut'], ['ON', 'Ontario'], ['PE', 'Prince Edward Island'], ['SK', 'Saskatchewan'], ['YT', 'Yukon']];
  const prov = select('province', 'Province or territory', PROV, 'ON');
  const income = field('income', '80,000', 'Employment income', 130);
  const rContrib = field('rcontrib', '5,000', 'RRSP contribution', 130);
  const refundBig = h('div', { class: 'big', 'aria-live': 'polite' });
  const refundNote = h('div');
  const refund = () => {
    const r = SIT.parse(api.rrsp_refund(prov.value, num(income.value) || 0, num(rContrib.value) || 0));
    if (!r.ok) { refundBig.replaceChildren(msg('bad', r.error)); refundNote.replaceChildren(); return; }
    refundBig.textContent = `About ${r.refund_text} less tax for ${YEAR}`;
    refundNote.replaceChildren(
      msg('ok', `RRSP tax saving worked out: ${r.refund_text}, ${r.rate.toFixed(1)}% of what you put in, from CRA’s ${YEAR} rates.`),
      msg(r.over ? 'bad' : 'note', `The ${YEAR} RRSP dollar limit is ${whole(r.limit)}. Your own limit is 18% of last year’s earned income up to that, plus unused room, as shown on your notice of assessment${r.eighteen ? ` (18% of this income would be ${whole(r.eighteen)})` : ''}.`));
  };

  const growthFields = h('div', { class: 'fields calcfields' },
    MODE === 'growth' ? lab('Starting amount ($)', start) : lab('Already saved ($)', start),
    lab(MODE === 'growth' ? 'Add each time ($)' : 'Contribution each time ($)', contrib), lab('How often', per), lab('Timing', timing),
    lab('Yearly rate (%)', rate), lab('Compounding', comp), lab('Years', years), lab('Contributions grow each year by (%)', raise), lab('Inflation (%)', infl));
  [start, per, timing, rate, comp, years, raise, infl].forEach((el) => el.addEventListener('input', grow));
  contrib.addEventListener('input', grow);
  const growthBlock = [
    growthFields, big, stats, done,
    h('h2', { class: 'calch' }, 'Balance each year'),
    h('p', { class: 'sample' }, h('span', { class: 'key p' }), ' money paid in  ', h('span', { class: 'key n' }), ' interest earned. The figure on the right is the balance at the end of the year.'),
    chart,
    h('details', {}, h('summary', {}, 'Year-by-year table'), h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, ['Year', 'Paid in', 'Interest', 'Balance'].map((t) => h('th', {}, t)))), tbody))),
  ];
  if (MODE === 'tfsa') {
    [birth, tContrib, tWithdrawn].forEach((el) => el.addEventListener('input', room));
    app.replaceChildren(
      h('h2', { class: 'calch' }, `Your TFSA contribution room for ${YEAR}`),
      h('div', { class: 'fields calcfields' }, lab('Year of birth', birth), lab('Contributed to all TFSAs so far ($)', tContrib), lab('Withdrawn in earlier years ($)', tWithdrawn)),
      roomBig, roomNote,
      h('h2', { class: 'calch' }, 'How a TFSA could grow'),
      ...growthBlock,
      h('p', { class: 'sample' }, 'Growth inside a TFSA is not taxed, and withdrawals are tax-free. The rate is your guess, not a forecast. Limits from the Canada Revenue Agency.'));
    room();
  } else if (MODE === 'rrsp') {
    [prov, income, rContrib].forEach((el) => el.addEventListener('input', refund));
    app.replaceChildren(
      h('h2', { class: 'calch' }, `Your RRSP tax saving for ${YEAR}`),
      h('div', { class: 'fields calcfields' }, lab('Province or territory', prov), lab('Employment income ($ per year)', income), lab('RRSP contribution ($)', rContrib)),
      refundBig, refundNote,
      h('h2', { class: 'calch' }, 'How an RRSP could grow'),
      ...growthBlock,
      h('p', { class: 'sample' }, 'The saving is the difference in 2026 income tax with and without the deduction, from the same CRA rates as the income tax calculator. Money taken out of an RRSP is taxed as income. Quebec is not included yet.'));
    refund();
  } else {
    app.replaceChildren(...growthBlock, h('p', { class: 'sample' }, 'Interest is compounded at the frequency you choose and converted to match how often you add money. The rate is your assumption, not a forecast; real returns vary and fees reduce them.'));
  }
  grow();
});
