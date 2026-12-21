SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset;
  let mode = P.mode === 'text' ? 'text' : 'numbers';

  const copyRow = (label, value) => h('div', { class: 'fmt' }, h('span', { class: 'k' }, label), h('code', {}, value),
    h('button', { type: 'button', onclick: (e) => SIT.copy(value, e.target) }, 'Copy'));

  // ---------- Numbers ----------
  const FROM = [[0, 'Detect (0x, 0b, 0o or decimal)'], [2, 'Binary (base 2)'], [8, 'Octal (base 8)'], [10, 'Decimal (base 10)'], [16, 'Hexadecimal (base 16)'], [-1, 'Other base…']];
  const fromSel = h('select', { id: 'from', 'aria-label': 'The number is written in' },
    FROM.map(([v, l]) => h('option', { value: String(v), selected: v === (P.from ?? 0) }, l)));
  const fromOther = h('input', { type: 'number', id: 'fromother', min: '2', max: '36', value: '3', 'aria-label': 'Base of the number, 2 to 36', style: 'width:80px' });
  const fromOtherRow = h('span', { class: 'bar', style: 'margin:0' }, h('span', { class: 'opt' }, 'base'), fromOther);
  const num = h('input', { type: 'text', id: 'num', value: P.value ?? '255', spellcheck: 'false', autocomplete: 'off', inputmode: 'text', 'aria-label': 'Number to convert', style: 'flex:1;min-width:220px;font-family:var(--mono);font-size:18px' });
  const extraBase = h('input', { type: 'number', id: 'extra', min: '2', max: '36', value: '36', 'aria-label': 'Also show in base', style: 'width:70px' });
  const numOut = h('div', { 'aria-live': 'polite' });
  // The result rows are made once and their values updated, not rebuilt: rebuilding moved the
  // Base box out of the page and back, which dropped its focus after every keystroke.
  const valueRow = (label) => {
    const code = h('code', {});
    const row = h('div', { class: 'fmt' }, h('span', { class: 'k' }, label), code, h('button', { type: 'button', onclick: (e) => SIT.copy(code.textContent, e.target) }, 'Copy'));
    return { row, code };
  };
  const rowsOut = { bin: valueRow('Binary'), oct: valueRow('Octal'), dec: valueRow('Decimal'), hex: valueRow('Hexadecimal') };
  const extraCode = h('code', {});
  const extraRow = h('div', { class: 'fmt' }, h('span', { class: 'k' }, h('label', { for: 'extra' }, 'Base '), null), extraCode,
    h('button', { type: 'button', onclick: (e) => SIT.copy(extraCode.textContent, e.target) }, 'Copy'));
  const formatsBox = h('div', { class: 'formats' }, rowsOut.bin.row, rowsOut.oct.row, rowsOut.dec.row, rowsOut.hex.row, extraRow);
  const numMore = h('div');
  let fixedOpen = null; // the person's choice for the fixed-size table; until then, open for negatives
  const fromBase = () => {
    const v = +fromSel.value;
    return v === -1 ? Math.min(36, Math.max(2, Math.round(+fromOther.value || 0))) : v;
  };
  const runNumbers = () => {
    fromOtherRow.hidden = fromSel.value !== '-1';
    const fail = (m) => { formatsBox.hidden = true; numMore.replaceChildren(); numOut.replaceChildren(m); };
    if (!num.value.trim()) { fail(msg('note', 'Type a whole number, such as 255, 0xFF or 0b1010.')); return; }
    const r = SIT.parse(api.bases(num.value, fromBase(), Math.round(+extraBase.value) || 36));
    if (!r.ok) { fail(msg('bad', r.error)); return; }
    numOut.replaceChildren();
    formatsBox.hidden = false;
    rowsOut.bin.code.textContent = r.bin;
    rowsOut.oct.code.textContent = r.oct;
    rowsOut.dec.code.textContent = r.dec;
    rowsOut.hex.code.textContent = r.hex;
    extraCode.textContent = r.extra;
    const grouped = r.bin.length > 8 ? h('p', { class: 'sample' }, 'Grouped: ', h('code', {}, r.bin_grouped), r.hex.length > 4 ? h('span', {}, ' · ', h('code', {}, r.hex_grouped)) : null) : null;
    const facts = h('p', { class: 'sample' }, `Read as ${r.from_name}. ${r.digits} decimal digit${r.digits === 1 ? '' : 's'} · ${r.bits} bit${r.bits === 1 ? '' : 's'} · ${r.bytes} byte${r.bytes === 1 ? '' : 's'}.`);
    let fixed = null;
    if (r.widths.length) {
      // A details element fires toggle when it is created open, so record only the person's clicks.
      fixed = h('details', { open: (fixedOpen ?? r.negative) ? true : undefined },
        h('summary', { onclick: (e) => { fixedOpen = !e.currentTarget.parentElement.open; } }, r.negative ? 'As stored by a program (two’s complement)' : 'As fixed-size integers (8, 16, 32, 64-bit)'),
        h('div', { class: 'scroll' }, h('table', {},
          h('thead', {}, h('tr', {}, h('th', {}, 'Size'), h('th', {}, 'Hex'), h('th', {}, 'Binary'), h('th', {}, 'Unsigned'), h('th', {}, 'Signed'))),
          h('tbody', {}, r.widths.map((w) => h('tr', {}, h('td', {}, `${w.bits}-bit`), h('td', { class: 'mono' }, w.hex), h('td', { class: 'mono' }, w.bin), h('td', {}, w.unsigned), h('td', {}, w.signed)))))),
        h('p', { class: 'sample' }, 'Each size that can hold the number. Signed values use two’s complement, as almost all computers do.'));
    }
    numMore.replaceChildren(grouped, facts, fixed);
  };
  num.addEventListener('input', runNumbers);
  fromSel.addEventListener('change', runNumbers);
  fromOther.addEventListener('input', runNumbers);
  extraBase.addEventListener('input', runNumbers);
  extraRow.firstChild.append(extraBase);
  const numbers = h('section', {},
    h('div', { class: 'bar' }, h('label', { class: 'opt', for: 'from' }, 'Written in'), fromSel, fromOtherRow),
    h('div', { class: 'bar' }, num),
    numOut, formatsBox, numMore,
    h('p', { class: 'sample' }, 'Whole numbers of any length, negative too. Spaces, commas and underscores between digits are ignored. Letters can be upper or lower case.'));

  // ---------- Text ----------
  let dir = P.dir === 'decode' ? 'decode' : 'encode';
  const text = h('textarea', { id: 'text', rows: '4', spellcheck: 'false', 'aria-label': 'Text', style: 'width:100%;min-height:110px;font-family:inherit;font-size:16px' });
  text.value = P.text ?? 'Hello 👋';
  const codes = h('textarea', { id: 'codes', rows: '4', spellcheck: 'false', 'aria-label': 'Byte codes', style: 'width:100%;min-height:110px' });
  codes.value = P.codes ?? '01001000 01101001 00100001';
  const codeBase = h('select', { id: 'codebase', 'aria-label': 'The codes are written in' },
    [[2, 'Binary'], [16, 'Hex'], [10, 'Decimal'], [8, 'Octal']].map(([v, l]) => h('option', { value: String(v), selected: v === (P.codeBase || 2) }, l)));
  const textOut = h('div', { 'aria-live': 'polite' });
  const dirTabs = [['encode', 'Text to binary or hex'], ['decode', 'Binary or hex to text']].map(([d, l]) =>
    h('button', { type: 'button', 'data-dir': d, onclick: () => { dir = d; syncText(); runText(); } }, l));
  const encodeBox = h('div', {}, text);
  const decodeBox = h('div', {}, h('div', { class: 'bar' }, h('label', { class: 'opt', for: 'codebase' }, 'Codes are in'), codeBase), codes);
  const syncText = () => {
    for (const t of dirTabs) { const on = t.dataset.dir === dir; t.classList.toggle('primary', on); t.setAttribute('aria-pressed', String(on)); }
    encodeBox.hidden = dir !== 'encode';
    decodeBox.hidden = dir !== 'decode';
  };
  const runText = () => {
    if (dir === 'encode') {
      const r = SIT.parse(api.text_to_codes(text.value));
      if (!r.ok) { textOut.replaceChildren(msg('bad', r.error)); return; }
      if (!r.bytes) { textOut.replaceChildren(msg('note', 'Type some text.')); return; }
      textOut.replaceChildren(h('div', { class: 'formats' }, copyRow('Binary', r.bin), copyRow('Hex', r.hex), copyRow('Decimal', r.dec), copyRow('Octal', r.oct)),
        h('p', { class: 'sample' }, `${r.chars} character${r.chars === 1 ? '' : 's'} → ${r.bytes} byte${r.bytes === 1 ? '' : 's'} in UTF-8. Letters outside English, and emoji, take 2 to 4 bytes each.`));
    } else {
      if (!codes.value.trim()) { textOut.replaceChildren(msg('note', 'Paste the codes, separated by spaces, such as 01001000 01101001.')); return; }
      const r = SIT.parse(api.codes_to_text(codes.value, +codeBase.value));
      if (!r.ok) { textOut.replaceChildren(msg('bad', r.error)); return; }
      const out = h('div', { class: 'decoded' }, r.text);
      textOut.replaceChildren(
        h('div', { class: 'bar', style: 'margin-top:10px' }, h('b', {}, 'Text'), h('button', { type: 'button', onclick: (e) => SIT.copy(r.text, e.target) }, 'Copy')),
        out,
        r.valid_utf8 ? h('p', { class: 'sample' }, `${r.bytes} byte${r.bytes === 1 ? '' : 's'}, read as UTF-8.`)
          : msg('warn', 'Some bytes are not valid UTF-8 text, so they show as �. The codes may be for another encoding, or not text at all.'));
    }
  };
  text.addEventListener('input', runText);
  codes.addEventListener('input', runText);
  codeBase.addEventListener('change', runText);
  const textSec = h('section', {}, h('div', { class: 'bar' }, dirTabs), encodeBox, decodeBox, textOut);

  // ---------- Mode ----------
  const modeTabs = [['numbers', 'Numbers'], ['text', 'Text']].map(([m, l]) =>
    h('button', { type: 'button', 'data-mode': m, onclick: () => { mode = m; syncMode(); } }, l));
  const syncMode = () => {
    for (const t of modeTabs) { const on = t.dataset.mode === mode; t.classList.toggle('primary', on); t.setAttribute('aria-pressed', String(on)); }
    numbers.hidden = mode !== 'numbers';
    textSec.hidden = mode !== 'text';
  };
  app.replaceChildren(h('div', { class: 'bar' }, modeTabs), numbers, textSec);
  syncMode(); syncText(); runNumbers(); runText();
});
