SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset;
  let doc = null; // {name, bytes, pdf, task, pages, sample}
  let cards = []; // in display order: {p, r, gone, canvas}
  let dragFrom = null;

  const grid = h('div', { class: 'pages', 'aria-label': 'Pages, in order' });
  const head = h('div');
  const status = h('div');
  const go = h('button', { type: 'button', class: 'primary', onclick: () => save() }, 'Download PDF');
  const outName = () => SIT.fileName(doc.name.replace(/\.pdf$/i, ''), 'document') + '-organized.pdf';

  const kept = () => cards.filter((c) => !c.gone);
  const summary = () => {
    const k = kept().length, del = cards.length - k, rot = kept().filter((c) => c.r % 360).length;
    const moved = kept().some((c, i, a) => i > 0 && c.p < a[i - 1].p);
    go.disabled = !k;
    go.textContent = k ? `Download PDF (${k} page${k === 1 ? '' : 's'})` : 'Keep at least one page';
    const bits = [];
    if (del) bits.push(`${del} deleted`);
    if (rot) bits.push(`${rot} rotated`);
    if (moved) bits.push('order changed');
    status.replaceChildren(msg('note', bits.length ? `Changes: ${bits.join(', ')}.` : 'No changes yet. Rotate, delete or move pages, then download.'));
  };

  const move = (i, j) => {
    if (j < 0 || j >= cards.length || i === j) return;
    const [c] = cards.splice(i, 1);
    cards.splice(j, 0, c);
    render();
  };

  const render = () => {
    grid.replaceChildren(...cards.map((c, i) => {
      if (c.canvas) c.canvas.style.transform = `rotate(${c.r}deg)`;
      const card = h('div', { class: 'pagecard' + (c.gone ? ' gone' : ''), draggable: 'true', 'aria-label': `Page ${c.p}${c.gone ? ', deleted' : ''}` },
        h('div', { class: 'thumbbox' }, c.canvas || h('span', { class: 'num' }, '…')),
        h('span', { class: 'num' }, `Page ${c.p}${c.r % 360 ? ` · ${((c.r % 360) + 360) % 360}°` : ''}${c.gone ? ' · deleted' : ''}`),
        h('span', { class: 'ctl' },
          h('button', { type: 'button', class: 'ico', title: 'Rotate left', 'aria-label': `Rotate page ${c.p} left`, onclick: () => { c.r -= 90; render(); } }, '↺'),
          h('button', { type: 'button', class: 'ico', title: 'Rotate right', 'aria-label': `Rotate page ${c.p} right`, onclick: () => { c.r += 90; render(); } }, '↻'),
          h('button', { type: 'button', class: c.gone ? null : 'ico', title: c.gone ? 'Restore' : 'Delete', 'aria-label': `${c.gone ? 'Restore' : 'Delete'} page ${c.p}`, onclick: () => { c.gone = !c.gone; render(); } }, c.gone ? 'Undo' : '✕')),
        h('span', { class: 'ctl' },
          h('button', { type: 'button', class: 'ico', title: 'Move earlier', 'aria-label': `Move page ${c.p} earlier`, disabled: i === 0, onclick: () => move(i, i - 1) }, '←'),
          h('button', { type: 'button', class: 'ico', title: 'Move later', 'aria-label': `Move page ${c.p} later`, disabled: i === cards.length - 1, onclick: () => move(i, i + 1) }, '→')));
      card.addEventListener('dragstart', (e) => { dragFrom = i; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', String(i)); } catch {} });
      card.addEventListener('dragover', (e) => { if (dragFrom !== null) { e.preventDefault(); e.stopPropagation(); card.classList.add('over'); } });
      card.addEventListener('dragleave', () => card.classList.remove('over'));
      card.addEventListener('drop', (e) => { e.preventDefault(); e.stopPropagation(); card.classList.remove('over'); const from = dragFrom; dragFrom = null; if (from !== null) move(from, i); });
      card.addEventListener('dragend', () => { dragFrom = null; });
      return card;
    }));
    summary();
  };

  const save = () => {
    const plan = kept().map((c) => ({ p: c.p, r: ((c.r % 360) + 360) % 360 }));
    try {
      const out = api.arrange(doc.bytes, JSON.stringify(plan));
      SIT.save(out, outName(), 'application/pdf');
      status.replaceChildren(msg('ok', `Saved ${outName()} (${plan.length} page${plan.length === 1 ? '' : 's'}, ${SIT.size(out.length)}).`));
    } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); }
  };

  const all = (fn) => () => { cards.forEach(fn); render(); };
  const toolbar = h('div', { class: 'bar' },
    h('button', { type: 'button', onclick: all((c) => { c.r -= 90; }) }, '↺ Rotate all left'),
    h('button', { type: 'button', onclick: all((c) => { c.r += 90; }) }, '↻ Rotate all right'),
    h('button', { type: 'button', onclick: () => { cards.reverse(); render(); } }, 'Reverse order'),
    h('button', { type: 'button', onclick: () => { cards.sort((a, b) => a.p - b.p); cards.forEach((c) => { c.r = 0; c.gone = false; }); render(); } }, 'Reset'));

  let runId = 0;
  const load = async (f, sample) => {
    const mine = ++runId;
    status.replaceChildren(msg('note', 'Opening…'));
    let opened;
    try { opened = await SIT.openPdf(f.bytes); } catch (e) { status.replaceChildren(msg('bad', e.message)); return; }
    if (doc && doc.task) doc.task.destroy();
    doc = { name: f.name, bytes: f.bytes, ...opened, pages: opened.pdf.numPages, sample };
    head.replaceChildren(h('dl', { class: 'kv' },
      h('dt', {}, 'File'), h('dd', {}, f.name, sample ? h('span', { class: 'tag', style: 'background:var(--ok-bg);color:var(--ok)' }, 'sample') : null),
      h('dt', {}, 'Pages'), h('dd', {}, String(doc.pages)), h('dt', {}, 'Size'), h('dd', {}, SIT.size(f.bytes.length))));
    if (doc.pages > 500) { status.replaceChildren(msg('bad', 'This PDF has more than 500 pages; split it first.')); return; }
    cards = Array.from({ length: doc.pages }, (_, i) => ({ p: i + 1, r: 0, gone: false, canvas: null }));
    render();
    for (const c of [...cards]) {
      if (mine !== runId) return;
      try { c.canvas = (await SIT.renderPage(doc.pdf, c.p, 120)).canvas; } catch { /* leave the placeholder */ }
      render();
      await SIT.tick();
    }
  };

  const hint = P.focus === 'delete' ? 'Click ✕ on the pages you do not want, then download. Undo brings a page back.'
    : P.focus === 'rotate' ? 'Click ↺ or ↻ on sideways pages, or rotate all at once, then download.'
      : 'Rotate with ↺ ↻, delete with ✕, and reorder by dragging a page or with ← →.';
  app.append(
    h('div', { class: 'bar' }, SIT.fileButton('Open a PDF', 'application/pdf,.pdf', (f) => load(f, false), true), h('span', { class: 'sample' }, SIT.sampleHint('A 6-page sample is loaded to try.'))),
    head,
    h('p', { class: 'sample' }, hint),
    toolbar,
    grid,
    status,
    h('div', { class: 'bar' }, go),
    h('p', { class: 'sample' }, 'Pages are copied, not re-rendered: text stays selectable and quality is unchanged. Rotation is saved in the PDF, so it shows the same in every reader.'));
  load({ name: 'sample.pdf', bytes: api.sample_pdf('Sample', 6) }, true);
});
