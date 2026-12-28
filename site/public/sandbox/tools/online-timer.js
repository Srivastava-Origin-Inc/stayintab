SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset;
  let mode = ['timer', 'stopwatch', 'countdown'].includes(P.mode) ? P.mode : 'timer';
  const now = () => Date.now(); // wall-clock time, so the count stays right in a background tab or after sleep
  const digits = h('div', { class: 'tmr-digits', 'aria-live': 'off', role: 'timer' }, '00:00');
  const sub = h('div', { class: 'tmr-sub' });
  const bar = h('div', { class: 'meter tmr-meter' }, h('span'));
  const status = h('div');
  const big = h('button', { type: 'button', 'aria-pressed': 'false', onclick: () => { const on = !app.classList.contains('tmr-large'); app.classList.toggle('tmr-large', on); big.setAttribute('aria-pressed', String(on)); } }, 'Large digits');
  const soundOn = h('input', { type: 'checkbox', id: 'sound', checked: true });

  // ---------- Sound: short beeps made on the spot, no audio files ----------
  let ac = null, alarm = null;
  const audio = () => { try { ac = ac || new (self.AudioContext || self.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch { ac = null; } return ac; };
  const beep = (times = 3) => {
    const a = soundOn.checked && audio(); if (!a) return;
    for (let i = 0; i < times; i++) {
      const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + i * 0.28;
      o.type = 'sine'; o.frequency.value = 880; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      o.connect(g).connect(a.destination); o.start(t); o.stop(t + 0.25);
    }
  };
  // While it rings, Stop the alarm is the one main button (Start comes back after).
  const startAlarm = () => { beep(); let n = 0; alarm = setInterval(() => { if (++n > 40) stopAlarm(); else beep(); }, 1500); stopBtn.hidden = false; tStart.hidden = true; app.classList.add('tmr-done'); SIT.tabTitle('Time is up'); };
  const stopAlarm = () => { const was = alarm || !stopBtn.hidden; clearInterval(alarm); alarm = null; stopBtn.hidden = true; tStart.hidden = mode === 'countdown'; app.classList.remove('tmr-done'); if (was && mode === 'timer') SIT.tabTitle(null); };
  const stopBtn = h('button', { type: 'button', class: 'primary', hidden: true, onclick: stopAlarm }, 'Stop the alarm');

  // ---------- Timer ----------
  const dur = h('input', { type: 'text', id: 'dur', value: P.duration || '5 min', 'aria-label': 'Time', autocomplete: 'off', style: 'width:150px;font-size:16px' });
  let total = 0, endAt = 0, left = 0, running = false;
  const setDur = () => {
    const r = SIT.parse(api.duration(dur.value));
    if (!r.ok) { status.replaceChildren(msg('bad', r.error)); return false; }
    if (!(r.ms > 0)) { status.replaceChildren(msg('bad', 'Enter a time longer than 0, such as 5 min or 90 s.')); return false; }
    total = left = r.ms; running = false; show();
    status.replaceChildren(msg('note', `Timer set for ${api.clock(total, false)}. Press Start or the Space bar.`));
    return true;
  };
  const tStart = h('button', { type: 'button', class: 'primary tmr-go', onclick: () => toggle() }, 'Start');
  const toggle = () => {
    audio(); stopAlarm();
    if (mode === 'timer') {
      if (running) { left = Math.max(0, endAt - now()); running = false; }
      else { if (!left && !setDur()) return; if (!left) return; endAt = now() + left; running = true; }
    } else if (mode === 'stopwatch') {
      if (running) { swBase += now() - swStart; running = false; } else { swStart = now(); running = true; status.replaceChildren(); }
    }
    show();
  };
  const reset = () => { stopAlarm(); running = false; if (mode === 'timer') { left = total; } else if (mode === 'stopwatch') { swBase = 0; laps = []; drawLaps(); } show(); };
  const plus = () => { if (mode !== 'timer') return; if (running) endAt += 60000; else left += 60000; total += 60000; show(); };
  const quick = h('div', { class: 'chips' }, [1, 2, 3, 5, 10, 15, 20, 25, 30, 45, 60].map((m) => h('button', { type: 'button', onclick: () => { dur.value = `${m} min`; setDur(); toggle(); } }, `${m} min`)));
  dur.addEventListener('change', () => { if (!running) setDur(); });
  dur.addEventListener('keydown', (e) => { if (e.key === 'Enter') { setDur(); toggle(); } });

  // ---------- Stopwatch ----------
  let swBase = 0, swStart = 0, laps = [];
  const lapsBody = h('tbody');
  const lapsTable = h('div', { class: 'scroll', hidden: true }, h('table', { class: 'results' }, h('thead', {}, h('tr', {}, h('th', {}, 'Lap'), h('th', { class: 'num' }, 'Lap time'), h('th', { class: 'num' }, 'Total'))), lapsBody));
  const elapsed = () => swBase + (running ? now() - swStart : 0);
  const lap = () => { if (mode !== 'stopwatch' || !running && !elapsed()) return; const t = elapsed(); laps.push(t); drawLaps(); };
  const drawLaps = () => {
    lapsTable.hidden = !laps.length;
    lapsBody.replaceChildren(...laps.map((t, i) => [i + 1, t - (laps[i - 1] || 0), t]).reverse().map(([n, l, t]) => h('tr', {}, h('td', {}, String(n)), h('td', { class: 'num' }, api.clock(l, true)), h('td', { class: 'num' }, api.clock(t, true)))));
  };

  // ---------- Countdown to a date ----------
  const pad = (n) => String(n).padStart(2, '0');
  const nextNewYear = () => { const d = new Date(); return `${d.getFullYear() + 1}-01-01T00:00`; };
  const when = h('input', { type: 'datetime-local', id: 'when', value: P.when || nextNewYear(), 'aria-label': 'Date and time' });
  const what = h('input', { type: 'text', id: 'what', value: P.event || 'New Year', 'aria-label': 'Event name', style: 'width:180px;font-size:16px' });
  let fired = false;
  when.addEventListener('change', () => { fired = false; show(); });
  what.addEventListener('input', () => show());

  // ---------- Display ----------
  const show = () => {
    if (mode === 'timer') {
      const ms = running ? Math.max(0, endAt - now()) : left;
      digits.textContent = api.clock(ms, false);
      bar.firstChild.style.width = total ? `${(100 * (total - ms)) / total}%` : '0%';
      sub.textContent = running ? `Ends at ${new Date(endAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ms && ms < total ? 'Paused' : ' ';
      tStart.textContent = running ? 'Pause' : ms && ms < total ? 'Resume' : 'Start';
      SIT.tabTitle(running ? digits.textContent : ms && ms < total ? `${digits.textContent} paused` : null);
      if (running && ms <= 0) { running = false; left = 0; tStart.textContent = 'Start'; status.replaceChildren(msg('ok', `Time is up: ${api.clock(total, false)} has passed.`)); startAlarm(); }
    } else if (mode === 'stopwatch') {
      digits.textContent = api.clock(elapsed(), true);
      sub.textContent = laps.length ? `${laps.length} lap${laps.length === 1 ? '' : 's'}` : ' ';
      tStart.textContent = running ? 'Stop' : elapsed() ? 'Resume' : 'Start';
      SIT.tabTitle(running ? api.clock(elapsed(), false) : null);
    } else {
      const target = new Date(when.value);
      if (isNaN(target)) { digits.textContent = '--'; sub.textContent = 'Choose a date and time.'; SIT.tabTitle(null); return; }
      let ms = target - now();
      const past = ms < 0; ms = Math.abs(ms);
      const s = Math.floor(ms / 1000), d = Math.floor(s / 86400);
      // Days on a smaller line of their own, so the clock stays on one line.
      const days = d ? `${d} day${d === 1 ? '' : 's'} ` : '', clock = `${pad(Math.floor(s / 3600) % 24)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
      if (digits.textContent !== days + clock) digits.replaceChildren(...(days ? [h('span', { class: 'tmr-days' }, days)] : []), clock);
      SIT.tabTitle(digits.textContent);
      sub.textContent = `${past ? 'Since' : 'Until'} ${what.value || 'the date'}: ${target.toLocaleString([], { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`;
      if (past && !fired && ms < 5000) { fired = true; startAlarm(); }
    }
  };
  const loop = () => { if (running || mode === 'countdown') show(); requestAnimationFrame(loop); };
  // requestAnimationFrame pauses in a background tab; this keeps the alarm on time there.
  setInterval(() => { if (document.hidden && (running || mode === 'countdown')) show(); }, 500);

  const tabs = h('div', { class: 'chips', role: 'group', 'aria-label': 'Mode' }, [['timer', 'Timer'], ['stopwatch', 'Stopwatch'], ['countdown', 'Countdown to a date']].map(([k, l]) => h('button', { type: 'button', 'data-m': k, onclick: () => { if (k !== mode) { running = false; mode = k; sync(); } } }, l)));
  const timerPane = h('div', {}, h('div', { class: 'bar' }, h('label', { class: 'opt', for: 'dur' }, 'Time'), dur, h('span', { class: 'sample' }, 'such as 5 min, 90 s, 1h 30m or 25:00')), quick);
  const swPane = h('div', {});
  // Many people who search "countdown timer" want minutes, not a date: point them to the timer.
  const toTimer = h('button', { type: 'button', class: 'linkish', onclick: () => { running = false; mode = 'timer'; sync(); } }, 'Use the minutes timer');
  const cdPane = h('div', {}, h('p', { class: 'sample', style: 'margin:0 0 8px' }, 'Need a countdown of a few minutes instead? ', toTimer),
    h('div', { class: 'bar' }, h('label', { class: 'nowrap' }, 'Event ', what), h('label', { class: 'nowrap' }, 'Date and time ', when)));
  const controls = h('div', { class: 'bar tmr-controls' }, tStart,
    h('button', { type: 'button', class: 'tmr-lap', onclick: lap }, 'Lap'),
    h('button', { type: 'button', class: 'tmr-plus', onclick: plus }, '+1 min'),
    h('button', { type: 'button', class: 'tmr-reset', onclick: reset }, 'Reset'), stopBtn);
  const sync = () => {
    stopAlarm();
    tabs.querySelectorAll('button').forEach((b) => SIT.pressed(b, b.dataset.m === mode));
    timerPane.hidden = mode !== 'timer'; swPane.hidden = mode !== 'stopwatch'; cdPane.hidden = mode !== 'countdown';
    tStart.hidden = mode === 'countdown'; controls.querySelector('.tmr-lap').hidden = mode !== 'stopwatch';
    controls.querySelector('.tmr-plus').hidden = mode !== 'timer'; controls.querySelector('.tmr-reset').hidden = mode === 'countdown';
    lapsTable.hidden = mode !== 'stopwatch' || !laps.length; bar.hidden = mode !== 'timer';
    soundLabel.hidden = soundTest.hidden = mode === 'stopwatch';
    keysNote.textContent = mode === 'timer' ? 'Keys: Space starts and pauses, R resets.' : mode === 'stopwatch' ? 'Keys: Space starts and stops, L records a lap, R resets.' : '';
    SIT.tabTitle(null);
    if (mode === 'timer') setDur();
    else if (mode === 'stopwatch') status.replaceChildren(msg('note', 'Stopwatch ready. Start, then press Lap to record split times.'));
    else status.replaceChildren(msg('note', 'Counting down to the date and time you choose, in your time zone.'));
    show();
  };
  // Space, L and R, pressed here or anywhere on the page around the tool.
  SIT.keys([' ', 'l', 'r'], (k) => { if (mode === 'countdown') return; if (k === ' ') toggle(); else if (k.toLowerCase() === 'l') lap(); else reset(); });
  const soundLabel = h('label', { class: 'opt', for: 'sound' }, soundOn, ' Sound when time is up');
  const soundTest = h('button', { type: 'button', onclick: () => beep(1) }, 'Test sound');
  // Fullscreen: the time, its line under it and the main buttons fill the screen (Esc leaves).
  // The page around the tool does the fullscreen (SIT.fullscreen); here only the time and its
  // buttons stay on screen while it lasts.
  const fsBtn = h('button', { type: 'button', hidden: true, onclick: () => SIT.fullscreen.toggle() }, 'Fullscreen');
  const fsExit = h('button', { type: 'button', class: 'tmr-fsexit', onclick: () => SIT.fullscreen.toggle() }, 'Exit fullscreen');
  SIT.fullscreen.available().then((ok) => { fsBtn.hidden = !ok || !('requestFullscreen' in Element.prototype || 'webkitRequestFullscreen' in Element.prototype); });
  SIT.fullscreen.on((on, failed) => { app.classList.toggle('tmr-fs', on); if (failed) fsBtn.hidden = true; });
  const soundRow = h('div', { class: 'bar' }, soundLabel, soundTest, big, fsBtn);
  const stage = h('div', { class: 'tmr-stage' }, h('div', { class: 'tmr-face' }, digits, sub, bar), controls, fsExit);
  const keysNote = h('span');
  app.append(tabs, timerPane, swPane, cdPane,
    stage, status, lapsTable,
    soundRow,
    h('p', { class: 'sample' }, 'The time is worked out from the clock, not by counting ticks, so it stays right if you switch tabs. Keep this tab open: the alarm plays from this page. ', keysNote));
  sync();
  requestAnimationFrame(loop);
});
