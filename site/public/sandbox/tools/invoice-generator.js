SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset || {};
  // Symbols the standard PDF fonts can show; other currencies are written with their ISO code.
  const SYMBOL = { USD: '$', CAD: '$', AUD: '$', NZD: '$', EUR: '€', GBP: '£', JPY: '¥' };
  const CURRENCIES = ['USD', 'CAD', 'EUR', 'GBP', 'AUD', 'NZD', 'INR', 'JPY', 'CHF', 'SGD', 'ZAR', 'AED', 'MXN'];

  const today = new Date();
  // The local calendar date (toISOString alone gives tomorrow's date in the evening west of UTC).
  const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const plus = (d, days) => { const x = new Date(d); x.setDate(x.getDate() + days); return x; };
  // A made-up sample invoice: invented business, client and work.
  const SAMPLE = {
    from: 'Example Studio\n100 Sample Street\nToronto, ON M5V 0A1\nhello@example.com',
    fromTax: 'HST 123456789 RT0001',
    to: 'Sample Client Ltd.\nAttn: Accounts Payable\n200 Demo Avenue\nVancouver, BC V6B 1A1',
    number: 'INV-0001', date: iso(today), due: iso(plus(today, 30)),
    currency: P.currency || 'CAD', taxLabel: P.taxLabel || 'HST', taxRate: P.taxRate ?? 13, discount: 0,
    items: [['Website design, home and about pages', '1', '1800.00'], ['Copywriting (hours)', '6.5', '85.00'], ['Stock photo licence', '3', '29.00']],
    notes: 'Payment by bank transfer within 30 days.\nPlease quote the invoice number with your payment.\nThank you for your business.',
    paper: 'letter',
  };

  const field = (id, label, value, rows) => rows
    ? h('textarea', { id, 'aria-label': label, rows: String(rows), style: 'width:100%;min-height:0' }, value)
    : h('input', { type: 'text', id, 'aria-label': label, value, style: 'width:100%' });
  const lab = (text, el) => h('label', { style: 'display:block;font-size:13px;color:var(--muted)' }, text, el);
  const from = field('from', 'Your business: name and address', '', 4);
  const fromTax = field('fromtax', 'Your tax or business number', '');
  const to = field('to', 'Bill to: name and address', '', 4);
  const number = field('number', 'Invoice number', '');
  const date = h('input', { type: 'date', id: 'date', 'aria-label': 'Invoice date', style: 'width:100%;min-width:0' });
  const due = h('input', { type: 'date', id: 'due', 'aria-label': 'Due date', style: 'width:100%;min-width:0' });
  const currency = h('select', { id: 'currency', 'aria-label': 'Currency' }, CURRENCIES.map((c) => h('option', { value: c }, c)));
  const taxLabel = field('taxlabel', 'Tax name (such as HST, GST, VAT or Sales tax)', '');
  taxLabel.style.width = '110px';
  const taxRate = h('input', { type: 'number', id: 'taxrate', min: '0', max: '100', step: '0.001', 'aria-label': 'Tax rate in percent', style: 'width:90px' });
  const discount = h('input', { type: 'number', id: 'discount', min: '0', step: '0.01', 'aria-label': 'Discount amount', style: 'width:110px' });
  const notes = field('notes', 'Notes and payment details', '', 3);
  const paper = h('select', { id: 'paper', 'aria-label': 'Paper size' }, [['letter', 'Letter (US, Canada)'], ['a4', 'A4']].map(([v, l]) => h('option', { value: v }, l)));
  const keep = h('input', { type: 'checkbox', id: 'keep' });
  const keepNote = h('span', { class: 'sample' });
  const itemsBody = h('tbody');
  const totalsOut = h('div');
  const status = h('div');
  const dl = h('button', { type: 'button', class: 'primary', onclick: () => download() }, 'Download PDF invoice');

  // ---- Money in cents, never floating point ----
  const cents = (v) => { const n = Number(String(v).replace(/[, ]/g, '')); return Number.isFinite(n) ? Math.round(n * 100) : NaN; };
  const qtyOf = (v) => { const n = Number(String(v).replace(/[, ]/g, '')); return Number.isFinite(n) ? n : NaN; };
  // On screen a true minus sign; in the PDF a hyphen, which its standard fonts can show.
  const money = (c, ascii) => {
    const code = currency.value, digits = code === 'JPY' ? 0 : 2;
    const s = (Math.abs(c) / 100).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
    const sym = SYMBOL[code];
    return (c < 0 ? (ascii ? '-' : '−') : '') + (sym ? sym + s : `${code} ${s}`);
  };
  const totals = () => {
    const rows = [...itemsBody.children].map((tr) => {
      const [d, q, p] = [...tr.querySelectorAll('input')].map((i) => i.value);
      const qty = qtyOf(q), price = cents(p);
      return { desc: d.trim(), qty: q.trim(), price, amount: Number.isFinite(qty) && Number.isFinite(price) ? Math.round(qty * price) : NaN };
    }).filter((r) => r.desc || r.qty || Number.isFinite(r.price) && r.price);
    const subtotal = rows.reduce((a, r) => a + (Number.isFinite(r.amount) ? r.amount : 0), 0);
    const disc = Math.min(subtotal, Math.max(0, cents(discount.value) || 0));
    const rate = Math.max(0, Number(taxRate.value) || 0);
    const tax = Math.round(((subtotal - disc) * rate) / 100);
    return { rows, subtotal, disc, rate, tax, total: subtotal - disc + tax, bad: rows.some((r) => !Number.isFinite(r.amount)) };
  };

  const addRow = (d = '', q = '1', p = '') => {
    // data-label names each cell in the phone layout, where a line is a card (shell.css .invtable).
    const cell = (v, label, w, num, short) => h('td', { class: num ? 'num' : 'desc', 'data-label': short }, h('input', { type: 'text', value: v, 'aria-label': label, inputmode: num ? 'decimal' : 'text', style: `width:${w};${num ? 'text-align:right' : ''}` }));
    const amt = h('td', { class: 'num amt', 'data-label': 'Amount' });
    const tr = h('tr', {}, cell(d, 'Description', '100%', false, 'Description'), cell(q, 'Quantity', '60px', true, 'Qty'), cell(p, 'Unit price', '90px', true, 'Unit price'), amt,
      h('td', { class: 'rm' }, h('button', { type: 'button', class: 'tzx', title: 'Remove line', 'aria-label': 'Remove line', onclick: () => { tr.remove(); update(); } }, '×')));
    tr.addEventListener('input', update);
    itemsBody.append(tr);
  };

  const update = () => {
    const t = totals();
    [...itemsBody.children].forEach((tr) => {
      const [, q, p] = [...tr.querySelectorAll('input')].map((i) => i.value);
      const a = Math.round(qtyOf(q) * cents(p));
      tr.children[3].textContent = Number.isFinite(a) && (q || p) ? money(a) : '';
    });
    const line = (k, v, strong) => h('div', { style: `display:flex;justify-content:space-between;gap:20px;${strong ? 'font-weight:700;font-size:17px' : ''}` }, h('span', {}, k), h('span', { class: 'mono' }, v));
    totalsOut.replaceChildren(
      line('Subtotal', money(t.subtotal)),
      ...(t.disc ? [line('Discount', money(-t.disc))] : []),
      ...(t.rate ? [line(`${taxLabel.value.trim() || 'Tax'} (${t.rate}%)`, money(t.tax))] : []),
      line(`Total due (${currency.value})`, money(t.total), true));
    const lost = api.unsupported_chars([from.value, fromTax.value, to.value, number.value, notes.value, taxLabel.value, ...t.rows.map((r) => r.desc)].join('\n'));
    status.replaceChildren(...[
      t.bad ? msg('bad', 'A quantity or price is not a number. Use digits, with a full stop for decimals.') : null,
      lost ? msg('note', `These characters cannot be shown in the PDF’s standard fonts and will print as “?”: ${lost}. Latin letters, accents and € £ ¥ work.`) : null,
    ].filter(Boolean));
    save();
  };

  // ---- The PDF: laid out in points, drawn with the standard fonts every PDF reader has ----
  // The page layout, as a list of items per page; the PDF and the preview are both drawn from it.
  const layout = () => {
    const pmoney = (c) => money(c, true);
    const t = totals();
    const [W, H] = paper.value === 'a4' ? [595.28, 841.89] : [612, 792];
    const M = 50, R = W - M;
    const pages = [[]];
    let page = 0;
    const item = (o) => pages[page].push({ page: page + 1, ...o });
    const text = (x, y, s, o = {}) => { if (String(s).trim()) item({ kind: 'text', x: x / W, y: y / H, w: 0.5, h: 0.03, text: String(s), size: o.size || 10, bold: !!o.bold, color: o.color || '#222222', align: o.align || '' }); };
    const rule = (y, color = '#cccccc') => item({ kind: 'line', points: [[M / W, y / H], [R / W, y / H]], stroke: 0.6, color });
    const box = (x, y, w, hh, color) => item({ kind: 'box', x: x / W, y: y / H, w: w / W, h: hh / H, color });
    // Wrap text to a width in points, measured with a font that has Helvetica's widths.
    const ctx = h('canvas').getContext('2d');
    const wrap = (s, width, size, bold) => {
      ctx.font = `${bold ? '700 ' : ''}${size}px Helvetica, Arial, sans-serif`;
      const out = [];
      for (const para of String(s).split('\n')) {
        let cur = '';
        for (const word of para.split(' ')) {
          const next = cur ? cur + ' ' + word : word;
          if (ctx.measureText(next).width > width && cur) { out.push(cur); cur = word; } else cur = next;
        }
        out.push(cur);
      }
      return out;
    };
    const lines = (x, y, s, o = {}) => { wrap(s, o.width || 230, o.size || 10, o.bold).forEach((l, i) => text(x, y + i * (o.size || 10) * 1.3, l, o)); return y + wrap(s, o.width || 230, o.size || 10, o.bold).length * (o.size || 10) * 1.3; };

    text(M, M, 'INVOICE', { size: 24, bold: true, color: '#1f3a8a' });
    let ry = M + 2;
    for (const [k, v] of [['Invoice no.', number.value], ['Date', date.value], ['Due', due.value]]) {
      if (!v) continue;
      text(R - 110, ry, k, { color: '#666666' }); text(R, ry, v, { align: 'right', bold: k === 'Invoice no.' }); ry += 14;
    }
    const [fromName, ...fromRest] = from.value.split('\n');
    let fy = M + 60;
    text(M, fy, 'From', { size: 9, color: '#666666' });
    fy = lines(M, fy + 14, fromName || '', { bold: true, size: 11 });
    fy = lines(M, fy, fromRest.join('\n'));
    if (fromTax.value.trim()) fy = lines(M, fy, fromTax.value);
    const [toName, ...toRest] = to.value.split('\n');
    let ty = M + 60;
    text(W / 2 + 10, ty, 'Bill to', { size: 9, color: '#666666' });
    ty = lines(W / 2 + 10, ty + 14, toName || '', { bold: true, size: 11 });
    ty = lines(W / 2 + 10, ty, toRest.join('\n'));
    let y = Math.max(fy, ty) + 28;

    const cols = { qty: R - 190, price: R - 95, amount: R };
    const header = () => {
      box(M, y - 4, R - M, 20, '#eef1f7');
      text(M + 6, y, 'Description', { bold: true, size: 9 });
      text(cols.qty, y, 'Qty', { bold: true, size: 9, align: 'right' });
      text(cols.price, y, 'Unit price', { bold: true, size: 9, align: 'right' });
      text(cols.amount - 6, y, 'Amount', { bold: true, size: 9, align: 'right' });
      y += 24;
    };
    header();
    for (const r of t.rows) {
      const desc = wrap(r.desc, cols.qty - 40 - M, 10);
      if (y + desc.length * 13 > H - 120) { pages.push([]); page++; y = M; header(); }
      desc.forEach((l, i) => text(M + 6, y + i * 13, l));
      text(cols.qty, y, r.qty, { align: 'right' });
      if (Number.isFinite(r.price)) text(cols.price, y, pmoney(r.price), { align: 'right' });
      if (Number.isFinite(r.amount)) text(cols.amount - 6, y, pmoney(r.amount), { align: 'right' });
      y += desc.length * 13 + 6;
      rule(y - 3, '#e3e6ec');
    }
    if (y > H - 200) { pages.push([]); page++; y = M; }
    y += 8;
    const tot = (k, v, strong) => { text(cols.price - 60, y, k, { bold: strong, size: strong ? 12 : 10, align: 'right' }); text(cols.amount - 6, y, v, { bold: strong, size: strong ? 12 : 10, align: 'right' }); y += strong ? 20 : 15; };
    tot('Subtotal', pmoney(t.subtotal));
    if (t.disc) tot('Discount', pmoney(-t.disc));
    if (t.rate) tot(`${taxLabel.value.trim() || 'Tax'} (${t.rate}%)`, pmoney(t.tax));
    rule(y - 2, '#999999');
    y += 4;
    tot(`Total due (${currency.value})`, pmoney(t.total), true);
    if (notes.value.trim()) {
      y += 18;
      if (y + 40 > H - 60) { pages.push([]); page++; y = M; }
      text(M, y, 'Notes', { size: 9, color: '#666666' });
      y += 14;
      // Line by line, onto a new page when this one is full, so no payment detail is cut off.
      for (const l of wrap(notes.value, R - M, 10)) {
        if (y + 13 > H - 50) { pages.push([]); page++; y = M; }
        text(M, y, l); y += 13;
      }
    }
    if (pages.length > 1) pages.forEach((p, i) => { page = i; text(R, H - 36, `Page ${i + 1} of ${pages.length}`, { size: 8, color: '#888888', align: 'right' }); });
    return { W, H, pages, info: { title: `Invoice ${number.value}`.trim(), author: (fromName || '').trim(), subject: 'Invoice' } };
  };
  const build = () => {
    const { W, H, pages, info } = layout();
    const blank = api.blank_pdf(W, H, pages.length);
    const pdf = api.edit(blank, JSON.stringify(pages.flat()));
    return api.set_info(pdf, JSON.stringify(info));
  };

  // A preview of page 1, drawn from the same layout the PDF is made from: text sits with its top
  // at y and its first baseline 0.95 × the size below, right-aligned text ends at x (as sit-pdf
  // places them). The fonts are the browser's Helvetica look-alike, so the preview is close, not exact.
  const previewCanvas = h('canvas', { class: 'invcanvas', 'aria-label': 'Preview of the first page of the invoice' });
  const preview = h('details', { class: 'invpreview' }, h('summary', {}, 'Preview'), previewCanvas);
  const drawPreview = () => {
    if (!preview.open) return;
    let L;
    try { L = layout(); } catch { return; }
    const cssW = Math.min(560, Math.max(240, preview.clientWidth - 2));
    const k = (cssW / L.W) * (devicePixelRatio || 1);
    previewCanvas.width = Math.round(L.W * k); previewCanvas.height = Math.round(L.H * k);
    previewCanvas.style.width = `${cssW}px`;
    const g = previewCanvas.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, previewCanvas.width, previewCanvas.height);
    for (const it of L.pages[0]) {
      g.fillStyle = g.strokeStyle = it.color || '#222222';
      if (it.kind === 'box') g.fillRect(it.x * L.W * k, it.y * L.H * k, it.w * L.W * k, it.h * L.H * k);
      else if (it.kind === 'line') { g.lineWidth = (it.stroke || 1) * k; g.beginPath(); it.points.forEach(([x, y], i) => (i ? g.lineTo(x * L.W * k, y * L.H * k) : g.moveTo(x * L.W * k, y * L.H * k))); g.stroke(); }
      else if (it.kind === 'text') {
        g.font = `${it.bold ? '700 ' : ''}${it.size * k}px Helvetica, Arial, sans-serif`;
        g.textAlign = it.align === 'right' ? 'right' : 'left'; g.textBaseline = 'alphabetic';
        String(it.text).split('\n').forEach((line, i) => g.fillText(line, it.x * L.W * k, (it.y * L.H + it.size * (0.95 + 1.2 * i)) * k));
      }
    }
  };
  let previewTimer = 0;
  const schedulePreview = () => { clearTimeout(previewTimer); previewTimer = setTimeout(drawPreview, 250); };
  preview.addEventListener('toggle', drawPreview);
  app.addEventListener('input', schedulePreview);
  app.addEventListener('change', schedulePreview);
  app.addEventListener('click', (e) => { if (e.target.closest('button')) schedulePreview(); });

  const download = () => {
    try {
      const bytes = build();
      const name = SIT.fileName(`invoice-${number.value || 'draft'}`, 'invoice') + '.pdf';
      SIT.save(bytes, name, 'application/pdf');
      status.replaceChildren(msg('ok', `Saved ${name} (${SIT.size(bytes.length)}).`));
      // Ready for the next one: bump a trailing number, such as INV-0001 to INV-0002. Worked out
      // whether or not Remember is ticked yet, so ticking it later saves the right next number.
      const m = number.value.match(/^(.*?)(\d+)$/);
      pending = m ? `${m[1]}${String(+m[2] + 1).padStart(m[2].length, '0')}` : null;
      save();
    } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); }
  };

  // ---- Remember your own details in this browser, if you ask ----
  let pending = null; // the next invoice number, saved for next time
  let saveTimer;
  const save = () => {
    clearTimeout(saveTimer);
    if (!keep.checked) return;
    saveTimer = setTimeout(() => {
      SIT.store('put', 'profile', { from: from.value, fromTax: fromTax.value, currency: currency.value, taxLabel: taxLabel.value, taxRate: taxRate.value, notes: notes.value, paper: paper.value, next: pending || number.value })
        .then(() => { keepNote.textContent = 'Your details, currency, tax and notes are kept in this browser for next time. Clients and line items are not.'; })
        .catch((e) => { keepNote.textContent = SIT.err(e); });
    }, 400);
  };
  keep.addEventListener('change', () => {
    if (keep.checked) save();
    else SIT.store('clear').then(() => { keepNote.textContent = 'Nothing is kept in this browser.'; }).catch(() => {});
  });

  const fill = (d) => {
    from.value = d.from; fromTax.value = d.fromTax; to.value = d.to; number.value = d.number; date.value = d.date; due.value = d.due;
    currency.value = d.currency; taxLabel.value = d.taxLabel; taxRate.value = String(d.taxRate); discount.value = d.discount ? String(d.discount) : '';
    notes.value = d.notes; paper.value = d.paper;
    itemsBody.replaceChildren(); d.items.forEach((r) => addRow(...r));
    update();
  };
  [from, fromTax, to, number, date, due, taxLabel, taxRate, discount, notes].forEach((el) => el.addEventListener('input', update));
  // A number typed by hand replaces the one worked out after the last download.
  number.addEventListener('input', () => { pending = null; save(); });
  [currency, paper].forEach((el) => el.addEventListener('change', update));
  app.addEventListener('input', () => SIT.ownData(), { once: true });

  // Clears the made-up details in one go: your business, the client, the lines and the tax,
  // keeping the currency, dates and invoice number.
  const blankBtn = h('button', { type: 'button', onclick: () => {
    from.value = ''; fromTax.value = ''; to.value = ''; notes.value = ''; taxLabel.value = ''; taxRate.value = ''; discount.value = '';
    itemsBody.replaceChildren(); addRow(); SIT.ownData(); blankBtn.remove(); update(); from.focus();
  } }, 'Start blank');
  app.addEventListener('input', () => blankBtn.remove(), { once: true });
  const two = (a, b) => h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;margin:8px 0' }, a, b);
  app.append(
    h('div', { class: 'bar' }, h('span', { class: 'sample' }, SIT.sampleHint('A made-up sample invoice is filled in. Replace it with your own details, or')), blankBtn),
    two(lab('From (your business)', from), lab('Bill to', to)),
    two(lab('Your tax or business number (optional)', fromTax), h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px' }, lab('Invoice no.', number), lab('Date', date), lab('Due', due))),
    h('div', { class: 'scroll invscroll' }, h('table', { class: 'invtable', style: 'width:100%' },
      h('thead', {}, h('tr', {}, ['Description', 'Qty', 'Unit price', 'Amount', ''].map((x, i) => h('th', { class: i && i < 4 ? 'num' : '' }, x)))), itemsBody)),
    h('div', { class: 'bar' }, h('button', { type: 'button', onclick: () => { addRow(); update(); itemsBody.lastElementChild.querySelector('input').focus(); } }, '+ Add line')),
    h('div', { class: 'bar' }, h('span', { class: 'opt' }, 'Currency'), currency, h('span', { class: 'nowrap' }, h('span', { class: 'opt' }, 'Tax'), taxLabel, taxRate, h('span', { class: 'opt' }, '%')), h('span', { class: 'nowrap' }, h('span', { class: 'opt' }, 'Discount'), discount)),
    h('div', { style: 'max-width:360px;margin-left:auto;margin-top:6px' }, totalsOut),
    lab('Notes and payment details', notes),
    preview,
    h('div', { class: 'bar' }, paper, dl),
    h('div', { class: 'bar' }, h('label', { class: 'opt' }, keep, ' Remember my business details in this browser'), keepNote),
    status,
    h('p', { class: 'sample' }, 'The invoice is made in this tab and never uploaded. Check the tax that applies to you: rates and rules depend on where you and your client are.'));

  fill(SAMPLE);
  // Saved details from an earlier visit replace the sample's business details.
  SIT.storeReady(1500).then((ok) => ok && SIT.store('get', 'profile')).then((p) => {
    if (!p) return;
    keep.checked = true;
    from.value = p.from; fromTax.value = p.fromTax; currency.value = p.currency; taxLabel.value = p.taxLabel; taxRate.value = p.taxRate; notes.value = p.notes; paper.value = p.paper;
    if (p.next) number.value = p.next;
    to.value = ''; itemsBody.replaceChildren(); addRow();
    SIT.ownData();
    keepNote.textContent = 'Your saved details are filled in.';
    update();
  }).catch(() => {});
});
