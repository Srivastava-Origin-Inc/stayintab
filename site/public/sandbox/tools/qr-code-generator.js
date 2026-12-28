SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const KINDS = [['url', 'Link'], ['text', 'Text'], ['wifi', 'Wi-Fi'], ['contact', 'Contact'], ['whatsapp', 'WhatsApp'], ['email', 'Email'], ['phone', 'Phone'], ['sms', 'SMS']];
  // A focused page (Wi-Fi QR code, vCard QR code…) starts on its kind.
  let kind = KINDS.some(([k]) => k === (SIT.preset && SIT.preset.kind)) ? SIT.preset.kind : 'url';
  let last = null;

  const field = (id, label, value, attrs) => {
    const input = attrs && attrs.area
      ? h('textarea', { id, spellcheck: 'false' })
      : h('input', { type: 'text', id, spellcheck: 'false', autocomplete: 'off', ...(attrs || {}) });
    input.value = value || '';
    input.addEventListener('input', run);
    return [input, h('label', { for: id }, label, input)];
  };
  const F = {};
  const add = (id, label, value, attrs) => { const [i, l] = field(id, label, value, attrs); F[id] = i; return l; };

  const groups = {
    url: h('div', { class: 'fields' }, add('url_in', 'Web address', 'https://stayintab.com', { inputmode: 'url' })),
    text: h('div', { class: 'fields' }, add('text', 'Text', 'Table 12 · Order at the counter, pay by card or cash.', { area: true })),
    wifi: h('div', { class: 'fields' }, add('ssid', 'Network name (SSID)', 'Cafe-Guest'), add('password', 'Password', 'sample-pass-2026'),
      (() => {
        const sec = h('select', { id: 'security', 'aria-label': 'Wi-Fi security', onchange: run }, [['WPA', 'WPA / WPA2 / WPA3'], ['WEP', 'WEP (old)'], ['nopass', 'No password']].map(([v, l]) => h('option', { value: v }, l)));
        F.security = sec;
        const hid = h('input', { type: 'checkbox', id: 'hidden', onchange: run });
        F.hidden = hid;
        return h('div', { class: 'bar' }, sec, h('label', { class: 'opt' }, hid, 'Hidden network'));
      })()),
    contact: h('div', { class: 'fields' }, add('first', 'First name', 'Alex'), add('last', 'Last name', 'Sample'), add('org', 'Company', 'Example Bakery'),
      add('title', 'Job title', 'Owner'), add('phone', 'Phone', '+1 555 0100'), add('email', 'Email', 'alex@example.com'), add('curl', 'Website', 'https://example.com')),
    email: h('div', { class: 'fields' }, add('to', 'To', 'hello@example.com'), add('subject', 'Subject', 'Booking request'), add('body', 'Message', 'Hi, I would like to book a table for two.', { area: true })),
    phone: h('div', { class: 'fields' }, add('tel', 'Phone number', '+1 555 0100', { inputmode: 'tel' })),
    sms: h('div', { class: 'fields' }, add('smsto', 'Phone number', '+1 555 0100', { inputmode: 'tel' }), add('smsbody', 'Message', 'JOIN', { area: true })),
    whatsapp: h('div', { class: 'fields' }, add('wanum', 'WhatsApp number, with country code', '+1 555 0100', { inputmode: 'tel' }), add('watext', 'Message filled in for them (optional)', 'Hi! I would like to book a table.', { area: true })),
  };
  // WhatsApp's click-to-chat link: https://wa.me/<number in international form, digits only>.
  // A national trunk zero written as (0), as in +44 (0)20…, is not part of the international number.
  const waLink = (num, text) => {
    const digits = String(num).replace(/\(0\)/g, '').replace(/\D/g, '').replace(/^00/, '');
    return `https://wa.me/${digits}${text.trim() ? '?text=' + encodeURIComponent(text.trim()) : ''}`;
  };

  const input = () => {
    const v = (id) => (F[id] ? F[id].value : '');
    switch (kind) {
      case 'url': return { kind, text: v('url_in').trim() };
      case 'text': return { kind, text: v('text') };
      case 'wifi': return { kind, ssid: v('ssid'), password: v('password'), security: v('security'), hidden: F.hidden.checked };
      case 'contact': return { kind, first: v('first'), last: v('last'), org: v('org'), title: v('title'), phone: v('phone'), email: v('email'), url: v('curl') };
      case 'email': return { kind, to: v('to'), subject: v('subject'), body: v('body') };
      case 'phone': return { kind, phone: v('tel') };
      case 'sms': return { kind, phone: v('smsto'), body: v('smsbody') };
      case 'whatsapp': return { kind: 'url', text: waLink(v('wanum'), v('watext')) };
    }
  };

  // Style
  const ecc = h('select', { id: 'ecc', 'aria-label': 'Error correction', onchange: run },
    [['L', 'Low (7%)'], ['M', 'Medium (15%)'], ['Q', 'Quartile (25%)'], ['H', 'High (30%)']].map(([v, l]) => h('option', { value: v, selected: v === 'M' }, 'Error correction: ' + l)));
  const fg = h('input', { type: 'color', id: 'fg', value: '#000000', 'aria-label': 'Code colour', oninput: run });
  const bg = h('input', { type: 'color', id: 'bg', value: '#ffffff', 'aria-label': 'Background colour', oninput: run });
  const margin = h('select', { id: 'margin', 'aria-label': 'Margin', onchange: run }, [0, 1, 2, 4, 6, 8].map((n) => h('option', { value: String(n), selected: n === 4 }, `Margin ${n}`)));
  const px = h('select', { id: 'px', 'aria-label': 'PNG size' }, [256, 512, 1024, 2048].map((n) => h('option', { value: String(n), selected: n === 1024 }, `PNG ${n} px`)));

  const tabs = KINDS.map(([k, l]) => h('button', { type: 'button', 'data-kind': k, onclick: () => { kind = k; sync(); run(); } }, l));
  const sync = () => {
    tabs.forEach((t) => SIT.pressed(t, t.dataset.kind === kind));
    for (const [k, g] of Object.entries(groups)) g.hidden = k !== kind;
    syncSign();
  };

  const img = h('img', { alt: 'QR code preview', width: '272', height: '272' });
  const facts = h('div', { class: 'sample' });
  const notes = h('div');
  const payload = h('pre', { class: 'scroll mono', style: 'padding:8px 10px;margin:8px 0 0;white-space:pre-wrap;overflow-wrap:anywhere;font-size:12.5px;max-height:160px' });

  const png = () => new Promise((resolve) => {
    const size = +px.value;
    const n = last.rows.length + last.margin * 2;
    const scale = Math.max(1, Math.floor(size / n));
    const c = h('canvas', { width: String(n * scale), height: String(n * scale) });
    const g = c.getContext('2d');
    g.fillStyle = last.bg; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = last.fg;
    last.rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] === '1') g.fillRect((x + last.margin) * scale, (y + last.margin) * scale, scale, scale); });
    SIT.canvasBytes(c, 'image/png').then(resolve);
  });
  const name = () => 'qr-' + kind;
  const dlPng = h('button', { type: 'button', class: 'primary', onclick: async () => { if (last) SIT.save(await png(), name() + '.png', 'image/png'); } }, 'Download PNG');
  const dlSvg = h('button', { type: 'button', onclick: () => { if (last) SIT.save(last.svg, name() + '.svg', 'image/svg+xml'); } }, 'Download SVG');
  const cp = h('button', { type: 'button', onclick: (e) => last && SIT.copy(last.payload, e.target) }, 'Copy encoded text');
  // The picture itself, to paste into a document or chat. The PNG is made inside the clipboard
  // item so Safari, which needs the write to start during the click, accepts it.
  const cpImg = h('button', { type: 'button', onclick: async (e) => {
    const btn = e.currentTarget, label = btn.textContent;
    if (!last) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png().then((b) => new Blob([b], { type: 'image/png' })) })]);
      btn.textContent = 'Copied';
    } catch { btn.textContent = 'Use Download PNG'; }
    setTimeout(() => { btn.textContent = label; }, 1600);
  } }, 'Copy image');

  // A sign to print and put up: "Scan to join", the code, and the network name and password
  // written out for people who cannot scan. A5 at 150 dpi, black on white for any printer.
  const wifiSign = () => new Promise((resolve) => {
    const W = 874, H = 1240, c = h('canvas', { width: String(W), height: String(H) }), g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#111'; g.textAlign = 'center';
    const fit = (text, weight, size, y, max = W - 120) => { let s2 = size; do { g.font = `${weight} ${s2}px Helvetica, Arial, sans-serif`; s2 -= 2; } while (g.measureText(text).width > max && s2 > 14); g.fillText(text, W / 2, y); };
    fit('Free Wi-Fi', '700', 84, 150);
    fit('Scan with your phone camera to join', '400', 34, 210);
    const n = last.rows.length + 4, cell = Math.floor(560 / n), side = n * cell, ox = (W - side) / 2, oy = 260;
    g.fillStyle = '#fff'; g.fillRect(ox, oy, side, side); g.fillStyle = '#000';
    last.rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] === '1') g.fillRect(ox + (x + 2) * cell, oy + (y + 2) * cell, cell, cell); });
    const pass = F.security && F.security.value === 'nopass' ? '' : (F.password ? F.password.value : '');
    g.fillStyle = '#555'; fit('Network', '400', 30, oy + side + 80);
    g.fillStyle = '#111'; fit(F.ssid ? F.ssid.value : '', '700', 48, oy + side + 136);
    if (pass) { g.fillStyle = '#555'; fit('Password', '400', 30, oy + side + 206); g.fillStyle = '#111'; fit(pass, '700', 44, oy + side + 260); }
    SIT.canvasBytes(c, 'image/png').then(resolve);
  });
  const signBtn = h('button', { type: 'button', onclick: async () => { if (last && kind === 'wifi') SIT.save(await wifiSign(), `wifi-sign-${SIT.fileName(F.ssid.value, 'network')}.png`, 'image/png'); } }, 'Download a sign to print');

  function run() {
    let r;
    try {
      r = SIT.parse(api.generate(JSON.stringify(input()), JSON.stringify({ ecc: ecc.value, fg: fg.value, bg: bg.value, margin: +margin.value })));
    } catch (e) { r = { ok: false, error: SIT.err(e) }; }
    if (!r.ok) {
      last = null;
      img.removeAttribute('src');
      img.hidden = true;
      facts.textContent = '';
      payload.textContent = '';
      notes.replaceChildren(msg('bad', r.error));
      dlPng.disabled = dlSvg.disabled = cp.disabled = cpImg.disabled = signBtn.disabled = true;
      return;
    }
    if (kind === 'whatsapp' && !/^\s*(\+|00)/.test(F.wanum.value)) r.warnings = [...(r.warnings || []), 'Start the number with + and the country code (such as +1 or +44). Without it, WhatsApp cannot tell which country the number is in.'];
    last = r;
    img.hidden = false;
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(r.svg);
    facts.textContent = `Version ${r.version} · ${r.modules} × ${r.modules} modules · ${r.bytes} bytes · level ${r.ecc}`;
    payload.textContent = r.payload;
    notes.replaceChildren(...r.warnings.map((w) => msg('note', w)));
    dlPng.disabled = dlSvg.disabled = cp.disabled = cpImg.disabled = signBtn.disabled = false;
  }
  const syncSign = () => { signBtn.hidden = kind !== 'wifi'; };

  app.append(
    h('div', { class: 'bar' }, tabs),
    // Your details, then the code (beside them on wide screens, right after them on phones),
    // then the styling and technical details, folded away until wanted.
    h('div', { class: 'qr' },
      h('div', { class: 'qrfields' }, h('div', {}, Object.values(groups)), notes),
      h('div', { class: 'qrbox' }, img,
        h('div', { class: 'bar', style: 'justify-content:center;margin-top:10px' }, dlPng, dlSvg),
        h('div', { class: 'bar', style: 'justify-content:center' }, cpImg, cp),
        h('div', { class: 'bar', style: 'justify-content:center' }, signBtn)),
      h('details', { class: 'qropts' }, h('summary', {}, 'Style and options'),
        h('div', { class: 'bar' }, ecc, margin, px),
        h('div', { class: 'bar' }, h('label', { class: 'opt' }, fg, 'Code'), h('label', { class: 'opt' }, bg, 'Background')),
        h('h4', {}, 'What the code contains'), payload, facts)),
    h('p', { class: 'sample' }, 'The example details are made up. Codes are static: they hold the text itself, never a redirect through us, so they keep working forever and nobody tracks scans.'));
  sync();
  run();
});
