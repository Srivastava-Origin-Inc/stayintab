SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const view = h('canvas', { class: 'bgview', 'aria-label': 'The picture, with any QR code outlined' });
  const results = h('div');
  const status = h('div');
  const label = h('span', { class: 'fn', style: 'font-weight:600' });

  const SHORT = ['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd', 'buff.ly', 'rb.gy', 'cutt.ly', 'shorturl.at', 'tiny.cc', 'qrco.de', 'rebrand.ly', 's.id', 'shorturl.com'];
  // Percent-escapes from an untrusted code: a malformed one ("100%@x.com") is shown as written.
  const safeDecode = (v) => { try { return decodeURIComponent(v); } catch { return v; } };
  // What a QR's text means, for a readable summary.
  const describe = (t) => {
    const rows = [];
    let kind = 'Text', warn = null, wifiPass = '';
    if (/^https?:\/\//i.test(t)) {
      kind = 'Web link';
      try {
        const u = new URL(t); rows.push(['Website', u.hostname], ['Full address', t]);
        if (/^[\d.]+$|^\[/.test(u.hostname)) warn = 'This link uses a raw IP address instead of a website name, which real organisations rarely do.';
        else if (SHORT.includes(u.hostname.replace(/^www\./, ''))) warn = 'This is a link shortener: the website name above is not where it finally leads.';
        else if (u.hostname.startsWith('xn--') || u.hostname.includes('.xn--')) warn = 'This website name uses international characters that can imitate another site’s name.';
      } catch { rows.push(['Address', t]); }
    } else if (/^WIFI:/i.test(t)) {
      kind = 'Wi-Fi network';
      const field = (k) => { const m = t.match(new RegExp(`[:;]${k}:((?:\\\\.|[^;])*)`, 'i')); return m ? m[1].replace(/\\(.)/g, '$1') : ''; };
      wifiPass = field('P');
      rows.push(['Network', field('S')], ['Password', field('P') || '(none)'], ['Security', field('T') || 'none'], ['Hidden', /;H:true/i.test(t) ? 'yes' : 'no']);
    } else if (/^BEGIN:VCARD/i.test(t)) {
      kind = 'Contact card';
      const get = (k) => (t.match(new RegExp(`^${k}[^:]*:(.*)$`, 'im')) || [])[1] || '';
      for (const [l, k] of [['Name', 'FN'], ['Company', 'ORG'], ['Title', 'TITLE'], ['Phone', 'TEL'], ['Email', 'EMAIL'], ['Website', 'URL']]) if (get(k)) rows.push([l, get(k).replace(/\\([,;\\])/g, '$1')]);
    } else if (/^MECARD:/i.test(t)) {
      kind = 'Contact card';
      const get = (k) => ((t.match(new RegExp(`[:;]${k}:((?:\\\\.|[^;])*)`, 'i')) || [])[1] || '').replace(/\\(.)/g, '$1');
      for (const [l, k] of [['Name', 'N'], ['Company', 'ORG'], ['Phone', 'TEL'], ['Email', 'EMAIL'], ['Website', 'URL'], ['Address', 'ADR']]) if (get(k)) rows.push([l, get(k)]);
    } else if (/^mailto:/i.test(t)) {
      kind = 'Email'; rows.push(['To', safeDecode(t.slice(7).split('?')[0])]);
      const q = new URLSearchParams(t.split('?')[1] || ''); if (q.get('subject')) rows.push(['Subject', q.get('subject')]); if (q.get('body')) rows.push(['Message', q.get('body')]);
    } else if (/^tel:/i.test(t)) { kind = 'Phone number'; rows.push(['Number', t.slice(4)]); }
    else if (/^SMSTO:/i.test(t)) { kind = 'Text message'; const [, n, ...m] = t.split(':'); rows.push(['To', n], ['Message', m.join(':')]); }
    else if (/^(upi|bitcoin|ethereum|lightning):/i.test(t)) { kind = 'Payment request'; rows.push(['Details', t]); }
    return { kind, rows, warn, wifiPass };
  };

  const scan = async (f, sample) => {
    if (!sample) { own = true; SIT.ownData(); stopCam(); }
    status.replaceChildren(msg('note', 'Looking for QR codes…')); results.replaceChildren();
    let img;
    try { img = await SIT.decodeImage(f.bytes, f.type || ''); } catch (e) { status.replaceChildren(msg('bad', e.message)); return; }
    label.replaceChildren(f.name, sample ? h('span', { class: 'tag', style: 'background:var(--ok-bg);color:var(--ok)' }, 'sample') : '', h('span', { class: 'sample' }, ` ${img.w} × ${img.h}`));
    await SIT.tick();
    try { show(await read(img), img, sample); } catch (e) { status.replaceChildren(msg('bad', SIT.err(e))); }
  };
  const read = async (img) => SIT.parse(api.scan(img.rgba, img.w, img.h));
  const show = (r, img, sample) => {
    view.width = img.w; view.height = img.h;
    const g = view.getContext('2d'); g.drawImage(img.bitmap, 0, 0);
    if (!r.ok) { status.replaceChildren(msg('bad', r.error)); return; }
    if (!r.codes.length) {
      status.replaceChildren(msg('bad', 'No QR code found. Try a sharper, closer picture with the whole code in frame and a little white space around it.'));
      return;
    }
    g.lineWidth = Math.max(4, img.w / 150); g.strokeStyle = '#00c853';
    for (const c of r.codes) { g.beginPath(); c.corners.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.stroke(); }
    status.replaceChildren(msg('ok', `${sample ? 'Example: ' : ''}${r.codes.length} QR code${r.codes.length === 1 ? '' : 's'} found${sample ? ' in the sample picture' : ''}.`));
    results.replaceChildren(...r.codes.map((c) => {
      const d = describe(c.text);
      const link = d.kind === 'Web link';
      return h('div', { class: 'qrresult' },
        h('div', { class: 'big' }, d.kind),
        d.rows.length ? h('dl', { class: 'kv' }, d.rows.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])) : null,
        h('pre', { class: 'scroll mono', style: 'padding:8px 10px;white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px;max-height:200px' }, c.text),
        h('div', { class: 'bar' },
          // The link opens in a new tab from the page around the tool, after you have seen where it goes.
          link ? h('button', { type: 'button', class: 'primary', onclick: () => SIT.openLink(c.text) }, 'Open link') : null,
          d.wifiPass ? h('button', { type: 'button', class: 'primary', onclick: (e) => SIT.copy(d.wifiPass, e.target) }, 'Copy password') : null,
          h('button', { type: 'button', class: link || d.wifiPass ? '' : 'primary', onclick: (e) => SIT.copy(c.text, e.target) }, link ? 'Copy link' : 'Copy text')),
        d.warn ? msg('bad', d.warn) : null,
        link ? msg('note', 'Check the website name above before you visit it: QR codes on posters, parking meters and parcels are sometimes swapped to send people to look-alike sites.') : null);
    }));
  };

  // Paste a screenshot with Ctrl+V or Cmd+V while this tool has focus.
  addEventListener('paste', async (e) => {
    const item = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith('image/'));
    if (!item) return;
    const file = item.getAsFile();
    scan({ name: 'pasted image', type: file.type, bytes: new Uint8Array(await file.arrayBuffer()) }, false);
  });
  const drop = (files) => files[0] && scan(files[0], false);

  // ---- Live camera. A sandboxed frame cannot ask for the camera, so the page around the tool
  // opens it and hands over pictures one at a time (SIT.camera); each is shown and read here, in
  // this tab. Nothing is recorded or sent. Stops as soon as a code is read, or the tab is hidden. ----
  const live = h('canvas', { class: 'qrcam', 'aria-label': 'Camera picture' });
  const camBox = h('div', { class: 'qrcambox', hidden: true }, live, h('div', { class: 'qraim', 'aria-hidden': 'true' }));
  let camming = false, lastRead = 0;
  const camIdle = () => { camming = false; camBox.hidden = true; camBtn.textContent = 'Use camera'; };
  const stopCam = () => { if (camming) { SIT.camera.stop(); camIdle(); } };
  const onFrame = async (bmp) => {
    if (!camming) { bmp.close(); return; }
    const w = bmp.width, hh = bmp.height;
    if (live.width !== w) live.width = w;
    if (live.height !== hh) live.height = hh;
    const g = live.getContext('2d', { willReadFrequently: true });
    g.drawImage(bmp, 0, 0); bmp.close();
    camBox.hidden = false;
    // Reading takes longer than drawing: a few reads a second is plenty.
    if (performance.now() - lastRead > 180) {
      lastRead = performance.now();
      let r = null;
      try { r = await read({ rgba: new Uint8Array(g.getImageData(0, 0, w, hh).data.buffer), w, h: hh }); } catch { r = null; }
      if (r && r.ok && r.codes.length && camming) {
        const still = h('canvas', { width: String(w), height: String(hh) });
        still.getContext('2d').drawImage(live, 0, 0);
        stopCam();
        label.replaceChildren('From the camera', h('span', { class: 'sample' }, ` ${w} × ${hh}`));
        show(r, { w, h: hh, bitmap: still }, false);
        return;
      }
    }
    if (camming) SIT.camera.next();
  };
  const startCam = () => {
    own = true; SIT.ownData();
    camming = true; camBtn.textContent = 'Stop camera';
    status.replaceChildren(msg('note', 'Asking for the camera…')); results.replaceChildren();
    SIT.camera.start({
      frame: onFrame,
      started: () => status.replaceChildren(msg('note', 'Point the camera at a QR code. The picture is read in this tab and never sent.')),
      stopped: () => { if (camming) { camIdle(); status.replaceChildren(msg('note', 'The camera stopped. Press Use camera to start again.')); } },
      error: (name) => {
        camIdle();
        status.replaceChildren(msg('bad', name === 'NotAllowedError' || name === 'SecurityError' ? 'The camera was not allowed. You can allow it from the browser’s address bar, or open a photo of the code instead.'
          : name === 'NotFoundError' || name === 'OverconstrainedError' ? 'No camera was found. Open a photo or screenshot of the code instead.'
          : 'The camera could not start. Open a photo or screenshot of the code instead.'));
      },
    });
  };
  const camBtn = h('button', { type: 'button', class: 'primary', onclick: () => (camming ? stopCam() : startCam()) }, 'Use camera');
  // Only where the page can open a camera for the tool (not when the frame is opened on its own).
  camBtn.hidden = true;
  SIT.storeReady(3000).then((ok) => { camBtn.hidden = !ok; });

  app.append(
    h('div', { class: 'bar' }, camBtn, SIT.filesButton('Open a photo or screenshot', 'image/*', drop), h('span', { class: 'sample finehint' }, 'or drop it here, or paste a screenshot'), label),
    camBox,
    status,
    results,
    h('div', { class: 'stagewrap' }, view),
    h('p', { class: 'sample' }, 'Use camera reads a code live; the picture is read in this tab and never recorded or sent. Open also lets you take a photo. Several codes in one picture are all read. Light codes on dark backgrounds work too. ', SIT.sampleHint('The sample code is made up.')));

  // Sample: a code made by the QR generator, placed in a made-up scene.
  const gen = SIT.parse(api.generate(JSON.stringify({ kind: 'wifi', ssid: 'Cafe-Guest', password: 'sample-pass-2026', security: 'WPA' }), JSON.stringify({})));
  const c = h('canvas', { width: '900', height: '620' });
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 900, 620); bg.addColorStop(0, '#8d6e63'); bg.addColorStop(1, '#5d4037');
  g.fillStyle = bg; g.fillRect(0, 0, 900, 620);
  g.fillStyle = '#fffdf7'; g.fillRect(250, 80, 400, 470);
  g.fillStyle = '#333'; g.font = '600 28px sans-serif'; g.fillText('Free Wi-Fi', 380, 130);
  const n = gen.rows.length, s = Math.floor(300 / (n + 8)), ox = 450 - ((n + 8) * s) / 2, oy = 160;
  g.fillStyle = '#fff'; g.fillRect(ox, oy, (n + 8) * s, (n + 8) * s); g.fillStyle = '#000';
  gen.rows.forEach((row, y) => [...row].forEach((v, x) => { if (v === '1') g.fillRect(ox + (x + 4) * s, oy + (y + 4) * s, s, s); }));
  // Unless the person already opened or pasted their own picture.
  let own = false;
  SIT.canvasBytes(c, 'image/png').then((bytes) => { if (!own) scan({ name: 'sample-wifi-sign.png', type: 'image/png', bytes }, true); });
});
