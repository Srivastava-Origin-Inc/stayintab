SIT.mount((app, api) => {
  const { h, msg } = SIT;
  let doc = null; // {name, bytes, pdf, task, pages, sample}
  let form = null; // {fields: [...]}
  let values = {}; // field name -> string | boolean
  let pageNo = 1;
  const stage = h('div', { class: 'stage formstage' });
  const pageLabel = h('span', { class: 'mono' });
  const prev = h('button', { type: 'button', 'aria-label': 'Previous page', onclick: () => { if (pageNo > 1) { pageNo--; drawPage(); } } }, '←');
  const next = h('button', { type: 'button', 'aria-label': 'Next page', onclick: () => { if (doc && pageNo < doc.pages) { pageNo++; drawPage(); } } }, '→');
  const flatten = h('input', { type: 'checkbox', id: 'flatten', checked: !!(SIT.preset && SIT.preset.flatten) });
  const status = h('div');
  // Everything for filling in; hidden when the file has no form this tool can fill.
  const fillParts = h('div');
  const summary = h('div');
  const list = h('div', { class: 'formlist' });
  const view = h('div', { class: 'bar' });
  let mode = 'page';
  const modes = [['page', 'On the page'], ['list', 'As a list']].map(([k, l]) => h('button', { type: 'button', 'data-m': k, onclick: () => { mode = k; syncMode(); } }, l));
  view.append(...modes);
  const pageView = h('div');
  const dl = h('button', { type: 'button', class: 'primary', onclick: () => save() }, 'Download filled PDF');
  const syncMode = () => { modes.forEach((b) => b.classList.toggle('primary', b.dataset.m === mode)); pageView.hidden = mode !== 'page'; list.hidden = mode !== 'list'; if (mode === 'list') drawList(); else drawPage(); };

  const label = (f) => f.label || f.name.split('.').pop().replace(/[_-]+/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
  const set = (f, v) => { values[f.name] = v; count(); };
  const count = () => {
    const filled = form.fields.filter((f) => { const v = values[f.name]; return f.kind === 'checkbox' ? v === true : v && String(v).length; }).length;
    const missing = form.fields.filter((f) => f.required && !(values[f.name] === true || (values[f.name] && String(values[f.name]).length))).map(label);
    summary.replaceChildren(msg(missing.length ? 'note' : 'ok', `${filled} of ${form.fields.length} fields filled${missing.length ? `. Required and still empty: ${missing.join(', ')}` : ''}.`));
  };

  // One control per field, the same in both views.
  const control = (f, onPage, wd) => {
    const v = values[f.name];
    const attrs = { 'aria-label': label(f), disabled: f.readonly || f.kind === 'signature' ? true : null, title: label(f) };
    if (f.kind === 'checkbox') {
      const c = h('input', { type: 'checkbox', ...attrs, checked: v === true });
      c.addEventListener('change', () => { set(f, c.checked); sync(f); });
      c.dataset.name = f.name;
      return c;
    }
    if (f.kind === 'radio') {
      if (onPage) {
        const c = h('input', { type: 'radio', name: 'r-' + f.name, ...attrs, checked: v === wd.on, 'aria-label': `${label(f)}: ${wd.on}` });
        c.addEventListener('change', () => { if (c.checked) { set(f, wd.on); sync(f); } });
        c.dataset.name = f.name; c.dataset.on = wd.on;
        return c;
      }
      const s = h('select', attrs, h('option', { value: '' }, '—'), ...[...new Set(f.widgets.map((w) => w.on))].map((o) => h('option', { value: o, selected: v === o }, o)));
      s.addEventListener('change', () => { set(f, s.value); sync(f); });
      s.dataset.name = f.name;
      return s;
    }
    if (f.kind === 'dropdown' || f.kind === 'list') {
      const s = h('select', attrs, h('option', { value: '' }, ''), ...f.options.map(([e, d]) => h('option', { value: e, selected: v === e }, d)));
      s.addEventListener('change', () => { set(f, s.value); sync(f); });
      s.dataset.name = f.name;
      return s;
    }
    if (f.kind === 'signature') return h('span', { class: 'sample' }, 'Signature box: use Sign PDF');
    const el = f.multiline ? h('textarea', { ...attrs, rows: onPage ? null : '3' }) : h('input', { type: f.password ? 'password' : 'text', ...attrs, maxlength: f.maxlen > 0 ? String(f.maxlen) : null, autocomplete: 'off' });
    el.value = v || '';
    el.addEventListener('input', () => { set(f, el.value); sync(f, el); });
    el.dataset.name = f.name;
    return el;
  };
  // Keep the other view's controls, and any second box of the same field, in step.
  const sync = (f, except) => {
    for (const el of app.querySelectorAll(`[data-name="${CSS.escape(f.name)}"]`)) {
      if (el === except) continue;
      const v = values[f.name];
      if (el.type === 'checkbox') el.checked = v === true;
      else if (el.type === 'radio') el.checked = v === el.dataset.on;
      else el.value = v || '';
    }
  };

  const drawList = () => {
    if (!form) return;
    list.replaceChildren(...form.fields.map((f) => h('label', { class: 'formrow' }, h('span', {}, label(f), f.required ? h('b', { class: 'req' }, ' *') : null, f.readonly ? h('span', { class: 'sample' }, ' (read-only)') : null), control(f, false))));
  };

  let pageRun = 0;
  const drawPage = async () => {
    if (!doc || mode !== 'page') return;
    const mine = ++pageRun;
    pageLabel.textContent = `Page ${pageNo} of ${doc.pages}`;
    prev.disabled = pageNo <= 1; next.disabled = pageNo >= doc.pages;
    let r;
    try { r = await SIT.renderPage(doc.pdf, pageNo, Math.min(860, Math.max(320, app.clientWidth - 64))); } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); return; }
    if (mine !== pageRun) return;
    const scale = r.canvas.width / (r.viewport.width / r.viewport.scale);
    const boxes = [];
    for (const f of form.fields) {
      for (const w of f.widgets) {
        if (w.page !== pageNo) continue;
        const c = control(f, true, w);
        const [x0, y0, x1, y1] = w.rect;
        const box = h('div', { class: 'fbox fk-' + f.kind });
        box.style.cssText = `left:${x0 * 100}%;top:${y0 * 100}%;width:${(x1 - x0) * 100}%;height:${(y1 - y0) * 100}%`;
        if (c.tagName === 'INPUT' || c.tagName === 'TEXTAREA' || c.tagName === 'SELECT') {
          // Text about the size the PDF will use, but never below 11 px on screen.
          c.style.fontSize = Math.max(11, Math.min(16, w.h * scale * (f.multiline ? 0.25 : 0.62))) + 'px';
        }
        box.append(c);
        boxes.push(box);
      }
    }
    stage.replaceChildren(r.canvas, ...boxes);
  };

  const save = () => {
    if (!form) return;
    try {
      const out = api.fill(doc.bytes, JSON.stringify(values), flatten.checked);
      const name = SIT.fileName(doc.name.replace(/\.pdf$/i, ''), 'form') + (flatten.checked ? '-filled-flat.pdf' : '-filled.pdf');
      SIT.save(out, name, 'application/pdf');
      const odd = api.unsupported_chars(Object.values(values).filter((v) => typeof v === 'string').join(''));
      status.replaceChildren(msg('ok', `Saved ${name}. ${flatten.checked ? 'The answers are now part of the pages and can no longer be changed.' : 'The fields can still be edited in any PDF reader.'}`),
        odd ? msg('note', `These characters are not in the standard PDF font: ${odd}. ${flatten.checked ? 'They were saved as “?”.' : 'Most readers will still show them, since the fields stay editable.'}`) : null);
    } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); }
  };

  const load = async (f, sample) => {
    status.replaceChildren(msg('note', 'Opening…'));
    if (api.protection_of(f.bytes) === 'password') { status.replaceChildren(msg('bad', 'This PDF is password protected. Remove the password with Unlock PDF first.')); return; }
    const info = SIT.parse(api.form_fields(f.bytes));
    if (!info.ok) { status.replaceChildren(msg('bad', info.error)); return; }
    let opened;
    try { opened = await SIT.openPdf(f.bytes); } catch (e) { status.replaceChildren(msg('bad', e.message)); return; }
    if (doc && doc.task) doc.task.destroy();
    doc = { name: f.name, bytes: f.bytes, ...opened, pages: opened.pdf.numPages, sample };
    form = info.form; values = {}; pageNo = 1;
    for (const fl of form.fields) values[fl.name] = fl.value;
    fileLabel.replaceChildren(f.name, sample ? h('span', { class: 'tag', style: 'background:var(--ok-bg);color:var(--ok)' }, 'sample') : null, h('span', { class: 'sample' }, ` · ${doc.pages} page${doc.pages === 1 ? '' : 's'} · ${form.fields.length} field${form.fields.length === 1 ? '' : 's'}`));
    // A dynamic XFA form: the ordinary pages only say "Please wait..." while Adobe Reader builds the
    // real form from its XFA data. Say what it is and what to do, rather than show that page.
    if (form.dynamic_xfa) {
      const ircc = /^imm\s?\d/i.test(f.name);
      status.replaceChildren(msg('bad', 'This is a dynamic XFA form (made with Adobe LiveCycle). Its pages and fields only exist inside Adobe Reader, which builds them when the file opens; every other PDF viewer, including this one, sees a “Please wait…” page instead. Download the free Adobe Acrobat Reader on a computer and fill it there.'),
        ircc ? msg('note', 'Canadian immigration (IRCC) forms like this one also need Adobe Reader to validate the answers and create the barcode page IRCC uses, with JavaScript turned on in Reader’s preferences. Fill them in Adobe Reader on a computer, not in a browser or on a phone, then press Validate before you save.') : null);
      summary.replaceChildren(); stage.replaceChildren(); list.replaceChildren(); dl.disabled = true; fillParts.hidden = true;
      return;
    }
    if (!form.fields.length) {
      status.replaceChildren(msg('bad', form.xfa ? 'This is an XFA form, a format only Adobe Reader can fill. Fill it in Adobe Reader, or print it and use Edit PDF to type on it.' : 'This PDF has no fillable fields. Use Edit PDF to type on it instead.'));
      summary.replaceChildren(); stage.replaceChildren(); list.replaceChildren(); dl.disabled = true; fillParts.hidden = true;
      return;
    }
    dl.disabled = false; fillParts.hidden = false;
    status.replaceChildren(form.xfa ? msg('note', 'This form also contains an XFA version for Adobe Reader. The regular fields are filled here; Adobe Reader may show the XFA version instead.') : null);
    // The first page with a field.
    const first = Math.min(...form.fields.flatMap((x) => x.widgets.map((w) => w.page)));
    if (isFinite(first)) pageNo = first;
    count();
    syncMode();
  };
  const fileLabel = h('span', { class: 'fn', style: 'font-weight:600' });

  app.append(
    h('div', { class: 'bar' }, SIT.fileButton('Open a PDF form', 'application/pdf,.pdf', (f) => load(f, false), true), fileLabel),
    fillParts,
    status,
    h('p', { class: 'sample' }, 'Fields are filled with Helvetica, as most forms ask. For a form without fields, use Edit PDF to type on it. The sample form is made up.'));
  pageView.append(h('div', { class: 'bar' }, prev, pageLabel, next), h('div', { class: 'stagewrap' }, stage));
  fillParts.append(view, summary, pageView, list,
    h('div', { class: 'bar' }, h('label', { class: 'opt' }, flatten, 'Flatten: make the answers part of the page (no further changes)')),
    h('div', { class: 'bar' }, dl));
  (async () => {
    await load({ name: 'sample-membership-form.pdf', bytes: api.sample_form_pdf() }, true);
    // Open in a working state: a few answers typed in.
    Object.assign(values, { full_name: 'Alex Sample', email: 'alex@example.com', province: 'ON', newsletter: true });
    count(); syncMode();
  })();
});
