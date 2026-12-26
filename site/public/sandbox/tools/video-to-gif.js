SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset || {};
  const MAX_FRAMES = 300;
  let src = null; // {name, url, sample}
  let gif = null; // {bytes, url}

  const video = h('video', { id: 'video', controls: true, muted: true, playsinline: true, preload: 'auto', style: 'max-width:100%;max-height:360px;background:#000;border-radius:6px' });
  video.muted = true;
  const num = (id, label) => h('input', { type: 'number', id, min: '0', step: '0.1', value: '0', 'aria-label': label, style: 'width:90px' });
  const startIn = num('start', 'Start, in seconds'), endIn = num('end', 'End, in seconds');
  const widthSel = h('select', { id: 'width', 'aria-label': 'Width' }, [[320, '320 px wide'], [480, '480 px wide'], [640, '640 px wide'], [800, '800 px wide']].map(([v, l]) => h('option', { value: String(v), selected: v === (P.width || 480) }, l)));
  const fpsSel = h('select', { id: 'fps', 'aria-label': 'Frames per second' }, [5, 8, 10, 12, 15].map((v) => h('option', { value: String(v), selected: v === 10 }, `${v} frames a second`)));
  const colorSel = h('select', { id: 'colors', 'aria-label': 'Colours' }, [[256, 'Best colours'], [128, 'Fewer colours (smaller)'], [64, 'Fewest colours (smallest)']].map(([v, l]) => h('option', { value: String(v) }, l)));
  const info = h('p', { class: 'sample' });
  const limitNote = h('div'); // the frame-limit warning, apart from build progress and results
  const status = h('div');
  const result = h('div');
  const make = h('button', { type: 'button', class: 'primary', disabled: true, onclick: () => build() }, 'Make GIF');
  const setStart = h('button', { type: 'button', onclick: () => { startIn.value = video.currentTime.toFixed(1); sync(); } }, 'Start here');
  const setEnd = h('button', { type: 'button', onclick: () => { endIn.value = video.currentTime.toFixed(1); sync(); } }, 'End here');

  const size = () => {
    const w = Math.min(+widthSel.value, video.videoWidth || +widthSel.value);
    const hh = Math.max(2, Math.round((w * (video.videoHeight || 9)) / (video.videoWidth || 16) / 2) * 2);
    return { w: Math.max(2, Math.round(w / 2) * 2), h: hh };
  };
  const span = () => Math.max(0, Math.min(+endIn.value, video.duration || 0) - Math.max(0, +startIn.value));
  const sync = () => {
    if (!src) return;
    const n = Math.ceil(span() * +fpsSel.value);
    const { w, h: hh } = size();
    info.textContent = `${span().toFixed(1)} s of ${(video.duration || 0).toFixed(1)} s · ${n} frames · ${w} × ${hh} px`;
    make.disabled = n < 1 || n > MAX_FRAMES;
    limitNote.replaceChildren(...(n > MAX_FRAMES ? [msg('note', `That is ${n} frames; a GIF here can have up to ${MAX_FRAMES}. Choose a shorter part, or fewer frames a second.`)] : []));
  };

  const seek = (t) => new Promise((ok, bad) => {
    const done = () => { video.removeEventListener('seeked', done); clearTimeout(timer); ok(); };
    const timer = setTimeout(() => { video.removeEventListener('seeked', done); bad(new Error('The video stopped responding while reading frames.')); }, 8000);
    video.addEventListener('seeked', done);
    video.currentTime = t;
  });

  let running = 0;
  const build = async () => {
    if (!src) return;
    const mine = ++running;
    make.disabled = true; video.pause();
    const fps = +fpsSel.value, start = Math.max(0, +startIn.value), n = Math.ceil(span() * fps);
    if (n < 1 || n > MAX_FRAMES) { sync(); return; }
    const { w, h: hh } = size();
    const c = h('canvas', { width: String(w), height: String(hh) });
    const g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high';
    let maker = null;
    try {
      maker = new api.GifMaker(w, hh, Math.round(100 / fps), +colorSel.value);
      for (let i = 0; i < n; i++) {
        if (mine !== running) { status.replaceChildren(); return; }
        status.replaceChildren(msg('note', `Frame ${i + 1} of ${n}…`));
        await seek(Math.min(start + i / fps, video.duration - 0.001));
        g.drawImage(video, 0, 0, w, hh);
        maker.add(new Uint8Array(g.getImageData(0, 0, w, hh).data.buffer));
        if (i % 4 === 3) await SIT.tick();
      }
      const bytes = maker.finish(); maker = null;
      if (gif) URL.revokeObjectURL(gif.url);
      gif = { bytes, url: URL.createObjectURL(new Blob([bytes], { type: 'image/gif' })) };
      status.replaceChildren(msg('ok', `GIF made: ${n} frames, ${w} × ${hh} px, ${SIT.size(bytes.length)}.${bytes.length > 8e6 ? ' That is large for chat apps; try fewer frames a second, a smaller width or fewer colours.' : ''}`));
      const name = SIT.fileName(src.name.replace(/\.[^.]+$/, ''), 'video') + '.gif';
      result.replaceChildren(h('img', { src: gif.url, alt: 'The GIF', style: 'max-width:100%;border-radius:6px' }),
        h('div', { class: 'bar' }, h('button', { type: 'button', class: 'primary', onclick: () => SIT.save(gif.bytes, name, 'image/gif') }, 'Download GIF')));
    } catch (e) {
      status.replaceChildren(msg('bad', SIT.err(e)));
    } finally {
      if (maker) maker.free();
      sync(); // the button follows the current selection, not just "the build ended"
    }
  };

  const open = (f, sample) => {
    running++; // a GIF still being made from the previous video stops at its next frame
    if (src) URL.revokeObjectURL(src.url);
    if (!sample) SIT.ownData();
    src = { name: f.name || 'video', url: URL.createObjectURL(new Blob([f.bytes], { type: f.type || 'video/mp4' })), sample };
    result.replaceChildren();
    status.replaceChildren(msg('note', 'Opening the video…'));
    video.onloadedmetadata = async () => {
      // Videos recorded in a browser (WebM) often do not state their length until played to the
      // end: jump far ahead once so the browser works it out, then come back.
      if (!Number.isFinite(video.duration)) {
        await new Promise((ok) => { const f = () => { if (Number.isFinite(video.duration)) { video.removeEventListener('durationchange', f); ok(); } }; video.addEventListener('durationchange', f); video.currentTime = 1e7; setTimeout(ok, 4000); });
        video.currentTime = 0;
      }
      if (!Number.isFinite(video.duration)) { status.replaceChildren(msg('bad', 'The length of this video could not be read.')); return; }
      startIn.max = endIn.max = String(video.duration);
      startIn.value = '0';
      endIn.value = String(Math.min(video.duration, P.seconds || 5).toFixed(1));
      status.replaceChildren();
      sync();
    };
    video.onerror = () => status.replaceChildren(msg('bad', 'This browser cannot play this video. MP4 (H.264) and WebM open in every current browser; MOV from an iPhone opens in Safari.'));
    video.src = src.url;
  };

  [startIn, endIn].forEach((el) => el.addEventListener('input', sync));
  [widthSel, fpsSel].forEach((el) => el.addEventListener('change', sync));

  app.append(
    h('div', { class: 'bar' }, SIT.fileButton('Open a video', 'video/*,.mp4,.webm,.mov,.m4v', (f) => open(f, false), true),
      h('span', { class: 'sample' }, SIT.sampleHint('A short made-up sample clip is loaded to try.'))),
    video,
    h('div', { class: 'bar' }, h('span', { class: 'opt' }, 'From'), startIn, setStart, h('span', { class: 'opt' }, 'to'), endIn, setEnd, h('span', { class: 'opt' }, 'seconds')),
    h('div', { class: 'bar' }, widthSel, fpsSel, colorSel),
    info, limitNote,
    h('div', { class: 'bar' }, make),
    status, result,
    h('p', { class: 'sample' }, 'The video is played and turned into a GIF inside this tab; it is not uploaded. GIFs have at most 256 colours a frame, so smooth gradients can look banded: that is the format, not a fault.'));

  // A made-up sample: a few seconds of a moving shape, recorded from a canvas in this tab.
  const makeSample = async () => {
    const c = h('canvas', { width: '480', height: '270' });
    const g = c.getContext('2d');
    if (!c.captureStream || typeof MediaRecorder === 'undefined') return null;
    const stream = c.captureStream(24);
    const type = ['video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find((t) => MediaRecorder.isTypeSupported(t));
    if (!type) return null;
    const rec = new MediaRecorder(stream, { mimeType: type });
    const parts = [];
    rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    const done = new Promise((ok) => { rec.onstop = ok; });
    let t0 = performance.now(), raf = 0;
    const draw = () => {
      const t = (performance.now() - t0) / 1000;
      g.fillStyle = `hsl(${(t * 60) % 360} 60% 85%)`; g.fillRect(0, 0, 480, 270);
      g.fillStyle = '#c2185b'; g.beginPath(); g.arc(60 + ((t * 140) % 360), 135 + Math.sin(t * 4) * 60, 34, 0, 7); g.fill();
      g.fillStyle = '#1f3a8a'; g.font = '600 26px sans-serif'; g.fillText(`Sample clip · ${t.toFixed(1)} s`, 20, 250);
      raf = requestAnimationFrame(draw);
    };
    draw();
    rec.start(200);
    await new Promise((r) => setTimeout(r, 3000));
    rec.stop(); cancelAnimationFrame(raf); stream.getTracks().forEach((tr) => tr.stop());
    await done;
    const blob = new Blob(parts, { type: type.split(';')[0] });
    return { name: 'sample-clip.' + (type.includes('mp4') ? 'mp4' : 'webm'), type: blob.type, bytes: new Uint8Array(await blob.arrayBuffer()) };
  };
  status.replaceChildren(msg('note', 'Recording a short sample clip…'));
  makeSample().then((s) => { if (!src) { if (s) open(s, true); else status.replaceChildren(msg('note', 'Open a video to start.')); } })
    .catch(() => { if (!src) status.replaceChildren(msg('note', 'Open a video to start.')); });
});
