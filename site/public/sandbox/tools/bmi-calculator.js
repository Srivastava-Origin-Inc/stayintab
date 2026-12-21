SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const num = (s) => Number(String(s).replace(/[,\s]/g, ''));
  const field = (id, v, label, w) => h('input', { type: 'text', inputmode: 'decimal', id, value: v, autocomplete: 'off', 'aria-label': label, style: `width:${w || 90}px;font-size:18px` });
  let units = 'metric';
  const unitBtns = [['metric', 'Metric (cm, kg)'], ['imperial', 'Imperial (ft, in, lb)']].map(([k, l]) => h('button', { type: 'button', 'data-u': k, 'aria-pressed': 'false', onclick: () => { swap(k); } }, l));
  const cm = field('cm', '175', 'Height in centimetres');
  const kg = field('kg', '70', 'Weight in kilograms');
  const ft = field('ft', '5', 'Height, feet', 60);
  const inch = field('in', '9', 'Height, inches', 60);
  const lb = field('lb', '154', 'Weight in pounds');
  const metric = h('div', { class: 'fields calcfields' }, h('label', {}, 'Height (cm)', cm), h('label', {}, 'Weight (kg)', kg));
  const imperial = h('div', { class: 'fields calcfields' }, h('label', {}, 'Height', h('span', { class: 'bar', style: 'margin:0' }, ft, h('span', {}, 'ft'), inch, h('span', {}, 'in'))), h('label', {}, 'Weight (lb)', lb));
  const big = h('div', { class: 'big', 'aria-live': 'polite' });
  const scale = h('div', { class: 'bmiscale', 'aria-hidden': 'true' });
  const marker = h('b', { class: 'bmimark' });
  const out = h('div');
  // The scale runs from BMI 15 to 45.
  const LO = 15, HI = 45;
  const BANDS = [[LO, 18.5, 'Under'], [18.5, 25, 'Normal'], [25, 30, 'Over'], [30, 35, 'I'], [35, 40, 'II'], [40, HI, 'III']];
  scale.append(...BANDS.map(([a, b, l], i) => { const s = h('i', { class: `bb${i}` }, l); s.style.width = `${(b - a) / (HI - LO) * 100}%`; return s; }), marker);

  const swap = (k) => {
    // Carry the numbers across so switching units keeps the same person.
    if (k !== units) {
      if (k === 'imperial') { const tin = num(cm.value) / 2.54; ft.value = String(Math.floor(tin / 12)); inch.value = String(Math.round(tin % 12)); lb.value = String(Math.round(num(kg.value) / 0.45359237)); }
      else { cm.value = String(Math.round((num(ft.value) * 12 + num(inch.value)) * 2.54)); kg.value = String(Math.round(num(lb.value) * 0.45359237 * 10) / 10); }
    }
    units = k; run();
  };
  const run = () => {
    unitBtns.forEach((b) => { const on = b.dataset.u === units; b.classList.toggle('primary', on); b.setAttribute('aria-pressed', String(on)); });
    metric.hidden = units !== 'metric'; imperial.hidden = units !== 'imperial';
    const m = units === 'metric' ? num(cm.value) / 100 : (num(ft.value) * 12 + (num(inch.value) || 0)) * 0.0254;
    const w = units === 'metric' ? num(kg.value) : num(lb.value) * 0.45359237;
    const r = SIT.parse(api.bmi(w, m));
    if (!r.ok) { big.replaceChildren(msg('bad', r.error)); out.replaceChildren(); marker.hidden = true; return; }
    marker.hidden = false;
    marker.style.left = `${Math.min(100, Math.max(0, (r.bmi - LO) / (HI - LO) * 100))}%`;
    big.textContent = `BMI ${r.bmi.toFixed(1)}: ${r.class}`;
    const range = units === 'metric' ? `${r.normal_kg[0].toFixed(1)} to ${r.normal_kg[1].toFixed(1)} kg` : `${Math.round(r.normal_lb[0])} to ${Math.round(r.normal_lb[1])} lb`;
    out.replaceChildren(
      h('dl', { class: 'kv' }, h('dt', {}, 'Health risk (Health Canada)'), h('dd', {}, r.risk), h('dt', {}, 'Normal-weight range for this height'), h('dd', {}, range)),
      msg('note', 'BMI is a screening measure for adults 18 and over. It can mislead for very muscular or very lean builds, adults over 65, pregnancy, and some ethnic groups; waist size adds information. Talk to a health professional about your own health.'));
  };
  [cm, kg, ft, inch, lb].forEach((el) => el.addEventListener('input', run));
  const tbody = h('tbody', {}, ...[['Under 18.5', 'Underweight', 'Increased'], ['18.5 to 24.9', 'Normal weight', 'Least'], ['25.0 to 29.9', 'Overweight', 'Increased'], ['30.0 to 34.9', 'Obese class I', 'High'], ['35.0 to 39.9', 'Obese class II', 'Very high'], ['40.0 and over', 'Obese class III', 'Extremely high']].map((r) => h('tr', {}, ...r.map((c) => h('td', {}, c)))));
  app.replaceChildren(h('div', { class: 'bar' }, ...unitBtns), metric, imperial, big, scale, out,
    h('h2', { class: 'calch' }, 'BMI categories for adults'),
    h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, ['BMI (kg/m²)', 'Category', 'Risk of health problems'].map((t) => h('th', {}, t)))), tbody)),
    h('p', { class: 'sample' }, 'Categories from Health Canada’s Canadian Guidelines for Body Weight Classification in Adults. BMI is weight in kilograms divided by height in metres squared.'));
  run();
});
