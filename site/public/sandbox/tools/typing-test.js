SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset;
  let seconds = [30, 60, 120].includes(P.seconds) ? P.seconds : 60;
  const nPass = api.passage_count();
  let first = 0, added = 0, target = '', typed = '', startAt = 0, timer = 0, done = false, keystrokes = 0, corrections = 0;
  const textBox = h('div', { class: 'typ-text', 'aria-hidden': 'true' });
  const input = h('textarea', { class: 'typ-input', id: 'typing', 'aria-label': 'Type the text shown', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', rows: '1' });
  input.setAttribute('autocorrect', 'off');
  const hint = h('span', { class: 'typ-hint', 'aria-hidden': 'true' }, 'Click here, or just start typing');
  const stage = h('div', { class: 'typ-stage', onclick: () => input.focus() }, textBox, input, hint);
  // Typing before clicking the box still counts: the first key brings focus to it.
  SIT.keys(['*'], (k) => {
    if (done || input.disabled) return;
    input.focus();
    input.value += k;
    input.dispatchEvent(new Event('input'));
  });
  const live = h('div', { class: 'stats typ-live' });
  const status = h('div');
  const results = h('div');
  const durChips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Test length' }, [30, 60, 120].map((s) => h('button', { type: 'button', 'data-s': String(s), onclick: () => { seconds = s; restart(first); } }, s < 60 ? `${s} seconds` : `${s / 60} minute${s > 60 ? 's' : ''}`)));
  let spans = [];
  const render = () => {
    textBox.replaceChildren(...(spans = [...target].map((c) => h('span', {}, c))));
    paint(0);
  };
  const paint = (from) => {
    for (let i = from; i < spans.length; i++) {
      const s = spans[i];
      s.className = i < typed.length ? (typed[i] === target[i] ? 'ok' : (target[i] === ' ' ? 'bad sp' : 'bad')) : i === typed.length ? 'cur' : '';
    }
    const cur = spans[typed.length];
    if (cur) {
      // Keep the line being typed in view.
      const top = cur.offsetTop - textBox.offsetTop;
      if (top > textBox.clientHeight * 0.55 + textBox.scrollTop || top < textBox.scrollTop) textBox.scrollTop = Math.max(0, top - 30);
    }
  };
  const stat = (v, l) => h('div', {}, h('b', {}, v), h('span', {}, l));
  const elapsed = () => (startAt ? Math.min(seconds * 1000, Date.now() - startAt) : 0);
  const showLive = () => {
    const s = SIT.parse(api.typing_score(target, typed, Math.max(1000, elapsed())));
    const left = Math.max(0, seconds - Math.floor(elapsed() / 1000));
    live.replaceChildren(stat(String(left), 'seconds left'), stat(startAt ? String(Math.round(s.net_wpm)) : '–', 'words per minute'), stat(startAt ? `${Math.round(s.accuracy)}%` : '–', 'accuracy'));
  };
  const finish = () => {
    done = true; clearInterval(timer); input.disabled = true;
    const s = SIT.parse(api.typing_score(target, typed, seconds * 1000));
    showLive();
    const net = Math.round(s.net_wpm), acc = Math.round(s.accuracy * 10) / 10;
    status.replaceChildren(msg('ok', `Your speed: ${net} words per minute, with ${acc}% accuracy.`));
    results.replaceChildren(h('div', { class: 'stats' },
      stat(String(net), 'net WPM (mistakes taken off)'), stat(String(Math.round(s.gross_wpm)), 'gross WPM'), stat(`${acc}%`, 'accuracy'),
      stat(String(s.errors), s.errors === 1 ? 'mistake left' : 'mistakes left'), stat(String(corrections), corrections === 1 ? 'correction' : 'corrections'), stat(String(s.typed), 'characters typed')),
      h('div', { class: 'bar' }, h('button', { type: 'button', class: 'primary', onclick: () => restart(pickNew()) }, 'Try a new text'), h('button', { type: 'button', onclick: () => restart(first) }, 'Same text again'),
        h('button', { type: 'button', onclick: (e) => SIT.copy(`Typing test: ${net} WPM, ${acc}% accuracy (${seconds} s) on StayInTab`, e.target) }, 'Copy result')));
  };
  const pickNew = () => { let r; for (let b = 64; ; b *= 2) { r = SIT.parse(api.pick_one(nPass - 1, crypto.getRandomValues(new Uint8Array(b)))); if (!r.more) break; } return (first + 1 + r.index) % nPass; };
  const restart = (k) => {
    first = k; added = 0; target = api.passage(k); typed = ''; startAt = 0; done = false; keystrokes = 0; corrections = 0;
    clearInterval(timer); input.disabled = false; input.value = ''; results.replaceChildren(); hint.hidden = false;
    durChips.querySelectorAll('button').forEach((b) => SIT.pressed(b, +b.dataset.s === seconds));
    render(); showLive();
    status.replaceChildren(msg('note', 'Start typing to begin. The timer starts with your first key.'));
    textBox.scrollTop = 0;
  };
  input.addEventListener('paste', (e) => e.preventDefault());
  input.addEventListener('drop', (e) => e.preventDefault());
  input.addEventListener('input', () => {
    if (done) return;
    const v = input.value;
    if (!startAt && v) { hint.hidden = true; startAt = Date.now(); timer = setInterval(() => { showLive(); if (elapsed() >= seconds * 1000) finish(); }, 250); status.replaceChildren(msg('note', 'Keep going. Backspace fixes mistakes.')); }
    if (v.length < typed.length) corrections += typed.length - v.length; else keystrokes += v.length - typed.length;
    const from = Math.max(0, Math.min(v.length, typed.length) - 1);
    typed = v;
    // Running out of text: add the next passage.
    while (typed.length > target.length - 40) {
      const next = (first + ++added) % nPass;
      target += ' ' + api.passage(next);
      const add = [...target].slice(spans.length).map((c) => h('span', {}, c));
      spans.push(...add); textBox.append(...add);
    }
    paint(from);
  });
  app.append(durChips, live, stage, status, results,
    h('div', { class: 'bar' }, h('button', { type: 'button', onclick: () => restart(pickNew()) }, 'New text'), h('button', { type: 'button', onclick: () => restart(first) }, 'Restart')),
    h('p', { class: 'sample' }, 'A word is counted as five characters, including spaces, as in standard typing tests. Net speed takes off one word per minute for each mistake you leave uncorrected. The texts were written for this test.'));
  restart(0);
});
