SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset;
  const SAMPLE = `# Community garden: spring plan

Planting starts on **Saturday 18 April**. Bring gloves; tools are in the shed.

## Jobs

- [x] Order compost
- [x] Fix the gate latch
- [ ] Mend the rain barrel
- [ ] Label the herb bed

## Beds

| Bed | Crop | Owner |
|-----|------|------:|
| 1 | Tomatoes | Amira |
| 2 | Beans and peas | Luc |
| 3 | Herbs | *open* |

> [!TIP]
> Water in the morning so leaves dry before evening.

Watering rota, as a quick script:

\`\`\`js
const rota = ['Amira', 'Luc', 'Priya'];
console.log(rota[new Date().getDay() % rota.length]);
\`\`\`

How a plot is assigned:

\`\`\`mermaid
flowchart LR
  A[Request a plot] --> B{Plot free?}
  B -- Yes --> C[Assign and add to rota]
  B -- No --> D[Waiting list]
\`\`\`

Questions? See https://example.com/garden or email garden@example.com.[^1]

[^1]: This plan is a made-up sample.
`;
  const input = h('textarea', { id: 'md', spellcheck: 'true', 'aria-label': 'Markdown', autocapitalize: 'sentences' });
  const preview = h('div', { class: 'mdprev', 'aria-label': 'Preview', tabindex: '0' });
  const htmlOut = h('textarea', { id: 'html', class: 'out', spellcheck: 'false', readonly: true, 'aria-label': 'HTML' });
  const stats = h('span', { class: 'sample', 'aria-live': 'polite' });
  const status = h('div');
  const note = h('div');
  let view = P.view === 'html' ? 'html' : 'preview';
  let last = null;

  const viewTabs = [['preview', 'Preview'], ['html', 'HTML']].map(([v, l]) => h('button', { type: 'button', 'data-view': v, onclick: () => { view = v; sync(); } }, l));
  const sync = () => {
    for (const t of viewTabs) { const on = t.dataset.view === view; t.classList.toggle('primary', on); t.setAttribute('aria-pressed', String(on)); }
    preview.hidden = view !== 'preview';
    htmlOut.hidden = view !== 'html';
  };

  const render = () => {
    const r = SIT.parse(api.convert(input.value, true));
    // Safe to place: the engine shows raw HTML as text, keeps only harmless bare tags, and limits
    // link and picture addresses. The frame's policy also blocks any script or outside request.
    preview.innerHTML = r.html;
    diagrams(preview);
    const exp = SIT.parse(api.convert(input.value, false));
    htmlOut.value = exp.html;
    last = exp;
    const n = r.headings.length;
    stats.textContent = `${r.words.toLocaleString()} words · ${r.minutes} min read · ${n} heading${n === 1 ? '' : 's'}${r.tasks[1] ? ` · ${r.tasks[0]} of ${r.tasks[1]} tasks done` : ''}`;
    const notes = [];
    if (r.escaped) notes.push(msg('note', `${r.escaped} HTML tag${r.escaped === 1 ? ' is' : 's are'} shown as text: only simple tags such as <br>, <kbd> and <details>, without attributes, are kept.`));
    if (r.images && /Picture: /.test(r.html)) notes.push(msg('note', 'Pictures from other websites are shown as a placeholder here; they appear in the HTML you copy or save.'));
    note.replaceChildren(...notes);
    if (view === 'html') status.replaceChildren(msg('ok', `Converted to HTML: ${exp.html.length.toLocaleString()} characters.`));
    else status.replaceChildren();
  };

  // ---------- Mermaid diagrams ----------
  // Loaded from this site only when a document has a ```mermaid block; Mermaid then loads just the
  // code for the diagram types used. Strict mode: no scripts or click handlers in diagrams.
  let mermaidP = null;
  const svgCache = new Map(); // diagram source -> {svg} or {error}
  // The path comes from mermaid-boot.js, a module, which runs after the first render: wait for it.
  // A failed load is not kept, so the next render tries again.
  const bootReady = () => new Promise((r) => (self.__SIT_MERMAID || document.readyState === 'complete' ? r() : addEventListener('load', r, { once: true })));
  const loadMermaid = () => (mermaidP ||= bootReady().then(() => {
    if (!self.__SIT_MERMAID) throw new Error('the diagram engine is not part of this page');
    // A full URL: this script is loaded without CORS, so import() here has no base URL to resolve
    // a path against. (The module itself is served with CORS, as the frame's origin is opaque.)
    return import(new URL(self.__SIT_MERMAID, location.href).href);
  }).then((m) => {
    const mm = m.default;
    mm.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'default', fontFamily: 'Helvetica, Arial, sans-serif' });
    return mm;
  }).catch((e) => { mermaidP = null; throw e; }));
  let diagramRun = 0, diagramN = 0;
  const diagrams = async (root) => {
    const blocks = [...root.querySelectorAll('pre > code.language-mermaid')];
    if (!blocks.length) return;
    const mine = ++diagramRun;
    let mm;
    try {
      if (!mermaidP) diagramNote.replaceChildren(msg('note', 'Loading the diagram engine (only this once)…'));
      mm = await loadMermaid();
      diagramNote.replaceChildren();
    } catch (e) { diagramNote.replaceChildren(msg('bad', 'The diagram engine could not be loaded: ' + SIT.err(e))); return; }
    for (const code of blocks) {
      if (mine !== diagramRun) return;
      const src = code.textContent;
      if (!svgCache.has(src)) {
        try { svgCache.set(src, { svg: (await mm.render(`sitdiagram${++diagramN}`, src)).svg }); }
        catch (e) { svgCache.set(src, { error: String((e && e.message) || e).split('\n')[0] }); }
        if (svgCache.size > 50) svgCache.delete(svgCache.keys().next().value);
      }
      if (mine !== diagramRun || !code.isConnected) return;
      const got = svgCache.get(src);
      const box = h('div', { class: 'mddiagram' });
      if (got.svg) box.innerHTML = got.svg;
      else box.append(h('pre', {}, h('code', {}, src)), msg('bad', `This diagram has an error: ${got.error}`));
      code.parentElement.replaceWith(box);
    }
  };
  const diagramNote = h('div');

  // The HTML page to save, with each mermaid block replaced by its drawing (as SVG).
  const svgFor = async (src) => {
    if (!svgCache.has(src)) {
      try { const mm = await loadMermaid(); svgCache.set(src, { svg: (await mm.render(`sitdiagram${++diagramN}`, src)).svg }); }
      catch (e) { svgCache.set(src, { error: String((e && e.message) || e) }); }
    }
    return svgCache.get(src);
  };
  const pageWithDiagrams = async () => {
    const html = api.page(input.value);
    if (!/class="language-mermaid"/.test(html)) return html;
    // Parsed, not run: DOMParser documents never execute scripts.
    const out = new DOMParser().parseFromString(html, 'text/html');
    for (const code of [...out.querySelectorAll('pre > code.language-mermaid')]) {
      const got = await svgFor(code.textContent);
      if (!got.svg) continue; // a diagram with an error stays as its code
      const box = out.createElement('div');
      box.className = 'diagram';
      box.innerHTML = got.svg;
      code.parentElement.replaceWith(box);
    }
    return '<!doctype html>\n' + out.documentElement.outerHTML;
  };

  // ---------- Save as PDF ----------
  // The browser's own print engine: real fonts, selectable text, links, diagrams. Only the
  // document is printed (see .printdoc in shell.css); the person chooses "Save as PDF".
  const printPdf = async () => {
    await diagrams(preview);
    // The preview's own nodes are moved, not copied: a copy would repeat each diagram's ids, and
    // arrowheads (url(#…)) would point at the hidden original.
    const doc = h('div', { class: 'printdoc mdprev' });
    doc.append(...preview.childNodes);
    document.body.append(doc);
    document.documentElement.classList.add('printing');
    const oldTitle = document.title;
    document.title = baseName();
    const done = () => { if (!doc.isConnected) return; preview.append(...doc.childNodes); doc.remove(); document.documentElement.classList.remove('printing'); document.title = oldTitle; };
    addEventListener('afterprint', done, { once: true });
    try { print(); } catch { done(); }
    // Browsers that do not send afterprint (or block printing) still get the page back.
    setTimeout(() => { if (doc.isConnected && !matchMedia('print').matches) done(); }, 60000);
    status.replaceChildren(msg('note', 'In the print window, choose “Save as PDF” (or “Microsoft Print to PDF”) as the printer.'));
  };

  // Links in the preview: in-page anchors scroll; others are shown, not followed (the frame
  // has no business navigating away).
  preview.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a) return;
    e.preventDefault();
    const href = a.getAttribute('href') || '';
    if (href.startsWith('#') && href.length > 1) {
      const id = decodeURIComponent(href.slice(1));
      const el = [...preview.querySelectorAll('[id]')].find((x) => x.id === id);
      if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' });
      return;
    }
    status.replaceChildren(msg('note', `Link to ${href}. Links work in the HTML you copy or save; this preview does not open them.`));
  });

  // Toolbar: wrap the selection, or insert at the start of the line.
  const wrap = (before, after = before, placeholder = 'text') => {
    const s = input.selectionStart, e = input.selectionEnd;
    const sel = input.value.slice(s, e) || placeholder;
    input.setRangeText(before + sel + after, s, e, 'select');
    input.setSelectionRange(s + before.length, s + before.length + sel.length);
    input.focus(); changed();
  };
  const linePrefix = (prefix) => {
    const s = input.selectionStart, e = input.selectionEnd;
    const start = input.value.lastIndexOf('\n', s - 1) + 1;
    const block = input.value.slice(start, e);
    const lines = block.split('\n').map((l) => prefix + l).join('\n');
    input.setRangeText(lines, start, e, 'end');
    input.focus(); changed();
  };
  const insert = (text) => { input.setRangeText(text, input.selectionStart, input.selectionEnd, 'end'); input.focus(); changed(); };
  const tool = (label, title, fn) => h('button', { type: 'button', title, 'aria-label': title, onclick: fn }, label);
  const toolbar = h('div', { class: 'bar mdtools' },
    tool('B', 'Bold', () => wrap('**')),
    tool('I', 'Italic', () => wrap('*')),
    tool('H', 'Heading', () => linePrefix('## ')),
    tool('Link', 'Link', () => wrap('[', '](https://)', 'link text')),
    tool('• List', 'Bulleted list', () => linePrefix('- ')),
    tool('☐ Task', 'Task list', () => linePrefix('- [ ] ')),
    tool('Quote', 'Quote', () => linePrefix('> ')),
    tool('Code', 'Code', () => (input.value.slice(input.selectionStart, input.selectionEnd).includes('\n') ? wrap('```\n', '\n```', 'code') : wrap('`'))),
    tool('Table', 'Table', () => insert('\n| Column | Column |\n|--------|--------|\n| Cell   | Cell   |\n')));

  let t;
  const changed = () => { SIT.ownData(); clearTimeout(t); t = setTimeout(render, 150); };
  input.addEventListener('input', changed);
  input.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'b' || e.key === 'i')) { e.preventDefault(); wrap(e.key === 'b' ? '**' : '*'); }
  });

  const baseName = () => SIT.fileName((last && last.title) || 'document', 'document');
  app.append(
    h('div', { class: 'bar' },
      SIT.fileButton('Open .md', '.md,.markdown,.txt,text/markdown,text/plain', (f) => { input.value = f.text; render(); }),
      h('span', { class: 'grow' }),
      h('button', { type: 'button', onclick: (e) => SIT.copy(htmlOut.value, e.target) }, 'Copy HTML'),
      h('button', { type: 'button', onclick: () => SIT.save(input.value, baseName() + '.md', 'text/markdown') }, 'Save .md'),
      h('button', { type: 'button', onclick: async () => SIT.save(await pageWithDiagrams(), baseName() + '.html', 'text/html') }, 'Save .html'),
      h('button', { type: 'button', class: 'primary', onclick: () => printPdf() }, 'Save as PDF')),
    toolbar,
    h('p', { class: 'sample' }, SIT.sampleHint('A made-up sample is loaded. Type over it or open your own .md file.')),
    h('div', { class: 'two mdtwo' }, input, h('div', { class: 'mdright' }, h('div', { class: 'bar' }, viewTabs, h('span', { class: 'grow' }), stats), preview, htmlOut)),
    diagramNote, note, status,
    h('p', { class: 'sample' }, 'GitHub-flavoured Markdown: tables, task lists, ~~strikethrough~~, footnotes, alerts and bare links, and Mermaid diagrams in ```mermaid blocks (flowcharts, sequence, Gantt, pie and more). Raw HTML is shown as text, so nothing pasted can run. Saved .html and PDF files include the diagrams; copied HTML keeps them as mermaid code.'));
  input.value = P.sample || SAMPLE;
  sync();
  render();
});
