process.on("unhandledRejection", () => {}); // pdf.js leaves internal promises rejected on damaged files
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const WORK = process.env.WORK || `${tmpdir()}/sit-pdf-damage`;
// Damages each source PDF (cut-offs at 1-99% and random byte overwrites), then compares what
// pdf.js (the reference) can read with what our engine reports.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const pdfjs = await import(pathToFileURL(ROOT + 'site/node_modules/pdfjs-dist/legacy/build/pdf.mjs').href);
const { api } = await import('./engine.mjs');
const SRC = WORK + '/src';
const PW = 'pw123';
const protectedSrc = (n) => n.includes('protected');

// pdf.js: page count and drawing operations per page; null for a page it cannot read.
const reference = async (bytes, password, verbosity = 0) => {
  let doc, task;
  try { task = pdfjs.getDocument({ data: bytes.slice(), password, isEvalSupported: false, disableFontFace: false, fontExtraProperties: true, useSystemFonts: false, verbosity, stopAtErrors: false }); doc = await task.promise; }
  catch { return null; }
  const pages = [];
  for (let i = 1; i <= doc.numPages; i++) {
    try {
      const p = await doc.getPage(i);
      const ops = await p.getOperatorList();
      const text = await p.getTextContent();
      // Fonts the page draws with, and how many had no font file (pdf.js substituted one).
      let noFile = 0;
      const seen = new Set();
      const fonts = {}; // font name -> fingerprint of the font program pdf.js ended up with
      ops.fnArray.forEach((fn, k) => {
        if (fn !== pdfjs.OPS.setFont) return;
        const id = ops.argsArray[k][0];
        if (seen.has(id)) return;
        seen.add(id);
        try {
          const f = p.commonObjs.get(id);
          if (!f || f.missingFile) noFile++;
          if (f) { let h = 0; const d = f.data || []; for (let j = 0; j < d.length; j += 7) h = (h * 31 + d[j]) | 0; fonts[f.name] = `${d.length}:${h}:${!!f.missingFile}`; }
        } catch { noFile++; }
      });
      pages.push({ ops: ops.fnArray.length, words: text.items.map((t) => t.str).join(' ').split(/\s+/).filter(Boolean), noFile, fonts });
    } catch { pages.push(null); }
  }
  await task.destroy();
  return pages;
};

// Ours, as the tools use it: Protect checks the file itself; Unlock unlocks, then checks.
const ours = (bytes, isProtected) => {
  let kind;
  try { kind = api.protection_of(bytes); } catch { return { flagged: true, why: 'engine error' }; }
  if (kind === 'invalid') return { flagged: true, strong: true, why: 'invalid' };
  let plain = bytes;
  if (kind === 'password' || kind === 'restrictions') {
    try { plain = api.unlock(bytes, kind === 'password' ? PW : ''); } catch (e) { return { flagged: true, strong: true, why: 'unlock refused' }; }
  } else if (isProtected) {
    // A protected file that now reads as plain: what Protect would see.
  }
  let r;
  // As the tools do: Unlock checks the decrypted original (before it is repacked), Protect its input.
  try { r = JSON.parse(kind === 'none' ? api.check_pages(plain) : api.check_pages_with_password(bytes, kind === 'password' ? PW : '')); } catch { return { flagged: true, why: 'check error' }; }
  if (r.unreadable.length) return { flagged: true, strong: true, why: 'unreadable ' + r.unreadable.join(','), checked: plain };
  if (r.incomplete.length) return { flagged: true, strong: false, why: 'incomplete ' + r.incomplete.join(','), checked: plain };
  return { flagged: false, why: 'ok', pages: r.pages, checked: plain };
};

// A page against the original, by pdf.js's drawing operations: kept if within 10% and its text
// is unchanged; lost if under half, over a quarter more (overwritten data that still decodes draws
// garbage), or under half its words.
// Text too: the share of the original's words still there (an overwrite can change the words
// and leave the number of operations alone).
const compare = (orig, now) => {
  if (now == null) return { ops: 0, words: 0 };
  const have = new Map();
  for (const w of now.words) have.set(w, (have.get(w) || 0) + 1);
  let common = 0;
  for (const w of orig.words) if (have.get(w) > 0) { common++; have.set(w, have.get(w) - 1); }
  return { ops: orig.ops ? now.ops / orig.ops : 1, words: orig.words.length ? common / orig.words.length : now.words.length ? 0 : 1, extra: now.words.length - common };
};
const kept = (c) => c.ops >= 0.9 && c.ops <= 1.1 && c.words === 1 && c.extra === 0;
const lost = (c) => c.ops < 0.5 || c.ops > 1.25 || c.words < 0.5;

// Seeded randomness, so runs are repeatable.
// SEED=... for a different set of overwrites (a fresh check that the rules were not fitted to one).
let seed = +(process.env.SEED || 12345);
const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

