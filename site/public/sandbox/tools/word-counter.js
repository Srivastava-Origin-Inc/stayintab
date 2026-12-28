SIT.mount((app, api) => {
  const { h, msg } = SIT;
  // Short on purpose: it fits an X post but not a title or meta description, so the length
  // limits below show both states. A contraction and a decimal show the counting rules.
  const SAMPLE = "This sample is made up. Our insulated travel mug keeps coffee hot for 3.5 hours and it's dishwasher safe. The locking lid won't leak in a backpack, and the textured grip stays comfortable during a long commute.";
  const ta = h('textarea', { id: 'text', spellcheck: 'true', 'aria-label': 'Text to count', placeholder: 'Write or paste your text here; the counts update as you type.', style: 'min-height:260px;font:16px/1.6 system-ui,sans-serif' });
  ta.value = SAMPLE;

  const stat = (label) => { const b = h('b', {}, '0'); return [b, h('div', {}, b, h('span', {}, label))]; };
  const [sWords, dWords] = stat('words');
  const [sChars, dChars] = stat('characters');
  const [sSent, dSent] = stat('sentences');
  const [sPara, dPara] = stat('paragraphs');
  const [sRead, dRead] = stat('reading time');
  const [sSpeak, dSpeak] = stat('speaking time');
  const statsBox = h('div', { class: 'stats wcstats', role: 'status', 'aria-live': 'polite' }, dWords, dChars, dSent, dPara, dRead, dSpeak);

  const details = h('dl', { class: 'kv' });
  const read = h('div');
  const limits = h('div', { class: 'lim' });
  const kw = h('div');

  const time = (s) => (s < 60 ? `${s} sec` : `${Math.floor(s / 60)} min${s % 60 ? ' ' + (s % 60) + ' sec' : ''}`);
  const fmt = (n) => Number(n).toLocaleString('en');

  const update = () => {
    let r;
    try { r = SIT.parse(api.count(ta.value)); } catch (e) { statsBox.replaceChildren(msg('bad', SIT.err(e))); return; }
    sWords.textContent = fmt(r.words); sChars.textContent = fmt(r.characters); sSent.textContent = fmt(r.sentences);
    sPara.textContent = fmt(r.paragraphs); sRead.textContent = time(r.reading_seconds); sSpeak.textContent = time(r.speaking_seconds);
    const rows = [
      ['Characters without spaces', fmt(r.characters_no_spaces)], ['Letters', fmt(r.letters)], ['Lines', fmt(r.lines)],
      ['Unique words', fmt(r.unique_words)], ['Average word length', `${r.avg_word_length} letters`], ['Average sentence', `${r.avg_sentence_words} words`],
      ['Longest word', r.longest_word || '–'], ['Size in UTF-8', `${fmt(r.bytes)} bytes`],
      ['SMS', r.sms.parts ? `${r.sms.parts} message${r.sms.parts === 1 ? '' : 's'} · ${r.sms.encoding} · ${fmt(r.sms.units)} units` : '–'],
    ];
    if (r.cjk) rows.push(['Chinese, Japanese or Korean characters', fmt(r.cjk)]);
    details.replaceChildren(...rows.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]));
    read.replaceChildren(r.readability
      ? h('p', {}, h('strong', {}, `${r.readability.label}. `), `Flesch reading ease ${r.readability.ease} of 100, about US school grade ${r.readability.grade}. `, h('span', { class: 'sample' }, 'For English; shorter sentences and shorter words score easier.'))
      : h('p', { class: 'sample' }, 'Readability appears for English text of 30 words or more.'));
    limits.replaceChildren(...r.limits.flatMap((l) => {
      const pctUsed = Math.min(100, (l.used / l.max) * 100);
      return [h('span', {}, l.name), h('span', { class: 'mono', style: l.left < 0 ? 'color:var(--bad)' : '' }, l.left < 0 ? `${fmt(-l.left)} over` : `${fmt(l.left)} left of ${fmt(l.max)}`),
        h('div', { class: 'barl' }, h('span', { class: l.left < 0 ? 'over' : '', style: `width:${pctUsed}%` }))];
    }));
    const tbl = (rowsIn, head) => h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, head), h('th', {}, 'Times'), h('th', {}, 'Density'))),
      h('tbody', {}, rowsIn.map((k) => h('tr', {}, h('td', {}, k.term), h('td', { class: 'mono' }, String(k.count)), h('td', { class: 'mono' }, k.pct + '%'))))));
    // Only words used at least twice: a list of every word used once says nothing about the text.
    const repeated = r.keywords.filter((k) => k.count > 1);
    kw.replaceChildren(...(repeated.length ? [tbl(repeated, 'Keyword')] : [h('p', { class: 'sample' }, r.keywords.length ? 'No word is used more than once yet (common words such as “the” are left out).' : 'Keywords appear once there is some text.')]),
      ...(r.phrases.length ? [h('h4', {}, 'Repeated two-word phrases'), tbl(r.phrases, 'Phrase')] : []));
  };

  let frame;
  ta.addEventListener('input', () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(update); });
  const setText = (t) => { ta.value = t; update(); };
  const caseBtn = (mode, label) => h('button', { type: 'button', onclick: () => setText(api.change_case(ta.value, mode)) }, label);

  app.append(
    statsBox,
    // Clear sits in the box's corner, where people look for it.
    h('div', { class: 'tawrap' }, ta, h('button', { type: 'button', class: 'taclear', onclick: () => { setText(''); SIT.ownData(); ta.focus(); } }, 'Clear')),
    h('p', { class: 'sample' }, SIT.sampleHint('Made-up sample text. Replace it with your own.')),
    h('div', { class: 'bar', style: 'margin-top:8px' },
      h('button', { type: 'button', class: 'primary', onclick: (e) => SIT.copy(ta.value, e.target) }, 'Copy text'),
      caseBtn('upper', 'UPPER CASE'), caseBtn('lower', 'lower case'), caseBtn('title', 'Title Case'), caseBtn('sentence', 'Sentence case')),
    h('div', { class: 'two', style: 'margin-top:8px' },
      h('div', {}, h('h4', {}, 'Details'), details, h('h4', {}, 'Readability'), read),
      h('div', {}, h('h4', {}, 'Length limits'), limits)),
    h('h4', {}, 'Keyword density'),
    kw,
    h('p', { class: 'sample' }, 'Reading time uses 238 words a minute and speaking time 140, typical adult averages.'));
  update();
});
