SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const KINDS = [['ean13', 'EAN-13', '400638133393', 'Products sold in shops (Europe, most of the world). 12 digits; the check digit is added.'],
    ['upca', 'UPC-A', '03600029145', 'Products sold in shops in the US and Canada. 11 digits; the check digit is added.'],
    ['ean8', 'EAN-8', '9638507', 'Small packages. 7 digits; the check digit is added.'],
    ['code128', 'Code 128', 'SIT-2026-0042', 'Shipping labels, asset tags, inventory: letters, digits and symbols.'],
    ['code39', 'Code 39', 'ASSET-0042', 'Older industrial and ID-badge systems: A–Z, 0–9 and - . $ / + % space.']];
  let kind = 'ean13';
  const tabs = KINDS.map(([k, l]) => h('button', { type: 'button', 'data-k': k, onclick: () => {
    kind = k;
    // Keep what you typed; only a sample (or an empty box) becomes the new type's sample.
    if (!data.value.trim() || KINDS.some((x) => x[2] === data.value)) data.value = KINDS.find((x) => x[0] === k)[2];
    sync(); draw();
  } }, l));
  const data = h('input', { type: 'text', id: 'data', value: KINDS[0][2], spellcheck: 'false', autocomplete: 'off', 'aria-label': 'Barcode content', style: 'flex:1;min-width:220px;font-family:var(--mono);font-size:18px' });
  const about = h('p', { class: 'sample' });
  const height = h('select', { id: 'height', 'aria-label': 'Bar height' }, [[40, 'Short bars'], [70, 'Standard bars'], [110, 'Tall bars']].map(([v, l]) => h('option', { value: String(v), selected: v === 70 }, l)));
  const scale = h('select', { id: 'scale', 'aria-label': 'PNG size' }, [[2, 'PNG small'], [4, 'PNG medium'], [8, 'PNG large (print)']].map(([v, l]) => h('option', { value: String(v), selected: v === 4 }, l)));
  const withText = h('input', { type: 'checkbox', id: 'text', checked: true });
  const img = h('img', { class: 'barcode', alt: 'Barcode preview' });
  const box = h('div', { class: 'barcodebox' }, img);
  const status = h('div');
  let last = null;
  const dlSvg = h('button', { type: 'button', onclick: () => last && SIT.save(last.svg, fileBase() + '.svg', 'image/svg+xml') }, 'Download SVG');
  const dlPng = h('button', { type: 'button', class: 'primary', onclick: async () => last && SIT.save(await png(), fileBase() + '.png', 'image/png') }, 'Download PNG');
  const fileBase = () => `barcode-${kind}-${SIT.fileName(last.text.replace(/\*/g, ''), 'code')}`;

  const sync = () => { tabs.forEach((t) => SIT.pressed(t, t.dataset.k === kind)); about.textContent = KINDS.find((x) => x[0] === kind)[3]; };

  // Geometry in modules: bars, quiet zones, guard bars that run longer, digits underneath.
  const layout = (r) => {
    const m = r.modules, H = +height.value, textH = withText.checked ? 14 : 0;
    const [ql, qr] = r.quiet, W = ql + m.length + qr;
    const guard = (i) => r.guards.some(([a, b]) => i >= a && i < b);
    const rects = [];
    for (let i = 0; i < m.length; ) {
      if (m[i] !== '1') { i++; continue; }
      let j = i; while (j < m.length && m[j] === '1' && guard(j) === guard(i)) j++;
      rects.push([ql + i, j - i, guard(i) && withText.checked ? H + 6 : H]); i = j;
    }
    const texts = [];
    if (withText.checked) {
      const t = r.text, y = H + 12;
      if (r.layout === 'ean13') { texts.push([ql - 7, y, t[0], 'start']); texts.push([ql + 3 + 21, y, t.slice(1, 7), 'middle']); texts.push([ql + 50 + 21, y, t.slice(7), 'middle']); }
      else if (r.layout === 'upca') { texts.push([ql - 7, y, t[0], 'start']); texts.push([ql + 10 + 17.5, y, t.slice(1, 6), 'middle']); texts.push([ql + 50 + 17.5, y, t.slice(6, 11), 'middle']); texts.push([ql + 95 + 2, y, t[11], 'start']); }
      else if (r.layout === 'ean8') { texts.push([ql + 3 + 14, y, t.slice(0, 4), 'middle']); texts.push([ql + 36 + 14, y, t.slice(4), 'middle']); }
      else texts.push([W / 2, y, t, 'middle']);
    }
    return { W, Hh: H + textH + 4, rects, texts };
  };

  const svgOf = (r) => {
    const L = layout(r);
    const esc = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${L.W} ${L.Hh}" width="${L.W * 3}" height="${L.Hh * 3}" shape-rendering="crispEdges">`
      + `<rect width="${L.W}" height="${L.Hh}" fill="#ffffff"/><path fill="#000000" d="${L.rects.map(([x, w, hh]) => `M${x},2h${w}v${hh}h-${w}z`).join('')}"/>`
      + L.texts.map(([x, y, s, a]) => `<text x="${x}" y="${y + 2}" font-family="Helvetica, Arial, sans-serif" font-size="10" text-anchor="${a}" fill="#000000">${esc(s)}</text>`).join('')
      + '</svg>';
  };

  const png = () => new Promise((resolve) => {
    const L = layout(last), k = +scale.value;
    const c = h('canvas', { width: String(L.W * k), height: String(L.Hh * k) });
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000';
    for (const [x, w, hh] of L.rects) g.fillRect(x * k, 2 * k, w * k, hh * k);
    g.font = `${10 * k}px Helvetica, Arial, sans-serif`; g.textBaseline = 'alphabetic';
    for (const [x, y, s, a] of L.texts) { g.textAlign = a === 'middle' ? 'center' : a === 'start' ? 'left' : 'right'; g.fillText(s, x * k, (y + 2) * k); }
    SIT.canvasBytes(c, 'image/png').then(resolve);
  });

  const draw = () => {
    const r = SIT.parse(api.encode(kind, data.value));
    box.hidden = !r.ok;
    if (!r.ok) { last = null; img.removeAttribute('src'); dlSvg.disabled = dlPng.disabled = true; status.replaceChildren(msg('bad', r.error)); return; }
    last = { ...r, svg: '' }; last.svg = svgOf(r);
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(last.svg);
    dlSvg.disabled = dlPng.disabled = false;
    status.replaceChildren(msg('ok', `${KINDS.find((x) => x[0] === kind)[1]}: ${r.text}.${r.note ? ' ' + r.note : ''}`));
  };

  data.addEventListener('input', draw);
  [height, withText].forEach((el) => el.addEventListener('change', draw));
  app.append(
    h('div', { class: 'bar' }, tabs),
    about,
    h('div', { class: 'bar' }, data),
    h('div', { class: 'bar' }, height, h('label', { class: 'opt' }, withText, 'Show the numbers')),
    status,
    box,
    h('div', { class: 'bar', style: 'margin-top:10px' }, dlPng, scale, dlSvg),
    h('p', { class: 'sample' }, 'For products sold in shops, the number itself must come from GS1, the organisation that issues barcode numbers; a made-up EAN or UPC may clash with a real product. The sample numbers are public examples. Test your printed barcode with a phone scanner app before printing many.'));
  sync(); draw();
});
