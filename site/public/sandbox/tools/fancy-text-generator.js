SIT.mount((app) => {
  const { h, msg } = SIT;
  // Styles built from Unicode's mathematical alphanumeric symbols and other letter-like characters.
  // Each maps A–Z, a–z (and 0–9 where Unicode has them) to code points; holes in the blocks are
  // filled by the older letter-like characters Unicode put them at (such as ℎ for italic h).
  const run = (A, a, d) => ({ A, a, d });
  const MATH = {
    'Bold': run(0x1d400, 0x1d41a, 0x1d7ce),
    'Italic': run(0x1d434, 0x1d44e, null),
    'Bold italic': run(0x1d468, 0x1d482, null),
    'Script': run(0x1d49c, 0x1d4b6, null),
    'Bold script': run(0x1d4d0, 0x1d4ea, null),
    'Fraktur': run(0x1d504, 0x1d51e, null),
    'Bold fraktur': run(0x1d56c, 0x1d586, null),
    'Double-struck': run(0x1d538, 0x1d552, 0x1d7d8),
    'Sans-serif': run(0x1d5a0, 0x1d5ba, 0x1d7e2),
    'Sans-serif bold': run(0x1d5d4, 0x1d5ee, 0x1d7ec),
    'Sans-serif italic': run(0x1d608, 0x1d622, null),
    'Sans-serif bold italic': run(0x1d63c, 0x1d656, null),
    'Monospace': run(0x1d670, 0x1d68a, 0x1d7f6),
  };
  const HOLES = {
    'Italic': { h: 'ℎ' },
    'Script': { B: 'ℬ', E: 'ℰ', F: 'ℱ', H: 'ℋ', I: 'ℐ', L: 'ℒ', M: 'ℳ', R: 'ℛ', e: 'ℯ', g: 'ℊ', o: 'ℴ' },
    'Fraktur': { C: 'ℭ', H: 'ℌ', I: 'ℑ', R: 'ℜ', Z: 'ℨ' },
    'Double-struck': { C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ' },
  };
  const mathStyle = (name) => (ch) => {
    const s = MATH[name], hole = (HOLES[name] || {})[ch];
    if (hole) return hole;
    const c = ch.codePointAt(0);
    if (c >= 65 && c <= 90) return String.fromCodePoint(s.A + c - 65);
    if (c >= 97 && c <= 122) return String.fromCodePoint(s.a + c - 97);
    if (c >= 48 && c <= 57 && s.d) return String.fromCodePoint(s.d + c - 48);
    return ch;
  };
  const range = (A, a, d) => (ch) => {
    const c = ch.codePointAt(0);
    if (A && c >= 65 && c <= 90) return String.fromCodePoint(A + c - 65);
    if (a && c >= 97 && c <= 122) return String.fromCodePoint(a + c - 97);
    if (d && c >= 49 && c <= 57) return String.fromCodePoint(d + c - 49);
    return ch;
  };
  const table = (from, to) => { const m = new Map([...from].map((c, i) => [c, [...to][i]])); return (ch) => m.get(ch) || ch; };
  const SMALL = table('abcdefghijklmnopqrstuvwxyz', 'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ');
  const FLIP = table('abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,!?\'"()[]{}<>_&',
    'ɐqɔpǝɟƃɥᴉɾʞlɯuodbɹsʇnʌʍxʎz∀ꓭƆꓷƎℲ⅁HIſꓘ⅂WNOԀΌꓤS⊥∩ΛMX⅄Z0ƖᄅƐㄣϛ9ㄥ86˙\'¡¿,„)(][}{><‾⅋');
  const combine = (mark) => (s) => [...s].map((c) => (c === ' ' || c === '\n' ? c : c + mark)).join('');
  const per = (f) => (s) => [...s].map(f).join('');

  const STYLES = [
    ...Object.keys(MATH).map((n) => [n, per(mathStyle(n))]),
    ['Circled', per((ch) => (ch === '0' ? '⓪' : range(0x24b6, 0x24d0, 0x2460)(ch)))],
    ['Squared', per((ch) => range(0x1f130, 0x1f130, null)(ch.toUpperCase()))],
    ['Negative squared', per((ch) => range(0x1f170, 0x1f170, null)(ch.toUpperCase()))],
    ['Fullwidth', per((ch) => { const c = ch.codePointAt(0); return c >= 33 && c <= 126 ? String.fromCodePoint(c + 0xfee0) : ch === ' ' ? '\u3000' : ch; })],
    ['Small caps', per((ch) => SMALL(ch.toLowerCase()))],
    ['Upside down', (s) => [...s].reverse().map(FLIP).join('')],
    ['Strikethrough', combine('\u0336')],
    ['Underline', combine('\u0332')],
  ];

  const input = h('textarea', { id: 'in', 'aria-label': 'Your text', rows: '2', style: 'width:100%;font-size:18px;min-height:0;height:auto', maxlength: '500' }, 'Fancy text for your bio');
  const list = h('div', { id: 'styles' });
  const render = () => {
    const text = input.value;
    list.replaceChildren(...STYLES.map(([name, f]) => {
      const out = f(text);
      // The whole row copies its style: an easy target on a phone. On narrow screens the style's
      // name sits above the text instead of in a column beside it (shell.css .fancyrow).
      const tag = h('span', { class: 'fancycopy', 'aria-hidden': 'true' }, 'Copy');
      return h('button', { type: 'button', class: 'fancyrow', 'aria-label': `Copy ${name}: ${out}`, onclick: async () => {
        try { await navigator.clipboard.writeText(out); tag.textContent = 'Copied'; } catch { tag.textContent = 'Select and copy'; }
        setTimeout(() => { tag.textContent = 'Copy'; }, 1200);
      } },
        h('span', { class: 'fancyname' }, name),
        h('span', { class: 'fancyout', 'data-style': name }, out),
        tag);
    }));
  };
  input.addEventListener('input', () => { SIT.ownData(); render(); });
  app.append(
    input,
    h('p', { class: 'sample' }, SIT.sampleHint('Type your own text; every style updates as you type. Copy one and paste it anywhere.')),
    list,
    msg('note', 'These are special Unicode characters, not a font, which is why they paste into bios, posts and names. Screen readers read many of them letter by letter or skip them, and search does not find them, so keep them for decoration, not for important words.'));
  render();
});
