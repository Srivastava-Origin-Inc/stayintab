SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset;
  const names = P.mode === 'names';
  const sample = names ? 'Alex\nPriya\nSam\nJordan\nMei\nOmar\nLucía\nTaylor' : 'Pizza\nSushi\nTacos\nPho\nCurry\nBurgers\nFalafel\nRamen';
  const input = h('textarea', { id: 'entries', spellcheck: 'false', 'aria-label': names ? 'Names, one per line' : 'Entries, one per line', style: 'min-height:200px;font-family:inherit;font-size:15px' }, sample);
  const canvas = h('canvas', { class: 'wheel', width: '640', height: '640', role: 'img', 'aria-label': 'The wheel' });
  const winner = h('div', { class: 'rnd-result', 'aria-live': 'polite' }, ' ');
  const undoBox = h('div', { class: 'bar', style: 'justify-content:center;margin:0' });
  const status = h('div');
  const removeWin = h('input', { type: 'checkbox', id: 'remove', checked: names });
  const history = h('ol', { class: 'rnd-history' });
  const spinBtn = h('button', { type: 'button', class: 'primary rnd-go', onclick: () => spin() }, 'Spin');
  const COLOURS = ['#c2185b', '#1f6feb', '#0b7a3e', '#e07a00', '#6f42c1', '#00838f', '#b3261e', '#5b6b00', '#ad1457', '#3949ab', '#2e7d32', '#ef6c00'];
  let angle = 0, spinning = false;
  const entries = () => input.value.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 200);
  const bytes = (n) => crypto.getRandomValues(new Uint8Array(n));
  const draw = () => {
    const list = entries(), n = list.length, g = canvas.getContext('2d'), W = canvas.width, R = W / 2 - 8;
    g.clearRect(0, 0, W, W);
    g.save(); g.translate(W / 2, W / 2); g.rotate(angle);
    if (!n) { g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.fillStyle = '#ccc'; g.fill(); }
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, a0, a1); g.closePath();
      g.fillStyle = COLOURS[(n % COLOURS.length === 1 && i === n - 1) ? 4 : i % COLOURS.length]; g.fill();
      g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2; g.stroke();
      // Labels read outwards; on the left half of the wheel that would be upside down, so they
      // are turned half a turn and read inwards there instead.
      const mid = (a0 + a1) / 2, onScreen = (((angle + mid) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const flip = onScreen > Math.PI / 2 && onScreen < Math.PI * 1.5;
      g.save(); g.rotate(flip ? mid + Math.PI : mid); g.textAlign = flip ? 'left' : 'right'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
      const size = Math.max(12, Math.min(34, (R * 2.6) / Math.max(n, 6)));
      g.font = `600 ${size}px system-ui, sans-serif`;
      let t = list[i]; while (g.measureText(t).width > R - 70 && t.length > 2) t = t.slice(0, -2) + '…';
      g.fillText(t, flip ? -(R - 18) : R - 18, 0); g.restore();
    }
    g.restore();
    g.beginPath(); g.arc(W / 2, W / 2, 46, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#0f1730'; g.stroke();
    // Tapping the wheel spins it: say so in the middle.
    g.fillStyle = '#0f1730'; g.font = '800 22px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SPIN', W / 2, W / 2 + 1);
    // The pointer, at the right-hand side.
    g.beginPath(); g.moveTo(W - 4, W / 2 - 22); g.lineTo(W - 4, W / 2 + 22); g.lineTo(W - 46, W / 2); g.closePath(); g.fillStyle = '#0f1730'; g.fill();
    status.replaceChildren(msg('note', `${n} ${names ? 'name' : 'entr'}${n === 1 ? (names ? '' : 'y') : (names ? 's' : 'ies')} on the wheel, each with an equal chance.`));
  };
  const spin = () => {
    const list = entries();
    if (spinning || list.length < 2) { if (list.length < 2) status.replaceChildren(msg('bad', 'Add at least two entries, one per line.')); return; }
    let r; for (let s = 64; ; s *= 2) { r = SIT.parse(api.pick_one(list.length, bytes(s))); if (!r.more) break; }
    const n = list.length, i = r.index;
    // Land in the middle part of the chosen slice, under the pointer at angle 0.
    const jitter = (SIT.parse(api.pick_one(1000, bytes(64))).index / 1000 - 0.5) * 0.7;
    const target = -((i + 0.5 + jitter) / n) * Math.PI * 2;
    const turns = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 6;
    // Turn forward to the target, plus whole turns for the show.
    const from = angle, TAU = Math.PI * 2;
    const end = from + (((target - from) % TAU) + TAU) % TAU + TAU * turns;
    const dur = turns ? 4200 : 1;
    const t0 = performance.now(); spinning = true; spinBtn.disabled = true; winner.textContent = ' ';
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 4);
      angle = from + (end - from) * e; draw();
      if (p < 1) { requestAnimationFrame(step); return; }
      angle = end % (Math.PI * 2); spinning = false; spinBtn.disabled = false;
      winner.textContent = list[i];
      winner.classList.remove('pop'); void winner.offsetWidth; winner.classList.add('pop');
      history.prepend(h('li', {}, list[i]));
      while (history.children.length > 20) history.lastChild.remove();
      undoBox.replaceChildren();
      if (removeWin.checked) {
        const before = input.value, all = before.split('\n'), k = all.findIndex((s) => s.trim() === list[i]);
        if (k >= 0) {
          all.splice(k, 1); input.value = all.join('\n');
          // Say so, with a way back, rather than letting the name vanish from the list unnoticed.
          const undo = h('button', { type: 'button', onclick: () => { input.value = before; undoBox.replaceChildren(); draw(); } }, 'Undo');
          undoBox.replaceChildren(h('span', { class: 'sample' }, `${list[i]} removed from the list. `), undo);
        }
        draw();
      }
    };
    requestAnimationFrame(step);
  };
  const shuffle = () => {
    const list = entries(); if (list.length < 2) return;
    let r; for (let s = list.length * 16 + 64; ; s *= 2) { r = SIT.parse(api.shuffled(list.length, bytes(s))); if (!r.more) break; }
    input.value = r.order.map((k) => list[k]).join('\n'); draw();
  };
  input.addEventListener('input', () => { undoBox.replaceChildren(); draw(); });
  canvas.addEventListener('click', () => spin());
  app.append(
    h('div', { class: 'wheelwrap' },
      // The button and the winner right under the wheel, so on a phone the wheel is still on
      // screen while it spins; the list comes after.
      h('div', { class: 'wheelbox' }, canvas, h('div', { class: 'bar', style: 'justify-content:center;margin:10px 0 0' }, spinBtn), winner, undoBox),
      h('div', {},
        h('label', { for: 'entries', class: 'opt' }, names ? 'Names, one per line' : 'Entries, one per line'),
        input,
        h('div', { class: 'bar' }, h('label', { class: 'opt', for: 'remove' }, removeWin, ' Remove the winner after each spin'), h('button', { type: 'button', onclick: shuffle }, 'Shuffle list')),
        h('p', { class: 'sample' }, SIT.sampleHint(names ? 'Sample names are loaded. Type or paste your own.' : 'A sample list is loaded. Type or paste your own.')))),
    status,
    h('h4', {}, 'Results'), history,
    h('p', { class: 'sample' }, 'The winner is chosen first, fairly, from your browser’s secure random numbers; the spin only shows it. Every entry has exactly the same chance, wherever it sits on the wheel.'));
  draw();
});
