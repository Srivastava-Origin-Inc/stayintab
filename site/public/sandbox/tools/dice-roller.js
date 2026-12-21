SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset;
  let mode = P.mode === 'coin' ? 'coin' : 'dice';
  const bytes = (n) => crypto.getRandomValues(new Uint8Array(n));
  const call = (f) => { let r; for (let s = 1024; ; s *= 2) { r = SIT.parse(f(bytes(s))); if (!r.more) return r; } };
  const tabs = h('div', { class: 'chips' }, [['dice', 'Roll dice'], ['coin', 'Flip a coin']].map(([k, l]) => h('button', { type: 'button', 'data-m': k, onclick: () => { mode = k; sync(); } }, l)));
  // Dice
  const count = h('select', { id: 'count', 'aria-label': 'Number of dice' }, [1, 2, 3, 4, 5, 6, 8, 10].map((n) => h('option', { value: String(n), selected: n === 2 }, `${n} ${n === 1 ? 'die' : 'dice'}`)));
  const sides = h('select', { id: 'sides', 'aria-label': 'Sides' }, [4, 6, 8, 10, 12, 20, 100].map((n) => h('option', { value: String(n), selected: n === 6 }, `d${n}${n === 6 ? ' (six-sided)' : ''}`)));
  const faces = h('div', { class: 'dice', 'aria-live': 'polite' });
  const total = h('div', { class: 'rnd-result' }, ' ');
  // Coin
  const flips = h('select', { id: 'flips', 'aria-label': 'Flips' }, [1, 3, 10, 100].map((n) => h('option', { value: String(n) }, n === 1 ? 'Flip once' : `Flip ${n} times`)));
  const coin = h('div', { class: 'coin', role: 'img', 'aria-label': 'Coin' }, h('span', {}, 'H'));
  const coinOut = h('div', { class: 'rnd-result', 'aria-live': 'polite' }, ' ');
  const tally = { H: 0, T: 0 };
  const tallyEl = h('div', { class: 'stats' });
  const status = h('div');
  const history = h('ol', { class: 'rnd-history' });
  const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const face = (v, s) => {
    if (s !== 6) return h('div', { class: 'die num', 'aria-label': `${v}` }, String(v));
    return h('div', { class: 'die', 'aria-label': `${v}` }, Array.from({ length: 9 }, (_, i) => h('i', { class: PIPS[v].includes(i) ? 'on' : '' })));
  };
  const describe = () => {
    const n = +count.value, s = +sides.value;
    status.replaceChildren(msg('note', mode === 'dice' ? `${n} ${n === 1 ? 'die' : 'dice'} with ${s} sides: a total from ${n} to ${n * s}, every face equally likely.` : 'Heads and tails are equally likely on every flip.'));
  };
  const roll = () => {
    const r = call((b) => api.roll_dice(+count.value, +sides.value, b));
    faces.replaceChildren(...r.rolls.map((v) => face(v, r.sides)));
    faces.classList.remove('roll'); void faces.offsetWidth; faces.classList.add('roll');
    total.textContent = r.rolls.length > 1 ? `Total ${r.total}` : String(r.total);
    history.prepend(h('li', {}, `${r.rolls.join(' + ')}${r.rolls.length > 1 ? ` = ${r.total}` : ''} (d${r.sides})`));
    while (history.children.length > 15) history.lastChild.remove();
  };
  const flip = () => {
    const r = call((b) => api.flip_coins(+flips.value, b));
    tally.H += r.heads; tally.T += r.tails;
    const lastFace = r.flips[r.flips.length - 1];
    coin.firstChild.textContent = lastFace; coin.dataset.face = lastFace;
    coin.classList.remove('flip'); void coin.offsetWidth; coin.classList.add('flip');
    coinOut.textContent = r.flips.length === 1 ? (lastFace === 'H' ? 'Heads' : 'Tails') : `${r.heads} heads, ${r.tails} tails`;
    const all = tally.H + tally.T;
    tallyEl.replaceChildren(h('div', {}, h('b', {}, String(tally.H)), h('span', {}, `heads · ${Math.round((tally.H * 100) / all)}%`)), h('div', {}, h('b', {}, String(tally.T)), h('span', {}, `tails · ${Math.round((tally.T * 100) / all)}%`)), h('div', {}, h('b', {}, String(all)), h('span', {}, 'flips in total')));
    history.prepend(h('li', {}, r.flips.length <= 20 ? r.flips.split('').map((c) => (c === 'H' ? 'Heads' : 'Tails')).join(', ') : `${r.heads} heads, ${r.tails} tails (${r.flips.length} flips)`));
    while (history.children.length > 15) history.lastChild.remove();
  };
  const dicePane = h('div', {}, h('div', { class: 'bar' }, count, sides, h('button', { type: 'button', class: 'primary rnd-go', onclick: roll }, 'Roll')), faces, total);
  const coinPane = h('div', {}, h('div', { class: 'bar' }, flips, h('button', { type: 'button', class: 'primary rnd-go', onclick: flip }, 'Flip')), h('div', { class: 'coinwrap' }, coin), coinOut, tallyEl,
    h('div', { class: 'bar' }, h('button', { type: 'button', onclick: () => { tally.H = tally.T = 0; tallyEl.replaceChildren(); history.replaceChildren(); coinOut.textContent = ' '; } }, 'Reset the count')));
  const sync = () => {
    tabs.querySelectorAll('button').forEach((b) => b.classList.toggle('primary', b.dataset.m === mode));
    dicePane.hidden = mode !== 'dice'; coinPane.hidden = mode !== 'coin';
    history.replaceChildren();
    describe();
  };
  [count, sides].forEach((el) => el.addEventListener('change', describe));
  app.append(tabs, dicePane, coinPane, status, h('h4', {}, 'Results'), history,
    h('p', { class: 'sample' }, 'Every roll and flip comes from your browser’s secure random numbers, made fair by rejection sampling. Press Space or Enter on the button to go again.'));
  faces.replaceChildren(face(3, 6), face(5, 6));
  sync();
});