const rows = [];
for (const name of readdirSync(SRC).filter((n) => n.endsWith('.pdf')).sort()) {
  const orig = new Uint8Array(readFileSync(SRC + '/' + name));
  const isProt = protectedSrc(name);
  const base = await reference(orig, isProt ? PW : undefined);
  const baseOurs = ours(orig, isProt);
  rows.push({ name, damage: 'none', truth: 'clean', ours: baseOurs.flagged, why: baseOurs.why });
  const variants = [];
  for (let p = 1; p < 100; p++) variants.push(['cut ' + p + '%', orig.slice(0, Math.floor(orig.length * p / 100))]);
  for (let k = 0; k < 30; k++) {
    const b = orig.slice(); const len = 16 + Math.floor(rand() * 240); const at = Math.floor(rand() * (b.length - len));
    for (let i = 0; i < len; i++) b[at + i] = Math.floor(rand() * 256);
    variants.push([`overwrite ${len}B @${at}`, b]);
  }
  for (const [damage, bytes] of variants) {
    const want = { 'gs-report.pdf|overwrite 253B @5022': 'ghostscript-overwritten.pdf', 'quartz-text.pdf|cut 45%': 'macos-cut-off.pdf', 'gs-report.pdf|cut 99%': 'ghostscript-no-index.pdf' }[name + '|' + damage];
    if (want && process.env.DUMP) writeFileSync(process.env.DUMP + '/' + want, bytes);
    const ref = await reference(bytes, isProt ? PW : undefined);
    // Truth: damaged if pdf.js cannot open it, loses pages, cannot read a page, or a page is lost
    // (see lost); clean if every page is kept.
    let truth;
    if (!ref) truth = 'damaged';
    else {
      const ratios = base.map((b, i) => compare(b, ref[i]));
      if (ref.length < base.length || ratios.some(lost)) truth = 'damaged';
      else if (ratios.every(kept)) truth = 'clean';
      else truth = 'unclear';
    }
    const o = ours(bytes, isProt);
    // What the person downloads: Unlock's output, or what Protect saves (opened again with its
    // password). If our engine refuses the file, nothing incomplete is handed over.
    let saved = null;
    try {
      if (isProt) saved = api.unlock(bytes, PW);
      else { const rnd = new Uint8Array(48).fill(7); saved = api.unlock(api.protect(bytes, JSON.stringify({ password: 'x' }), rnd), 'x'); }
    } catch { saved = null; }
    let outTruth = 'refused', ratios = null, fontTrouble = false;
    if (saved) {
      // pdf.js says when it cannot use a font (and substitutes one): evidence for the soft note.
      const logged = [];
      const log = console.log, warn = console.warn;
      console.log = console.warn = (...a) => logged.push(a.join(' '));
      const sref = await reference(saved, undefined, 1);
      console.log = log; console.warn = warn;
      // Confirmed when a page of the copy has fonts without their file that the original had.
      // ...or a font that pdf.js now builds differently from the original's.
      fontTrouble = !!sref && sref.some((pg, i) => pg && base[i] && (pg.noFile > base[i].noFile || Object.entries(base[i].fonts).some(([n, fp]) => pg.fonts[n] !== undefined && pg.fonts[n] !== fp)));
      if (!sref) outTruth = 'damaged';
      else {
        ratios = base.map((b, i) => compare(b, sref[i]));
        outTruth = sref.length < base.length || ratios.some(lost) ? 'damaged' : ratios.every(kept) ? 'clean' : 'unclear';
      }
    }
    // For studying the check: the bytes it ran on, and pdf.js's share of each page kept.
    if (process.env.DUMP_ALL && o.checked && damage.startsWith('overwrite')) {
      const id = name.replace('.pdf', '') + '__' + damage.replace(/[^0-9a-z]+/gi, '_');
      writeFileSync(process.env.DUMP_ALL + '/' + id + '.pdf', o.checked);
      writeFileSync(process.env.DUMP_ALL + '/' + id + '.json', JSON.stringify({ outTruth, ratios, why: o.why }));
    }
    rows.push({ name, damage, truth, outTruth, fontTrouble, ours: o.flagged, strong: !!o.strong, why: o.why, refPages: ref ? ref.length : 0, basePages: base.length, ourPages: o.pages });
  }
}
writeFileSync(WORK + '/results.json', JSON.stringify(rows, null, 1));
// Scored on the saved copy: a miss is an incomplete download with no warning; a false alarm is a
// warning (or refusal) on a file whose saved copy is complete.
const by = {};
for (const r of rows.filter((r) => r.damage !== 'none')) {
  const k = r.name; by[k] ||= { total: 0, badOutput: 0, warned: 0, missed: 0, goodOutput: 0, falseAlarm: 0, softNote: 0, softNoteFontConfirmed: 0, refused: 0, unclear: 0 };
  const s = by[k]; s.total++;
  if (r.outTruth === 'refused') s.refused++;
  else if (r.outTruth === 'damaged') { s.badOutput++; r.ours ? s.warned++ : s.missed++; }
  else if (r.outTruth === 'clean') { s.goodOutput++; if (r.ours && r.strong) s.falseAlarm++; else if (r.ours) { s.softNote++; if (r.fontTrouble) s.softNoteFontConfirmed++; } }
  else s.unclear++;
}
console.table(by);
const t = Object.values(by).reduce((a, s) => { for (const k in s) a[k] = (a[k] || 0) + s[k]; return a; }, {});
console.log('TOTAL', t, 'warned on', (100 * t.warned / t.badOutput).toFixed(1) + '% of incomplete downloads;', '"unreadable" warnings on', (100 * t.falseAlarm / t.goodOutput).toFixed(1) + '% of complete ones,', '"may look different" notes on', (100 * t.softNote / t.goodOutput).toFixed(1) + '%');
