SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const out = h('textarea', { id: 'out', rows: '16', spellcheck: 'false', 'aria-label': 'Text from the PDF', style: 'width:100%;font-size:14px;font-family:var(--mono)' });
  const status = h('div');
  const stats = h('span', { class: 'sample' });
  const label = h('span', { class: 'fn', style: 'font-weight:600' });
  const pages = h('input', { type: 'text', id: 'pages', placeholder: 'All pages', spellcheck: 'false', 'aria-label': 'Pages', style: 'width:120px;font-family:var(--mono)' });
  const markers = h('input', { type: 'checkbox', id: 'markers', checked: true });
  const layout = h('select', { id: 'layout', 'aria-label': 'Line breaks' }, [['para', 'Join lines into paragraphs'], ['lines', 'Keep the lines as on the page']].map(([v, l]) => h('option', { value: v }, l)));
  let current = null, name = 'document';

  // Rebuild lines from pdf.js text pieces: group by baseline, order left to right, keep gaps as spaces.
  const pageLines = (items) => {
    const rows = [];
    for (const it of items) {
      if (!it.str && !it.hasEOL) continue;
      const y = it.transform[5], x = it.transform[4], size = Math.hypot(it.transform[2], it.transform[3]) || 10;
      let row = rows.find((r) => Math.abs(r.y - y) < size * 0.4);
      if (!row) { row = { y, size, parts: [] }; rows.push(row); }
      row.parts.push({ x, w: it.width, str: it.str, size });
    }
    rows.sort((a, b) => b.y - a.y);
    const lines = [];
    let lastY = null, lastSize = 10;
    for (const r of rows) {
      r.parts.sort((a, b) => a.x - b.x);
      let s = '', end = null;
      for (const p of r.parts) {
        if (end !== null && p.x - end > p.size * 0.2 && !s.endsWith(' ') && !p.str.startsWith(' ')) s += p.x - end > p.size * 2.5 ? '    ' : ' ';
        s += p.str; end = p.x + p.w;
      }
      // A gap larger than a line and a half starts a new paragraph.
      if (lastY !== null && lastY - r.y > lastSize * 1.9) lines.push('');
      lines.push(s.replace(/\s+$/, ''));
      lastY = r.y; lastSize = r.size;
    }
    return lines;
  };
  const toParagraphs = (lines) => {
    const out = []; let cur = '';
    for (const l of lines) {
      if (!l.trim()) { if (cur) out.push(cur); cur = ''; continue; }
      if (!cur) cur = l.trim();
      else if (cur.endsWith('-') && /^[a-z]/.test(l.trim())) cur = cur.slice(0, -1) + l.trim();
      else cur += ' ' + l.trim();
    }
    if (cur) out.push(cur);
    return out.join('\n\n');
  };

  const run = async (f) => {
    current = f;
    status.replaceChildren(msg('note', 'Reading the text…'));
    try {
      if (api.protection_of(f.bytes) === 'password') throw new Error('This PDF is password protected. Remove the password with Unlock PDF first.');
      const { pdf, task } = await SIT.openPdf(f.bytes);
      const n = pdf.numPages;
      const list = SIT.parse(api.ranges(pages.value || '1-last', n));
      if (!list.ok) throw new Error(list.error);
      const nums = list.groups.flat();
      const parts = []; let empty = 0;
      for (const p of nums) {
        const page = await pdf.getPage(p);
        const tc = await page.getTextContent();
        const lines = pageLines(tc.items);
        if (!lines.some((l) => l.trim())) empty++;
        const text = layout.value === 'para' ? toParagraphs(lines) : lines.join('\n');
        parts.push(markers.checked && nums.length > 1 ? `--- Page ${p} ---\n${text}` : text);
        page.cleanup();
      }
      task.destroy();
      out.value = parts.join('\n\n').trim();
      const words = (out.value.replace(/--- Page \d+ ---/g, '').match(/[\p{L}\p{N}]+/gu) || []).length;
      label.replaceChildren(f.name, f.sample ? h('span', { class: 'tag', style: 'background:var(--ok-bg);color:var(--ok)' }, 'sample') : null, h('span', { class: 'sample' }, ` · ${n} page${n === 1 ? '' : 's'}`));
      name = SIT.fileName(f.name.replace(/\.pdf$/i, ''), 'document');
      stats.textContent = `${words} words · ${out.value.length} characters`;
      if (!words) { status.replaceChildren(msg('bad', 'No text found: this PDF is probably scanned pages, which are pictures. Use Image to text (OCR) to read them.')); return; }
      status.replaceChildren(msg('ok', `Text from ${nums.length} page${nums.length === 1 ? '' : 's'} extracted.`), empty ? msg('note', `${empty} page${empty === 1 ? ' has' : 's have'} no text (scanned or picture-only). Use Image to text (OCR) for those.`) : null);
    } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); }
  };
  [pages, layout, markers].forEach((el) => el.addEventListener('change', () => current && run(current)));

  app.append(
    h('div', { class: 'bar' }, SIT.fileButton('Open a PDF', 'application/pdf,.pdf', (f) => run(f), true), label),
    h('div', { class: 'bar' }, h('label', { class: 'opt', for: 'pages' }, 'Pages'), pages, layout, h('label', { class: 'opt' }, markers, 'Page markers')),
    status,
    h('div', { class: 'bar' }, h('button', { type: 'button', class: 'primary', onclick: (e) => SIT.copy(out.value, e.target) }, 'Copy text'), h('button', { type: 'button', onclick: () => out.value && SIT.save(new TextEncoder().encode(out.value), name + '.txt', 'text/plain') }, 'Download .txt'), stats),
    out,
    h('p', { class: 'sample' }, 'Text is taken from the PDF itself, exactly as stored, so nothing is misread. Tables come out as lines of text. The sample report is made up.'));
  const sample = () => {
    const para = ['Quarterly summary', '', 'Visits to the community garden rose by a third this quarter, helped by longer', 'evenings and the new Saturday workshops. Twelve new members joined, and the', 'waiting list for raised beds is now down to four households.', '', 'Next quarter we plan to repair the shed roof, add a second compost bay and', 'run two seed-swap mornings. Volunteers are welcome for all three.'];
    const items = para.map((text, i) => ({ page: 1, kind: 'text', x: 0.118, y: 0.27 + i * 0.026, w: 0.7, h: 0.025, text, size: i === 0 ? 16 : 12, color: '#222222', bold: i === 0 }));
    run({ name: 'sample-report.pdf', bytes: api.edit(api.sample_pdf('Report', 2), JSON.stringify(items)), sample: true });
  };
  sample();
});
