// Shared helpers for every tool page. Runs inside the sandboxed frame.
(function () {
  'use strict';
  const SIT = (self.SIT = {});

  // Tools pass optional children as `cond ? node : null`; the DOM would print those as "null".
  for (const k of ['append', 'replaceChildren', 'prepend']) {
    const orig = Element.prototype[k];
    Element.prototype[k] = function (...kids) { return orig.apply(this, kids.filter((x) => x != null && x !== false)); };
  }
  // Base64 to bytes. Uint8Array.from(atob(s), fn) calls a function per byte, which takes
  // seconds on the 13 MB AI engine; a plain loop (or the native decoder) does not.
  SIT.fromBase64 = (b64) => {
    if (typeof Uint8Array.fromBase64 === 'function') return Uint8Array.fromBase64(b64);
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  };

  SIT.ready = (async () => {
    const bytes = SIT.fromBase64(self.__SIT_WASM);
    await wasm_bindgen({ module_or_path: bytes });
    return wasm_bindgen;
  })();
  // The page's extra modules (pdf.js: data-modules on #app), started once the engine is running
  // and the tool has drawn, so they do not compete with the engine's download. Code that needs
  // pdf.js waits for its 'sit-pdfjs' event (SIT.openPdf).
  // SIT.modules settles once they have all run (or failed to load).
  let modulesDone;
  SIT.modules = new Promise((ok) => { modulesDone = ok; });
  const startModules = () => setTimeout(() => {
    let list = [];
    try { list = JSON.parse(document.getElementById('app')?.dataset.modules || '[]'); } catch { /* none */ }
    Promise.all(list.map((src) => new Promise((ok) => {
      document.head.append(Object.assign(document.createElement('script'), { type: 'module', src, onload: ok, onerror: ok }));
    }))).then(() => modulesDone());
  }, 0);
  SIT.ready.then(startModules, startModules);

  // h('div', {class:'x', onclick: fn}, child, 'text') — text is always set as text, never HTML.
  SIT.h = function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'text') el.textContent = v;
      // The sandbox CSP (style-src 'self') refuses style attributes, but not styles set
      // through the CSSOM by our own script, so set them that way.
      else if (k === 'style') el.style.cssText = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) {
      if (kid == null || kid === false) continue;
      el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
    }
    return el;
  };

  // A tab, mode or option button shown as chosen (or not). Styled apart from the main action
  // button (shell.css: button[aria-pressed=true]), so a chosen tab never looks like "Go".
  SIT.pressed = (el, on) => { el.classList.remove('primary'); el.setAttribute('aria-pressed', String(!!on)); return !!on; };
  SIT.msg = (kind, text) => SIT.h('div', { class: 'msg ' + kind, role: kind === 'bad' ? 'alert' : 'status' }, text);

  SIT.copy = async (text, btn) => {
    try {
      await navigator.clipboard.writeText(text);
      if (btn) { const t = btn.textContent; btn.textContent = 'Copied'; setTimeout(() => (btn.textContent = t), 1200); }
    } catch {
      if (btn) { const t = btn.textContent; btn.textContent = 'Select and copy'; setTimeout(() => (btn.textContent = t), 1600); }
    }
  };

  // Downloads are handed to the page around this frame, which saves them. Browsers on iPhone and
  // iPad (all WebKit) mishandle downloads started inside a sandboxed frame: they open the file in
  // the frame instead, which shows as a blank page. The bytes stay in this browser either way.
  // They go over a private channel (MessagePort) the page hands this frame when it loads, not as a
  // window message, which any other script on the page could listen to.
  let port = null;
  const waiting = [];
  addEventListener('message', (e) => {
    if (port || e.source !== parent || !e.data || e.data.sitPort !== 1 || !e.ports[0]) return;
    port = e.ports[0];
    port.onmessage = (ev) => {
      const o = ev.data && ev.data.sitOpen;
      if (o && typeof o.name === 'string' && typeof o.type === 'string' && o.bytes instanceof ArrayBuffer) {
        pendingOpen = { name: o.name, type: o.type, bytes: new Uint8Array(o.bytes) };
        deliverOpen();
        return;
      }
      const d = ev.data || {};
      if (camOn && (d.sitFrame || d.sitCameraError || d.sitCameraStarted || d.sitCameraStopped)) {
        if (d.sitFrame) camOn.frame(d.sitFrame);
        else if (d.sitCameraError) { const h = camOn; camOn = null; h.error(String(d.sitCameraError)); }
        else if (d.sitCameraStarted) camOn.started?.();
        else { const h = camOn; camOn = null; h.stopped?.(); }
        return;
      }
      if (d.sitFrame) { d.sitFrame.close?.(); return; }
      if ('sitFullscreen' in d) { fsState = !!d.sitFullscreen; fsListeners.forEach((f) => f(fsState, !!d.sitFullscreenFailed)); return; }
      const k = ev.data && ev.data.sitKey;
      if (typeof k === 'string') { if (keyFn) keyFn(k); return; }
      const r = ev.data && ev.data.sitStoreReply;
      const p = r && storeWait.get(r.id);
      if (!p) return;
      storeWait.delete(r.id);
      if (r.error) p.bad(new Error(r.error)); else p.ok(r.value);
    };
    for (const m of waiting.splice(0)) port.postMessage(m, m.sitDownload ? [m.sitDownload.bytes] : []);
    for (const f of portWait.splice(0)) f(true);
  });
  // A box with a visible caption above it ("Your text", "Result"), which is also its name.
  SIT.captioned = (text, el) => { el.removeAttribute('aria-label'); return SIT.h('div', { class: 'cap' }, SIT.h('label', { for: el.id }, text), el); };
  // Messages to the page; held until it hands over the channel.
  const tellPage = (m) => { if (port) port.postMessage(m); else if (parent !== self) waiting.push(m); };
  // The camera, for a tool whose frame the page allows it (data-camera): the page opens it and
  // sends pictures here one at a time; call next() when done with each (ToolFrame.astro).
  // handlers: { frame(ImageBitmap), error(name), started(), stopped() }.
  let camOn = null;
  SIT.camera = {
    available: () => !!port && parent !== self,
    start: (handlers) => { camOn = handlers; tellPage({ sitCamera: 'start' }); },
    stop: () => { if (camOn) tellPage({ sitCamera: 'stop' }); },
    next: () => tellPage({ sitFrameDone: 1 }),
  };
  // Fullscreen: sandboxed frames may not go fullscreen themselves (WebKit refuses outright), so the
  // page puts the whole tool frame into fullscreen when asked, and says when it starts and ends.
  let fsState = false;
  const fsListeners = [];
  SIT.fullscreen = {
    available: () => SIT.storeReady(3000),
    toggle: () => tellPage({ sitFullscreen: !fsState }),
    on: (f) => fsListeners.push(f),
  };
  // Open a web address in a new tab. Frames cannot open windows, so the page does it, and only
  // for http and https addresses, after a tap in the tool.
  SIT.openLink = (url) => { if (/^https?:\/\//i.test(url)) tellPage({ sitLink: String(url) }); };
  // Keys a tool answers to: [' ', 'l'] and so on, or '*' for any character. They work when pressed
  // in the frame outside a text box (Space on a focused button presses that button instead), and on
  // the page around the frame: it passes them in and moves focus here (ToolFrame.astro).
  let keyFn = null;
  const keyWanted = (list, k) => k.length === 1 && list.some((x) => (x === '*' ? k.trim() && k !== '/' : x.toLowerCase() === k.toLowerCase()));
  SIT.keys = (list, fn) => {
    keyFn = fn;
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.defaultPrevented) return;
      const t = e.target;
      if (t.closest?.('input, select, textarea, [contenteditable]')) return;
      if (e.key === ' ' && t.closest?.('button, a, summary')) return;
      if (!keyWanted(list, e.key)) return;
      e.preventDefault();
      fn(e.key);
    });
    tellPage({ sitKeys: list });
  };
  // A short status for the browser tab's title (a timer's time left), or null to put it back.
  let lastTitle;
  SIT.tabTitle = (t) => { const v = t ? String(t).slice(0, 40) : null; if (v !== lastTitle) { lastTitle = v; tellPage({ sitTitle: v }); } };
  // Saving work in this browser: the page that holds this frame keeps it in its own storage
  // (IndexedDB) for this tool, over the same private channel. Frames cannot use storage themselves.
  const storeWait = new Map();
  const portWait = [];
  let storeSeq = 0;
  SIT.storeReady = (ms) => (port ? Promise.resolve(true) : parent === self ? Promise.resolve(false) : new Promise((ok) => { portWait.push(ok); setTimeout(() => ok(!!port), ms); }));
  // A request the page never answers (its storage stuck) fails after a while rather than leaving
  // the tool waiting with nothing on screen.
  SIT.store = (op, key, value) => new Promise((ok, bad) => {
    if (!port) { bad(new Error('Saving in this browser is not available here.')); return; }
    const id = ++storeSeq;
    const timer = setTimeout(() => { if (storeWait.delete(id)) bad(new Error('This browser’s storage did not answer. Reload the page and try again.')); }, 15000);
    storeWait.set(id, { ok: (v) => { clearTimeout(timer); ok(v); }, bad: (e) => { clearTimeout(timer); bad(e); } });
    port.postMessage({ sitStore: { id, op, key, value } });
  });
  SIT.save = (text, name, type) => {
    const t = type || 'text/plain';
    if (parent !== self) {
      const bytes = typeof text === 'string' ? new TextEncoder().encode(text) : new Uint8Array(text).slice();
      const m = { sitDownload: { name: String(name), type: t, bytes: bytes.buffer } };
      if (port) port.postMessage(m, [bytes.buffer]);
      else waiting.push(m); // the page has not handed over the channel yet: sent when it does
      return;
    }
    const url = URL.createObjectURL(new Blob([text], { type: t }));
    const a = SIT.h('a', { href: url, download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  // Rows (arrays of cells) to CSV for spreadsheets: RFC 4180 quoting, CRLF, a BOM so Excel
  // reads UTF-8, and text that a spreadsheet would run as a formula (=, +, -, @) is
  // prefixed with ' — plain numbers like -5 or 1250.00 are left as numbers.
  SIT.csv = (rows) => '﻿' + rows.map((r) => r.map((v) => {
    let s = v == null ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(s) && !/^[+-]?\d+(\.\d+)?$/.test(s)) s = "'" + s;
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }).join(',')).join('\r\n') + '\r\n';

  // A safe download name from user-supplied text: letters, digits, dot, dash, underscore.
  SIT.fileName = (s, fallback) => (String(s || '').replace(/[^\w.-]+/g, '_').replace(/^[._]+/, '').slice(0, 80) || fallback);

  // A file handed over from another tool ("Open in" under the tool that made it): the page sends
  // it over the private channel, and it goes to this tool's own file button as if chosen there.
  // A button for several files is preferred, then the first one that takes the file's type.
  // It is given once the tool has settled (no change on screen for a moment), the point at which a
  // person would open their own file, so a sample still loading cannot replace it.
  let pendingOpen = null;
  let settling = null;
  const settled = () => settling || (settling = new Promise((ok) => {
    const app = document.getElementById('app');
    let quiet = 0;
    const done = () => { mo.disconnect(); clearTimeout(quiet); clearTimeout(cap); ok(); };
    const mo = new MutationObserver(() => { clearTimeout(quiet); quiet = setTimeout(done, 400); });
    if (app) mo.observe(app, { childList: true, subtree: true, characterData: true });
    quiet = setTimeout(done, 400);
    const cap = setTimeout(done, 8000);
  }));
  const openers = [];
  const takes = (accept, f) => accept.split(',').map((a) => a.trim().toLowerCase()).some((a) =>
    a === f.type || (a.endsWith('/*') && f.type.startsWith(a.slice(0, -1))) || (a.startsWith('.') && f.name.toLowerCase().endsWith(a)));
  const deliverOpen = async () => {
    if (!pendingOpen) return;
    await settled();
    if (!pendingOpen) return;
    const f = pendingOpen;
    // A button on screen first (a tool with several panels keeps the others' buttons hidden), then
    // one that takes several files.
    const shown = (x) => !x.el || (x.el.isConnected && x.el.getClientRects().length > 0);
    const o = openers.filter((x) => takes(x.accept, f)).sort((a, b) => shown(b) - shown(a) || b.many - a.many)[0];
    if (!o) return; // no button yet (the tool is still starting) or none for this type
    pendingOpen = null;
    SIT.ownData();
    o.fn(f);
  };
  const addOpener = (accept, many, fn) => { const o = { accept, many, fn, el: null }; openers.push(o); setTimeout(deliverOpen, 0); return o; };

  // Returns a button that opens a local file and calls onFile({name, text, bytes}).
  SIT.fileButton = (label, accept, onFile, asBytes) => {
    const opener = addOpener(accept, 0, (f) => onFile(asBytes ? { name: f.name, bytes: f.bytes } : { name: f.name, text: new TextDecoder().decode(f.bytes) }));
    const input = SIT.h('input', { type: 'file', accept, hidden: true });
    input.addEventListener('change', async () => {
      const f = input.files && input.files[0];
      if (!f) return;
      SIT.ownData();
      const res = { name: f.name };
      if (asBytes) res.bytes = new Uint8Array(await f.arrayBuffer());
      else res.text = await f.text();
      input.value = '';
      onFile(res);
    });
    const btn = SIT.h('button', { type: 'button', onclick: () => input.click() }, label);
    opener.el = btn;
    // A file dropped on the tool opens here too, as it does for SIT.filesButton (only the first
    // such button on the screen takes drops, and only files it accepts).
    dropTargets.push({ accept, el: btn, open: async (f) => {
      SIT.ownData();
      const res = { name: f.name };
      if (asBytes) res.bytes = new Uint8Array(await f.arrayBuffer());
      else res.text = await f.text();
      onFile(res);
    } });
    return SIT.h('span', {}, btn, input);
  };
  const dropTargets = [];
  let multiDrop = false; // a SIT.filesButton takes the tool's drops itself
  let dropWired = false;
  const wireDrops = () => {
    if (dropWired) return;
    dropWired = true;
    const app = document.getElementById('app');
    const target = (f) => dropTargets.find((d) => d.el.isConnected && d.el.getClientRects().length > 0 && takes(d.accept, f));
    app.addEventListener('dragover', (e) => { if (!multiDrop && dropTargets.length && e.dataTransfer?.types?.includes('Files')) { e.preventDefault(); app.classList.add('drop'); } });
    app.addEventListener('dragleave', (e) => { if (e.target === app) app.classList.remove('drop'); });
    app.addEventListener('drop', (e) => {
      if (multiDrop) return;
      const f = e.dataTransfer?.files?.[0];
      if (!f) return;
      e.preventDefault();
      app.classList.remove('drop');
      const d = target(f);
      if (d) d.open(f);
      else {
        const note = SIT.msg('bad', `${f.name} is not a file this tool opens.`);
        document.getElementById('app').prepend(note);
        setTimeout(() => note.remove(), 6000);
      }
    });
  };

  // Several local files: a button plus drag-and-drop onto the tool. onFiles gets
  // [{name, type, size, bytes}] in the order chosen.
  SIT.filesButton = (label, accept, onFiles) => {
    const opener = addOpener(accept, 1, (f) => onFiles([{ name: f.name, type: f.type, size: f.bytes.length, bytes: f.bytes }]));
    const input = SIT.h('input', { type: 'file', accept, multiple: true, hidden: true });
    const read = async (list) => {
      const out = [];
      if (list.length) SIT.ownData();
      for (const f of list) out.push({ name: f.name, type: f.type, size: f.size, bytes: new Uint8Array(await f.arrayBuffer()) });
      if (out.length) onFiles(out);
    };
    input.addEventListener('change', async () => { const l = [...(input.files || [])]; input.value = ''; await read(l); });
    const btn = SIT.h('button', { type: 'button', class: 'primary', onclick: () => input.click() }, label);
    opener.el = btn;
    multiTargets.push({ btn, read });
    wireMultiDrop();
    return SIT.h('span', {}, btn, input);
  };
  // Files dropped on the tool go to one SIT.filesButton: the first on screen, in page order. Each
  // button used to take every drop itself, so a tool with two (PDF workspace) added files twice.
  const multiTargets = [];
  let multiWired = false;
  const wireMultiDrop = () => {
    multiDrop = true;
    if (multiWired) return;
    multiWired = true;
    const app = document.getElementById('app');
    app.addEventListener('dragover', (e) => { e.preventDefault(); app.classList.add('drop'); });
    app.addEventListener('dragleave', (e) => { if (e.target === app) app.classList.remove('drop'); });
    app.addEventListener('drop', (e) => {
      e.preventDefault(); app.classList.remove('drop');
      const shown = multiTargets.filter((t) => t.btn.isConnected && t.btn.getClientRects().length > 0)
        .sort((a, b) => (a.btn.compareDocumentPosition(b.btn) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
      const t = shown[0] || multiTargets[0];
      if (t) t.read([...(e.dataTransfer?.files || [])]);
    });
  };

  // The first thing on screen in a tool that opens files: a large box to drop them on, with the
  // button that chooses them (from SIT.filesButton). Clicking anywhere in the box chooses too.
  // Once the person's own file is in (SIT.ownData), it shrinks to a slim bar, or goes, with
  // { once: true }, for a tool that has its own Add button for later files.
  SIT.dropZone = (button, title, note, opts = {}) => {
    const el = SIT.h('div', { class: `dropzone${opts.once ? ' dz-once' : ''}` },
      SIT.h('div', { class: 'dz-icon', 'aria-hidden': 'true' }),
      SIT.h('div', { class: 'dz-title' }, title), button, note ? SIT.h('div', { class: 'dz-note' }, note) : null);
    el.addEventListener('click', (e) => { if (!e.target.closest('button, a, input, label, select')) el.querySelector('button')?.click(); });
    return el;
  };

  // Files packed for the engine: all bytes end to end, their lengths, names joined by newlines.
  SIT.pack = (files) => {
    const total = files.reduce((n, f) => n + f.bytes.length, 0);
    const blob = new Uint8Array(total);
    let at = 0;
    for (const f of files) { blob.set(f.bytes, at); at += f.bytes.length; }
    return { blob, lens: new Uint32Array(files.map((f) => f.bytes.length)), names: files.map((f) => f.name.replace(/\n/g, ' ')).join('\n') };
  };

  // "A sample is loaded" notes. They go away once the person types their own text or opens
  // their own file, so they never describe data that is no longer there.
  SIT.sampleHint = (text) => SIT.h('span', { 'data-sample-hint': '' }, text);
  // The first time, it also tells the page, which then shows every request made from that point
  // on (see ToolFrame.astro): this frame's own, read from the browser's resource timing, are sent
  // along. The frame cannot send anything out itself (connect-src 'none'), so there are none to see.
  let owned = false;
  let ownedHere = false; // set in a page opened on its own too (owned is for the frame's page)
  SIT.ownData = () => {
    ownedHere = true;
    document.getElementById('app')?.classList.add('own');
    for (const el of document.querySelectorAll('[data-sample-hint]')) {
      // A note that is only the hint goes entirely; a hint inside a longer note goes alone.
      const box = el.parentElement;
      el.remove();
      if (box && box.matches('p.sample, span.sample') && !box.textContent.trim()) box.remove();
    }
    if (owned || parent === self) return;
    owned = true;
    const tell = tellPage;
    const from = performance.now();
    tell({ sitOwn: 1 });
    try {
      new PerformanceObserver((l) => {
        const urls = l.getEntries().filter((e) => e.startTime >= from && /^https?:/.test(e.name)).map((e) => e.name);
        if (urls.length) tell({ sitNet: urls });
      }).observe({ type: 'resource' });
    } catch { /* no resource timing here: the page's own requests are still listed */ }
  };

  // Sample text in a box is meant to be replaced, not added to. Until the person adds their own
  // data, the first click into a box still holding its sample selects it all, so typing or
  // pasting replaces it; a paste into an untouched sample box always replaces it. Once they have
  // opened a file or typed anything, boxes behave as usual, so their own text is never replaced.
  const TEXTY = 'textarea, input:not([type]), input[type=text], input[type=search], input[type=url], input[type=email], input[type=tel]';
  const sampleFields = (app) => {
    const edited = new WeakSet(), seen = new WeakSet();
    const isSample = (t) => !ownedHere && t.matches?.(TEXTY) && !t.readOnly && !t.disabled && t.value && !edited.has(t);
    let pressed = null; // the box a mouse or finger went down on, if any
    app.addEventListener('input', (e) => { if (e.isTrusted) edited.add(e.target); }, true);
    app.addEventListener('pointerdown', (e) => { pressed = e.target; }, true);
    app.addEventListener('focusin', (e) => {
      const t = e.target;
      if (seen.has(t) || !isSample(t)) return;
      seen.add(t);
      t.select();
      // A click would put the caret where it landed and undo the selection: not this first time.
      if (pressed === t) t.addEventListener('mouseup', (m) => m.preventDefault(), { once: true });
    });
    app.addEventListener('paste', (e) => { const t = e.target; if (isSample(t)) t.setSelectionRange(0, t.value.length); }, true);
  };

  SIT.size = (n) => (n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(0) + ' KB' : (n / 1048576).toFixed(1) + ' MB');

  // Errors from the engine arrive as exceptions; a trap means the engine stopped.
  SIT.err = (e) => {
    const m = String((e && e.message) || e);
    return /unreachable|RuntimeError|memory/i.test(m) ? 'The engine stopped on this file. Reload the page to try again, or try a smaller file.' : m;
  };

  // ---- Images ----
  // Decode any image the browser can show into RGBA pixels, upright (phone orientation applied).
  SIT.decodeImage = async (bytes, type) => {
    let bmp;
    try {
      bmp = await createImageBitmap(new Blob([bytes], { type: type || '' }), { imageOrientation: 'from-image', premultiplyAlpha: 'none' });
    } catch {
      throw new Error(SIT.notAnImage(bytes));
    }
    const c = SIT.h('canvas', { width: String(bmp.width), height: String(bmp.height) });
    const g = c.getContext('2d', { willReadFrequently: true });
    if (!g) throw new Error('The picture is too large for this browser to open.');
    g.drawImage(bmp, 0, 0);
    let data;
    try { data = g.getImageData(0, 0, bmp.width, bmp.height).data; } catch { throw new Error('The picture is too large for this browser to open (' + bmp.width + ' × ' + bmp.height + ').'); }
    return { w: bmp.width, h: bmp.height, rgba: new Uint8Array(data.buffer), bitmap: bmp };
  };

  // Why a file could not be opened as a picture, in words that point somewhere useful.
  SIT.notAnImage = (b) => {
    const ascii = (from, to) => String.fromCharCode(...b.subarray(from, to));
    if (b.length >= 5 && ascii(0, 5) === '%PDF-') return 'This is a PDF, not a picture. To turn its pages into pictures, use PDF to JPG.';
    if (b.length >= 12 && ascii(4, 8) === 'ftyp' && /^(heic|heix|hevc|heim|heis|mif1|msf1)$/.test(ascii(8, 12))) {
      return 'This is an iPhone HEIC photo, which only Safari can open. Open this page in Safari, or share the photo from your phone as JPEG.';
    }
    if (!b.length) return 'This file is empty.';
    return 'This file is not a picture this browser can open (JPEG, PNG, WebP, GIF, BMP, AVIF or SVG).';
  };

  // A canvas to a file. OffscreenCanvas.convertToBlob encodes straight away; canvas.toBlob waits
  // for the browser to be idle, and inside the tool frame that wait can last several seconds.
  // Resolves null if the browser cannot make the file at all.
  SIT.canvasBlob = async (canvas, type, quality) => {
    if (typeof OffscreenCanvas === 'function') {
      try {
        const o = canvas instanceof OffscreenCanvas ? canvas : new OffscreenCanvas(canvas.width, canvas.height);
        if (o !== canvas) o.getContext('2d').drawImage(canvas, 0, 0);
        return await o.convertToBlob({ type, quality });
      } catch { /* fall back to the canvas element */ }
    }
    if (canvas instanceof HTMLCanvasElement) return new Promise((r) => canvas.toBlob(r, type, quality));
    return null;
  };
  SIT.canvasBytes = async (canvas, type, quality) => {
    const b = await SIT.canvasBlob(canvas, type, quality);
    return b ? new Uint8Array(await b.arrayBuffer()) : null;
  };

  // Encode RGBA with the browser's own encoder (used for lossy WebP). Resolves null when the
  // browser cannot write that format.
  SIT.browserEncode = async (rgba, w, h, type, quality) => {
    const c = SIT.h('canvas', { width: String(w), height: String(h) });
    c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer, rgba.byteOffset, rgba.length), w, h), 0, 0);
    const b = await SIT.canvasBlob(c, type, quality);
    if (!b || b.type !== type) return null;
    return new Uint8Array(await b.arrayBuffer());
  };
  SIT.canWebp = (() => {
    try { return SIT.h('canvas', { width: '1', height: '1' }).toDataURL('image/webp').startsWith('data:image/webp'); } catch { return false; }
  })();

  SIT.extFor = { jpeg: 'jpg', png: 'png', webp: 'webp', ico: 'ico' };
  SIT.typeFor = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', ico: 'image/x-icon' };

  // A made-up landscape "photo" with fine texture, as a JPEG, so the image tools open working.
  // JPEG, like a real photo: the noise makes a PNG of it 2.4 MB and slow to encode (seconds,
  // in the tool frame), which left the tools blank while it was made.
  SIT.samplePhoto = (w, h) => new Promise((resolve) => {
    const c = SIT.h('canvas', { width: String(w), height: String(h) });
    const g = c.getContext('2d');
    const sky = g.createLinearGradient(0, 0, 0, h * 0.65);
    sky.addColorStop(0, '#2b5fa8'); sky.addColorStop(1, '#f2b37a');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffe3a1'; g.beginPath(); g.arc(w * 0.72, h * 0.42, h * 0.09, 0, 7); g.fill();
    const ridge = (base, amp, colour, seed) => {
      g.fillStyle = colour; g.beginPath(); g.moveTo(0, h);
      for (let i = 0; i <= 60; i++) { const x = (i / 60) * w; g.lineTo(x, base + Math.sin(x / w * 9 + seed) * amp + Math.sin(x / w * 23 + seed * 2) * amp * 0.35); }
      g.lineTo(w, h); g.fill();
    };
    ridge(h * 0.55, h * 0.06, '#6d5a8c', 1); ridge(h * 0.66, h * 0.05, '#3f4f6e', 2); ridge(h * 0.8, h * 0.04, '#24323f', 3);
    const img = g.getImageData(0, 0, w, h); const d = img.data; let s = 7;
    for (let i = 0; i < d.length; i += 4) { s = (s * 16807) % 2147483647; const n = (s % 21) - 10; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    g.putImageData(img, 0, 0);
    g.fillStyle = 'rgba(255,255,255,.85)'; g.font = `600 ${Math.round(h / 22)}px sans-serif`; g.fillText('Sample photo · made up', w * 0.04, h * 0.94);
    SIT.canvasBytes(c, 'image/jpeg', 0.92).then(resolve);
  });

  // Rotate/crop/resize and encode a decoded picture. Lossy WebP uses the browser's encoder.
  SIT.encodeImage = async (api, img, ops) => {
    const json = JSON.stringify(ops);
    if (ops.format === 'webp' && !ops.lossless && SIT.canWebp) {
      const size = JSON.parse(api.output_size(img.w, img.h, json));
      const px = api.pixels(img.rgba, img.w, img.h, json);
      const out = await SIT.browserEncode(px, size.w, size.h, 'image/webp', Math.min(1, (ops.quality || 80) / 100));
      if (out) return out;
    }
    return api.process(img.rgba, img.w, img.h, json);
  };

  // Open a PDF with pdf.js (loaded by /sandbox/pdfjs-boot.mjs on pages that list it), in this
  // frame's main thread, with eval and network-loaded parts turned off.
  SIT.openPdf = async (bytes) => {
    await new Promise((r) => (self.pdfjsLib ? r() : addEventListener('sit-pdfjs', r, { once: true })));
    const task = self.pdfjsLib.getDocument({
      data: bytes.slice(), isEvalSupported: false, useWasm: false, wasmUrl: self.__SIT_PDFJS_BASE,
      useWorkerFetch: false, useSystemFonts: true, enableXfa: false,
    });
    try { return { task, pdf: await task.promise }; } catch (e) {
      throw new Error(String(e && e.name) === 'PasswordException' ? 'This PDF is password-protected. Open it with its password and save a copy without protection first.' : 'This file could not be read as a PDF.');
    }
  };
  // A file's details with a picture of its first page beside them, so people can see they opened
  // the right document. `bytes` null: no picture yet (a locked file); `card.show(bytes)` adds it later.
  SIT.fileCard = (details, bytes) => {
    const pic = SIT.h('span', { class: 'cardpic', 'aria-hidden': 'true' });
    const card = SIT.h('div', { class: 'filecard' }, pic, details);
    card.show = (b) => {
      SIT.openPdf(b).then(async ({ pdf, task }) => {
        try { pic.replaceChildren((await SIT.renderPage(pdf, 1, 160)).canvas); } finally { task.destroy(); }
      }).catch(() => {});
    };
    if (bytes) card.show(bytes);
    return card;
  };

  // ---- Signatures (Sign PDF, Edit PDF) ----
  // A canvas cropped to its ink (non-transparent pixels) with a small margin; null if empty.
  SIT.trimInk = (c) => {
    const g = c.getContext('2d', { willReadFrequently: true });
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return null;
    const m = 6; x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(c.width - 1, x1 + m); y1 = Math.min(c.height - 1, y1 + m);
    const out = SIT.h('canvas', { width: String(x1 - x0 + 1), height: String(y1 - y0 + 1) });
    out.getContext('2d').drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
    return out;
  };
  // A canvas as a transparent PNG picture: {png, url, w, h}.
  SIT.pngPic = async (c) => {
    const png = await SIT.canvasBytes(c, 'image/png');
    return { png, url: URL.createObjectURL(new Blob([png], { type: 'image/png' })), w: c.width, h: c.height };
  };

  // A picture from a file, ready to place on a PDF page (Edit PDF, PDF workspace): PNG when it has
  // transparency, so logos and stamps keep a clear background, otherwise JPEG (photos, much
  // smaller); at most 2400 pixels on its long side. Returns {name, bytes, url, w, h}.
  // Text style for added text: the three font families every PDF reader has (no embedding), and
  // bold, italic and underline. The browser shows them with metric-compatible fonts (Arial,
  // Times New Roman, Courier New), so what is typed lines up with the saved PDF.
  SIT.FONTS = { helvetica: 'Helvetica, Arial, sans-serif', times: '"Times New Roman", Times, serif', courier: '"Courier New", Courier, monospace' };
  SIT.textStyle = (onChange) => {
    const font = SIT.h('select', { id: 'textfont', 'aria-label': 'Font' },
      [['helvetica', 'Sans (Helvetica)'], ['times', 'Serif (Times)'], ['courier', 'Mono (Courier)']].map(([v, l]) => SIT.h('option', { value: v }, l)));
    const st = { bold: false, italic: false, underline: false };
    const sync = () => btns.forEach((b) => { const on = st[b.dataset.k]; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('primary', on); });
    const tog = (k, label, title, css) => {
      const b = SIT.h('button', { type: 'button', class: 'styletog', 'aria-label': title, title, 'aria-pressed': 'false', style: css }, label);
      b.dataset.k = k;
      b.addEventListener('click', () => { st[k] = !st[k]; sync(); onChange(k, st[k]); });
      return b;
    };
    const btns = [tog('bold', 'B', 'Bold', 'font-weight:800'), tog('italic', 'I', 'Italic', 'font-style:italic;font-family:Georgia,serif'), tog('underline', 'U', 'Underline', 'text-decoration:underline')];
    font.addEventListener('change', () => onChange('font', font.value));
    const fontOf = (m, px) => `${m.italic ? 'italic ' : ''}${m.bold ? 'bold ' : ''}${px}px ${SIT.FONTS[m.font] || SIT.FONTS.helvetica}`;
    let g = null;
    return {
      el: [font, SIT.h('span', { class: 'styletogs', role: 'group', 'aria-label': 'Text style' }, btns)],
      get: () => ({ font: font.value, ...st }),
      set: (m) => { font.value = SIT.FONTS[m.font] ? m.font : 'helvetica'; st.bold = !!m.bold; st.italic = !!m.italic; st.underline = !!m.underline; sync(); },
      // The textarea's style, at px pixels.
      css: (m, px) => `font:${m.italic ? 'italic ' : ''}${m.bold ? 'bold ' : ''}${px}px/1.2 ${SIT.FONTS[m.font] || SIT.FONTS.helvetica};text-decoration:${m.underline ? 'underline' : 'none'}`,
      font: fontOf,
      // Each line's width in points, for the underline (Times only: the engine knows the others').
      widths: (m) => {
        if (!m.underline || m.font !== 'times') return [];
        g ||= document.createElement('canvas').getContext('2d');
        g.font = fontOf(m, m.size || 12);
        return (m.text || '').split('\n').map((l) => g.measureText(l).width);
      },
    };
  };

  SIT.pictureFromFile = async (file) => {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const d = await SIT.decodeImage(bytes, file.type);
    const k = Math.min(1, 2400 / Math.max(d.w, d.h));
    const c = SIT.h('canvas', { width: String(Math.max(1, Math.round(d.w * k))), height: String(Math.max(1, Math.round(d.h * k))) });
    const g = c.getContext('2d');
    g.drawImage(d.bitmap, 0, 0, c.width, c.height);
    let clear = false;
    const px = g.getImageData(0, 0, c.width, c.height).data;
    for (let i = 3; i < px.length; i += 4 * 7) if (px[i] < 250) { clear = true; break; }
    const type = clear ? 'image/png' : 'image/jpeg';
    const out = await SIT.canvasBytes(c, type, 0.9);
    if (!out) throw new Error('This browser could not prepare the picture.');
    return { name: file.name, bytes: out, type, url: URL.createObjectURL(new Blob([out], { type })), w: c.width, h: c.height };
  };

  // A signature as a picture: typed in a script font, drawn with a finger or mouse, or a photo of
  // one signed on paper with the paper removed (api.paper_cutout, in the PDF engine). `onChange`
  // gets the new picture ({png, url, w, h}, cropped to the ink, transparent) or null. Returns
  // {el, sig (getter), typeNow}.
  SIT.signatureMaker = (api, { onChange = () => {}, name = '' } = {}) => {
    const { h, msg } = SIT;
    let sig = null;
    const note = h('div');
    const preview = h('div', { class: 'sigpreview' });
    const W = 600, H = 200;
    const pad = h('canvas', { width: String(W), height: String(H), class: 'sigpad', 'aria-label': 'Draw your signature here' });
    const pg = pad.getContext('2d');
    const inkSel = () => h('select', { 'aria-label': 'Ink colour' }, [['#111111', 'Black ink'], ['#1a3d9e', 'Blue ink']].map(([v, l]) => h('option', { value: v }, l)));
    const ink = inkSel(), ink2 = inkSel();
    ink.id = 'ink';
    let colour = '#111111';
    [ink, ink2].forEach((s) => s.addEventListener('change', () => { colour = s.value; ink.value = ink2.value = colour; if (mode === 'type') typeNow(); }));

    const use = async (c) => {
      const t = SIT.trimInk(c);
      if (sig) URL.revokeObjectURL(sig.url);
      sig = t ? await SIT.pngPic(t) : null;
      preview.replaceChildren(sig ? h('img', { src: sig.url, alt: 'Your signature', style: 'max-height:70px;max-width:100%' }) : h('span', { class: 'sample' }, mode === 'type' ? 'Type your name above.' : 'Nothing drawn yet.'));
      onChange(sig);
    };

    // Draw
    let drawn = false, last = null;
    const pos = (e) => { const r = pad.getBoundingClientRect(); return [(e.clientX - r.left) * (W / r.width), (e.clientY - r.top) * (H / r.height)]; };
    pad.addEventListener('pointerdown', (e) => { e.preventDefault(); pad.setPointerCapture(e.pointerId); last = pos(e); });
    pad.addEventListener('pointermove', (e) => {
      if (!last) return;
      const p = pos(e);
      pg.strokeStyle = colour; pg.lineWidth = 3.2; pg.lineCap = 'round'; pg.lineJoin = 'round';
      pg.beginPath(); pg.moveTo(last[0], last[1]); pg.quadraticCurveTo(last[0], last[1], (last[0] + p[0]) / 2, (last[1] + p[1]) / 2); pg.lineTo(p[0], p[1]); pg.stroke();
      last = p; drawn = true;
    });
    const up = () => { if (last) { last = null; if (drawn) use(pad); } };
    pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);

    // Type
    const typed = h('input', { type: 'text', id: 'typed', value: name, placeholder: 'Your name', 'aria-label': 'Your name', spellcheck: 'false', style: 'font-size:16px;min-width:220px' });
    const FONTS = [['"Segoe Script","Brush Script MT","Snell Roundhand","URW Chancery L",cursive', 'Script'], ['"Bradley Hand","Segoe Print","Comic Sans MS",cursive', 'Handwriting'], ['Georgia,"Times New Roman",serif', 'Formal']];
    const font = h('select', { id: 'font', 'aria-label': 'Style' }, FONTS.map(([v, l]) => h('option', { value: v }, l)));
    const typeNow = () => {
      const c = h('canvas', { width: String(W), height: String(H) });
      const g = c.getContext('2d');
      const t = typed.value.trim();
      if (t) {
        let size = 72;
        g.fillStyle = colour; g.textBaseline = 'middle'; g.font = `italic ${size}px ${font.value}`;
        while (g.measureText(t).width > W - 30 && size > 20) { size -= 4; g.font = `italic ${size}px ${font.value}`; }
        g.fillText(t, 15, H / 2);
      }
      return use(c); // resolves once the signature picture is ready
    };
    [typed, font].forEach((el) => el.addEventListener('input', () => mode === 'type' && typeNow()));

    // Upload: a photo of a signature on paper; the paper (shadows and uneven light included) removed.
    const whiteOut = h('input', { type: 'checkbox', id: 'whiteout', checked: true });
    const strength = h('input', { type: 'range', id: 'strength', min: '0', max: '100', value: '50', 'aria-label': 'How faint a mark still counts as ink' });
    const inkFix = h('select', { id: 'inkfix', 'aria-label': 'Ink colour' }, [['', 'Keep pen colour'], ['#111111', 'Make it black'], ['#1a3d9e', 'Make it blue']].map(([v, l]) => h('option', { value: v }, l)));
    let uploaded = null, upImg = null;
    const fromUpload = async () => {
      if (!uploaded) return;
      try {
        if (!upImg || upImg.src !== uploaded) {
          const d = await SIT.decodeImage(uploaded.bytes, '');
          // Work on at most 1600 px wide: plenty for a signature, and fast.
          const k = Math.min(1, 1600 / d.w);
          const c0 = h('canvas', { width: String(Math.round(d.w * k)), height: String(Math.round(d.h * k)) });
          c0.getContext('2d').drawImage(d.bitmap, 0, 0, c0.width, c0.height);
          upImg = { src: uploaded, w: c0.width, h: c0.height, rgba: new Uint8Array(c0.getContext('2d').getImageData(0, 0, c0.width, c0.height).data.buffer) };
        }
        const px = whiteOut.checked ? api.paper_cutout(upImg.rgba, upImg.w, upImg.h, +strength.value, inkFix.value) : upImg.rgba;
        const c = h('canvas', { width: String(upImg.w), height: String(upImg.h) });
        c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(px.buffer, px.byteOffset, px.length), upImg.w, upImg.h), 0, 0);
        note.replaceChildren();
        use(c);
      } catch (e) { note.replaceChildren(msg('bad', SIT.err(e))); }
    };
    let upTimer;
    [whiteOut, inkFix].forEach((el) => el.addEventListener('change', fromUpload));
    strength.addEventListener('input', () => { clearTimeout(upTimer); upTimer = setTimeout(fromUpload, 120); });

    let mode = 'type';
    const panes = {
      type: h('div', { class: 'bar' }, typed, font, ink),
      draw: h('div', {}, h('div', { class: 'sigwrap' }, pad), h('div', { class: 'bar', style: 'margin-top:6px' }, ink2,
        h('button', { type: 'button', onclick: () => { pg.clearRect(0, 0, W, H); drawn = false; use(pad); } }, 'Clear'))),
      upload: h('div', {},
        h('div', { class: 'bar' }, SIT.fileButton('Choose a photo of your signature', 'image/*', (f) => { uploaded = f; fromUpload(); }, true), h('label', { class: 'opt' }, whiteOut, 'Remove the paper background')),
        h('div', { class: 'bar' }, h('label', { class: 'opt', for: 'strength' }, 'Keep faint strokes'), strength, inkFix),
        h('p', { class: 'sample' }, 'Sign on white paper with a dark pen, take the photo in good light, and crop close if you can. Shadows and grey paper are removed; the ink keeps its smooth edges.')),
    };
    const tabs = [['type', 'Type'], ['draw', 'Draw'], ['upload', 'Upload']].map(([k, l]) => h('button', { type: 'button', 'data-m': k, onclick: () => {
      mode = k; sync();
      if (k === 'type') typeNow(); else if (k === 'draw') use(pad); else if (uploaded) fromUpload(); else { sig = null; preview.replaceChildren(h('span', { class: 'sample' }, 'Choose a photo above.')); onChange(null); }
    } }, l));
    const sync = () => { tabs.forEach((t) => { t.classList.toggle('primary', t.dataset.m === mode); t.setAttribute('aria-pressed', String(t.dataset.m === mode)); }); for (const [k, p] of Object.entries(panes)) p.hidden = k !== mode; };
    sync();
    return {
      el: h('div', { class: 'sigmaker' }, h('div', { class: 'bar' }, tabs), ...Object.values(panes), preview, note),
      get sig() { return sig; },
      typeNow,
    };
  };

  // Draw one page onto a new canvas `width` pixels wide (white background). Returns {canvas, viewport}.
  SIT.renderPage = async (pdf, num, width, rotation) => {
    const page = await pdf.getPage(num);
    const base = page.getViewport({ scale: 1, rotation: rotation || page.rotate });
    const viewport = page.getViewport({ scale: width / base.width, rotation: rotation || page.rotate });
    const canvas = SIT.h('canvas', { width: String(Math.floor(viewport.width)), height: String(Math.floor(viewport.height)) });
    const g = canvas.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: g, viewport }).promise;
    page.cleanup();
    return { canvas, viewport, page };
  };

  // Load an extra engine on demand (only when the person asks for it), from this site. Returns
  // its exports. The engine's files set self.__SIT_WASM_<global> and the <global> namespace.
  const addScript = (src) => new Promise((ok, bad) => {
    const s = document.createElement('script');
    s.src = src; s.onload = ok; s.onerror = () => bad(new Error('Could not load ' + src));
    document.head.append(s);
  });
  SIT.addScript = addScript;
  const engines = {};
  SIT.loadEngine = (crate, global) => (engines[crate] ||= (async () => {
    const add = addScript;
    const v = document.getElementById('app').dataset.v || '';
    await add(`/sandbox/pkg/${crate}/bytes.js?v=${v}`);
    await add(`/sandbox/pkg/${crate}/engine.js?v=${v}`);
    const bytes = SIT.fromBase64(self['__SIT_WASM_' + global]);
    delete self['__SIT_WASM_' + global];
    if (typeof self[global] !== 'function') throw new Error('The engine did not load correctly. Reload the page and try again.');
    try { await self[global]({ module_or_path: bytes }); } catch (e) {
      const simd = /CompileError|SIMD|simd|invalid|unknown opcode/i.test(String(e));
      throw new Error(simd ? 'This browser is too old for the AI engine, which needs WebAssembly SIMD (Chrome or Edge 91+, Firefox 89+, Safari 16.4+).' : 'The AI engine could not start: ' + ((e && e.message) || e));
    }
    return self[global];
  })().catch((e) => { delete engines[crate]; throw e; }));

  // The same engine run in a background worker, so seconds of work (the AI model) do not freeze
  // the tool: a frame whose main thread is busy cannot be drawn and shows as a grey block.
  // The worker is made from a blob: URL, the only kind this frame's opaque origin can start,
  // and inherits this page's CSP, connect-src 'none' included: it cannot reach the network
  // either (tests/sandbox.test.mjs checks, in Chromium, Firefox and WebKit).
  // It loads nothing itself: Safari refuses scripts loaded from inside such a worker. The
  // engine's bytes.js, loaded here as usual, carries the wasm (base64) and the engine's glue code
  // as text (scripts/build-wasm.sh); the worker is built from that glue plus WORKER_SRC, and
  // gets the wasm by message. Every export becomes async: calls.detect(...) resolves with what
  // the engine returned. If the browser will not run the worker, the engine loads on this thread
  // as before, behind the same async face.
  const WORKER_SRC = `
'use strict';
let engine = null;
const fromB64 = (s) => { if (typeof Uint8Array.fromBase64 === 'function') return Uint8Array.fromBase64(s); const b = atob(s); const o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return o; };
onmessage = async (e) => {
  const { id, init, method, args } = e.data;
  try {
    if (init) {
      await self[init.global]({ module_or_path: fromB64(init.b64) });
      engine = self[init.global];
      postMessage({ id, ok: true });
      return;
    }
    const value = engine[method](...args);
    postMessage({ id, ok: true, value }, value && value.buffer instanceof ArrayBuffer ? [value.buffer] : []);
  } catch (err) {
    postMessage({ id, ok: false, error: String((err && err.message) || err) });
  }
};`;
  // Start a worker from an engine's glue code and base64 wasm; resolves with async calls.
  // `forget` runs if the worker dies, so the next call starts a new one.
  const startWorker = async (glue, b64, global, exportsList, forget, stopped) => {
    if (typeof glue !== 'string' || typeof b64 !== 'string') throw new Error('This engine has no worker build.');
    const w = new Worker(URL.createObjectURL(new Blob([glue, '\n', `self.${global} = ${global};\n`, WORKER_SRC], { type: 'text/javascript' })));
    try {
      let next = 0;
      const waiting = new Map();
      w.onmessage = (e) => {
        const p = waiting.get(e.data.id);
        if (!p) return;
        waiting.delete(e.data.id);
        if (e.data.ok) p.ok(e.data.value); else p.bad(new Error(e.data.error));
      };
      const failAll = (msg) => { for (const p of waiting.values()) p.bad(new Error(msg)); waiting.clear(); };
      // A worker that died answers nothing more: forget it, so the next try starts a new one.
      w.onerror = (e) => {
        e.preventDefault?.();
        w.terminate();
        forget();
        failAll(stopped);
      };
      const send = (msg) => new Promise((ok, bad) => { const id = ++next; waiting.set(id, { ok, bad }); w.postMessage({ ...msg, id }); });
      await send({ init: { b64, global } });
      return { inWorker: true, calls: Object.fromEntries(exportsList.map((m) => [m, (...args) => send({ method: m, args })])) };
    } catch (e) {
      w.terminate();
      throw e;
    }
  };
  const asAsync = (eng, exportsList) => Object.fromEntries(exportsList.map((m) => [m, async (...a) => eng[m](...a)]));
  const workerEngines = {};
  SIT.workerEngine = (crate, global, exportsList) => (workerEngines[crate] ||= (async () => {
    try {
      const v = document.getElementById('app').dataset.v || '';
      if (!self['__SIT_GLUE_' + global]) await addScript(`/sandbox/pkg/${crate}/bytes.js?v=${v}`);
      const eng = await startWorker(self['__SIT_GLUE_' + global], self['__SIT_WASM_' + global], global, exportsList,
        () => { delete workerEngines[crate]; }, 'The AI engine stopped. Press the button to try again.');
      // The worker has its own copy; free this one (megabytes of text).
      delete self['__SIT_WASM_' + global]; delete self['__SIT_GLUE_' + global];
      return eng;
    } catch (e) {
      // A browser that will not start the worker at all: same engine, on this thread.
      if (/SIMD|too old/i.test(String(e && e.message))) throw e;
      return { inWorker: false, calls: asAsync(await SIT.loadEngine(crate, global), exportsList) };
    }
  })().catch((e) => { delete workerEngines[crate]; throw e; }));

  // The page's own engine, run again in a background worker, for tools whose work takes seconds
  // (Compress PDF), so the frame stays usable meanwhile. Needs worker-glue in the crate's
  // Cargo.toml. Calls are async and answered in the order sent. If the worker cannot start, or
  // dies, the calls run on this thread instead. #app's data-engine says which (tests).
  let mainWorker = null;
  SIT.mainWorker = (exportsList) => (mainWorker ||= (async () => {
    try {
      await SIT.ready;
      const eng = await startWorker(self.__SIT_GLUE, self.__SIT_WASM, 'wasm_bindgen', exportsList,
        () => {
          document.getElementById('app').dataset.engine = 'page';
          mainWorker = SIT.ready.then((api) => ({ inWorker: false, calls: asAsync(api, exportsList) }));
        },
        'The engine stopped. Try again.');
      document.getElementById('app').dataset.engine = 'worker';
      return eng;
    } catch {
      document.getElementById('app').dataset.engine = 'page';
      return { inWorker: false, calls: asAsync(await SIT.ready, exportsList) };
    }
  })());

  // Let the page repaint before a long step. A zero timeout alone does not: it usually runs
  // before the next frame is drawn, so a "Working…" note set just before never shows. Wait for
  // a frame to be produced, then for the task after it. The timeout covers frames that are not
  // being drawn (a hidden tab), where animation frames never come.
  SIT.tick = () => new Promise((resolve) => {
    let done = false;
    const go = () => { if (!done) { done = true; setTimeout(resolve, 0); } };
    requestAnimationFrame(() => requestAnimationFrame(go));
    setTimeout(go, 100);
  });
  // Before work that blocks for seconds: also let the page around us resize the frame to fit a
  // new note (that takes a round trip) and draw it, so the frame is not left unpainted.
  SIT.settle = async () => { await SIT.tick(); await new Promise((r) => setTimeout(r, 60)); await SIT.tick(); };

  // Starting setup for focused pages (for example "WebP to PNG"), from the page that runs us.
  SIT.preset = (() => { try { return JSON.parse(document.getElementById('app').dataset.preset || '{}'); } catch { return {}; } })();

  SIT.parse = (s) => JSON.parse(s);
  // Languages the text reader (ocr.js) has data for.
  SIT.OCR_LANGS = [['eng', 'English'], ['fra', 'French'], ['spa', 'Spanish'], ['deu', 'German'], ['hin', 'Hindi']];

  // Light/dark choice from the page that embeds us; accept it only from our parent.
  addEventListener('message', (e) => {
    const t = e.source === parent && e.data ? e.data.sitTheme : null;
    if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
  });

  // Inside the page the frame is always sized to fit, so it never scrolls itself. Where scrollbars
  // take room (WebKit, Windows), one appearing for a moment would narrow the content, change its
  // height and set off a resize loop.
  if (parent !== self) document.documentElement.classList.add('embedded');

  // Report our height to the parent page so the frame grows with the content. Nothing is sent
  // while "Loading…" shows (the page has already sized the frame for the tool), and for a moment
  // after the tool appears the frame only grows: samples load in steps, and shrinking then
  // growing again would make the page below jump twice.
  let last = 0, mountedAt = 0, later = 0;
  const SETTLE_MS = 1500;
  const report = () => {
    if (!mountedAt) return;
    const h = Math.ceil(document.getElementById('app').getBoundingClientRect().height);
    const wait = mountedAt + SETTLE_MS - performance.now();
    if (wait > 0 && h < innerHeight) { clearTimeout(later); later = setTimeout(report, wait + 10); return; }
    if (h !== last) { last = h; parent.postMessage({ sitHeight: h }, '*'); }
  };
  // The page resizes the frame in answer; when that lands while observations are being delivered,
  // WebKit raises a harmless "ResizeObserver loop" notice as a script error (the size is simply
  // delivered next frame): not a real error.
  addEventListener('error', (e) => { if (/ResizeObserver loop/.test(e.message || '')) { e.preventDefault(); e.stopImmediatePropagation(); } });
  new ResizeObserver(report).observe(document.getElementById('app'));

  SIT.mount = (build) => {
    SIT.ready.then((api) => {
      const app = document.getElementById('app');
      app.replaceChildren();
      build(app, api);
      wireDrops();
      sampleFields(app);
      // Typing over sample text makes it the person's own; the sample note goes.
      app.addEventListener('input', (e) => {
        if (e.isTrusted && e.target.matches('textarea, input:not([type]), input[type=text], input[type=search], input[type=url], input[type=email], input[type=tel]')) SIT.ownData();
      });
      mountedAt = performance.now();
      report();
    }).catch((e) => {
      mountedAt = performance.now();
      document.getElementById('app').replaceChildren(SIT.msg('bad', 'This tool needs WebAssembly, which your browser blocked: ' + e));
    });
  };
})();
