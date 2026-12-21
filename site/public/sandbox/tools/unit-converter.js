SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset;
  const CATS = SIT.parse(api.unit_list());
  const DEFAULTS = { length: ['km', 'mi', '5'], mass: ['kg', 'lb', '70'], temperature: ['c', 'f', '21'], volume: ['cup', 'ml', '1'], area: ['m2', 'ft2', '100'],
    speed: ['kmh', 'mph', '100'], data: ['gb', 'gib', '500'], time: ['h', 'min', '1.5'], pressure: ['psi', 'kpa', '35'], energy: ['kcal', 'kj', '2000'] };
  let cat = P.cat || 'length';
  const tabs = CATS.map((c) => h('button', { type: 'button', 'data-c': c.id, onclick: () => setCat(c.id) }, c.name));
  const value = h('input', { type: 'text', inputmode: 'decimal', id: 'value', 'aria-label': 'Value to convert', autocomplete: 'off', style: 'width:150px;font-size:18px' });
  const from = h('select', { id: 'from', 'aria-label': 'From unit' });
  const to = h('select', { id: 'to', 'aria-label': 'To unit' });
  const swap = h('button', { type: 'button', 'aria-label': 'Swap units', title: 'Swap units', onclick: () => { [from.value, to.value] = [to.value, from.value]; run(); } }, '⇄');
  const big = h('div', { class: 'big', 'aria-live': 'polite' });
  const factor = h('div', { class: 'sample' });
  const copy = h('button', { type: 'button' }, 'Copy result');
  const table = h('tbody');
  const fill = (sel, units, v) => { sel.replaceChildren(...units.map((u) => h('option', { value: u.id }, u.name))); sel.value = v; };
  const setCat = (c, keep) => {
    cat = c;
    const def = DEFAULTS[c];
    const units = CATS.find((x) => x.id === c).units;
    fill(from, units, keep && P.from ? P.from : def[0]);
    fill(to, units, keep && P.to ? P.to : def[1]);
    value.value = keep && P.value != null ? String(P.value) : def[2];
    tabs.forEach((t) => t.classList.toggle('primary', t.dataset.c === c));
    run();
  };
  const run = () => {
    const v = Number(value.value.replace(/[,\s]/g, ''));
    if (value.value.trim() === '' || !Number.isFinite(v)) { big.replaceChildren(msg('bad', 'Type a number to convert.')); table.replaceChildren(); factor.textContent = ''; return; }
    const r = SIT.parse(api.units(cat, from.value, to.value, v));
    if (!r.ok) { big.replaceChildren(msg('bad', r.error)); table.replaceChildren(); factor.textContent = ''; return; }
    big.textContent = r.text;
    factor.textContent = r.factor || (cat === 'temperature' ? 'Temperatures convert with an offset, not a single factor: °F = °C × 9/5 + 32.' : '');
    copy.onclick = (e) => SIT.copy(r.result_text, e.target);
    table.replaceChildren(...r.table.map((u) => h('tr', { class: u.id === to.value ? 'cur' : '' },
      h('td', {}, h('button', { type: 'button', class: 'linkish', onclick: () => { to.value = u.id; run(); } }, u.name)), h('td', { class: 'num mono' }, u.text))));
  };
  [value, from, to].forEach((el) => el.addEventListener('input', run));
  app.replaceChildren(
    h('div', { class: 'chips' }, tabs),
    h('div', { class: 'bar' }, value, from, swap, to),
    h('div', { class: 'bar' }, big, copy), factor,
    h('h2', { class: 'calch' }, 'In every unit'),
    h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Unit'), h('th', {}, 'Value'))), table)));
  setCat(cat, true);
});
