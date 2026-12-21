SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset;
  const NAMES = { html: 'HTML', css: 'CSS', js: 'JavaScript' };
  const EXT = { html: 'html', css: 'css', js: 'js' };
  const TYPE = { html: 'text/html', css: 'text/css', js: 'text/javascript' };
  const SAMPLES = {
    html: '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><title>Sample shop</title>\n<style>body{font-family:system-ui;margin:0}.card{padding:16px;border:1px solid #ddd}</style></head>\n<body><header><h1>Maple   Street  Bakery</h1><nav><a href="/">Home</a> | <a href="/menu">Menu</a></nav></header>\n<main><section class="card"><h2>Today</h2><p>Fresh <b>sourdough</b> and   cinnamon buns, baked at 6 a.m.</p>\n<ul><li>Sourdough loaf, $7</li><li>Cinnamon bun, $4</li></ul></section>\n<pre>Open  7 a.m. – 3 p.m.\nClosed Mondays</pre></main>\n<script>document.querySelector("h1").addEventListener("click",()=>{alert("Hello!")})</script></body></html>\n',
    css: '/* Sample styles */\n:root{--brand:#c2185b;--gap:16px}\nbody{margin:0;font:16px/1.5 system-ui,sans-serif;color:#1b1f24}\n.card,.panel>header{padding:var(--gap);border:1px solid #ddd;border-radius:8px}\n.card:hover{box-shadow:0 2px 8px rgb(0 0 0 / .15)}\n@media (min-width:720px){.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:calc(var(--gap) * 2)}}\n',
    js: '// Sample: totals for a small order\nconst prices={bread:7,bun:4,coffee:3.5}\nfunction total(items,taxRate=0.13){let sum=0;for(const [name,qty] of Object.entries(items)){if(!(name in prices))throw new Error(`Unknown item: ${name}`);sum+=prices[name]*qty}\nreturn Math.round(sum*(1+taxRate)*100)/100}\nconsole.log(total({bread:1,bun:2}))\n',
  };
  let lang = ['html', 'css', 'js'].includes(P.lang) ? P.lang : 'html';
  let mode = P.mode === 'minify' ? 'minify' : 'format';
  const input = h('textarea', { id: 'in', spellcheck: 'false', 'aria-label': 'Code to format or minify', autocapitalize: 'off', autocomplete: 'off' });
  const out = h('textarea', { id: 'out', class: 'out', spellcheck: 'false', readonly: true, 'aria-label': 'Result' });
  const indent = h('select', { id: 'indent', 'aria-label': 'Indent' }, [['2', '2 spaces'], ['4', '4 spaces'], ['0', 'Tabs']].map(([v, l]) => h('option', { value: v }, l)));
  const inline = h('input', { type: 'checkbox', id: 'inline', checked: true });
  const comments = h('input', { type: 'checkbox', id: 'comments', checked: true });
  const inlineOpt = h('label', { class: 'opt' }, inline, ' Also <script> and <style>');
  const commentOpt = h('label', { class: 'opt' }, comments, ' Remove comments');
  const status = h('div');
  let sample = true;

  const langTabs = ['html', 'css', 'js'].map((l) => h('button', { type: 'button', 'data-lang': l, onclick: () => setLang(l) }, NAMES[l]));
  const formatBtn = h('button', { type: 'button', onclick: () => run('format') }, 'Format');
  const minifyBtn = h('button', { type: 'button', onclick: () => run('minify') }, 'Minify');
  const kb = (n) => (n < 1024 ? `${n} bytes` : `${(n / 1024).toFixed(1)} KB`);

  const sync = () => {
    for (const t of langTabs) { const on = t.dataset.lang === lang; t.classList.toggle('primary', on); t.setAttribute('aria-pressed', String(on)); }
    formatBtn.classList.toggle('primary', mode === 'format'); minifyBtn.classList.toggle('primary', mode === 'minify');
    formatBtn.setAttribute('aria-pressed', String(mode === 'format')); minifyBtn.setAttribute('aria-pressed', String(mode === 'minify'));
    inlineOpt.hidden = lang !== 'html';
    commentOpt.hidden = !(lang === 'html' && mode === 'minify');
    indent.hidden = mode !== 'format';
  };

  const run = (m) => {
    if (m) mode = m;
    sync();
    const src = input.value;
    const r = SIT.parse(mode === 'format' ? api.format(lang, src, +indent.value, inline.checked) : api.minify(lang, src, comments.checked, inline.checked));
    if (!r.ok) { out.value = ''; status.replaceChildren(msg('bad', r.error)); return; }
    out.value = r.output;
    const what = NAMES[lang];
    if (mode === 'format') {
      const lines = r.output.split('\n').length - 1;
      status.replaceChildren(msg('ok', `Formatted: ${lines.toLocaleString()} lines. Checked against your ${what}: only whitespace changed.`));
    } else {
      const saved = r.before ? Math.max(0, Math.round((1 - r.after / r.before) * 1000) / 10) : 0;
      status.replaceChildren(msg('ok', `Minified: ${kb(r.before)} → ${kb(r.after)}, ${saved}% smaller. Checked against your ${what}: only whitespace${lang === 'html' && !comments.checked ? '' : ' and comments'} removed.`));
    }
  };

  const setLang = (l) => {
    if (l === lang) return;
    lang = l;
    if (sample || !input.value.trim()) { input.value = SAMPLES[lang]; sample = true; }
    run();
  };

  [indent, inline, comments].forEach((el) => el.addEventListener('change', () => run()));
  let t; input.addEventListener('input', () => { sample = false; SIT.ownData(); clearTimeout(t); t = setTimeout(() => run(), 350); });
  // Tab inserts a tab character instead of leaving the box (Escape, then Tab, moves on).
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab' || e.shiftKey || input.dataset.esc) { if (e.key === 'Escape') input.dataset.esc = '1'; return; }
    e.preventDefault();
    const s = input.selectionStart, en = input.selectionEnd;
    input.setRangeText('\t', s, en, 'end');
    input.dispatchEvent(new Event('input'));
  });
  input.addEventListener('blur', () => { delete input.dataset.esc; });

  const guess = (name, text) => {
    if (/\.css$/i.test(name)) return 'css';
    if (/\.(m?js|cjs|jsx?)$/i.test(name)) return 'js';
    if (/\.html?$/i.test(name)) return 'html';
    return /^\s*</.test(text) ? 'html' : lang;
  };

  app.append(
    h('div', { class: 'bar' }, langTabs, h('span', { class: 'grow' }), formatBtn, minifyBtn),
    h('div', { class: 'bar' },
      SIT.fileButton('Open file', '.html,.htm,.css,.js,.mjs,.cjs,text/*', (f) => { sample = false; lang = guess(f.name, f.text); input.value = f.text; run(); }),
      indent, inlineOpt, commentOpt,
      h('span', { class: 'grow' }),
      h('button', { type: 'button', onclick: (e) => SIT.copy(out.value, e.target) }, 'Copy'),
      h('button', { type: 'button', onclick: () => out.value && SIT.save(out.value, `${mode === 'format' ? 'formatted' : 'minified'}.${EXT[lang]}`, TYPE[lang]) }, 'Save')),
    h('p', { class: 'sample' }, SIT.sampleHint('A made-up sample is loaded. Paste your own code over it.')),
    h('div', { class: 'two' }, input, out),
    status,
    h('p', { class: 'sample' }, 'Code inside quotes, template literals, regular expressions, <pre> and <textarea> is never touched, and a line break is kept wherever JavaScript could read the code differently without it. JSX and TypeScript-only syntax are not supported.'));
  input.value = SAMPLES[lang];
  run();
});
