SIT.mount((app, api) => {
  const { h, msg } = SIT;
  // src: {name, bytes, audio: AudioBuffer, mp3: info or null, sample}
  let src = null;
  let start = 0, end = 0;
  let ctx = null, playing = null;
  const audioCtx = () => (ctx ||= new (window.AudioContext || window.webkitAudioContext)());

  const wave = h('canvas', { id: 'wave', height: '140', style: 'width:100%;height:140px;border:1px solid var(--line);border-radius:6px;touch-action:none;cursor:ew-resize;background:var(--field)', 'aria-label': 'Waveform. Drag to choose the part to keep.' });
  const time = (id, label) => h('input', { type: 'text', id, inputmode: 'decimal', 'aria-label': label, style: 'width:90px;font-family:var(--mono)' });
  // −/+ a tenth of a second on one edge, for fine trimming without dragging.
  const nudge = (which, d) => h('button', { type: 'button', class: 'nudge', 'aria-label': `${which === 'start' ? 'Start' : 'End'} ${d < 0 ? 'earlier' : 'later'} by 0.1 seconds`, onclick: () => {
    if (!src) return;
    const dur = src.audio.duration;
    if (which === 'start') start = Math.max(0, Math.min(end, start + d)); else end = Math.min(dur, Math.max(start, end + d));
    sync();
  } }, d < 0 ? '−0.1' : '+0.1');
  const startIn = time('start', 'Start (minutes:seconds)'), endIn = time('end', 'End (minutes:seconds)');
  const lenOut = h('span', { class: 'opt' });
  const fadeIn = h('input', { type: 'checkbox', id: 'fadein' }), fadeOut = h('input', { type: 'checkbox', id: 'fadeout' });
  const keepTags = h('input', { type: 'checkbox', id: 'tags', checked: true });
  const fadeRow = h('span', { class: 'bar', style: 'margin:0' }, h('label', { class: 'opt' }, fadeIn, ' Fade in'), h('label', { class: 'opt' }, fadeOut, ' Fade out'));
  const tagRow = h('label', { class: 'opt' }, keepTags, ' Keep title, artist and cover art');
  const info = h('p', { class: 'sample' });
  const status = h('div');
  const play = h('button', { type: 'button', onclick: () => togglePlay() }, 'Play selection');
  const save = h('button', { type: 'button', class: 'primary', disabled: true, onclick: () => cut() }, 'Cut and download');

  const fmt = (s) => { const m = Math.floor(s / 60); return `${m}:${(s - m * 60).toFixed(1).padStart(4, '0')}`; };
  const parse = (v) => { const p = String(v).trim().split(':').map(Number); if (p.some((x) => !Number.isFinite(x))) return NaN; return p.reduce((a, x) => a * 60 + x, 0); };

  // Peaks once per opened file, drawn at the canvas's width.
  let peaks = null;
  const computePeaks = (n) => {
    const a = src.audio, ch = [...Array(a.numberOfChannels).keys()].map((i) => a.getChannelData(i));
    const per = Math.max(1, Math.floor(a.length / n)), out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let m = 0;
      for (const d of ch) for (let j = i * per, e = Math.min(a.length, j + per); j < e; j += 4) { const v = Math.abs(d[j]); if (v > m) m = v; }
      out[i] = m;
    }
    return out;
  };
  const draw = () => {
    if (!src) return;
    const W = Math.max(200, Math.round(wave.getBoundingClientRect().width)) * (devicePixelRatio > 1 ? 2 : 1), H = 280;
    if (wave.width !== W) { wave.width = W; peaks = null; }
    wave.height = H;
    peaks ||= computePeaks(W);
    const g = wave.getContext('2d'), dur = src.audio.duration;
    const x0 = (start / dur) * W, x1 = (end / dur) * W;
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(194,24,91,.10)'; g.fillRect(x0, 0, x1 - x0, H);
    for (let i = 0; i < W; i++) {
      const v = peaks[i] * (H / 2 - 4);
      g.fillStyle = i >= x0 && i <= x1 ? '#c2185b' : '#9aa3ad';
      g.fillRect(i, H / 2 - v, 1, Math.max(1, v * 2));
    }
    // Each edge is a bar with a round knob top and bottom, big enough to see and grab.
    // Canvas pixels per CSS pixel, across and down (they differ), so the knobs come out round.
    const k = wave.width / Math.max(1, wave.clientWidth), ky = H / Math.max(1, wave.clientHeight);
    g.fillStyle = '#c2185b';
    for (const x of [x0, x1]) {
      g.fillRect(Math.round(x) - 1.5 * k, 0, 3 * k, H);
      for (const y of [12 * ky, H - 12 * ky]) { g.beginPath(); g.ellipse(Math.min(W - 11 * k, Math.max(11 * k, x)), y, 11 * k, 11 * ky, 0, 0, 2 * Math.PI); g.fill(); }
    }
    if (playing) { const px = ((playing.at + (audioCtx().currentTime - playing.t0)) / dur) * W; g.fillStyle = '#1f3a8a'; g.fillRect(px, 0, 2, H); }
  };
  const sync = (fromInputs) => {
    if (!src) return;
    const dur = src.audio.duration;
    if (fromInputs) {
      const s = parse(startIn.value), e = parse(endIn.value);
      if (Number.isFinite(s)) start = Math.max(0, Math.min(s, dur));
      if (Number.isFinite(e)) end = Math.max(0, Math.min(e, dur));
    }
    if (end < start) [start, end] = [end, start];
    if (!fromInputs) { startIn.value = fmt(start); endIn.value = fmt(end); }
    lenOut.textContent = `Keeping ${fmt(end - start)} of ${fmt(dur)}`;
    save.disabled = end - start < 0.05;
    draw();
  };

  // Drag on the waveform: within 22 px of an edge moves that edge. Elsewhere a mouse starts a new
  // selection; a finger moves the nearer edge, since a missed tap should not lose the selection.
  let drag = null;
  const at = (e) => { const r = wave.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * src.audio.duration; };
  wave.addEventListener('pointerdown', (e) => {
    if (!src) return;
    const t = at(e), tol = (22 / Math.max(1, wave.getBoundingClientRect().width)) * src.audio.duration;
    const ds = Math.abs(t - start), de = Math.abs(t - end);
    drag = Math.min(ds, de) < tol || e.pointerType !== 'mouse' ? (ds < de || (ds === de && t < start) ? 'start' : 'end') : 'new';
    if (drag === 'new') { start = end = t; drag = 'end'; } else if (drag === 'start') start = t; else end = t;
    wave.setPointerCapture(e.pointerId); sync();
  });
  wave.addEventListener('pointermove', (e) => { if (!drag) return; const t = at(e); if (drag === 'start') start = t; else end = t; if (end < start) { [start, end] = [end, start]; drag = drag === 'start' ? 'end' : 'start'; } sync(); });
  const stopDrag = () => { drag = null; };
  wave.addEventListener('pointerup', stopDrag); wave.addEventListener('pointercancel', stopDrag);
  [startIn, endIn].forEach((el) => el.addEventListener('change', () => sync(true)));
  addEventListener('resize', () => draw());

  const stop = () => { if (playing) { try { playing.node.stop(); } catch { /* already stopped */ } playing = null; play.textContent = 'Play selection'; draw(); } };
  const togglePlay = async () => {
    if (!src) return;
    if (playing) { stop(); return; }
    const c = audioCtx();
    await c.resume();
    const node = c.createBufferSource();
    node.buffer = src.audio;
    const gain = c.createGain();
    node.connect(gain).connect(c.destination);
    const len = end - start, t0 = c.currentTime;
    if (fadeIn.checked && !src.mp3) { gain.gain.setValueAtTime(0, t0); gain.gain.linearRampToValueAtTime(1, t0 + Math.min(2, len / 4)); }
    if (fadeOut.checked && !src.mp3) { gain.gain.setValueAtTime(1, t0 + len - Math.min(2, len / 4)); gain.gain.linearRampToValueAtTime(0, t0 + len); }
    node.onended = () => { if (playing && playing.node === node) stop(); };
    node.start(t0, start, len);
    playing = { node, t0, at: start };
    play.textContent = 'Stop';
    const tick = () => { if (playing && playing.node === node) { draw(); requestAnimationFrame(tick); } };
    tick();
  };

  // WAV (16-bit PCM) from part of an AudioBuffer, with optional 2-second fades.
  const wav = (a, s, e) => {
    const rate = a.sampleRate, n0 = Math.floor(s * rate), n1 = Math.min(a.length, Math.ceil(e * rate)), n = n1 - n0, chs = a.numberOfChannels;
    const out = new DataView(new ArrayBuffer(44 + n * chs * 2));
    const str = (o, t) => { for (let i = 0; i < t.length; i++) out.setUint8(o + i, t.charCodeAt(i)); };
    str(0, 'RIFF'); out.setUint32(4, 36 + n * chs * 2, true); str(8, 'WAVEfmt '); out.setUint32(16, 16, true);
    out.setUint16(20, 1, true); out.setUint16(22, chs, true); out.setUint32(24, rate, true); out.setUint32(28, rate * chs * 2, true);
    out.setUint16(32, chs * 2, true); out.setUint16(34, 16, true); str(36, 'data'); out.setUint32(40, n * chs * 2, true);
    const data = [...Array(chs).keys()].map((i) => a.getChannelData(i));
    const fade = Math.min(2 * rate, Math.floor(n / 4));
    let o = 44;
    for (let i = 0; i < n; i++) {
      let k = 1;
      if (fadeIn.checked && i < fade) k = i / fade;
      if (fadeOut.checked && n - i < fade) k = Math.min(k, (n - i) / fade);
      for (let c = 0; c < chs; c++) { const v = Math.max(-1, Math.min(1, data[c][n0 + i] * k)); out.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true); o += 2; }
    }
    return new Uint8Array(out.buffer);
  };

  const cut = () => {
    if (!src) return;
    const base = SIT.fileName(src.name.replace(/\.[^.]+$/, ''), 'audio') + '-cut';
    try {
      if (src.mp3) {
        const bytes = api.mp3_cut(src.bytes, start, end, keepTags.checked);
        SIT.save(bytes, `${base}.mp3`, 'audio/mpeg');
        status.replaceChildren(msg('ok', `Saved ${base}.mp3 (${SIT.size(bytes.length)}): cut without re-encoding, so the sound is exactly the original.`));
      } else {
        const bytes = wav(src.audio, start, end);
        SIT.save(bytes, `${base}.wav`, 'audio/wav');
        status.replaceChildren(msg('ok', `Saved ${base}.wav (${SIT.size(bytes.length)}), uncompressed so nothing is lost.`));
      }
    } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); }
  };

  const open = async (f, sample) => {
    stop();
    if (!sample) SIT.ownData();
    status.replaceChildren(msg('note', 'Reading the audio…'));
    try {
      const mp3 = SIT.parse(api.mp3_info(f.bytes));
      // decodeAudioData takes the buffer over: give it a copy, the bytes are needed for the cut.
      const audio = await audioCtx().decodeAudioData(f.bytes.slice().buffer);
      src = { name: f.name || 'audio', bytes: f.bytes, audio, mp3: mp3.ok ? mp3 : null, sample };
      start = 0; end = audio.duration; peaks = null;
      fadeRow.hidden = !!src.mp3; tagRow.hidden = !(src.mp3 && src.mp3.tags);
      openBtn?.classList.toggle('primary', !!sample);
      info.textContent = sample ? 'The sample is a WAV, so it is saved as WAV. An MP3 you open is cut as it is, never converted, so it sounds exactly like the original.' : src.mp3
        ? `MP3, ${Math.round(src.mp3.bitrate / 1000)} kbit/s${src.mp3.vbr ? ' (variable)' : ''}, ${src.mp3.rate / 1000} kHz. Cut without re-encoding: the result sounds exactly like the original. Cuts fall on MP3 frame boundaries, every ${Math.round(src.mp3.frame_seconds * 1000)} ms.`
        : `${audio.numberOfChannels === 1 ? 'Mono' : 'Stereo'}, ${audio.sampleRate / 1000} kHz. Saved as WAV, uncompressed, with optional fades.`;
      status.replaceChildren();
      sync();
    } catch (e) {
      src = null; save.disabled = true;
      status.replaceChildren(msg('bad', /decode|Decod|EncodingError|format/i.test(String(e && (e.name + e.message))) ? 'This browser cannot read the audio in this file. MP3, WAV, M4A and AAC open in every current browser; OGG and FLAC in most.' : SIT.err(e)));
    }
  };

  const opener = SIT.fileButton('Open audio or video', 'audio/*,video/*,.mp3,.m4a,.wav,.aac,.ogg,.oga,.opus,.flac,.mp4,.mov,.webm', (f) => open(f, false), true);
  // Open is the main button until your own file is in; then Cut and download is.
  const openBtn = opener.matches?.('button') ? opener : opener.querySelector?.('button');
  app.append(
    h('div', { class: 'bar' }, opener,
      h('span', { class: 'sample' }, SIT.sampleHint('A made-up sample tune is loaded to try.'))),
    info,
    wave,
    h('div', { class: 'bar' }, h('span', { class: 'nowrap' }, h('span', { class: 'opt' }, 'From '), nudge('start', -0.1), startIn, nudge('start', 0.1)),
      h('span', { class: 'nowrap' }, h('span', { class: 'opt' }, 'to '), nudge('end', -0.1), endIn, nudge('end', 0.1)), lenOut),
    h('div', { class: 'bar' }, play, fadeRow, tagRow),
    h('div', { class: 'bar' }, save),
    status,
    h('p', { class: 'sample' }, 'Drag across the waveform to choose the part to keep, or drag its edges; −0.1 and +0.1 move an edge a tenth of a second. The file is read and cut inside this tab; it is never uploaded.'));

  // A made-up sample: a short tune, synthesised here and saved as WAV, then opened like a file.
  const sampleTune = () => {
    const rate = 22050, notes = [523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 392.0], beat = 0.5;
    const n = Math.round(rate * beat * notes.length), pcm = new Float32Array(n);
    notes.forEach((f, k) => {
      const o = Math.round(k * beat * rate), len = Math.round(beat * rate);
      for (let i = 0; i < len; i++) pcm[o + i] = Math.sin((2 * Math.PI * f * i) / rate) * 0.4 * Math.exp((-3 * i) / len);
    });
    const fake = { sampleRate: rate, length: n, numberOfChannels: 1, getChannelData: () => pcm };
    const was = [fadeIn.checked, fadeOut.checked]; fadeIn.checked = fadeOut.checked = false;
    const bytes = wav(fake, 0, n / rate);
    [fadeIn.checked, fadeOut.checked] = was;
    return bytes;
  };
  open({ name: 'sample-tune.wav', bytes: sampleTune() }, true);
});
