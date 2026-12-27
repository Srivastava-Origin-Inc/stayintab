SIT.mount((app, api) => {
  const { h, msg } = SIT;
  app.classList.add('wheel-app');
  const P = SIT.preset;
  const names = P.mode === 'names';
  const sample = names ? 'Alex\nPriya\nSam\nJordan\nMei\nOmar\nLucía\nTaylor' : 'Pizza\nSushi\nTacos\nPho\nCurry\nBurgers\nFalafel\nRamen';
  const wheelName = h('input', { id: 'wheel-name', type: 'text', maxlength: '80', placeholder: 'e.g. Birthday wheel', 'aria-label': 'Wheel name' });
  const wheelTitle = h('h3', {}, 'Your wheel');
  let nextEntryId = 0;
  let entryItems = sample.split('\n').map((text) => ({ id: nextEntryId++, text, emoji: '⭐' }));
  const entryList = h('div', { class: 'wheel-entry-list' });
  const entryAddInput = h('input', { id: 'entries', type: 'text', spellcheck: 'false', 'aria-label': names ? 'Add a name' : 'Add an entry', placeholder: names ? 'Add a name' : 'Add an entry' });
  const canvas = h('canvas', { class: 'wheel', width: '640', height: '640', role: 'img', 'aria-label': 'The wheel' });
  const winner = h('div', { class: 'rnd-result', 'aria-live': 'polite' }, ' ');
  const undoBox = h('div', { class: 'bar', style: 'justify-content:center;margin:0' });
  const status = h('div', { class: 'wheel-status' });
  const nameField = h('div', { class: 'wheel-name-field' }, h('label', { for: 'wheel-name', class: 'opt' }, 'Give your wheel a name'), wheelName);
  const removeWin = h('input', { type: 'checkbox', id: 'remove', checked: names });
  const history = h('ol', { class: 'rnd-history' });
  const spinBtn = h('button', { type: 'button', class: 'primary rnd-go', onclick: () => spin() }, 'Spin');
  const fullscreenBtn = h('button', { type: 'button', onclick: toggleFullscreen }, '⛶ Full screen');
  const soundEnabled = h('input', { type: 'checkbox', checked: true });
  const ticksEnabled = h('input', { type: 'checkbox', checked: true });
  // The frame cannot fetch files. Decode the bundled cheer on the first gesture.
  const cheerDurationMs = 4000; // Length of winner-cheer.wav at normal speed.
  const rates = { '🎉': 1.01, '🎊': 1.02, '🎈': 1.04, '🎁': 0.98, '🏆': 0.95, '⭐': 1, '🥳': 1.03, '👏': 0.97, '❤️': 0.96 };
  let audio, cheer, playing, tick;
  function makePointerTick(context) {
    // A short impact with two quickly decaying resonances, like a wooden peg.
    const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * 0.032), context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) {
      const t = i / context.sampleRate;
      const phase = 2 * Math.PI * t;
      samples[i] = 0.22 * Math.sin(phase * 1050) * Math.exp(-205 * t)
        + 0.14 * Math.sin(phase * 2640) * Math.exp(-460 * t)
        + 0.12 * (Math.random() * 2 - 1) * Math.exp(-850 * t);
    }
    return buffer;
  }
  function playPointerTick() {
    if (!ticksEnabled.checked || audio?.state !== 'running' || !tick) return;
    const click = audio.createBufferSource();
    click.buffer = tick;
    click.connect(audio.destination);
    click.start();
  }
  const soundError = h('span', { role: 'status' });
  function reportAudioError() {
    soundError.textContent = 'Sound unavailable. Turn sound off and on to retry.';
    cheer = null;
  }
  function prepareAudio() {
    if (!soundEnabled.checked && !ticksEnabled.checked) return;
    try {
      soundError.textContent = '';
      if (!audio || audio.state === 'closed') {
        audio = new (self.AudioContext || self.webkitAudioContext)();
      }
      if (audio.state !== 'running') audio.resume().catch(reportAudioError);
      if (ticksEnabled.checked) tick ??= makePointerTick(audio);
      if (!soundEnabled.checked) return;
      cheer ??= audio.decodeAudioData(SIT.fromBase64(app.dataset.cheer.split(',')[1]).buffer)
        .catch(reportAudioError);
    } catch { reportAudioError(); }
  }
  function stopCheer() {
    playing?.stop();
    playing = null;
  }
  async function playWinnerSound(rate = 1) {
    if (!soundEnabled.checked || !cheer) return;
    try {
      const buffer = await cheer;
      if (!buffer || !soundEnabled.checked) return;
      stopCheer();
      playing = audio.createBufferSource();
      playing.buffer = buffer;
      playing.playbackRate.value = rate;
      playing.connect(audio.destination);
      playing.start();
    } catch { reportAudioError(); }
  }
  ticksEnabled.addEventListener('change', prepareAudio);
  soundEnabled.addEventListener('change', () => {
    stopCheer();
    soundError.textContent = '';
    prepareAudio();
    if (!spinning) playWinnerSound();
  });
  const emojiChoices = [['none', 'No emoji'], ['🎉', 'Party popper'], ['🎊', 'Confetti ball'], ['🎈', 'Balloon'], ['🎁', 'Gift'], ['🏆', 'Trophy'], ['⭐', 'Star'], ['🥳', 'Party face'], ['👏', 'Clapping hands'], ['❤️', 'Heart']];
  const wheelOptions = h('div', { class: 'wheel-options' },
    h('label', { for: 'entries', class: 'opt' }, names ? 'Names' : 'Entries'),
    h('div', { class: 'wheel-entry-editor' }, entryList,
      h('div', { class: 'wheel-entry-add' }, entryAddInput, h('button', { type: 'button', onclick: () => addEntries() }, 'Add'))),
    h('div', { class: 'bar' }, h('label', { class: 'opt', for: 'remove' }, removeWin, ' Remove the winner after each spin'), h('button', { type: 'button', onclick: () => shuffle() }, 'Shuffle list')));
  const wheelResults = h('div', { class: 'wheel-results' }, h('h4', {}, 'Results'), history);
  const revealValue = h('strong');
  const revealEmoji = h('span', { class: 'wheel-reveal-emoji', 'aria-hidden': 'true' });
  const revealEmojiBackground = h('div', { class: 'wheel-reveal-emoji-background', 'aria-hidden': 'true' });
  const winnerReveal = h('div', { class: 'wheel-reveal', role: 'status', 'aria-live': 'assertive', hidden: true },
    revealEmojiBackground, h('div', { class: 'wheel-reveal-card' }, revealEmoji, h('span', { class: 'wheel-reveal-label' }, 'Winner'), revealValue));
  const winnerEmoji = h('span', { class: 'wheel-picked-emoji', 'aria-hidden': 'true' });
  const wheelControl = h('div', { class: 'wheel-control' },
    h('div', { class: 'wheel-spin' }, spinBtn),
    h('div', { class: 'wheel-picked' }, h('span', { class: 'wheel-picked-label' }, 'Winner'), h('div', { class: 'wheel-picked-value' }, winnerEmoji, winner)),
    status, undoBox);
  const wheelSide = h('div', { class: 'wheel-side' }, wheelControl, wheelOptions, wheelResults,
    h('p', { class: 'sample wheel-privacy' }, 'The winner is chosen fairly from your browser’s secure random numbers. Every entry has exactly the same chance.'));
  const COLOURS = ['#c2185b', '#1f6feb', '#0b7a3e', '#e07a00', '#6f42c1', '#00838f', '#b3261e', '#5b6b00', '#ad1457', '#3949ab', '#2e7d32', '#ef6c00'];
  let angle = 0, spinning = false, idleTime = 0, hasSpun = false;
  const entryItemsForWheel = () => entryItems.filter((item) => item.text.trim()).slice(0, 200);
  const entries = () => entryItemsForWheel().map((item) => item.text.trim());
  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await app.requestFullscreen();
    } catch {
      status.replaceChildren(msg('bad', 'Full screen is not available in this browser.'));
    }
  }
  document.addEventListener('fullscreenchange', () => {
    const active = document.fullscreenElement === app;
    fullscreenBtn.textContent = active ? 'Exit full screen' : '⛶ Full screen';
    fullscreenBtn.setAttribute('aria-pressed', String(active));
  });
  document.addEventListener('keydown', (event) => {
    if (document.fullscreenElement !== app || event.code !== 'Space' || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    spin();
  });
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
    const pointerSector = n ? Math.floor((((-angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * n) % n : -1;
    const pointerColour = pointerSector < 0 ? getComputedStyle(spinBtn).backgroundColor : COLOURS[(n % COLOURS.length === 1 && pointerSector === n - 1) ? 4 : pointerSector % COLOURS.length];
    // Raised pointer follows the slice under it and settles on the winner's color.
    const py = W / 2, px = W - 1, tip = W - 56;
    g.save();
    g.shadowColor = 'rgba(0,0,0,.42)'; g.shadowBlur = 8; g.shadowOffsetX = -2; g.shadowOffsetY = 3;
    g.beginPath(); g.moveTo(px, py - 28); g.lineTo(px, py + 28); g.lineTo(tip, py); g.closePath();
    g.fillStyle = pointerColour; g.fill();
    g.shadowColor = 'transparent'; g.lineWidth = 3; g.strokeStyle = 'rgba(15,23,48,.85)'; g.stroke();
    g.beginPath(); g.moveTo(px - 3, py - 24); g.lineTo(tip + 8, py - 2); g.lineTo(px - 3, py - 3); g.closePath();
    g.fillStyle = 'rgba(255,255,255,.42)'; g.fill();
    g.beginPath(); g.moveTo(px - 3, py + 3); g.lineTo(tip + 8, py + 2); g.lineTo(px - 3, py + 24); g.closePath();
    g.fillStyle = 'rgba(0,0,0,.2)'; g.fill();
    g.restore();
    const statusText = `${n} ${names ? 'name' : 'entr'}${n === 1 ? (names ? '' : 'y') : (names ? 's' : 'ies')} on the wheel, each with an equal chance.`;
    if (status.textContent !== statusText) status.replaceChildren(msg('note', statusText));
  };
  const spin = () => {
    const chosenEntries = entryItemsForWheel();
    const list = chosenEntries.map((item) => item.text.trim());
    if (spinning || list.length < 2) { if (list.length < 2) status.replaceChildren(msg('bad', 'Add at least two entries, one per line.')); return; }
    undoBox.replaceChildren();
    stopCheer();
    prepareAudio();
    let r; for (let s = 64; ; s *= 2) { r = SIT.parse(api.pick_one(list.length, bytes(s))); if (!r.more) break; }
    const n = list.length, i = r.index;
    // Land in the middle part of the chosen slice, under the pointer at angle 0.
    const jitter = (SIT.parse(api.pick_one(1000, bytes(64))).index / 1000 - 0.5) * 0.7;
    const target = -((i + 0.5 + jitter) / n) * Math.PI * 2;
    const turns = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 6;
    // Turn forward to the target, plus whole turns for the show.
    hasSpun = true;
    const from = angle, TAU = Math.PI * 2;
    const end = from + (((target - from) % TAU) + TAU) % TAU + TAU * turns;
    const dur = turns ? 4200 : 1;
    let sector = Math.floor(-from / TAU * n), lastTick = -Infinity;
    const t0 = performance.now(); spinning = true; spinBtn.disabled = true; winner.textContent = ' ';
    const step = (now) => {
      const p = Math.max(0, Math.min(1, (now - t0) / dur)), e = 1 - Math.pow(1 - p, 2);
      angle = from + (end - from) * e; draw();
      // Use the unwrapped angle so even a full turn between frames counts.
      // Merge rapid crossings on dense wheels to keep clicks distinct.
      const nextSector = Math.floor(-angle / TAU * n);
      if (turns && p < 1 && nextSector !== sector && now - lastTick >= 30) {
        playPointerTick();
        lastTick = now;
      }
      sector = nextSector;
      if (p < 1) { requestAnimationFrame(step); return; }
      angle = end % (Math.PI * 2);
      const chosenEmoji = chosenEntries[i].emoji;
      revealEmoji.textContent = chosenEmoji && chosenEmoji !== 'none' ? chosenEmoji : '';
      winnerEmoji.textContent = chosenEmoji && chosenEmoji !== 'none' ? chosenEmoji : '';
      revealEmojiBackground.replaceChildren(...(chosenEmoji && chosenEmoji !== 'none'
        ? Array.from({ length: 16 }, (_, j) => h('span', { style: `--x:${(j * 61 + 7) % 100}%;--y:${(j * 43 + 9) % 100}%;--size:${36 + (j * 17) % 54}px;--rot:${(j * 31) % 70 - 35}deg;--delay:${(j % 6) * 45}ms` }, chosenEmoji))
        : []));
      const rate = rates[chosenEmoji] || 1;
      const revealMs = cheerDurationMs / rate;
      winnerReveal.style.setProperty('--reveal-duration', revealMs + 'ms');
      revealValue.textContent = list[i]; winnerReveal.hidden = false;
      playWinnerSound(rate);
      setTimeout(() => {
        winnerReveal.hidden = true;
        winner.textContent = list[i];
        winner.classList.remove('pop'); void winner.offsetWidth; winner.classList.add('pop');
        history.prepend(h('li', {}, list[i]));
        while (history.children.length > 20) history.lastChild.remove();
        const removed = chosenEntries[i];
        const position = entryItems.indexOf(removed);
        if (removeWin.checked && position >= 0) {
          entryItems.splice(position, 1);
          const undo = h('button', { type: 'button', onclick: () => {
            entryItems.splice(position, 0, removed);
            undoBox.replaceChildren();
            renderEntryItems(); draw();
          } }, 'Undo');
          undoBox.replaceChildren(h('span', { class: 'sample' }, `${list[i]} removed from the list. `), undo);
          renderEntryItems(); draw();
        }
        spinning = false; spinBtn.disabled = false;
      }, revealMs);
    };
    requestAnimationFrame(step);
  };
  const idleSpin = (now) => {
    if (hasSpun) return;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      if (idleTime && !spinning) angle += (now - idleTime) * Math.PI * 2 / 60000;
      idleTime = now;
      if (!spinning) draw();
    }
    requestAnimationFrame(idleSpin);
  };
  const shuffle = () => {
    const list = entryItemsForWheel(); if (list.length < 2) return;
    let r; for (let s = list.length * 16 + 64; ; s *= 2) { r = SIT.parse(api.shuffled(list.length, bytes(s))); if (!r.more) break; }
    entryItems = r.order.map((k) => list[k]);
    renderEntryItems(); draw();
  };
  const renderEntryItems = () => {
    entryList.replaceChildren(...entryItems.map((item, index) => {
      const text = h('input', { type: 'text', value: item.text, 'aria-label': `Entry ${index + 1}` });
      text.addEventListener('input', () => {
        item.text = text.value;
        if (!text.value.trim()) {
          entryItems = entryItems.filter((candidate) => candidate !== item);
          renderEntryItems(); draw();
        } else draw();
      });
      const picker = h('div', { class: 'wheel-emoji-picker', hidden: true });
      let emojiButton;
      emojiButton = h('button', { type: 'button', class: 'wheel-entry-emoji', title: 'Choose emoji', 'aria-label': `Choose emoji for entry ${index + 1}`, 'aria-haspopup': 'true', 'aria-expanded': 'false', onclick: () => {
        const wasOpen = !picker.hidden;
        entryList.querySelectorAll('.wheel-emoji-picker').forEach((el) => { el.hidden = true; });
        entryList.querySelectorAll('.wheel-entry-emoji').forEach((el) => el.setAttribute('aria-expanded', 'false'));
        picker.hidden = wasOpen;
        emojiButton.setAttribute('aria-expanded', String(!wasOpen));
      } }, h('span', { class: 'wheel-current-emoji' }, item.emoji === 'none' ? '×' : item.emoji), h('span', { class: 'wheel-emoji-chevron', 'aria-hidden': 'true' }, '▾'));
      picker.replaceChildren(...emojiChoices.map(([value, label]) => h('button', {
        type: 'button', class: 'wheel-emoji-choice', title: label, 'aria-label': label,
        onclick: () => {
          item.emoji = value;
          emojiButton.firstChild.textContent = value === 'none' ? '×' : value;
          emojiButton.setAttribute('aria-expanded', 'false');
          picker.hidden = true;
        },
      }, value === 'none' ? '×' : value)));
      const remove = h('button', { type: 'button', class: 'wheel-entry-delete', 'aria-label': `Remove ${item.text || `entry ${index + 1}`}`, onclick: () => {
        entryItems = entryItems.filter((candidate) => candidate !== item);
        renderEntryItems(); draw();
      } }, '×');
      return h('div', { class: 'wheel-entry-row' }, text, emojiButton, remove, picker);
    }));
  };
  const addEntries = () => {
    const text = entryAddInput.value.trim();
    if (!text) return;
    entryItems.push({ id: nextEntryId++, text, emoji: '⭐' });
    entryAddInput.value = '';
    renderEntryItems(); draw();
  };
  entryAddInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') { event.preventDefault(); addEntries(); }
  });
  wheelName.addEventListener('input', () => { wheelTitle.textContent = wheelName.value.trim() || 'Your wheel'; });
  canvas.addEventListener('click', () => spin());
  app.append(
    h('div', { class: 'bar wheel-toolbar' },
      h('label', { class: 'opt' }, ticksEnabled, ' Pointer ticks'),
      h('label', { class: 'opt' }, soundEnabled, ' Winner sound'), soundError, fullscreenBtn),
    nameField,
    h('div', { class: 'wheelwrap' },
      h('div', { class: 'wheelbox' }, wheelTitle, canvas),
      wheelSide));
  app.append(winnerReveal);
  renderEntryItems();
  draw();
  new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  requestAnimationFrame(idleSpin);
});
