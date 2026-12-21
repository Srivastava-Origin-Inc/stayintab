SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset;
  const input = h('input', { type: 'text', id: 'color', value: P.value || '#c2185b', spellcheck: 'false', autocomplete: 'off', 'aria-label': 'Colour', style: 'flex:1;min-width:200px;font-family:var(--mono);font-size:18px' });
  const picker = h('input', { type: 'color', id: 'picker', value: '#c2185b', 'aria-label': 'Pick a colour' });
  const swatch = h('div', { class: 'swatch' });
  const formats = h('div', { class: 'formats' });
  const shadesRow = h('div', { class: 'shades', 'aria-label': 'Lighter and darker versions' });
  const err = h('div');

  const copyRow = (label, value) => h('div', { class: 'fmt' }, h('span', { class: 'k' }, label), h('code', {}, value),
    h('button', { type: 'button', onclick: (e) => SIT.copy(value, e.target) }, 'Copy'));

  const fg = h('input', { type: 'text', id: 'fg', value: P.fg || '#777777', spellcheck: 'false', 'aria-label': 'Text colour', style: 'width:150px;font-family:var(--mono)' });
  const bg = h('input', { type: 'text', id: 'bg', value: P.bg || '#ffffff', spellcheck: 'false', 'aria-label': 'Background colour', style: 'width:150px;font-family:var(--mono)' });
  const fgPick = h('input', { type: 'color', 'aria-label': 'Pick text colour', value: '#777777' });
  const bgPick = h('input', { type: 'color', 'aria-label': 'Pick background colour', value: '#ffffff' });
  const sample = h('div', { class: 'contrastsample' }, h('strong', {}, 'Large heading text'), h('span', {}, 'Normal body text at 16 pixels, the size most of a page is read at.'));
  const ratioOut = h('div', { class: 'big' });
  const checks = h('div', { class: 'chips' });
  const fix = h('div');

  const update = () => {
    const r = SIT.parse(api.convert(input.value));
    if (!r.ok) { err.replaceChildren(msg('bad', r.error)); return; }
    err.replaceChildren();
    swatch.style.cssText = `background:${r.hex};color:${r.text_on_it}`;
    swatch.replaceChildren(h('b', {}, r.hex), h('span', {}, r.name_exact ? `CSS name: ${r.name}` : `Closest CSS name: ${r.name}`));
    if (/^#[0-9a-f]{6}$/.test(r.hex)) picker.value = r.hex;
    formats.replaceChildren(
      copyRow('HEX', r.hex), copyRow('RGB', r.rgb), copyRow('RGB (legacy)', r.rgb_legacy), copyRow('HSL', r.hsl),
      copyRow('HWB', r.hwb), copyRow('OKLCH', r.oklch), copyRow('OKLab', r.oklab), copyRow('CMYK (approx.)', r.cmyk),
      h('div', { class: 'fmt' }, h('span', { class: 'k' }, 'Contrast'), h('span', {}, `${r.on_white}:1 on white · ${r.on_black}:1 on black`)));
    const s = SIT.parse(api.shades(input.value));
    if (s.ok) shadesRow.replaceChildren(...s.shades.map((x) => h('button', { type: 'button', class: 'shade', title: x.hex, 'aria-label': `Use ${x.hex}`, style: `background:${x.hex}`, onclick: () => { input.value = x.hex; update(); } }, h('span', {}, x.hex))));
  };

  const updateContrast = () => {
    const r = SIT.parse(api.contrast(fg.value, bg.value));
    if (!r.ok) { fix.replaceChildren(msg('bad', r.error)); checks.replaceChildren(); ratioOut.textContent = ''; return; }
    sample.style.cssText = `color:${r.fg};background:${r.bg}`;
    if (/^#[0-9a-f]{6}$/.test(r.fg)) fgPick.value = r.fg;
    if (/^#[0-9a-f]{6}$/.test(r.bg)) bgPick.value = r.bg;
    ratioOut.textContent = `${r.ratio.toFixed(2)} : 1`;
    checks.replaceChildren(...r.checks.map((c) => h('span', { class: 'chip ' + (c.pass ? 'pass' : 'fail') }, `${c.pass ? '✓' : '✗'} ${c.name} (${c.need}:1)`)));
    const sugg = [];
    if (r.suggest_aa) sugg.push(h('button', { type: 'button', onclick: () => { fg.value = r.suggest_aa; updateContrast(); } }, `Use ${r.suggest_aa} (passes AA)`));
    if (r.suggest_aaa) sugg.push(h('button', { type: 'button', onclick: () => { fg.value = r.suggest_aaa; updateContrast(); } }, `Use ${r.suggest_aaa} (passes AAA)`));
    fix.replaceChildren(...(sugg.length ? [h('p', { class: 'sample' }, 'Nearest text colours that pass, same hue and saturation:'), h('div', { class: 'bar' }, sugg)] : []));
  };

  input.addEventListener('input', update);
  picker.addEventListener('input', () => { input.value = picker.value; update(); });
  [fg, bg].forEach((el) => el.addEventListener('input', updateContrast));
  fgPick.addEventListener('input', () => { fg.value = fgPick.value; updateContrast(); });
  bgPick.addEventListener('input', () => { bg.value = bgPick.value; updateContrast(); });

  const converter = h('section', {},
    h('div', { class: 'bar' }, input, picker),
    err,
    h('div', { class: 'two' }, swatch, formats),
    h('h4', {}, 'Lighter and darker (OKLCH)'), shadesRow);
  const contrastSec = h('section', {},
    h('h4', {}, 'Contrast checker (WCAG 2.2)'),
    h('div', { class: 'bar' }, h('label', { class: 'opt', for: 'fg' }, 'Text'), fg, fgPick, h('label', { class: 'opt', for: 'bg' }, 'Background'), bg, bgPick,
      h('button', { type: 'button', onclick: () => { const t = fg.value; fg.value = bg.value; bg.value = t; updateContrast(); } }, 'Swap'),
      h('button', { type: 'button', onclick: () => { fg.value = input.value; updateContrast(); } }, 'Use colour above as text')),
    h('div', { class: 'two' }, sample, h('div', {}, ratioOut, checks)),
    fix);
  if (P.focus === 'contrast') app.append(contrastSec, converter); else app.append(converter, contrastSec);
  app.append(h('p', { class: 'sample' }, 'Accepts #hex (3, 4, 6 or 8 digits), rgb(), hsl(), hwb(), oklab(), oklch() and the 148 CSS colour names. CMYK is a simple screen conversion; printers use their own profiles.'));
  update(); updateContrast();
});
