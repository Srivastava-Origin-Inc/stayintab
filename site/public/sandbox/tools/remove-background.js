SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset;
  const aiAllowed = P.ai !== false;
  let src = null; // {name, w, h, rgba, sample}
  let auto = null; // RGBA from the chosen mode, before touch-ups
  let edits = null; // per pixel: 0 untouched, 1 erased, 2 restored
  let det = null; // AI model result (320 x 320) for the current picture
  let mode = P.mode || (aiAllowed ? 'ai' : 'plain');
  let picked = ''; // plain mode: colour chosen by clicking, '' = automatic
  let aiReady = false;
  let brush = 'off';
  const undo = [];

  // ---------- Controls ----------
  const MODES = [['ai', 'Photo (AI)'], ['plain', 'Plain background'], ['paper', 'Paper: signature, stamp, document']].filter(([k]) => k !== 'ai' || aiAllowed);
  const tabs = MODES.map(([k, l]) => h('button', { type: 'button', 'data-m': k, onclick: () => { mode = k; sync(); if (k !== 'ai' || det) run(); else showOriginal(); } }, l));
  const tol = h('input', { type: 'range', id: 'tol', min: '0', max: '100', value: '30', 'aria-label': 'Tolerance' });
  const tolOut = h('span', { class: 'mono' }, '30');
  const tolLabel = h('label', { class: 'opt', for: 'tol' }, 'Tolerance');
  const tolRow = h('div', { class: 'bar' }, tolLabel, tol, tolOut);
  const everywhere = h('input', { type: 'checkbox', id: 'everywhere' });
  const pickedSw = h('span', { class: 'pickedsw', title: 'Background colour being removed' });
  const autoBtn = h('button', { type: 'button', onclick: () => { picked = ''; run(); } }, 'Auto');
  const ink = h('select', { id: 'ink', 'aria-label': 'Ink colour' }, [['', 'Keep ink colour'], ['#111111', 'Black ink'], ['#1a3d9e', 'Blue ink']].map(([v, l]) => h('option', { value: v }, l)));
  const refine = h('input', { type: 'checkbox', id: 'refine', checked: true });
  const fill = h('input', { type: 'checkbox', id: 'fill', checked: true });
  const level = h('input', { type: 'range', id: 'level', min: '-100', max: '100', value: '0', 'aria-label': 'Keep more or remove more' });
  const aiGo = h('button', { type: 'button', class: 'primary', onclick: () => run(true) }, 'Remove background with AI');
  const plainRow = h('div', { class: 'bar' }, h('span', { class: 'opt' }, 'Removing'), pickedSw, autoBtn, h('span', { class: 'sample' }, 'or click the background in the picture'), h('label', { class: 'opt' }, everywhere, 'Also inside shapes'));
  const paperRow = h('div', { class: 'bar' }, ink);
  const aiTune = h('div', {},
    h('div', { class: 'bar' }, h('span', { class: 'opt' }, 'Keep more'), level, h('span', { class: 'opt' }, 'Remove more')),
    h('div', { class: 'bar' }, h('label', { class: 'opt' }, fill, 'Fill gaps inside the subject'), h('label', { class: 'opt' }, refine, 'Refine edges (hair, fur)')));
  const aiRow = h('div', {},
    h('div', { class: 'bar' }, aiGo),
    aiTune,
    h('p', { class: 'sample' }, 'The AI model runs in this tab. The first use downloads it once (about 6.5 MB); then each photo takes a few seconds. If part of the person goes missing, such as a white shirt, slide towards Keep more or paint it back with Restore below.'));

  // Touch-up brushes, for every mode.
  const brushBtns = [['off', 'Move'], ['restore', 'Restore'], ['erase', 'Erase']].map(([k, l]) => h('button', { type: 'button', 'data-b': k, onclick: () => { brush = k; syncBrush(); paint(); } }, l));
  const size = h('input', { type: 'range', id: 'brush', min: '4', max: '160', value: '40', 'aria-label': 'Brush size' });
  const undoBtn = h('button', { type: 'button', onclick: () => { if (undo.length) { edits = undo.pop(); render(); } } }, 'Undo');
  const clearBtn = h('button', { type: 'button', onclick: () => { if (edits && edits.some((v) => v)) { undo.push(edits.slice()); edits.fill(0); render(); } } }, 'Clear touch-ups');
  const brushRow = h('div', {},
    h('div', { class: 'bar' }, h('span', { class: 'opt' }, 'Touch up'), brushBtns, h('label', { class: 'opt', for: 'brush' }, 'Size'), size, undoBtn, clearBtn),
    h('p', { class: 'sample', id: 'brushhint' }));
  const brushHint = brushRow.querySelector('#brushhint');

  const outBg = h('select', { id: 'outbg', 'aria-label': 'Background in the saved picture' }, [['', 'Transparent (PNG)'], ['#ffffff', 'White (JPG)'], ['custom', 'Colour (JPG)…']].map(([v, l]) => h('option', { value: v }, l)));
  const outColor = h('input', { type: 'color', value: '#e8f0ff', 'aria-label': 'Background colour for the saved picture' });
  const view = h('canvas', { class: 'bgview', 'aria-label': 'Result. Use Restore or Erase to touch it up; in plain mode, click the background to choose the colour to remove.' });
  const showOrig = h('button', { type: 'button' }, 'Hold to see original');
  const status = h('div');
  const dl = h('button', { type: 'button', class: 'primary', onclick: () => save() }, 'Download');

  const sync = () => {
    tabs.forEach((t) => t.classList.toggle('primary', t.dataset.m === mode));
    plainRow.hidden = mode !== 'plain'; paperRow.hidden = mode !== 'paper'; aiRow.hidden = mode !== 'ai'; tolRow.hidden = mode === 'ai';
    aiTune.hidden = !det;
    tolLabel.textContent = mode === 'paper' ? 'Keep faint strokes' : 'Tolerance';
    outColor.hidden = outBg.value !== 'custom';
  };
  const syncBrush = () => {
    brushBtns.forEach((b) => b.classList.toggle('primary', b.dataset.b === brush));
    view.classList.toggle('brushing', brush !== 'off');
    brushHint.textContent = brush === 'restore' ? 'Paint over parts that went missing to bring them back. The original shows faintly so you can see them.'
      : brush === 'erase' ? 'Paint over leftover background to remove it.'
        : 'Choose Restore or Erase to paint corrections onto the result.';
  };

  // ---------- Drawing ----------
  const resCanvas = h('canvas');
  let resImg = null;
  const ghost = h('canvas');
  // Result = automatic cut-out with touch-ups applied.
  const render = () => {
    if (!src || !auto) return;
    resCanvas.width = src.w; resCanvas.height = src.h;
    resImg = new ImageData(new Uint8ClampedArray(auto), src.w, src.h);
    const d = resImg.data;
    for (let i = 0; i < edits.length; i++) if (edits[i]) d[i * 4 + 3] = edits[i] === 2 ? src.rgba[i * 4 + 3] : 0;
    resCanvas.getContext('2d').putImageData(resImg, 0, 0);
    paint();
  };
  const paint = (original) => {
    if (!src) return;
    view.width = src.w; view.height = src.h;
    const g = view.getContext('2d');
    g.clearRect(0, 0, src.w, src.h);
    if (original || !auto) { g.drawImage(ghost, 0, 0); return; }
    const bg = outBg.value === 'custom' ? outColor.value : outBg.value;
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, src.w, src.h); }
    if (brush !== 'off') { g.globalAlpha = 0.3; g.drawImage(ghost, 0, 0); g.globalAlpha = 1; }
    g.drawImage(resCanvas, 0, 0);
  };

  // Painting: circles along the pointer's path, in picture pixels.
  let stroke = null;
  const toImg = (e) => { const r = view.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * src.w, ((e.clientY - r.top) / r.height) * src.h, src.w / r.width]; };
  const dab = (x, y, rad) => {
    const v = brush === 'restore' ? 2 : 1;
    const d = resImg.data;
    const x0 = Math.max(0, Math.floor(x - rad)), x1 = Math.min(src.w - 1, Math.ceil(x + rad));
    const y0 = Math.max(0, Math.floor(y - rad)), y1 = Math.min(src.h - 1, Math.ceil(y + rad));
    for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
      if ((xx - x) ** 2 + (yy - y) ** 2 > rad * rad) continue;
      const i = yy * src.w + xx;
      edits[i] = v;
      d[i * 4 + 3] = v === 2 ? src.rgba[i * 4 + 3] : 0;
    }
    return [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
  };
  let frame = 0;
  const flush = (box) => {
    resCanvas.getContext('2d').putImageData(resImg, 0, 0, box[0], box[1], box[2], box[3]);
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; paint(); });
  };
  view.addEventListener('pointerdown', (e) => {
    if (!src || !auto) return;
    if (brush === 'off') return pick(e);
    e.preventDefault(); view.setPointerCapture(e.pointerId);
    undo.push(edits.slice()); if (undo.length > 20) undo.shift();
    const [x, y, k] = toImg(e);
    stroke = { x, y, rad: (+size.value / 2) * k };
    flush(dab(x, y, stroke.rad));
  });
  view.addEventListener('pointermove', (e) => {
    if (!stroke) return;
    const [x, y] = toImg(e);
    const dist = Math.hypot(x - stroke.x, y - stroke.y), steps = Math.max(1, Math.ceil(dist / (stroke.rad / 3)));
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let s = 1; s <= steps; s++) {
      const [bx, by, bw, bh] = dab(stroke.x + ((x - stroke.x) * s) / steps, stroke.y + ((y - stroke.y) * s) / steps, stroke.rad);
      x0 = Math.min(x0, bx); y0 = Math.min(y0, by); x1 = Math.max(x1, bx + bw); y1 = Math.max(y1, by + bh);
    }
    stroke.x = x; stroke.y = y;
    flush([x0, y0, x1 - x0, y1 - y0]);
  });
  const endStroke = () => { stroke = null; };
  view.addEventListener('pointerup', endStroke); view.addEventListener('pointercancel', endStroke);

  // Plain mode without a brush: click the picture to pick the colour to remove.
  const pick = (e) => {
    if (mode !== 'plain') return;
    const [x, y] = toImg(e).map(Math.floor);
    const i = (y * src.w + x) * 4;
    picked = '#' + [0, 1, 2].map((c) => src.rgba[i + c].toString(16).padStart(2, '0')).join('');
    run();
  };

  const showOriginal = () => {
    auto = null; dl.disabled = true; sync(); paint(true);
    status.replaceChildren(msg('note', 'Press “Remove background with AI” to cut out the subject.'));
  };

  // ---------- Running a mode ----------
  let timer, runId = 0;
  const run = (now) => { clearTimeout(timer); timer = setTimeout(go, now ? 0 : 60); };
  // The AI engine, in a background worker when the browser allows, so the tool stays drawn and
  // responsive while the model runs. Every call is async.
  const aiEngine = () => SIT.workerEngine('sit-bgai', 'sitAi', ['warm_up', 'detect', 'compose']);
  const composeAi = async (ai) => {
    const alpha = await ai.compose(src.rgba, src.w, src.h, det, JSON.stringify({ refine: refine.checked, fill: fill.checked, level: +level.value / 100 }));
    const out = new Uint8Array(src.rgba);
    for (let i = 0; i < alpha.length; i++) out[i * 4 + 3] = (out[i * 4 + 3] * alpha[i]) / 255;
    return out;
  };
  const go = async () => {
    if (!src) return;
    const mine = ++runId;
    tolOut.textContent = tol.value;
    try {
      if (mode === 'ai') {
        aiGo.disabled = true;
        aiGo.textContent = aiReady ? 'Finding the subject…' : 'Loading the AI model…';
        if (!aiReady) {
          status.replaceChildren(msg('note', 'Downloading the AI model (about 6.5 MB, only the first time)…'));
          await SIT.settle();
          const { calls, inWorker } = await aiEngine();
          status.replaceChildren(msg('note', 'Starting the model…'));
          if (!inWorker) await SIT.settle();
          await calls.warm_up(); aiReady = true;
        }
        const { calls: ai, inWorker } = await aiEngine();
        if (mine !== runId) return;
        let took = '';
        if (!det) {
          status.replaceChildren(msg('note', 'Finding the subject… this takes a few seconds.'));
          aiGo.textContent = 'Finding the subject…';
          if (!inWorker) await SIT.settle();
          const t0 = performance.now();
          const forSrc = src;
          const found = await ai.detect(src.rgba, src.w, src.h);
          // Another picture opened meanwhile: this result is for the old one.
          if (src !== forSrc) return;
          det = found;
          took = ` in ${((performance.now() - t0) / 1000).toFixed(1)} s`;
          if (mine !== runId) return;
        }
        const composed = await composeAi(ai);
        if (mine !== runId) return;
        auto = composed;
        status.replaceChildren(msg('ok', `Done${took}, in this tab. Check the edges. Something missing? Slide towards Keep more, or use Restore below.`));
      } else {
        status.replaceChildren(msg('note', 'Working…')); await SIT.tick();
        const opts = { mode, tolerance: +tol.value, color: picked, everywhere: everywhere.checked, ink: ink.value };
        auto = api.remove_bg(src.rgba, src.w, src.h, JSON.stringify(opts));
        if (mine !== runId) return;
        let clear = 0; for (let i = 3; i < auto.length; i += 4) if (auto[i] < 8) clear++;
        const pct = Math.round((clear / (src.w * src.h)) * 100);
        pickedSw.style.cssText = `background:${picked || 'linear-gradient(135deg,#fff 45%,#999 55%)'}`;
        status.replaceChildren(msg(pct > 2 && pct < 98 ? 'ok' : 'note', pct >= 98 ? 'Almost everything was removed: lower the tolerance, or click the actual background colour.'
          : pct <= 2 ? `Nothing much was removed: raise the tolerance${aiAllowed ? ', try Photo (AI)' : ''}, or click the background colour in the picture.`
            : `${pct}% of the picture is now transparent. Hold the button to compare with the original.`));
      }
      dl.disabled = false; sync(); render();
    } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); }
    finally { aiGo.disabled = false; aiGo.textContent = 'Remove background with AI'; }
  };

  showOrig.addEventListener('pointerdown', () => paint(true));
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => showOrig.addEventListener(ev, () => paint()));
  tol.addEventListener('input', () => run());
  [everywhere, ink].forEach((el) => el.addEventListener('change', () => run()));
  [refine, fill].forEach((el) => el.addEventListener('change', () => { if (det) run(true); }));
  level.addEventListener('input', () => { if (det) run(); });
  [outBg, outColor].forEach((el) => el.addEventListener('input', () => { sync(); paint(); }));

  const save = () => {
    if (!auto) return;
    const bg = outBg.value === 'custom' ? outColor.value : outBg.value;
    const fmt = bg ? 'jpeg' : 'png';
    try {
      const rgba = new Uint8Array(resImg.data.buffer.slice(0));
      const bytes = api.process(rgba, src.w, src.h, JSON.stringify({ format: fmt, quality: 92, background: bg || '#ffffff', progressive: true }));
      const name = src.name.replace(/\.[^.]+$/, '') + (bg ? '-new-background.jpg' : '-no-background.png');
      SIT.save(bytes, name, SIT.typeFor[fmt]);
      status.replaceChildren(msg('ok', `Saved ${name} (${SIT.size(bytes.length)}).`));
    } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); }
  };

  const load = async (f, sample) => {
    try {
      const d = await SIT.decodeImage(f.bytes, f.type || '');
      // Up to 2400 px on the long side keeps it quick; larger pictures are scaled down for the result.
      const k = Math.min(1, 2400 / Math.max(d.w, d.h));
      const c = h('canvas', { width: String(Math.round(d.w * k)), height: String(Math.round(d.h * k)) });
      c.getContext('2d').drawImage(d.bitmap, 0, 0, c.width, c.height);
      src = { name: f.name, w: c.width, h: c.height, rgba: new Uint8Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer), sample };
      ghost.width = src.w; ghost.height = src.h; ghost.getContext('2d').drawImage(c, 0, 0);
      picked = ''; det = null; auto = null; edits = new Uint8Array(src.w * src.h); undo.length = 0;
      label.replaceChildren(f.name, sample ? h('span', { class: 'tag', style: 'background:var(--ok-bg);color:var(--ok)' }, 'sample') : '',
        h('span', { class: 'sample' }, ` ${d.w} × ${d.h}${k < 1 ? ` (working at ${c.width} × ${c.height})` : ''}`));
      sync();
      // AI mode runs straight away for your own photos; the sample waits for the button so the
      // model is downloaded only by people who use it.
      if (mode === 'ai' && sample && !aiReady) showOriginal(); else run(true);
    } catch (e) { status.replaceChildren(msg('bad', e.message)); }
  };
  const label = h('span', { class: 'fn', style: 'font-weight:600' });

  app.append(
    h('div', { class: 'bar' }, SIT.fileButton('Open an image', 'image/*', (f) => load(f, false), true), label),
    h('div', { class: 'bar' }, tabs),
    tolRow, plainRow, paperRow, aiRow,
    h('div', { class: 'stagewrap' }, view),
    brushRow,
    h('div', { class: 'bar', style: 'margin-top:8px' }, showOrig, outBg, outColor, dl),
    status,
    h('p', { class: 'sample' }, aiAllowed
      ? 'Photo (AI) finds the main subject (a person, pet or product) with a small AI model running in your browser. Plain and Paper need no AI and are instant: best for logos on a plain backdrop and for signatures or stamps on paper. The sample picture is made up.'
      : 'Works without AI, so it is quick and private, and best for logos, product photos and screenshots on a plain background, and for signatures, stamps and documents on paper. The sample picture is made up.'));
  sync(); syncBrush();

  // Sample: a made-up product shot. On the AI page, set on a busy table so plain removal would
  // struggle; elsewhere on a plain backdrop.
  const c = h('canvas', { width: '900', height: '640' });
  const g = c.getContext('2d');
  if (mode === 'ai') {
    const wall = g.createLinearGradient(0, 0, 0, 420); wall.addColorStop(0, '#9fb7c9'); wall.addColorStop(1, '#d9e2e8');
    g.fillStyle = wall; g.fillRect(0, 0, 900, 430);
    for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.18)' : 'rgba(0,0,0,.05)'; g.fillRect(i * 100, 0, 50, 430); }
    for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#8a5a3a' : '#7a4e33'; g.fillRect(0, 430 + i * 18, 900, 18); }
    g.fillStyle = '#3f7d4a'; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(120 + Math.sin(i) * 40, 250 + i * 12, 60, 18, i * 0.7, 0, 7); g.fill(); }
    g.fillStyle = '#b5652e'; g.fillRect(80, 330, 90, 110);
  } else {
    const bgr = g.createLinearGradient(0, 0, 900, 640); bgr.addColorStop(0, '#f1f1ef'); bgr.addColorStop(1, '#e6e6e3');
    g.fillStyle = bgr; g.fillRect(0, 0, 900, 640);
  }
  g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(440, 500, 170, 22, 0, 0, 7); g.fill();
  g.fillStyle = '#c2185b'; g.beginPath(); g.roundRect(310, 170, 260, 320, 28); g.fill();
  g.lineWidth = 46; g.strokeStyle = '#c2185b'; g.beginPath(); g.arc(578, 330, 78, -Math.PI / 2, Math.PI / 2); g.stroke();
  g.fillStyle = '#ffffff'; g.font = '700 54px sans-serif'; g.fillText('Mug', 370, 350);
  g.fillStyle = '#a3124f'; g.fillRect(310, 190, 260, 14);
  SIT.canvasBytes(c, 'image/png').then((bytes) => { if (!src) load({ name: 'sample-mug.png', type: 'image/png', bytes }, true); });
});
