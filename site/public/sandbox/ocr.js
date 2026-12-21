// Tesseract OCR for the tools that read text from pictures (Image to text, OCR PDF, the PDF
// workspace). Loaded on demand with SIT.addScript; defines SIT.ocr.
(() => {
  const { h } = SIT;
  const LANGS = [['eng', 'English'], ['fra', 'French'], ['spa', 'Spanish'], ['deu', 'German'], ['hin', 'Hindi']];
  const app = document.getElementById('app');
  let onProgress = () => {};
  const progress = (p) => onProgress(p);
  let onNote = () => {};
  const status = { replaceChildren: (m) => onNote(m) };
  const msg = SIT.msg;
  // ---------- The engine, loaded the first time it is needed ----------
  const add = (src) => new Promise((ok, bad) => {
    const s = document.createElement('script');
    s.src = src; s.onload = ok; s.onerror = () => bad(new Error('Could not load part of the text reader. Reload the page and try again.'));
    document.head.append(s);
  });
  const v = app.dataset.v || '';
  // Reading takes seconds a page. On this thread the tool would freeze meanwhile (and show as a
  // grey block), so Tesseract runs in a background worker. Workers here may load nothing, so the
  // worker is built from the engine's code, carried as text (core-glue.js), and gets the wasm and
  // language data by message. If the browser refuses the worker, the engine runs on this thread.
  const WORKER_SRC = `
'use strict';
let M = null;
onmessage = async (e) => {
  const { id, op } = e.data;
  try {
    if (op === 'init') {
      M = await TesseractCore({ wasmBinary: e.data.wasm, TesseractProgress: (p) => postMessage({ progress: p }), print: () => {}, printErr: () => {} });
      postMessage({ id, ok: true });
    } else if (op === 'lang') {
      M.FS.writeFile('./' + e.data.lang + '.traineddata', e.data.data);
      postMessage({ id, ok: true });
    } else if (op === 'read') {
      const api = new M.TessBaseAPI();
      try {
        if (api.Init(null, e.data.langs, 1) === -1) throw new Error('The language data did not load. Reload the page and try again.');
        M.FS.writeFile('/input', e.data.png);
        if (api.SetImageFile(1, 0) === 1) throw new Error('This picture could not be read.');
        api.Recognize(null);
        postMessage({ id, ok: true, value: { text: api.GetUTF8Text(), conf: api.MeanTextConf(), tsv: e.data.tsv ? api.GetTSVText(0) : '' } });
      } finally { api.End(); api.delete && api.delete(); }
    }
  } catch (err) {
    postMessage({ id, ok: false, error: String((err && err.message) || err) });
  }
};`;
  const tooOld = (e) => new Error(/SIMD|CompileError|invalid/i.test(String(e)) ? 'This browser is too old for the text reader, which needs WebAssembly SIMD (Chrome or Edge 91+, Firefox 89+, Safari 16.4+).' : 'The text reader could not start: ' + ((e && e.message) || e));
  const inWorker = async (T) => {
    if (!self.__SIT_TESS_GLUE) await add(T.glue);
    if (!self.__SIT_TESS_WASM) await add(T.wasm);
    const w = new Worker(URL.createObjectURL(new Blob([self.__SIT_TESS_GLUE, '\n', WORKER_SRC], { type: 'text/javascript' })));
    let next = 0;
    const waiting = new Map();
    const failAll = (m) => { for (const p of waiting.values()) p.bad(new Error(m)); waiting.clear(); };
    w.onmessage = (e) => {
      if (e.data.progress !== undefined) { progress(e.data.progress); return; }
      const p = waiting.get(e.data.id);
      if (!p) return;
      waiting.delete(e.data.id);
      if (e.data.ok) p.ok(e.data.value); else p.bad(new Error(e.data.error));
    };
    // A worker that died answers nothing more: start again from scratch next time.
    w.onerror = (e) => { e.preventDefault?.(); w.terminate(); core = null; loaded.clear(); failAll('The text reader stopped. Try again.'); };
    const send = (m, transfer) => new Promise((ok, bad) => { const id = ++next; waiting.set(id, { ok, bad }); w.postMessage({ ...m, id }, transfer || []); });
    const wasm = SIT.fromBase64(self.__SIT_TESS_WASM);
    try { await send({ op: 'init', wasm }, [wasm.buffer]); } catch (e) { w.terminate(); throw e; }
    // The worker has its own copies; free these (megabytes of text).
    delete self.__SIT_TESS_GLUE; delete self.__SIT_TESS_WASM;
    return {
      lang: (l, data) => send({ op: 'lang', lang: l, data }, [data.buffer]),
      read: (png, langs, tsv) => send({ op: 'read', png, langs: langs.join('+'), tsv: !!tsv }, [png.buffer]),
    };
  };
  const onThisThread = async (T) => {
    await add(T.core);
    if (!self.__SIT_TESS_WASM) await add(T.wasm);
    const wasmBinary = SIT.fromBase64(self.__SIT_TESS_WASM);
    delete self.__SIT_TESS_WASM;
    const M = await self.TesseractCore({ wasmBinary, TesseractProgress: (p) => progress(p), print: () => {}, printErr: () => {} });
    return {
      lang: async (l, data) => M.FS.writeFile(`./${l}.traineddata`, data),
      read: async (png, langs, tsv) => {
        const api = new M.TessBaseAPI();
        try {
          if (api.Init(null, langs.join('+'), 1) === -1) throw new Error('The language data did not load. Reload the page and try again.');
          M.FS.writeFile('/input', png);
          if (api.SetImageFile(1, 0) === 1) throw new Error('This picture could not be read.');
          api.Recognize(null);
          return { text: api.GetUTF8Text(), conf: api.MeanTextConf(), tsv: tsv ? api.GetTSVText(0) : '' };
        } finally { api.End(); api.delete && api.delete(); }
      },
    };
  };
  let core = null; const loaded = new Set();
  const engine = async (langs) => {
    if (!self.__SIT_TESS) await add(`/sandbox/tesseract-boot.js?v=${v}`);
    const T = self.__SIT_TESS;
    if (!core) {
      core = (async () => {
        // Which one runs is noted on the tool (data-engine), for the tests.
        try { const e = await inWorker(T); app.dataset.engine = 'worker'; return e; } catch { /* refused or failed: run it here */ }
        try { const e = await onThisThread(T); app.dataset.engine = 'page'; return e; } catch (e) { throw tooOld(e); }
      })().catch((e) => { core = null; throw e; });
    }
    const eng = await core;
    for (const l of langs) {
      if (loaded.has(l)) continue;
      status.replaceChildren(msg('note', `Loading ${LANGS.find((x) => x[0] === l)[1]} (about ${l === 'eng' ? 3 : l === 'spa' ? 2 : 1} MB, once)…`));
      await add(`${T.data}${l}.js?v=${v}`);
      const gz = SIT.fromBase64(self.__SIT_TESS_LANG[l]);
      delete self.__SIT_TESS_LANG[l];
      const data = new Uint8Array(await new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
      await eng.lang(l, data);
      loaded.add(l);
    }
    return eng;
  };


  // Words with their boxes in pixels of the picture read, from Tesseract's TSV.
  const wordsOf = (tsv) => {
    const out = [];
    for (const line of tsv.split('\n')) {
      const c = line.split('\t');
      if (c.length < 12 || c[0] !== '5') continue;
      const text = c.slice(11).join('\t').trim();
      const conf = +c[10];
      if (!text || conf < 0) continue;
      const [l, t, w, hh] = [+c[6], +c[7], +c[8], +c[9]];
      out.push({ text, conf, l, t, w, h: hh, line: `${c[2]}.${c[3]}.${c[4]}` });
    }
    return out;
  };
  SIT.ocr = {
    LANGS,
    // The engine with these languages loaded. note(msg) shows loading messages.
    engine: (langs, note) => { onNote = note || (() => {}); return engine(langs); },
    // Reads a canvas: {text, conf, words?}. progress(percent) while it reads.
    read: async (eng, canvas, langs, { words = false, progress: p } = {}) => {
      const png = await SIT.canvasBytes(canvas, 'image/png');
      onProgress = p || (() => {});
      try {
        const r = await eng.read(png, langs, words);
        return { text: r.text, conf: r.conf, words: words ? wordsOf(r.tsv || '') : undefined };
      } finally { onProgress = () => {}; }
    },
    engineKind: () => app.dataset.engine,
  };
})();
