// The number base converter, the image colour picker, the SQL formatter, CSV ↔ Excel, the CSV
// compare / merge / remove duplicates tools and Compress PDF's side-by-side view, used as a
// person would.
// Run after `npm run build`. Usage: node tests/tools.test.mjs   (SIT_BROWSER=firefox|webkit too)
import { chromium, firefox, webkit } from 'playwright';
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readFile, writeFile } from 'node:fs/promises';
import { inflateSync } from 'node:zlib';

const ENGINE = process.env.SIT_BROWSER || 'chromium';
const PORT = 4333;
const BASE = `http://localhost:${PORT}`;
let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} [${ENGINE}] ${name}${ok ? '' : `\n   ${detail}`}`);
  if (!ok) failed++;
};

const server = spawn('npx', ['astro', 'preview', '--ignore-lock', '--port', String(PORT)], { stdio: 'ignore' });
try {
  for (let i = 0; i < 50; i++) { try { await fetch(BASE); break; } catch { await sleep(200); } }
  const browser = await { chromium, firefox, webkit }[ENGINE].launch();
  const context = await browser.newContext({ viewport: { width: 1200, height: 900 }, acceptDownloads: true });
  const page = await context.newPage();
  const errors = [];
  // WebKit reports ResizeObserver loops as errors; they are notices, as the other tests treat them.
  page.on('pageerror', (e) => { if (!/ResizeObserver loop/.test(e.message)) errors.push(e.message); });
  const frame = page.frameLocator('iframe[data-tool-frame]');
  // A result row in the section on screen (Numbers and Text both have a Binary row).
  const row = (label) => frame.locator('section:not([hidden]) .fmt', { has: page.locator(`.k:text-is("${label}")`) }).locator('code');

  // ---------- Number base converter ----------
  await page.goto(`${BASE}/number-base-converter/`);
  await frame.locator('#num').waitFor();
  check('255 in every base', (await row('Binary').textContent()) === '11111111' && (await row('Hexadecimal').textContent()) === 'FF' && (await row('Octal').textContent()) === '377');
  await frame.locator('#num').fill('0x1F');
  check('0x1F is detected as hex: 31', (await row('Decimal').textContent()) === '31');
  await frame.locator('#num').fill('-1');
  const table = await frame.locator('details').getAttribute('open');
  const firstRow = await frame.locator('details tbody tr').first().textContent();
  check('-1 opens the two’s complement table: 8-bit FF', table !== null && firstRow.includes('FF') && firstRow.includes('255'), firstRow);
  await frame.locator('details summary').click();
  await frame.locator('#num').fill('-2');
  check('closing the table keeps it closed while typing', (await frame.locator('details').getAttribute('open')) === null);
  await frame.locator('#from').selectOption('2');
  await frame.locator('#num').fill('1012');
  check('a wrong digit is named', ((await frame.locator('.msg.bad').textContent()) || '').includes('“2” is not a binary digit'));
  const big = '340282366920938463463374607431768211457'; // 2^128 + 1: past 64 bits and past JavaScript's exact range
  await frame.locator('#from').selectOption('10');
  await frame.locator('#num').fill(big);
  check('a 39-digit number stays exact', (await row('Hexadecimal').textContent()) === '100000000000000000000000000000001');
  // Review finding: the Base box lost focus after each keystroke, so 16 could not be typed.
  await frame.locator('#num').fill('255');
  await frame.locator('#extra').click();
  await frame.locator('#extra').press('ControlOrMeta+a');
  await frame.locator('#extra').pressSequentially('16');
  check('the Base box keeps focus while typing: base 16 shows FF', (await frame.locator('#extra').inputValue()) === '16' && (await frame.locator('.fmt', { has: page.locator('#extra') }).locator('code').textContent()) === 'FF',
    await frame.locator('#extra').inputValue());
  await frame.getByRole('button', { name: 'Text', exact: true }).click();
  await frame.locator('#text').fill('é');
  check('text to codes: é is C3 A9', (await row('Hex').textContent()) === 'C3 A9');
  await frame.getByRole('button', { name: 'Binary or hex to text' }).click();
  await frame.locator('#codebase').selectOption('16');
  await frame.locator('#codes').fill('0x48 0x69');
  check('codes to text: 0x48 0x69 is Hi', (await frame.locator('.decoded').textContent()) === 'Hi');

  // A focused page starts where it says.
  await page.goto(`${BASE}/binary-to-decimal/`);
  await frame.locator('#num').waitFor();
  check('Binary to decimal opens reading binary: 1011 0110 = 182', (await frame.locator('#from').inputValue()) === '2' && (await row('Decimal').textContent()) === '182');
  await page.goto(`${BASE}/text-to-binary/`);
  await frame.locator('#text').waitFor();
  check('Text to binary opens on the Text tab', await frame.locator('#text').isVisible() && !(await frame.locator('#num').isVisible()));

  // ---------- SQL formatter ----------
  await page.goto(`${BASE}/sql-formatter/`);
  await frame.getByText('Formatted · 1 statement').waitFor();
  const outSql = () => frame.locator('#out').inputValue();
  check('SQL: the sample is formatted, keywords upper case', (await outSql()).startsWith('-- Top customers this year\nSELECT\n  c.id,'), (await outSql()).slice(0, 60));
  await frame.locator('#in').fill("select `user name`, 'it\\'s  ok', [x] from t where a = 1 -- note");
  await frame.locator('#dialect').selectOption('mysql');
  await frame.getByRole('button', { name: 'Format', exact: true }).click();
  const my = await outSql();
  check('SQL: MySQL backticks and backslash strings kept exactly', my.includes('`user name`') && my.includes("'it\\'s  ok'") && my.includes('-- note'), my);
  await frame.locator('#case').selectOption('2');
  check('SQL: keywords lower case when chosen', (await outSql()).startsWith('select'));
  await frame.getByRole('button', { name: 'Minify' }).click();
  check('SQL: minify gives one line, comment kept as /* */', !(await outSql()).includes('\n') && (await outSql()).includes('/* note */'), await outSql());
  await frame.locator('#in').fill('   ');
  await frame.getByRole('button', { name: 'Format', exact: true }).click();
  check('SQL: empty input asks for SQL', ((await frame.locator('.msg.bad').textContent()) || '').includes('Paste a SQL query'));

  // ---------- CSV to Excel, and back with Excel to CSV ----------
  const download = async (click, timeout = 30000) => {
    const [d] = await Promise.all([page.waitForEvent('download', { timeout }), click()]);
    return { name: d.suggestedFilename(), bytes: await readFile(await d.path()) };
  };
  await page.goto(`${BASE}/csv-to-excel/`);
  await frame.getByText('One sheet, “data”').waitFor();
  const csvIn = 'id;name;amount;when;zip;card\n1;"Doe; J";12.5;2026-12-20;02134;4111111111111111\n2;Émile;0.1;2026-01-02;10001;340000000000009\n';
  await frame.locator('#csv').fill(csvIn);
  await frame.getByText('Read with semicolon as the separator, 6 columns').waitFor();
  check('CSV to Excel: the semicolon separator is detected and shown', true);
  check('CSV to Excel: leading zeros and long IDs are reported as kept as text', ((await frame.locator('.msg.note').textContent()) || '').includes('3 values'));
  const xlsx = await download(() => frame.getByRole('button', { name: 'Download Excel file' }).click());
  check('CSV to Excel: an .xlsx file is downloaded', xlsx.name === 'data.xlsx' && xlsx.bytes.subarray(0, 2).toString() === 'PK', xlsx.name);
  const xlsxPath = join(tmpdir(), `sit-${process.pid}.xlsx`);
  await writeFile(xlsxPath, xlsx.bytes);
  await page.goto(`${BASE}/excel-to-csv/`);
  await frame.getByText('sample-workbook.xlsx').waitFor();
  check('Excel to CSV: the sample has two sheets', (await frame.locator('.chips button').count()) === 2);
  // Review finding: after an unreadable file, the last workbook's data stayed and could be copied.
  const badPath = join(tmpdir(), `sit-bad-${process.pid}.xlsx`);
  await writeFile(badPath, Buffer.from('PK\u0003\u0004 this is not really a workbook'));
  await frame.locator('input[type=file]').setInputFiles(badPath);
  await frame.locator('.msg.bad').waitFor();
  check('Excel to CSV: an unreadable file clears the previous one', (await frame.locator('.chips button').count()) === 0 && (await frame.locator('table').count()) === 0
    && await frame.getByRole('button', { name: 'Download CSV' }).isDisabled() && await frame.getByRole('button', { name: 'Copy CSV' }).isDisabled());
  await frame.locator('input[type=file]').setInputFiles(xlsxPath);
  await frame.getByText(`sit-${process.pid}.xlsx`).waitFor();
  await frame.locator('#bom').uncheck();
  const back = await download(() => frame.getByRole('button', { name: 'Download CSV' }).click());
  const expected = 'id,name,amount,when,zip,card\r\n1,Doe; J,12.5,2026-12-20,02134,4111111111111111\r\n2,Émile,0.1,2026-01-02,10001,340000000000009\r\n';
  check('round trip: CSV → Excel → CSV gives the same values', back.bytes.toString('utf8') === expected, JSON.stringify(back.bytes.toString('utf8')));
  await frame.locator('#delim').selectOption(';');
  await frame.locator('#bom').check();
  const semi = await download(() => frame.getByRole('button', { name: 'Download CSV' }).click());
  check('Excel to CSV: semicolons, BOM, and quotes where a value holds a semicolon', semi.bytes.toString('utf8').startsWith('\ufeffid;name') && semi.bytes.toString('utf8').includes('1;"Doe; J";12.5'));

  // ---------- CSV: compare, merge, remove duplicates ----------
  const tile = (label) => frame.locator('section:not([hidden]) .stats div', { hasText: label }).locator('b').textContent();
  await page.goto(`${BASE}/compare-csv/`);
  await frame.getByText('Rows matched by id.').waitFor();
  check('Compare CSV: matched by the id column found for it: 1 added, 1 removed, 2 changed', (await tile('rows added')) === '1' && (await tile('rows removed')) === '1' && (await tile('rows changed')) === '2');
  const diffs = await download(() => frame.getByRole('button', { name: 'Download differences (CSV)' }).click());
  const dtext = diffs.bytes.toString('utf8');
  check('Compare CSV: the differences file lists each change', dtext.startsWith('change,id,name,price,stock') && dtext.includes('changed,2,Standing desk,120 → 135,3') && dtext.includes('added,4,Coffee mug,9,30') && dtext.includes('removed,3,Office chair,60,8'), dtext);
  await frame.locator('#key').selectOption('*rows*');
  await frame.getByText('Whole rows compared').waitFor();
  check('Compare CSV: whole rows: 3 added, 3 removed, nothing “changed”', (await tile('rows added')) === '3' && (await tile('rows removed')) === '3' && (await frame.locator('section:not([hidden]) .stats div', { hasText: 'rows changed' }).count()) === 0);

  // Review finding: a file dropped in Compare went to the hidden Merge mode. Drop one on New.
  const sandbox = page.frames().find((f) => f.url().includes('/sandbox/'));
  const dt = await sandbox.evaluateHandle(() => { const d = new DataTransfer(); d.items.add(new File(['id,name,price,stock\r\n1,Desk lamp,45,12\r\n'], 'dropped.csv', { type: 'text/csv' })); return d; });
  await frame.locator('#new').dispatchEvent('drop', { dataTransfer: dt });
  await frame.getByText('dropped.csv').waitFor();
  check('Compare CSV: a file dropped on the New box goes there', (await frame.locator('#new').inputValue()).includes('Desk lamp,45'));
  await page.goto(`${BASE}/merge-csv/`);
  await frame.getByText('2 files → 4 rows, 5 columns').waitFor();
  await frame.locator('#m-dedupe').check();
  await frame.getByText('1 duplicate row removed').waitFor();
  const merged = await download(() => frame.getByRole('button', { name: 'Download merged CSV' }).click());
  check('Merge CSV: columns matched by name, file names added, the copy across files removed',
    merged.bytes.toString('utf8') === 'source_file,date,customer,amount,coupon\r\njanuary.csv,2026-01-04,Avery Moss,149.50,\r\njanuary.csv,2026-01-09,Sam Okafor,89.99,\r\nfebruary.csv,2026-02-02,Lee Jordan,1200,WINTER\r\n', JSON.stringify(merged.bytes.toString('utf8')));

  await page.goto(`${BASE}/remove-duplicate-rows/`);
  await frame.getByText('1 group of copies').waitFor();
  await frame.locator('#d-case').check();
  await frame.locator('#d-trim').check();
  await frame.getByText('duplicates removed').waitFor();
  await sleep(200);
  check('Remove duplicates: ignoring case and spaces finds the third copy', (await tile('duplicates removed')) === '2');
  await frame.locator('#d-case').uncheck();
  await frame.locator('#d-trim').uncheck();
  await frame.locator('input[data-col="name"]').uncheck();
  await frame.locator('input[data-col="city"]').uncheck();
  await sleep(200);
  const cleaned = await download(() => frame.getByRole('button', { name: 'Download CSV without duplicates' }).click());
  check('Remove duplicates: by email only, first copy kept, order kept',
    cleaned.bytes.toString('utf8') === 'email,name,city\r\nann@example.com,Ann Lee,Toronto\r\nbo@example.com,Bo Chen,Ottawa\r\nAnn@Example.com ,Ann Lee,Toronto\r\ncy@example.com,Cy Diaz,Montreal\r\n', JSON.stringify(cleaned.bytes.toString('utf8')));

  // ---------- Rotate image: Flip after a quarter turn mirrors what is on screen ----------
  await page.goto(`${BASE}/rotate-image/`);
  await frame.getByText('turned 90°').first().waitFor();
  const snap = () => frame.locator('canvas').first().evaluate((c) => {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    return { w: c.width, h: c.height, d: Array.from(d) };
  });
  const before = await snap();
  await frame.getByRole('button', { name: 'Flip left to right (mirror)' }).click();
  await sleep(150);
  const after = await snap();
  let mirrored = before.w === after.w && before.h === after.h, flipDiffs = 0;
  for (let y = 0; mirrored && y < before.h; y += 7) for (let x = 0; x < before.w; x += 7) {
    const a = (y * before.w + x) * 4, b = (y * before.w + (before.w - 1 - x)) * 4;
    for (let k = 0; k < 3; k++) if (Math.abs(before.d[a + k] - after.d[b + k]) > 2) flipDiffs++;
  }
  check('Rotate image: after a 90° turn, Flip left to right mirrors the picture as shown', mirrored && flipDiffs === 0, `${before.w}x${before.h} → ${after.w}x${after.h}, ${flipDiffs} differing samples`);

  // ---------- Tip calculator: no phantom cent, no "rounding up" unless asked ----------
  await page.goto(`${BASE}/tip-calculator/`);
  await frame.locator('input').first().waitFor();
  await frame.locator('#bill').fill('2.20');
  await frame.locator('#pct').fill('0');
  await frame.locator('#people').fill('2');
  await sleep(150);
  const tipText = await frame.locator('#app').innerText();
  check('Tip calculator: $2.20 between two is $1.10 each, with no “rounding up” note', tipText.includes('1.10') && !tipText.includes('1.11') && !/Rounding up/.test(tipText), tipText.slice(0, 300));
  await frame.locator('#bill').fill('10');
  await frame.locator('#people').fill('3');
  await sleep(150);
  check('Tip calculator: $10 three ways explains the 2 extra cents', /does not split evenly/.test(await frame.locator('#app').innerText()));

  // ---------- Merge PDF: pages from different files in any order ----------
  // Read a PDF with pdf.js inside the tool frame: each page's text and whether it draws a picture.
  const readPdf = async (bytes) => {
    const fr = page.frames().find((x) => x.url().includes('/sandbox/'));
    return fr.evaluate(async (arr) => {
      const { pdf } = await SIT.openPdf(new Uint8Array(arr));
      const out = [];
      for (let n = 1; n <= pdf.numPages; n++) {
        const pg = await pdf.getPage(n);
        const text = (await pg.getTextContent()).items.map((i) => i.str).join(' ');
        const ops = await pg.getOperatorList();
        const picture = ops.fnArray.includes(self.pdfjsLib.OPS.paintImageXObject);
        out.push({ text, picture, rotate: pg.rotate });
      }
      return out;
    }, Array.from(bytes));
  };
  await page.goto(`${BASE}/merge-pdf/`);
  await frame.locator('.pagecard').nth(4).waitFor();
  await frame.getByRole('button', { name: 'Move B page 1 earlier' }).click();
  await frame.getByRole('button', { name: 'Move B page 1 earlier' }).click();
  await frame.getByRole('button', { name: 'Turn A page 3 right' }).click();
  await frame.getByRole('button', { name: 'Leave out B page 2' }).click();
  await frame.getByText('one PDF of 4 pages, in your page order').waitFor();
  const merged2 = await download(() => frame.getByRole('button', { name: 'Merge and download' }).click());
  const mp = await readPdf(merged2.bytes);
  const order = mp.map((x) => (x.text.match(/Sample [AB] - page \d/) || ['?'])[0]).join(' | ');
  check('Merge PDF: pages from both files in the board order, one left out', order === 'Sample A - page 1 | Sample B - page 1 | Sample A - page 2 | Sample A - page 3', order);
  check('Merge PDF: the turned page is turned in the file', mp[3] && mp[3].rotate === 90, JSON.stringify(mp.map((x) => x.rotate)));
  // Review finding: moving a file kept nothing of a custom board.
  await frame.getByRole('button', { name: 'Move sample-a.pdf down' }).click();
  await frame.getByText('in your page order').waitFor();
  // Letters follow the file order, so the page is checked by its file's name.
  check('Merge PDF: moving a file keeps the page board as arranged', (await frame.locator('.pagecard').nth(1).getAttribute('aria-label')).startsWith('sample-b.pdf, page 1'), await frame.locator('.pagecard').nth(1).getAttribute('aria-label'));
  await frame.getByRole('button', { name: 'Reset page order' }).click();
  await frame.getByText('one PDF of 5 pages.').waitFor();
  await frame.getByRole('button', { name: 'Move sample-b.pdf down' }).click();
  // Review finding: the board ignored a reversed range.
  await frame.getByRole('textbox', { name: 'Pages from sample-a.pdf' }).fill('3-1');
  await sleep(200);
  check('Merge PDF: the board follows a reversed range (3-1)', (await frame.locator('.pagecard .num').first().textContent()).includes('A page 3'), await frame.locator('.pagecard .num').first().textContent());
  await frame.getByRole('textbox', { name: 'Pages from sample-a.pdf' }).fill('');
  check('Merge PDF: Reset goes back to the file order', (await frame.locator('.pagecard .num').first().textContent()).includes('A page 1') && (await frame.locator('.pagecard .num').nth(3).textContent()).includes('B page 1'));

  // ---------- Split PDF: pages from several files, into one PDF or several ----------
  // Files out of a stored (uncompressed) ZIP: [{name, bytes}].
  const unzip = (buf) => {
    const out = [];
    for (let i = 0; i + 30 < buf.length && buf.readUInt32LE(i) === 0x04034b50;) {
      const size = buf.readUInt32LE(i + 18), nlen = buf.readUInt16LE(i + 26), xlen = buf.readUInt16LE(i + 28);
      const name = buf.subarray(i + 30, i + 30 + nlen).toString();
      const start = i + 30 + nlen + xlen;
      out.push({ name, bytes: buf.subarray(start, start + size) });
      i = start + size;
    }
    return out;
  };
  const pagesOf = async (bytes) => (await readPdf(bytes)).map((x) => (x.text.match(/Sample [AB] - page \d/) || ['?'])[0].replace('Sample ', '').replace(' - page ', ''));
  await page.goto(`${BASE}/split-pdf/`);
  await frame.getByText('New PDF, in this order: A1-2, B1, A5.').waitFor();
  await frame.getByRole('button', { name: /^B page 3$/ }).click();
  await frame.getByText('New PDF, in this order: A1-2, B1, A5, B3.').waitFor();
  const one = await download(() => frame.getByRole('button', { name: /Download PDF of 5 pages/ }).click());
  check('Split PDF: pages picked from two files, in click order', (await pagesOf(one.bytes)).join(' ') === 'A1 A2 B1 A5 B3', (await pagesOf(one.bytes)).join(' '));
  await page.evaluate(() => scrollTo(0, 0)); // WebKit otherwise leaves the button under the sticky header
  await frame.getByRole('button', { name: 'Split into separate PDFs' }).click();
  await frame.locator('#pages').fill('');
  await frame.getByRole('button', { name: /^A page 1$/ }).click();
  await frame.getByRole('button', { name: /^A page 2$/ }).click();
  await frame.getByRole('button', { name: '+ New part' }).click();
  await frame.getByRole('button', { name: /^B page 3$/ }).click();
  await frame.getByRole('button', { name: /^A page 6$/ }).click();
  await frame.getByText('2 files: 1) A1-2 · 2) A6, B3').waitFor();
  const zip = await download(() => frame.getByRole('button', { name: 'Download 2 PDFs as ZIP' }).click());
  const inZip = unzip(zip.bytes);
  const got = [];
  for (const z of inZip) got.push(`${z.name}: ${(await pagesOf(z.bytes)).join(' ')}`);
  check('Split PDF: clicked parts become separate PDFs, pages from both files', got.join(' | ') === 'sample-a-part-1.pdf: A1 A2 | sample-a-part-2.pdf: A6 B3', got.join(' | '));
  // Review findings: separate runs clicked into one part stay one file; "end" is a page word.
  await frame.locator('#pages').fill('');
  await frame.getByRole('button', { name: /^A page 1$/ }).click();
  await frame.getByRole('button', { name: /^A page 2$/ }).click();
  await frame.getByRole('button', { name: /^A page 5$/ }).click();
  await frame.getByText('1 file: 1) A1-2, A5').waitFor();
  check('Split PDF: pages clicked into one part stay one file, even with gaps', true);
  await frame.locator('#pages').fill('A5-end');
  await frame.getByText('1) A5-6').waitFor();
  check('Split PDF: “end” is read as the last page', true);
  await page.evaluate(() => scrollTo(0, 0));
  await frame.locator('#byevery').check();
  await frame.locator('#every').fill('3');
  await frame.getByText('3 files: 1) A1-3 · 2) A4-6 · 3) B1-3').waitFor();
  check('Split PDF: every 3 pages, file by file', true);

  // ---------- Sign PDF: never stamps the wrong picture ----------
  await page.goto(`${BASE}/sign-pdf/`);
  await frame.getByRole('button', { name: /Download signed PDF \(1 mark\)/ }).waitFor();
  await frame.locator('#withdate').check();
  await frame.getByRole('button', { name: 'Upload' }).click();
  await frame.getByRole('button', { name: /Download signed PDF/ }).click();
  check('Sign PDF: with the signature emptied (Upload tab, no photo), saving explains instead of stamping the date',
    ((await frame.locator('.msg.bad').textContent().catch(() => '')) || '').includes('Your signature is empty'));

  // ---------- Edit PDF: a signature among the edits ----------
  await page.goto(`${BASE}/edit-pdf/`);
  await frame.locator('.stage canvas').waitFor();
  await frame.getByRole('button', { name: '✍ Signature' }).click();
  await frame.locator('#typed').fill('Jordan Lee');
  await frame.locator('.sigpreview img').waitFor();
  const stageCanvas = frame.locator('.stage canvas');
  const sb = await stageCanvas.boundingBox();
  await stageCanvas.click({ position: { x: sb.width * 0.6, y: sb.height * 0.6 } });
  await frame.getByRole('button', { name: 'Download edited PDF (3 changes)' }).waitFor();
  const edited = await download(() => frame.getByRole('button', { name: /Download edited PDF/ }).click());
  const ep = await readPdf(edited.bytes);
  check('Edit PDF: the saved file has the signature picture and the typed text on page 1', ep[0].picture && ep[0].text.includes('Approved, with thanks.'), JSON.stringify(ep[0]).slice(0, 200));
  check('Edit PDF: page 2 has no signature', !ep[1].picture);
  // Review finding: a signature changed after placing was stretched to the old one's shape.
  const ratio = () => frame.locator('.sigbox img').last().evaluate((img) => {
    const box = img.parentElement.getBoundingClientRect();
    return { box: box.width / box.height, pic: img.naturalWidth / img.naturalHeight };
  });
  await frame.locator('#typed').fill('Jo');
  await sleep(400);
  await frame.locator('#typed').fill('Jordan Alexander Lee');
  await sleep(400);
  const sigRatio = await ratio();
  check('Edit PDF: a changed signature keeps its proportions', Math.abs(sigRatio.box / sigRatio.pic - 1) < 0.06, JSON.stringify(sigRatio));

  // ---------- Markdown editor: Mermaid diagrams and Save as PDF ----------
  const outside = [];
  const watch = (r) => { if (!r.url().startsWith(BASE)) outside.push(r.url()); };
  page.on('request', watch);
  const printLog = [];
  const logPrint = (m) => { if (/print\(\)/.test(m.text())) printLog.push(m.text()); };
  page.on('console', logPrint);
  await page.goto(`${BASE}/markdown-editor/`);
  await frame.locator('.mddiagram svg').waitFor({ timeout: 30000 });
  check('Markdown: the sample’s Mermaid flowchart is drawn', (await frame.locator('.mddiagram svg').count()) === 1 && (await frame.locator('.mddiagram').textContent()).includes('Plot free?'));
  await frame.locator('#md').fill('```mermaid\nflowchart LR\n  A --> \n```');
  await frame.getByText('This diagram has an error').waitFor({ timeout: 15000 });
  check('Markdown: a broken diagram says so and shows its code', true);
  await frame.locator('#md').fill('# Plan\n\n```mermaid\nsequenceDiagram\n  Ann->>Bo: Hello\n```\n');
  await frame.locator('.mddiagram svg').waitFor({ timeout: 15000 });
  const htmlFile = await download(() => frame.getByRole('button', { name: 'Save .html' }).click());
  const saved = htmlFile.bytes.toString('utf8');
  check('Markdown: the saved .html has the diagram drawn, not its code', saved.includes('<svg') && !saved.includes('language-mermaid') && saved.includes('Hello'), saved.slice(0, 120));
  // Headless Firefox holds the page while its print dialog is open; there, record the call instead.
  const mdFrame = page.frames().find((x) => x.url().includes('/sandbox/'));
  if (ENGINE === 'firefox') await mdFrame.evaluate(() => { self.print = () => { self.__printed = true; }; });
  await frame.getByRole('button', { name: 'Save as PDF' }).click();
  await sleep(500);
  if (ENGINE === 'firefox') check('Markdown: Save as PDF calls print', await mdFrame.evaluate(() => self.__printed === true));
  // Test browsers do not always say printing finished (real ones do when the dialog closes).
  await mdFrame.evaluate(() => dispatchEvent(new Event('afterprint')));
  check('Markdown: after printing there is still one copy of the diagram, in the preview', await mdFrame.evaluate(() => document.querySelectorAll('svg[id^="sitdiagram"]').length === 1 && !!document.querySelector('.mdprev:not(.printdoc) svg') && !document.querySelector('.printdoc')));
  check('Markdown: Save as PDF opens printing (not blocked by the sandbox)', !printLog.some((t) => /Ignored call to 'print\(\)'/.test(t)), printLog.join(' | '));
  check('Markdown: diagrams load nothing from outside the site', outside.length === 0, outside.join(', '));
  page.off('request', watch);
  page.off('console', logPrint);

  // ---------- PDF workspace: many steps, one download ----------
  await page.goto(`${BASE}/pdf-workspace/`);
  await frame.getByText('Your PDF: 5 pages from 2 files.').waitFor({ timeout: 30000 });
  const wsCount = async () => (await frame.locator('.ws-thumb').count());
  const sumText = async () => (await frame.locator('.ws-sum').textContent()) || '';
  // All five thumbnails in the Pages panel before the first change, and the change seen before the next.
  await frame.locator('.ws-thumb').nth(4).waitFor();
  const before5 = await wsCount();
  await frame.getByRole('button', { name: 'Remove page 5' }).click();
  await frame.locator('.ws-thumb').nth(4).waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
  const after5 = await wsCount();
  check('Workspace: removing a page takes it out of the panel', before5 === 5 && after5 === 4, `${before5} → ${after5}; ${await sumText()}`);
  await frame.getByRole('button', { name: 'Move page 4 earlier' }).click();
  await frame.getByRole('button', { name: 'Move page 3 earlier' }).click();
  await frame.getByRole('button', { name: 'Turn page 4 right' }).click();
  // Undo and redo, across page changes.
  await frame.getByRole('button', { name: 'Remove page 4' }).click();
  const afterRemove = await wsCount();
  await frame.getByRole('button', { name: '↶ Undo' }).click();
  const afterUndo = await wsCount();
  await frame.getByRole('button', { name: '↷ Redo' }).click();
  const afterRedo = await wsCount();
  await frame.getByRole('button', { name: '↶ Undo' }).click();
  check('Workspace: undo and redo step through page changes', afterRemove === 3 && afterUndo === 4 && afterRedo === 3 && (await wsCount()) === 4, `${afterRemove} ${afterUndo} ${afterRedo}`);
  // Page 1: text and a signature.
  await frame.getByRole('button', { name: /^Page 1:/ }).click();
  const wsCanvas = () => frame.locator('.ws-stage canvas').first();
  await wsCanvas().waitFor();
  let cb = await wsCanvas().boundingBox();
  await wsCanvas().click({ position: { x: cb.width * 0.2, y: cb.height * 0.4 } });
  await page.keyboard.type('Approved by Jordan');
  await frame.getByRole('button', { name: 'Sign', exact: true }).click();
  await frame.locator('#typed').fill('Jordan Lee');
  await frame.locator('.sigpreview img').waitFor();
  cb = await wsCanvas().boundingBox();
  await wsCanvas().click({ position: { x: cb.width * 0.6, y: cb.height * 0.75 } });
  // Page 2: a picture with a clear background (a logo), from a file.
  const logo = join(tmpdir(), `sit-logo-${process.pid}.png`);
  const sharp = (await import('sharp')).default;
  await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="120"><circle cx="60" cy="60" r="50" fill="#c2185b"/><text x="130" y="75" font-size="40" fill="#123">LOGO</text></svg>')).png().toFile(logo);
  await frame.getByRole('button', { name: 'Edit', exact: true }).click();
  await frame.getByRole('button', { name: /^Page 2:/ }).click();
  await frame.locator('#wsimage').setInputFiles(logo);
  await frame.locator('.ws-image img').waitFor();
  check('Workspace: a chosen picture is placed on the page', (await frame.locator('.ws-image').count()) === 1);
  // Review finding: turning a page stretched its picture.
  const picRatio = async () => { const b = await frame.locator('.ws-image').boundingBox(); return b.width / b.height; };
  const r0 = await picRatio();
  await frame.getByRole('button', { name: 'Turn page 2 right' }).click();
  await sleep(600);
  const r1 = await picRatio();
  await frame.getByRole('button', { name: 'Turn page 2 left' }).click();
  await sleep(600);
  check('Workspace: a picture stays upright and keeps its shape when its page turns', Math.abs(r1 - r0) / r0 < 0.06 && Math.abs((await picRatio()) - r0) / r0 < 0.06, `${r0.toFixed(2)} → ${r1.toFixed(2)}`);
  // Page 3: redact its title band.
  await frame.getByRole('button', { name: 'Redact', exact: true }).click();
  await frame.getByRole('button', { name: /^Page 3:/ }).click();
  await sleep(500);
  // Playwright's own scrolling works across the frame in every engine (WebKit does not scroll the
  // page for a scrollIntoView inside a cross-origin frame); then keep clear of the sticky header.
  await wsCanvas().scrollIntoViewIfNeeded();
  cb = await wsCanvas().boundingBox();
  if (cb.y < 90) { await page.mouse.wheel(0, cb.y - 90); await sleep(300); cb = await wsCanvas().boundingBox(); }
  await page.mouse.move(cb.x + cb.width * 0.1, cb.y + cb.height * 0.08);
  await page.mouse.down();
  await page.mouse.move(cb.x + cb.width * 0.9, cb.y + cb.height * 0.2, { steps: 5 });
  await page.mouse.up();
  await frame.getByRole('button', { name: 'Finish', exact: true }).click();
  await frame.getByRole('checkbox', { name: 'Page numbers' }).check();
  await frame.getByRole('checkbox', { name: 'Watermark' }).check();
  await frame.getByText('4 pages from 2 files · 1 edit · 1 signature · 1 image · 1 redaction · page numbers · watermark “CONFIDENTIAL”').waitFor();
  const wsOut = await download(() => frame.getByRole('button', { name: 'Download PDF' }).click());
  const wp = await readPdf(wsOut.bytes);
  const titles = wp.map((x) => (x.text.match(/(Agreement|Attachment) - page \d/) || ['(none)'])[0]);
  check('Workspace: 4 pages in the arranged order, the redacted title gone', titles.join(' | ') === 'Agreement - page 1 | Attachment - page 1 | (none) | Agreement - page 3', titles.join(' | '));
  check('Workspace: page 1 has the typed text and the signature', wp[0].text.includes('Approved by Jordan') && wp[0].picture, wp[0].text.slice(0, 160));
  check('Workspace: the turned page is turned', wp[3].rotate === 90, String(wp[3].rotate));
  check('Workspace: page 2 has the picture', wp[1].picture);
  check('Workspace: page numbers and watermark on every page', wp.every((x, i) => x.text.includes(`Page ${i + 1} of 4`) && x.text.includes('CONFIDENTIAL')), wp.map((x) => x.text.slice(-60)).join(' || '));
  check('Workspace: the redacted page keeps no text of its own', !/Agreement|Synthetic/.test(wp[2].text), wp[2].text);
  // A password, set last.
  await frame.getByRole('checkbox', { name: 'Password' }).check();
  await frame.locator('#wspw').fill('correct horse battery');
  const locked = await download(() => frame.getByRole('button', { name: 'Download PDF' }).click());
  check('Workspace: with a password the file is encrypted', locked.bytes.includes(Buffer.from('/Encrypt')));

  // ---------- PDF workspace: mark up, draw, links, a blank page, properties ----------
  await page.goto(`${BASE}/pdf-workspace/`);
  await frame.getByText('Your PDF: 5 pages from 2 files.').waitFor({ timeout: 30000 });
  await frame.getByRole('button', { name: /^Page 1:/ }).click();
  await frame.getByRole('button', { name: 'Pages', exact: true }).click();
  await frame.getByRole('button', { name: '+ Blank page' }).click();
  await frame.getByText('Your PDF: 6 pages from 2 files.').waitFor();
  check('Workspace: a blank page goes after the selected page', (await frame.locator('.ws-thumb').nth(1).getAttribute('aria-label')).startsWith('Page 2: blank'), await frame.locator('.ws-thumb').nth(1).getAttribute('aria-label'));
  await frame.getByRole('button', { name: 'Edit', exact: true }).click();
  await frame.getByRole('button', { name: /^Page 1:/ }).click();
  await wsCanvas().waitFor();
  const dragOn = async (fx0, fy0, fx1, fy1, steps = 6) => {
    await wsCanvas().scrollIntoViewIfNeeded();
    let bb = await wsCanvas().boundingBox();
    if (bb.y < 90) { await page.mouse.wheel(0, bb.y - 90); await sleep(300); bb = await wsCanvas().boundingBox(); }
    await page.mouse.move(bb.x + bb.width * fx0, bb.y + bb.height * fy0);
    await page.mouse.down();
    await page.mouse.move(bb.x + bb.width * fx1, bb.y + bb.height * fy1, { steps });
    await page.mouse.up();
    await sleep(150);
  };
  // Tools come in groups (Add, Mark up, Draw, Form); only the chosen group's tools show.
  check('Workspace: Edit shows one group of tools at a time', (await frame.getByRole('button', { name: 'Highlight', exact: true }).count()) === 0);
  // Text in a chosen font and style: Serif, italic, underlined.
  await frame.locator('#textfont').selectOption('times');
  await frame.getByRole('button', { name: 'Italic', exact: true }).click();
  await frame.getByRole('button', { name: 'Underline', exact: true }).click();
  cb = await wsCanvas().boundingBox();
  await wsCanvas().click({ position: { x: cb.width * 0.2, y: cb.height * 0.35 } });
  await page.keyboard.type('Signed in Toronto');
  check('Workspace: typed text shows in the chosen font and style', /Times New Roman/.test(await frame.locator('.edtext textarea').last().evaluate((t) => t.style.fontFamily)) && (await frame.locator('.edtext textarea').last().evaluate((t) => t.style.fontStyle + ' ' + t.style.textDecoration)).includes('italic'));
  await frame.getByRole('button', { name: 'Mark up', exact: true }).click();
  await frame.getByRole('button', { name: 'Highlight', exact: true }).click();
  await dragOn(0.05, 0.08, 0.95, 0.2);
  await frame.locator('.ws-highlight svg rect').first().waitFor();
  await frame.getByRole('button', { name: 'Draw', exact: true }).click();
  check('Workspace: drawing tools show the line width; text settings are hidden', (await frame.locator('#stroke').isVisible()) && !(await frame.locator('#size').isVisible()));
  await frame.getByRole('button', { name: '✎ Pen' }).click();
  await page.mouse.move(0, 0);
  await dragOn(0.2, 0.6, 0.5, 0.7, 12);
  await frame.getByRole('button', { name: 'Arrow', exact: true }).click();
  await dragOn(0.6, 0.6, 0.8, 0.5);
  await frame.getByRole('button', { name: 'Mark up', exact: true }).click();
  await frame.getByRole('button', { name: '🔗 Link' }).click();
  await dragOn(0.1, 0.85, 0.4, 0.88);
  await frame.locator('.ws-link.sel input').fill('page 3');
  await frame.getByRole('button', { name: '🗨 Note' }).click();
  cb = await wsCanvas().boundingBox();
  await wsCanvas().click({ position: { x: cb.width * 0.85, y: cb.height * 0.3 } });
  await frame.locator('.ws-notetext').first().fill('Please check this date');
  await frame.getByRole('button', { name: 'Finish', exact: true }).click();
  await frame.getByText('Document properties').click();
  const titleBox = frame.getByRole('textbox', { name: 'Title', exact: true });
  await titleBox.fill('Lease – signed copy');
  await titleBox.press('Tab');
  await frame.getByText('3 edits · 1 highlight · 1 note · 1 link').waitFor();
  const mk = await download(() => frame.getByRole('button', { name: 'Download PDF' }).click());
  const mr = await page.frames().find((x) => x.url().includes('/sandbox/')).evaluate(async (arr) => {
    const { pdf } = await SIT.openPdf(new Uint8Array(arr));
    const meta = await pdf.getMetadata();
    const pages = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const pg = await pdf.getPage(n);
      const an = await pg.getAnnotations();
      const ops = await pg.getOperatorList();
      pages.push({ text: (await pg.getTextContent()).items.map((i) => i.str).join(' '), annots: an.map((a) => ({ t: a.subtype, contents: a.contentsObj ? a.contentsObj.str : a.contents, dest: a.dest ? 1 : 0, url: a.url || '' })), paths: ops.fnArray.filter((f) => f === self.pdfjsLib.OPS.constructPath).length });
    }
    const p1 = await pdf.getPage(1);
    const tc = await p1.getTextContent();
    const it = tc.items.find((i) => i.str.includes('Signed in Toronto'));
    const serif = it ? tc.styles[it.fontName].fontFamily : 'missing';
    return { title: meta.info.Title, pages, serif };
  }, Array.from(mk.bytes));
  const kinds = mr.pages[0].annots.map((a) => a.t).sort().join(',');
  check('Workspace: highlight, link and note are PDF comments on page 1', kinds === 'Highlight,Link,Text', kinds);
  check('Workspace: the note keeps its text; the link goes to a page', mr.pages[0].annots.some((a) => a.t === 'Text' && a.contents === 'Please check this date') && mr.pages[0].annots.some((a) => a.t === 'Link' && a.dest), JSON.stringify(mr.pages[0].annots));
  check('Workspace: pen and arrow are drawn on page 1', mr.pages[0].paths > mr.pages[3].paths, `${mr.pages[0].paths} vs ${mr.pages[3].paths}`);
  check('Workspace: page 2 is the blank page', mr.pages.length === 6 && !mr.pages[1].text.trim(), `${mr.pages.length} pages; page 2 text: ${mr.pages[1].text}`);
  check('Workspace: the text is saved in the serif font', /serif/i.test(mr.serif) && !/sans/i.test(mr.serif), mr.serif);
  check('Workspace: the title is set in the document properties', mr.title === 'Lease – signed copy', String(mr.title));

  // ---------- PDF workspace: a form filled in place ----------
  await page.goto(`${BASE}/fill-pdf-form/`);
  await frame.getByText('4 of 8 fields filled').waitFor();
  const formFile = await download(() => frame.getByRole('button', { name: 'Download filled PDF' }).click());
  const formPath = join(tmpdir(), `sit-form-${process.pid}.pdf`);
  await writeFile(formPath, formFile.bytes);
  await page.goto(`${BASE}/pdf-workspace/`);
  await frame.getByText('Your PDF: 5 pages from 2 files.').waitFor({ timeout: 30000 });
  await frame.locator('input[type=file][accept*="pdf"]').first().setInputFiles(formPath);
  await frame.getByText(/of 8 form fields filled/).waitFor();
  await frame.getByRole('button', { name: /^Page 1:/ }).click();
  const nameField = frame.locator('.ws-field [data-field="full_name"]');
  await nameField.waitFor();
  check('Workspace: a form’s fields show on its page with their answers', (await nameField.inputValue()) === 'Alex Sample', await nameField.inputValue());
  await nameField.fill('Jordan Lee');
  const filledOut = await download(() => frame.getByRole('button', { name: 'Download PDF' }).click());
  const fo = await page.frames().find((x) => x.url().includes('/sandbox/')).evaluate(async (arr) => {
    const { pdf } = await SIT.openPdf(new Uint8Array(arr));
    const pg = await pdf.getPage(1);
    return { text: (await pg.getTextContent()).items.map((i) => i.str).join(' '), widgets: (await pg.getAnnotations()).filter((a) => a.subtype === 'Widget').length };
  }, Array.from(filledOut.bytes));
  check('Workspace: the filled answers are part of the page (flattened)', fo.text.includes('Jordan Lee') && fo.widgets === 0, JSON.stringify(fo).slice(0, 200));

  const inFrame = (fn, arg) => page.frames().find((x) => x.url().includes('/sandbox/')).evaluate(fn, arg);
  // ---------- Image to text without a worker (review finding: the fallback failed) ----------
  {
    const p2 = await page.context().newPage();
    await p2.addInitScript(() => { if (location.pathname.startsWith('/sandbox/')) self.Worker = function () { throw new Error('refused'); }; });
    await p2.goto(`${BASE}/image-to-text/`);
    const f2 = p2.frameLocator('iframe[data-tool-frame]');
    await f2.getByText(/Read \d+ words/).waitFor({ timeout: 120000 }).catch(() => {});
    const h2 = p2.frames().find((x) => x.url().includes('/sandbox/'));
    const info = await h2.evaluate(() => ({ engine: document.getElementById('app').dataset.engine, text: document.getElementById('out').value }));
    check('Image to text: reads on the frame’s own thread when a worker is refused', info.engine === 'page' && /Notice to Residents/.test(info.text), JSON.stringify(info).slice(0, 160));
    await p2.close();
  }

  // ---------- OCR PDF: a scanned letter becomes searchable ----------
  await page.goto(`${BASE}/ocr-pdf/`);
  await frame.getByText('Your PDF: 1 page · scanned pages made searchable.').waitFor({ timeout: 30000 });
  const ocrOut = await download(() => frame.getByRole('button', { name: 'Download PDF' }).click(), 180000);
  const ocrText = await inFrame(async (arr) => { const { pdf } = await SIT.openPdf(new Uint8Array(arr)); return (await (await pdf.getPage(1)).getTextContent()).items.map((i) => i.str).join(' '); }, Array.from(ocrOut.bytes));
  check('OCR PDF: the scanned letter’s words can be searched', /Rent/.test(ocrText) && /Apartment/.test(ocrText) && /1,?520/.test(ocrText), ocrText.slice(0, 200));
  check('OCR PDF: the result says how many words were read', /Read \d+ words on 1 scanned page/.test(await frame.locator('.msg.note').last().textContent()));

  // ---------- Create fillable PDF: text field, checkbox, dropdown ----------
  await page.goto(`${BASE}/create-fillable-pdf/`);
  await frame.getByText('Create a fillable form: Choose Text field').waitFor({ timeout: 30000 });
  await wsCanvas().waitFor();
  await sleep(300);
  await dragOn(0.1, 0.4, 0.5, 0.44);
  await frame.locator('.ws-newfield.sel input[aria-label="Field name"]').fill('Full name');
  await frame.getByRole('button', { name: 'Checkbox', exact: true }).click();
  cb = await wsCanvas().boundingBox();
  await wsCanvas().click({ position: { x: cb.width * 0.1, y: cb.height * 0.55 } });
  await frame.locator('.ws-newfield.sel input[aria-label="Field name"]').fill('I agree');
  await frame.getByRole('button', { name: 'Dropdown', exact: true }).click();
  await dragOn(0.1, 0.65, 0.4, 0.69);
  await frame.locator('.ws-newfield.sel input[aria-label="Choices, separated by commas"]').fill('Canada, India, Other');
  await frame.getByText('3 new form fields').waitFor();
  const formMade = await download(() => frame.getByRole('button', { name: 'Download PDF' }).click());
  const fm = await inFrame(async (arr) => {
    const { pdf } = await SIT.openPdf(new Uint8Array(arr));
    const an = (await (await pdf.getPage(1)).getAnnotations()).filter((a) => a.subtype === 'Widget');
    return an.map((a) => ({ name: a.fieldName, type: a.fieldType, check: !!a.checkBox, options: (a.options || []).map((o) => o.displayValue) }));
  }, Array.from(formMade.bytes));
  check('Create fillable PDF: text, checkbox and dropdown fields with their names', JSON.stringify(fm.map((x) => x.name)) === '["Full name","I agree","Choice 1"]' && fm[0].type === 'Tx' && fm[1].check && fm[2].type === 'Ch', JSON.stringify(fm));
  check('Create fillable PDF: the dropdown has its choices', JSON.stringify(fm[2].options) === '["Canada","India","Other"]', JSON.stringify(fm[2].options));

  // ---------- PDF workspace: header, footer, Bates numbers, bookmarks; keep my work ----------
  await page.goto(`${BASE}/pdf-workspace/`);
  await frame.getByText('Your PDF: 5 pages from 2 files.').waitFor({ timeout: 30000 });
  await frame.getByRole('button', { name: 'Finish', exact: true }).click();
  const hdr = frame.getByRole('textbox', { name: 'Header text' });
  await hdr.fill('Exhibit A'); await hdr.press('Tab');
  const ftr = frame.getByRole('textbox', { name: 'Footer text' });
  await ftr.fill('Lease {n}/{total} ₹'); await ftr.press('Tab');
  await frame.getByRole('checkbox', { name: 'Page numbers' }).check();
  await frame.getByRole('checkbox', { name: 'Bates numbers' }).check();
  const bp = frame.getByRole('textbox', { name: 'Bates prefix' });
  await bp.fill('LEE'); await bp.press('Tab');
  await frame.getByText('Bookmarks', { exact: true }).click();
  await frame.getByRole('button', { name: 'One for each file' }).click();
  await frame.getByText('page numbers · header · footer · Bates numbers from LEE000001 · 2 bookmarks').waitFor();
  const fin = await download(() => frame.getByRole('button', { name: 'Download PDF' }).click());
  const fr2 = await inFrame(async (arr) => {
    const { pdf } = await SIT.openPdf(new Uint8Array(arr));
    const texts = [];
    for (let n = 1; n <= pdf.numPages; n++) texts.push((await (await pdf.getPage(n)).getTextContent()).items.map((i) => i.str).join(' '));
    const items = (await (await pdf.getPage(1)).getTextContent()).items;
    const yOf = (re) => { const it = items.find((i) => re.test(i.str)); return it ? it.transform[5] : null; };
    const ys = [yOf(/^Page 1 of 5$/), yOf(/^Lease 1\/5/)];
    const outline = await pdf.getOutline();
    const dests = [];
    for (const o of outline || []) { const ref = Array.isArray(o.dest) ? o.dest[0] : (await pdf.getDestination(o.dest))[0]; dests.push(`${o.title}@${(await pdf.getPageIndex(ref)) + 1}`); }
    return { texts, dests, ys };
  }, Array.from(fin.bytes));
  check('Workspace: header, footer and Bates number on every page', fr2.texts.every((t, i) => t.includes('Exhibit A') && t.includes(`Lease ${i + 1}/5`) && t.includes(`LEE${String(i + 1).padStart(6, '0')}`)), fr2.texts.map((t) => t.slice(-70)).join(' || '));
  check('Workspace: a character the PDF font lacks is reported', ((await frame.locator('.msg.warn').last().textContent()) || '').includes('₹'));
  check('Workspace: page numbers and the footer at the same place are stacked, not overlapping', fr2.ys[0] !== null && fr2.ys[1] !== null && Math.abs(fr2.ys[0] - fr2.ys[1]) >= 10, JSON.stringify(fr2.ys));
  check('Workspace: one bookmark for each file, at its first page', fr2.dests.join(', ') === 'sample-agreement@1, sample-id@4', fr2.dests.join(', '));
  // Keep my work: saved by the page in this browser, offered back after a reload.
  await frame.getByRole('button', { name: 'Pages', exact: true }).click();
  await frame.getByRole('button', { name: 'Remove page 5' }).click();
  await frame.getByRole('checkbox', { name: 'Keep my work in this browser' }).check();
  await frame.getByText(/Saved in this browser at/).waitFor();
  await page.reload();
  // Restoring answers with either "Your saved work is back" or an error; wait for one of them and
  // report which. A click that lands as the row moves (the frame is still settling after the
  // reload) leaves the button there with no answer: press it again once.
  const contBtn = frame.getByRole('button', { name: 'Continue where I left off' });
  const restoreAnswer = frame.locator('.msg.ok, .msg.bad').filter({ hasText: /saved work is back|storage|missing|engine/i });
  await contBtn.click({ timeout: 30000 });
  await restoreAnswer.first().waitFor({ timeout: 10000 }).catch(async () => { if (await contBtn.isVisible()) await contBtn.click(); });
  await restoreAnswer.first().waitFor({ timeout: 30000 }).catch(() => {});
  const restoreText = await restoreAnswer.first().textContent({ timeout: 1000 }).catch(() => 'no answer from Continue where I left off');
  check('Workspace: kept work comes back after a reload, with its changes', /saved work is back/.test(restoreText) && (await frame.locator('.ws-thumb').count()) === 4 && (await sumText()).includes('header · footer'), `${restoreText} | ${await sumText()}`);
  await frame.getByRole('button', { name: 'Clear saved work' }).click();
  await frame.getByText('Saved work removed from this browser.').waitFor();
  await page.reload();
  await frame.getByText('Your PDF: 5 pages from 2 files.').waitFor({ timeout: 30000 });
  await sleep(2500);
  check('Workspace: cleared work is no longer offered', (await frame.getByRole('button', { name: 'Continue where I left off' }).count()) === 0);

  // ---------- Edit PDF: a picture ----------
  await page.goto(`${BASE}/edit-pdf/`);
  await frame.locator('.stage canvas').waitFor();
  await frame.getByRole('button', { name: 'Next page' }).click();
  await frame.getByText('Page 2 of 2').waitFor();
  const logo2 = join(tmpdir(), `sit-logo2-${process.pid}.png`);
  await (await import('sharp')).default(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="240" height="100"><rect x="10" y="10" width="80" height="80" fill="#1f6feb"/><text x="105" y="65" font-size="34" fill="#123">STAMP</text></svg>')).png().toFile(logo2);
  await frame.locator('#edimage').setInputFiles(logo2);
  await frame.locator('.sigbox img').waitFor();
  await frame.getByRole('button', { name: /Download edited PDF \(3 changes\)/ }).waitFor();
  const withPic = await download(() => frame.getByRole('button', { name: /Download edited PDF/ }).click());
  const pp = await readPdf(withPic.bytes);
  check('Edit PDF: a picture placed on page 2 is in the file, with page 1’s edits', pp[1].picture && pp[0].text.includes('Approved, with thanks.'), JSON.stringify(pp.map((x) => x.picture)));

  // ---------- Image colour picker ----------
  await page.goto(`${BASE}/image-color-picker/`);
  await frame.getByText('1200 × 760').waitFor();
  const canvas = frame.locator('canvas.pickcanvas');
  // Keyboard: Enter picks the middle pixel; arrows move. Compare with the pixel itself.
  const pixel = (x, y) => canvas.evaluate((c, [x, y]) => {
    const d = c.getContext('2d').getImageData(x, y, 1, 1).data;
    return '#' + [d[0], d[1], d[2]].map((v) => v.toString(16).padStart(2, '0')).join('');
  }, [x, y]);
  await canvas.focus();
  await page.keyboard.press('Enter');
  const mid = await frame.locator('.swatch b').textContent();
  check('Enter picks the exact middle pixel', mid === await pixel(600, 380), `${mid} vs ${await pixel(600, 380)}`);
  await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  check('arrow keys move the point (Shift: 10 pixels)', (await frame.locator('.swatch b').textContent()) === await pixel(610, 381));
  check('both picks are kept in the list', (await frame.locator('.pickhist').first().locator('.colchip').count()) === 2);
  // Mouse: a click on the sun picks a light yellow.
  const box = await canvas.boundingBox();
  await page.mouse.click(box.x + box.width * 0.72, box.y + box.height * 0.42);
  const sun = await frame.locator('.swatch b').textContent();
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(sun.slice(i, i + 2), 16));
  check('a click picks the colour under the pointer (the sun is light yellow)', r > 220 && g > 190 && b < 200, sun);
  const pal = await frame.locator('.palette .colchip').count();
  check('main colours: 8 by default', pal === 8, String(pal));
  await frame.locator('#k').selectOption('5');
  check('main colours: 5 when chosen', (await frame.locator('.palette .colchip').count()) === 5);
  const shares = await frame.locator('.palette .colchip .share').allTextContents();
  const sum = shares.reduce((n, s) => n + parseFloat(s), 0);
  check('main colour shares add up to 100%', Math.abs(sum - 100) < 1, String(sum));

  // ---------- Compress PDF: the close-up shows content, not blank page ----------
  // A letter: text at the top, a photo low on the page, the middle blank. The close-up used to be
  // the middle of page 1, which here is white in both files.
  const letter = join(tmpdir(), `sit-letter-${process.pid}.pdf`);
  {
    const maker = await chromium.launch();
    const p = await maker.newPage();
    await p.setContent(`<body style="margin:40px;font:14px serif"><h2>Letter</h2><p>${'Some words of a letter. '.repeat(40)}</p>
      <div style="height:380px"></div><canvas id="c" width="1200" height="760" style="width:300px;height:190px"></canvas>
      <script>const g=c.getContext('2d'),d=g.createImageData(1200,760);let s=3;for(let i=0;i<d.data.length;i+=4){s=(s*16807)%2147483647;d.data[i]=120+s%120;d.data[i+1]=80+(s>>3)%100;d.data[i+2]=60+(s>>5)%80;d.data[i+3]=255}g.putImageData(d,0,0)</script></body>`);
    await p.pdf({ path: letter, format: 'Letter' });
    await maker.close();
  }
  await page.goto(`${BASE}/compress-pdf/`);
  await frame.getByText('pictures recompressed').waitFor({ timeout: 30000 });
  await frame.locator('input[type=file]').setInputFiles(letter);
  await frame.getByText(/sit-letter-/).first().waitFor();
  const pane = (i) => frame.locator('.pdfpane').nth(i);
  await pane(1).locator('canvas').first().waitFor({ timeout: 30000 });
  await sleep(500);
  // What is at the centre of the original pane when it opens: the photo, not white page.
  const centre = await pane(0).evaluate((s) => {
    const box = s.querySelector('.pdfpg'), c = box.querySelector('canvas');
    const x = (s.scrollLeft + s.clientWidth / 2 - box.offsetLeft) / box.offsetWidth;
    const y = (s.scrollTop + s.clientHeight / 2 - box.offsetTop) / box.offsetHeight;
    const d = c.getContext('2d').getImageData(Math.floor(x * c.width), Math.floor(y * c.height), 1, 1).data;
    return { x, y, white: d[0] > 245 && d[1] > 245 && d[2] > 245 };
  });
  check('Compress PDF: the comparison opens on the photo, not blank page', !centre.white && centre.y > 0.5, JSON.stringify(centre));
  await pane(0).evaluate((s) => { s.scrollTop += 240; s.scrollLeft += 40; });
  await sleep(200);
  const [p0, p1] = await Promise.all([0, 1].map((i) => pane(i).evaluate((s) => [Math.round(s.scrollTop), Math.round(s.scrollLeft)].join())));
  check('Compress PDF: the two panes scroll together', p0 === p1, `${p0} vs ${p1}`);
  const widthAt = () => pane(0).evaluate((s) => s.querySelector('.pdfpg').offsetWidth);
  const w200 = await widthAt();
  await frame.getByRole('button', { name: '400%' }).click();
  const w400 = await widthAt();
  await frame.getByRole('button', { name: 'Fit width' }).click();
  const wFit = await widthAt();
  check('Compress PDF: zoom changes the page size', Math.abs(w400 / w200 - 2) < 0.05 && Math.abs(w200 / wFit - 2) < 0.05, `${wFit} ${w200} ${w400}`);
  // Several at once: a list with sizes, a ZIP of the results, and unreadable files named.
  const letterBytes = await readFile(letter);
  await frame.locator('input[type=file]').setInputFiles([
    { name: 'first.pdf', mimeType: 'application/pdf', buffer: letterBytes },
    { name: 'second.pdf', mimeType: 'application/pdf', buffer: letterBytes },
    { name: 'broken.pdf', mimeType: 'application/pdf', buffer: Buffer.from('not a pdf') }]);
  await frame.getByText('before, 2 PDFs').waitFor({ timeout: 60000 });
  const batchText = await frame.locator('#app').innerText();
  check('Compress PDF: several PDFs are compressed together and listed, unreadable ones named', /first\.pdf/.test(batchText) && /second\.pdf/.test(batchText) && /left out: broken\.pdf/.test(batchText) && (await frame.getByRole('button', { name: 'Download', exact: true }).count()) === 2, batchText);
  const [zipDl] = await Promise.all([page.waitForEvent('download'), frame.getByRole('button', { name: 'Download all as ZIP' }).click()]);
  const zipBytes = await readFile(await zipDl.path());
  check('Compress PDF: Download all as ZIP holds both compressed PDFs', zipDl.suggestedFilename() === 'compressed-pdfs.zip' && zipBytes.includes('first-compressed.pdf') && zipBytes.includes('second-compressed.pdf'), zipDl.suggestedFilename());

  // ---------- Passport photo ----------
  // Size and print resolution from a JPEG's own headers: JFIF density and the frame (SOF) size.
  const jpegInfo = (b) => {
    const r = { dpi: 0, w: 0, h: 0 };
    for (let i = 2; i + 9 < b.length;) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1], len = (b[i + 2] << 8) | b[i + 3];
      if (m === 0xe0 && b.toString('latin1', i + 4, i + 9) === 'JFIF\0' && b[i + 11] === 1) r.dpi = (b[i + 12] << 8) | b[i + 13];
      if (m >= 0xc0 && m <= 0xc2) { r.h = (b[i + 5] << 8) | b[i + 6]; r.w = (b[i + 7] << 8) | b[i + 8]; break; }
      i += 2 + len;
    }
    return r;
  };
  const grab = async (name) => { const [d] = await Promise.all([page.waitForEvent('download'), frame.getByRole('button', { name }).click()]); return { name: d.suggestedFilename(), info: jpegInfo(await readFile(await d.path())) }; };
  await page.goto(`${BASE}/canada-passport-photo/`);
  await frame.getByText('Top of the head (not the hair above it)').waitFor();
  const ca = await grab('Download photo');
  check('Passport photo: the Canadian photo is 50 × 70 mm at 300 dpi (591 × 827 pixels)', ca.info.w === 591 && ca.info.h === 827 && ca.info.dpi === 300, JSON.stringify(ca));
  const caSheet = await grab('Download 4 × 6 in print sheet');
  check('Passport photo: the print sheet is 4 × 6 in at 300 dpi, with four Canadian photos', caSheet.info.w === 1200 && caSheet.info.h === 1800 && caSheet.info.dpi === 300 && /4 copies per sheet/.test(await frame.locator('#app').innerText()), JSON.stringify(caSheet));
  await frame.locator('#country').selectOption('us');
  const us = await grab('Download photo');
  await frame.locator('#country').selectOption('india');
  const india = await grab('Download photo');
  check('Passport photo: the Indian photo is 630 × 810 pixels, recorded to print at 35 × 45 mm (457 dpi)', india.info.w === 630 && india.info.h === 810 && india.info.dpi === 457, JSON.stringify(india));
  const indiaSheet = await grab('Download 4 × 6 in print sheet');
  check('Passport photo: the Indian print sheet stays 4 × 6 in at 300 dpi, six copies', indiaSheet.info.w === 1200 && indiaSheet.info.h === 1800 && indiaSheet.info.dpi === 300 && /6 copies per sheet/.test(await frame.locator('#app').innerText()), JSON.stringify(indiaSheet));
  await frame.locator('#country').selectOption('us');
  check('Passport photo: the US photo is 600 × 600 pixels, six to a 4 × 6 sheet', us.info.w === 600 && us.info.h === 600 && /6 copies per sheet/.test(await frame.locator('#app').innerText()), JSON.stringify(us));

  // ---------- Audio and video ----------
  await page.goto(`${BASE}/video-to-gif/`);
  await frame.getByText(/× 270 px|Open a video to start/).waitFor({ timeout: 20000 });
  // WebKit without a video encoder (Linux CI) cannot record the sample clip; Safari on a Mac can.
  const noSample = /Open a video to start/.test(await frame.locator('#app').innerText());
  if (noSample && ENGINE !== 'webkit') check('Video to GIF: the sample clip is recorded', false);
  if (noSample) console.log(`SKIP [${ENGINE}] Video to GIF: this browser build cannot record the sample clip, so the GIF checks are skipped`);
  else {
  // The recorded clip is about 3 s; its exact length (and so the frame count) varies a little.
  const wantFrames = +((await frame.locator('#app').innerText()).match(/· (\d+) frames ·/) || [])[1];
  await frame.getByRole('button', { name: 'Make GIF' }).click();
  await frame.getByText('GIF made').waitFor({ timeout: 60000 });
  await frame.locator('#end').fill('0');
  await frame.locator('#end').dispatchEvent('input');
  check('Video to GIF: after a GIF is made, an empty selection still keeps Make GIF off', await frame.getByRole('button', { name: 'Make GIF' }).isDisabled());
  await frame.locator('#end').fill('3');
  await frame.locator('#end').dispatchEvent('input');
  const [gifDl] = await Promise.all([page.waitForEvent('download'), frame.getByRole('button', { name: 'Download GIF' }).click()]);
  const gifBytes = await readFile(await gifDl.path());
  // Count image blocks by walking the GIF's structure (a byte search can match inside image data).
  const gifFrames = ((b) => {
    let i = 13 + ((b[10] & 0x80) ? 3 * (2 << (b[10] & 7)) : 0), n = 0;
    const skipSubBlocks = () => { while (i < b.length && b[i] !== 0) i += b[i] + 1; i++; };
    while (i < b.length) {
      if (b[i] === 0x3b) break;
      if (b[i] === 0x21) { i += 2; skipSubBlocks(); continue; }
      if (b[i] === 0x2c) { n++; const lct = b[i + 9]; i += 10 + ((lct & 0x80) ? 3 * (2 << (lct & 7)) : 0); i++; skipSubBlocks(); continue; }
      return -1; // not a well-formed GIF
    }
    return n;
  })(gifBytes);
  check('Video to GIF: the sample clip becomes a looping GIF, 480 px wide, with the frame count shown', gifBytes.toString('latin1', 0, 6) === 'GIF89a' && gifBytes.readUInt16LE(6) === 480 && wantFrames >= 29 && gifFrames === wantFrames && gifBytes.includes('NETSCAPE2.0'), `${gifBytes.toString('latin1', 0, 6)} ${gifBytes.readUInt16LE(6)} ${gifFrames} of ${wantFrames}`);
  }

  await page.goto(`${BASE}/mp3-cutter/`);
  await frame.getByText('Keeping 0:04.0 of 0:04.0').waitFor();
  await frame.locator('#start').fill('0:01');
  await frame.locator('#start').dispatchEvent('change');
  await frame.locator('#end').fill('0:03');
  await frame.locator('#end').dispatchEvent('change');
  const [wavDl] = await Promise.all([page.waitForEvent('download'), frame.getByRole('button', { name: 'Cut and download' }).click()]);
  const wavBytes = await readFile(await wavDl.path());
  check('MP3 cutter: two seconds of the sample tune save as a 2-second WAV', wavBytes.toString('latin1', 0, 4) === 'RIFF' && Math.abs(wavBytes.readUInt32LE(40) / wavBytes.readUInt32LE(28) - 2) < 0.01, `${wavBytes.readUInt32LE(40)} bytes of sound at ${wavBytes.readUInt32LE(28)} bytes a second`);
  // An MP3 of 200 silent MPEG-1 Layer III frames (128 kbit/s, 44.1 kHz): cut frames 50 to 100.
  const mp3Frame = (pad) => { const f = Buffer.alloc(417 + (pad ? 1 : 0)); f.set([0xff, 0xfb, 0x90 | (pad ? 2 : 0), 0x00]); return f; };
  const mp3Frames = Array.from({ length: 200 }, (_, i) => mp3Frame(i % 3 === 1));
  await frame.locator('input[type=file]').setInputFiles({ name: 'silence.mp3', mimeType: 'audio/mpeg', buffer: Buffer.concat(mp3Frames) });
  await frame.getByText('Cut without re-encoding').waitFor();
  const fd = 1152 / 44100, t = (s) => `0:${s.toFixed(3)}`;
  await frame.locator('#start').fill(t(50 * fd)); await frame.locator('#start').dispatchEvent('change');
  await frame.locator('#end').fill(t(100 * fd)); await frame.locator('#end').dispatchEvent('change');
  const [mp3Dl] = await Promise.all([page.waitForEvent('download'), frame.getByRole('button', { name: 'Cut and download' }).click()]);
  const mp3Out = await readFile(await mp3Dl.path());
  check('MP3 cutter: an MP3 is cut between its frames, byte for byte, without re-encoding', mp3Dl.suggestedFilename() === 'silence-cut.mp3' && mp3Out.equals(Buffer.concat(mp3Frames.slice(50, 100))), `${mp3Dl.suggestedFilename()} ${mp3Out.length} bytes`);

  // ---------- Social media sizes (Resize image, starting on a size) ----------
  await page.goto(`${BASE}/linkedin-banner-size/`);
  await frame.getByText('LinkedIn banner: crop shape set to 1584 × 396').waitFor({ timeout: 20000 });
  check('LinkedIn banner page: opens with the 1584 × 396 size set', (await frame.locator('#w').inputValue()) === '1584' && (await frame.locator('#h').inputValue()) === '396', `${await frame.locator('#w').inputValue()} × ${await frame.locator('#h').inputValue()}`);

  // ---------- QR code pages ----------
  // What the code contains is under "Style and options", folded away until opened.
  const qrOpts = async () => { await frame.locator('.qropts summary').click(); };
  await page.goto(`${BASE}/wifi-qr-code/`);
  await frame.locator('.qrbox img').waitFor();
  check('QR pages: styling and the encoded text start folded away under the code', (await frame.locator('.qropts').evaluate((d) => !d.open)) && !(await frame.getByText('WIFI:T:WPA;S:Cafe-Guest;').isVisible()));
  await qrOpts();
  await frame.getByText('WIFI:T:WPA;S:Cafe-Guest;').waitFor();
  check('Wi-Fi QR page: opens on Wi-Fi, with the network and password in the code', /WIFI:T:WPA;S:Cafe-Guest;P:sample-pass-2026;/.test(await frame.locator('#app').innerText()), await frame.locator('#app').innerText());
  await page.goto(`${BASE}/whatsapp-qr-code/`);
  await frame.locator('#wanum').waitFor();
  await qrOpts();
  await frame.locator('#wanum').fill('+44 (0)20 7946 0000');
  check('WhatsApp QR page: the number becomes international digits only (the (0) dropped), and the message is encoded', (await frame.locator('#app').innerText()).includes('https://wa.me/442079460000?text=Hi!%20I%20would%20like%20to%20book%20a%20table.'), await frame.locator('#app').innerText());
  await frame.locator('#wanum').fill('020 7946 0000');
  check('WhatsApp QR page: a number without a country code is flagged', /Start the number with \+ and the country code/.test(await frame.locator('#app').innerText()));
  await page.goto(`${BASE}/vcard-qr-code/`);
  await frame.locator('.qrbox img').waitFor();
  await qrOpts();
  await frame.getByText('BEGIN:VCARD').waitFor();
  check('vCard QR page: opens on Contact, with a vCard in the code', /BEGIN:VCARD[\s\S]*Example Bakery/.test(await frame.locator('#app').innerText()));

  // ---------- Fancy text ----------
  await page.goto(`${BASE}/fancy-text-generator/`);
  await frame.locator('#in').fill('Hello 2027');
  const style = (n) => frame.locator(`[data-style="${n}"]`).innerText();
  check('Fancy text: bold, script with its special letters, and upside down', (await style('Bold')) === '𝐇𝐞𝐥𝐥𝐨 𝟐𝟎𝟐𝟕' && (await style('Script')) === 'ℋℯ𝓁𝓁ℴ 2027' && (await style('Upside down')) === 'ㄥᄅ0ᄅ ollǝH', `${await style('Bold')} | ${await style('Script')} | ${await style('Upside down')}`);

  // ---------- PDF metadata and flattening ----------
  await page.goto(`${BASE}/remove-pdf-metadata/`);
  await frame.getByText('Sam Example').first().waitFor();
  const [metaDl] = await Promise.all([page.waitForEvent('download'), frame.getByRole('button', { name: 'Remove all metadata' }).click()]);
  const metaPdf = await readFile(await metaDl.path());
  check('Remove PDF metadata: the saved file reads back clean, and the old author is not in its bytes', /No metadata/.test(await frame.locator('#app').innerText()) && !metaPdf.includes('Sam Example') && !metaPdf.includes('Example Word Processor'), metaDl.suggestedFilename());
  await page.goto(`${BASE}/flatten-pdf/`);
  await frame.locator('#flatten').waitFor();
  check('Flatten PDF page: starts with Flatten ticked', await frame.locator('#flatten').isChecked());

  // ---------- Invoice generator ----------
  await page.goto(`${BASE}/invoice-generator/`);
  await frame.getByText('Total due (CAD)').waitFor();
  // 1800 + 6.5 × 85 + 3 × 29 = 2439.50; HST 13% = 317.135, rounded once to 317.14; total 2756.64.
  check('Invoice generator: line totals, tax rounded once, and the total, in exact cents', /\$2,439\.50/.test(await frame.locator('#app').innerText()) && /\$317\.14/.test(await frame.locator('#app').innerText()) && /\$2,756\.64/.test(await frame.locator('#app').innerText()), await frame.locator('#app').innerText());
  const [invDl] = await Promise.all([page.waitForEvent('download'), frame.getByRole('button', { name: 'Download PDF invoice' }).click()]);
  // The page text, with compressed streams inflated.
  const pdfText = (buf) => {
    const raw = buf.toString('latin1');
    let out = raw;
    for (const m of raw.matchAll(/stream\r?\n/g)) {
      const start = m.index + m[0].length, end = raw.indexOf('endstream', start);
      try { out += inflateSync(buf.subarray(start, end)).toString('latin1'); } catch { /* not compressed */ }
    }
    return out;
  };
  const invPdf = pdfText(await readFile(await invDl.path()));
  await frame.locator('#discount').fill('100');
  const [discDl] = await Promise.all([page.waitForEvent('download'), frame.getByRole('button', { name: 'Download PDF invoice' }).click()]);
  const discPdf = pdfText(await readFile(await discDl.path()));
  check('Invoice generator: a discount prints as a negative amount the PDF fonts can show', discPdf.includes('(-$100.00)') && !discPdf.includes('?$'), (discPdf.match(/\([^)]*100\.00\)/g) || []).join(' '));
  await frame.locator('#discount').fill('');
  // Start blank is offered until you type anything (then it could clear your own words).
  await page.goto(`${BASE}/invoice-generator/`);
  await frame.getByText('Total due (CAD)').waitFor();
  await frame.getByRole('button', { name: 'Start blank' }).click();
  const blankText = await frame.locator('#app').innerText();
  check('Invoice generator: Start blank clears the made-up details and lines, keeping one empty line', !/Example Studio|Sample Client|Website design/.test(await frame.locator('#app').evaluate((a) => [...a.querySelectorAll('input, textarea')].map((i) => i.value).join(' '))) && (await frame.locator('.invtable tbody tr').count()) === 1 && (await frame.getByRole('button', { name: 'Start blank' }).count()) === 0, blankText.slice(0, 200));
  check('Invoice generator: the PDF is named after the invoice and carries the total', invDl.suggestedFilename() === 'invoice-INV-0001.pdf' && invPdf.startsWith('%PDF') && invPdf.includes('(Total due \\(CAD\\))') && invPdf.includes('($2,756.64)'), invDl.suggestedFilename());

  // ---------- Continue in another tool ("Open in") ----------
  await page.goto(`${BASE}/images-to-pdf/`);
  await frame.getByRole('button', { name: /Make PDF/ }).waitFor();
  await frame.getByRole('button', { name: /Make PDF/ }).click();
  await page.locator('p.saved a', { hasText: 'Compress PDF' }).waitFor();
  await page.locator('p.saved a', { hasText: 'Compress PDF' }).click();
  await page.waitForURL(/\/compress-pdf\/$/);
  await frame.getByText('images.pdf').waitFor({ timeout: 15000 }).catch(() => {});
  check('Open in: a PDF made by Images to PDF opens straight in Compress PDF', /images\.pdf/.test(await frame.locator('#app').innerText()) && !page.url().includes('#'), await frame.locator('#app').innerText());
  const left = await page.evaluate(() => new Promise((ok) => { const r = indexedDB.open('stayintab-work', 1); r.onsuccess = () => { const g = r.result.transaction('items').objectStore('items').get('handoff'); g.onsuccess = () => ok(g.result === undefined); }; r.onerror = () => ok(false); }));
  check('Open in: the handed-over file is deleted from browser storage once taken', left);
  await page.goto(`${BASE}/compress-pdf/`);
  await frame.getByText('sample-photos.pdf').first().waitFor();
  check('Open in: opening the tool again without a handover shows its usual sample', !/images\.pdf/.test(await frame.locator('#app').innerText()));

  // ---------- Home: drop a file, pick a tool ----------
  const homePick = async (name, mimeType, body) => {
    await page.goto(`${BASE}/`);
    const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.locator('.pickfile').click()]);
    await fc.setFiles({ name, mimeType, buffer: Buffer.from(body) });
    await page.waitForFunction((n) => document.querySelector('.picks .what')?.textContent.startsWith(n + ' ·'), name);
    return { what: await page.locator('.picks .what').textContent(), cards: await page.locator('.picklist .card').evaluateAll((a) => a.map((x) => x.dataset.slug)) };
  };
  const mt940 = ':20:STMT-HOME-1\n:25:DE89370400440532013000\n:28C:1/1\n:60F:C261227EUR10000,00\n:61:2612271227D500,00NTRFNONREF\n:62F:C261227EUR9500,00\n';
  let hp = await homePick('statement.txt', 'text/plain', mt940);
  check('Home drop: an MT940 statement named .txt is recognised and its tool comes first', hp.cards[0] === 'mt940-to-csv' && /MT940 bank statement/.test(hp.what) && !hp.cards.includes('csv-to-excel'), JSON.stringify(hp));
  await page.locator('.picklist .card.best').click();
  await page.waitForURL(/\/mt940-to-csv\/$/);
  await frame.locator('textarea').first().waitFor();
  await page.waitForFunction(() => document.querySelector('.netwatch')?.hidden === false, null, { timeout: 15000 }).catch(() => {});
  check('Home drop: the statement opens in MT940 to CSV', (await frame.locator('textarea').first().inputValue()).includes('STMT-HOME-1'));
  check('Request list: after your data arrives, the page says no requests were made', (await page.locator('.netwatch summary').textContent()) === 'No requests since you added your data');
  const src = await page.locator('.report a').evaluateAll((a) => a.map((x) => x.getAttribute('href')));
  check('Source links: the tool screen and its engine on GitHub', src.some((h) => h.endsWith('/blob/main/site/public/sandbox/tools/mt940-to-csv.js')) && src.some((h) => h.endsWith('/blob/main/crates/sit-swift')), JSON.stringify(src));
  hp = await homePick('pain.xml', 'text/xml', '<?xml version="1.0"?><Document xmlns="urn:iso:std:iso:20022:tech:xsd:pain.001.001.09"><CstmrCdtTrfInitn/></Document>');
  check('Home drop: a pain.001 file points to the pain.001 validator, not other payments viewers', hp.cards[0] === 'pain-001-validator' && hp.cards.includes('xml-formatter') && !hp.cards.includes('iso20022-viewer'), JSON.stringify(hp));
  hp = await homePick('notes.txt', 'text/plain', 'just some notes\nand another line\n');
  check('Home drop: plain text gets text tools, no CSV or payments tools', hp.cards.includes('case-converter') && !hp.cards.some((c) => /csv|mt940|ach|cpa|mt103/.test(c)), JSON.stringify(hp));
  hp = await homePick('table.txt', 'text/plain', 'a,b,c\n1,2,3\n4,5,6\n');
  check('Home drop: a table saved as .txt also gets the CSV tools', hp.cards.includes('csv-json') && hp.cards.includes('csv-to-excel'), JSON.stringify(hp));
  // A tool with several panels takes the file into the panel on screen, not a hidden one.
  await homePick('rows.csv', 'text/csv', 'email,name\na@example.com,Ann\na@example.com,Ann\n');
  await page.locator('.picklist .card[data-slug=remove-duplicate-rows]').click();
  await page.waitForURL(/\/remove-duplicate-rows\/$/);
  await frame.getByText('rows.csv').waitFor({ timeout: 15000 }).catch(() => {});
  await frame.getByText('1 group of copies').waitFor({ timeout: 5000 }).catch(() => {});
  check('Home drop: Remove duplicate rows opens the file in its own box (not the hidden Merge panel)', (await frame.locator('#app').innerText()).includes('rows.csv') && (await frame.locator('#app').innerText()).includes('1 group of copies'), (await frame.locator('#app').innerText()).slice(0, 300));
  hp = await homePick('photo.heic', 'image/heic', 'x');
  check('Home drop: a file no tool opens says so and offers hash and Base64', /No tool here opens/.test(hp.what) && hp.cards.join() === 'hash-generator,base64', JSON.stringify(hp));
  // A real one-page PDF, built with a correct cross-reference table.
  const onePagePdf = () => {
    const objs = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>', '<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 300]>>'];
    let out = '%PDF-1.4\n';
    const offs = objs.map((o, i) => { const at = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return at; });
    const x = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer<</Size ${objs.length + 1}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF\n`;
    return out;
  };
  await homePick('my-scan.pdf', 'application/pdf', onePagePdf());
  await page.locator('.picklist .card[data-slug=ocr-pdf]').click();
  await page.waitForURL(/\/ocr-pdf\/$/);
  const nameBox = frame.locator('input[aria-label="File name"]');
  await nameBox.waitFor({ timeout: 15000 }).catch(() => {});
  // The file arrives once the tool has settled with its sample: wait for the name to change.
  for (let i = 0; i < 30 && (await nameBox.inputValue().catch(() => '')) !== 'my-scan'; i++) await page.waitForTimeout(500);
  check('PDF workspace: your own file replaces the sample’s name in File name', (await nameBox.inputValue().catch(() => '')) === 'my-scan', await nameBox.inputValue().catch((e) => e.message));
  hp = await homePick('report.pdf', 'application/pdf', '%PDF-1.4');
  check('Home drop: a PDF shows the most used PDF tools first and the rest behind Show more', hp.cards.length === 8 && hp.cards[0] === 'pdf-workspace' && hp.cards.includes('merge-pdf') && /Show \d+ more/.test(await page.locator('.picks .more').textContent()), JSON.stringify(hp));
  const recent = await page.locator('.recent-list a').evaluateAll((a) => a.map((x) => x.getAttribute('href')));
  check('Recently used: the tools opened last, newest first', recent[0] === '/ocr-pdf/' && recent[1] === '/remove-duplicate-rows/' && recent.includes('/mt940-to-csv/') && recent.includes('/compress-pdf/') && await page.locator('.recent').isVisible(), JSON.stringify(recent));
  await page.locator('.recent-clear').click();
  check('Recently used: Clear empties and hides the list', !(await page.locator('.recent').isVisible()) && (await page.evaluate(() => localStorage.getItem('sit-recent'))) === null);
  await page.goto(`${BASE}/json-formatter/`);
  await frame.locator('textarea').first().waitFor();
  check('Request list: hidden until you add your own data', await page.locator('.netwatch').isHidden());
  await frame.locator('textarea').first().click();
  await page.keyboard.type('{"a":1}');
  await page.locator('.netwatch summary').waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
  check('Request list: typing into the tool starts it, with no requests', (await page.locator('.netwatch summary').textContent()) === 'No requests since you added your data');
  // It must not be a fixed message: a request from the page, and one from inside the tool frame
  // (an image, which the frame's policy allows from this site only), are both listed.
  await page.evaluate(() => fetch('/favicon.ico?from=page'));
  await page.frame({ url: (u) => u.pathname === '/sandbox/json-formatter/' }).evaluate(() => { new Image().src = '/favicon.svg?from=frame'; });
  await page.waitForFunction(() => /^2 requests/.test(document.querySelector('.netwatch summary')?.textContent || ''), null, { timeout: 5000 }).catch(() => {});
  const listed = await page.locator('.netwatch .netlist').textContent();
  check('Request list: requests from the page and from the tool frame are both counted and listed', (await page.locator('.netwatch summary').textContent()) === '2 requests since you added your data'
    && listed.includes('/favicon.ico') && listed.includes('/favicon.svg') && listed.includes('site file'), `${await page.locator('.netwatch summary').textContent()} · ${listed}`);

  // ---------- Payments: routing numbers and references ----------
  const text = () => frame.locator('#app').innerText();
  await page.goto(`${BASE}/canadian-routing-number/`);
  await frame.locator('#routing').waitFor();
  await frame.locator('#routing').fill('0003 12345');
  check('Canadian routing number: the electronic form reads as transit 12345, institution 003, with both forms',
    /12345-003/.test(await text()) && /000312345/.test(await text()) && /Royal Bank of Canada/.test(await text()), await text());
  await frame.locator('#routing').fill('123456789');
  check('Canadian routing number: nine digits not starting with 0 are refused, pointing to the US check', /starts with 0/.test(await text()) && /US ABA/.test(await text()));

  await page.goto(`${BASE}/aba-routing-number/`);
  await frame.locator('#aba').waitFor();
  await frame.locator('#aba').fill('123456789');
  check('ABA routing number: a wrong last digit names the right one', /should be 0, not 9/.test(await text()), await text());
  await frame.locator('#aba').fill('0288 8888 0'); // invented, prefix 02, check digit right
  check('ABA routing number: the prefix is explained', /Federal Reserve district 2 \(New York\)/.test(await text()), await text());

  await page.goto(`${BASE}/rf-creditor-reference/`);
  await frame.locator('#own').waitFor();
  await frame.locator('#own').fill('5390 0754 7034');
  check('RF reference: made from the standard’s example body, it gets check digits 18', /RF18 5390 0754 7034/.test(await frame.locator('#app > div:last-child').innerText()), await frame.locator('#app > div:last-child').innerText());
  await frame.locator('#ref').fill('RF18 5390 0754 7043');
  check('RF reference: two swapped characters are caught', /should be \d\d, not 18/.test(await text()), await text());

  await page.goto(`${BASE}/sepa-creditor-identifier/`);
  await frame.locator('#ci').waitFor();
  await frame.locator('#ci').fill('DE98ABC09999999999');
  check('SEPA creditor identifier: the business code is outside the check', /Valid creditor identifier/.test(await text()) && /not part of the check/.test(await text()));
  await frame.locator('#ci').fill('DE98ZZZ09999999998');
  check('SEPA creditor identifier: a mistyped character is caught', /should be \d\d, not 98/.test(await text()), await text());

  // ---------- Payments: ACH file viewer ----------
  await page.goto(`${BASE}/ach-file-viewer/`);
  await frame.locator('#in').waitFor();
  await frame.getByText('Every count and total matches').waitFor();
  check('ACH file viewer: the sample passes and names its entries', /2 batches, 5 entries, credits 4250\.85, debits 425\.50/.test(await text()) && /checking credit \(deposit\)/.test(await text()) && /INVOICE 2026-118/.test(await text()), await text());
  const ach = await frame.locator('#in').inputValue();
  await frame.locator('#in').fill(ach.replace('0000185025', '0000185026'));
  await frame.getByRole('button', { name: 'Check', exact: true }).click();
  check('ACH file viewer: an edited amount fails the batch and file credit totals', /✗ Total credits — control says 4250\.85, entries add up to 4250\.86/.test(await text()), await text());
  await frame.locator('#in').fill(ach.split('\n').map((l) => l.trimEnd()).join('\n'));
  await frame.getByRole('button', { name: 'Check', exact: true }).click();
  check('ACH file viewer: records with their trailing spaces cut off are reported by line', /Line 1: the record has 81 characters; ACH records have exactly 94/.test(await text()), await text());

  // ---------- Payments: SWIFT MT ----------
  await page.goto(`${BASE}/mt940-to-csv/`);
  await frame.getByText('every balance adds up').waitFor();
  check('MT940 to CSV: two chained statements reconcile, the reversal counts as a debit', /2 statements, 5 entries/.test(await text()) && /✓ Statement 363\/1 opens where 362\/1 closed/.test(await text()) && /−100\.00 \(reversal\)/.test(await text()), await text());
  const sta = await frame.locator('#in').inputValue();
  await frame.locator('#in').fill(sta.replace(':62F:C261228EUR9475,50', ':62F:C261228EUR9475,05'));
  await frame.getByRole('button', { name: 'Convert' }).click();
  check('MT940 to CSV: a wrong closing balance and the broken chain are both caught', /✗ Opening balance \+ entries = closing balance/.test(await text()) && /✗ Statement 363\/1 opens where 362\/1 closed/.test(await text()), await text());

  await page.goto(`${BASE}/mt103-viewer/`);
  await frame.getByText('MT103 reads cleanly').waitFor();
  check('MT103 viewer: the sample names payer, payee and the SHA charge rule', /TESTGB2LXXX → DEMOBE22XXX/.test(await text()) && /EXAMPLE CREDITOR SA · account BE00DEMO000000000000/.test(await text()) && /payer and payee each pay/.test(await text()), await text());
  const mt = await frame.locator('#in').inputValue();
  await frame.locator('#in').fill(mt.replace(':71A:SHA', ':71A:BEN').replace('EXAMPLE CREDITOR SA', 'EXAMPLE CRÉDITOR & CO'));
  await frame.getByRole('button', { name: 'View' }).click();
  check('MT103 viewer: BEN without 71F, and characters outside the SWIFT set, are reported', /BEN needs at least one 71F/.test(await text()) && /not allow: & É/.test(await text()), await text());

  await page.goto(`${BASE}/mt103-to-pacs008/`);
  await frame.getByText('to review before sending').waitFor();
  const px = await frame.locator('#out').inputValue();
  check('MT103 to pacs.008: amount, UETR, charge bearer and debtor carry over, and free-text addresses are flagged',
    px.includes('<IntrBkSttlmAmt Ccy="EUR">1250.00</IntrBkSttlmAmt>') && px.includes('<UETR>8a562c67-ca16-48ba-b074-65581be6f001</UETR>') && px.includes('<ChrgBr>SHAR</ChrgBr>') && px.includes('<Nm>EXAMPLE DEBTOR LTD</Nm>')
      && /CBPR\+ no longer accepts address lines alone/.test(await text()), px);

  // ---------- Payments: ISO 20022 focused pages ----------
  await page.goto(`${BASE}/pain-001-validator/`);
  await frame.getByText('No problems found').waitFor();
  check('pain.001 validator: the sample passes with 2 transactions in 1 payment', /2 transactions in 1 payment/.test(await text()), await text());
  const pain = await frame.locator('#in').inputValue();
  await frame.locator('#in').fill(pain.replace('NL93DEMO0123456789', 'NL93DEMO0123456798').replace('<CtrlSum>1500.75</CtrlSum><InitgPty>', '<CtrlSum>1500.70</CtrlSum><InitgPty>'));
  await frame.getByRole('button', { name: 'View' }).click();
  check('pain.001 validator: a mistyped IBAN and a wrong header control sum are caught', /IBAN NL93DEMO0123456798 fails/.test(await text()) && /✗ Header control sum equals sum of amounts/.test(await text()), await text());

  await page.goto(`${BASE}/pain-002-viewer/`);
  await frame.getByText('partly accepted').first().waitFor();
  check('pain.002 viewer: the rejected transfer shows AC04 explained, and status counts match', /AC04: account is closed: Account closed in 2025/.test(await text()) && /✓ Count of RJCT transactions matches the summary/.test(await text()), await text());

  await page.goto(`${BASE}/camt-053-to-csv/`);
  await frame.getByText('Opening balance + booked entries = closing balance').waitFor();
  check('camt.053 to CSV: starts on the statement sample with the CSV export ready', await frame.getByRole('button', { name: 'Export CSV' }).isVisible() && /Entries \(3: 2 credits, 1 debits\)/.test(await text()), await text());
  await frame.getByRole('button', { name: 'camt.054 sample' }).click();
  check('camt.053 to CSV: a camt.054 notification reads as entries without balances', /Notification N-2026-1228-07/.test(await text()) && !/Balances/.test(await text()) && !/cannot be reconciled/.test(await text()), await text());

  // ---------- Payments: CPA 005 ----------
  await page.goto(`${BASE}/cpa-005-file-viewer/`);
  await frame.getByText('Every total matches').waitFor();
  check('CPA 005 viewer: the sample has 3 credits for 4250.85, with TD and Desjardins named', /3 credits for 4250\.85/.test(await text()) && /004 TD/.test(await text()) && /815 Desjardins/.test(await text()) && /2026-12-31/.test(await text()), await text());
  const cpa = await frame.locator('#in').inputValue();
  await frame.locator('#in').fill(cpa.replace('0000185025026365', '0000185125026366'));
  await frame.getByRole('button', { name: 'Check', exact: true }).click();
  check('CPA 005 viewer: an edited amount fails the trailer, and day 366 of 2026 is refused', /✗ Total value of credits — trailer says 4250\.85, payments add up to 4251\.85/.test(await text()) && /Record 2: segment 1: due date "026366" is not a valid 0YYDDD date/.test(await text()), await text());

  // ---------- Time zone converter: the place picker and the site search ----------
  await page.goto(`${BASE}/`);
  await page.locator('#q').fill('timezone');
  check('Site search: "timezone" (no space) finds the Time zone converter first', (await page.locator('.results a').first().textContent()).includes('Time zone converter'), await page.locator('.results').innerText());
  await page.goto(`${BASE}/time-zone-converter/`);
  await frame.getByText('Times shown for').waitFor();
  const tzAdd = frame.getByRole('combobox', { name: 'Add a city or time zone' });
  // Adding opens from the + card; once open, the box stays until it is left empty.
  const tzOpen = async () => { if (!(await tzAdd.isVisible())) await frame.getByRole('button', { name: 'Add a city or country' }).click(); };
  const tzOpts = async (q) => {
    await tzOpen();
    await tzAdd.click();
    await tzAdd.fill(q);
    return frame.locator('[role=listbox]:visible [role=option]').evaluateAll((l) => l.map((x) => x.innerText.replace(/\s+/g, ' ').trim()));
  };
  check('Time zones: places are added from a + card after the others', await frame.locator('.tzcards > .tzadd').isVisible() && !(await tzAdd.isVisible()));
  await tzOpen();
  const tzPopular = await frame.locator('[role=listbox]:visible [role=option]').count();
  check('Time zones: the empty box lists popular places to choose from', tzPopular >= 10, String(tzPopular));
  const tzQ = {};
  for (const q of ['bangalore', 'ist', 'newyork', 'sao paulo', 'germany', 'california', 'pst', '+5:30', 'america/toronto', 'kiev']) tzQ[q] = (await tzOpts(q))[0] || '';
  check('Time zones: cities by old names, without spaces or accents, countries and states are found', /^Bengaluru India/.test(tzQ.bangalore) && /^New York United States/.test(tzQ.newyork) && /^São Paulo Brazil/.test(tzQ['sao paulo']) && /^Germany Country/.test(tzQ.germany) && /^California United States/.test(tzQ.california) && /^Toronto Canada/.test(tzQ['america/toronto']) && /^Kyiv Ukraine/.test(tzQ.kiev), JSON.stringify(tzQ));
  check('Time zones: abbreviations and offsets are found, IST first as India', /^IST India Standard Time/.test(tzQ.ist) && /^PT Pacific Time/.test(tzQ.pst) && /UTC\+5:30/.test(tzQ['+5:30']), JSON.stringify(tzQ));
  const tzIst = await tzOpts('ist');
  check('Time zones: each meaning of IST is listed', tzIst.some((o) => /Irish/.test(o)) && tzIst.some((o) => /Israel/.test(o)), JSON.stringify(tzIst.slice(0, 4)));
  await tzOpts('mumbai');
  await tzAdd.press('Enter');
  await tzOpts('pst');
  await tzAdd.press('ArrowDown');
  await tzAdd.press('ArrowUp');
  await tzAdd.press('Enter');
  const tzCards = await frame.locator('.tzcard:not(.tzadd)').evaluateAll((c) => c.map((x) => x.innerText.split('\n')[0]));
  check('Time zones: Enter and the arrow keys add places, shown by name', tzCards.includes('Mumbai') && tzCards.includes('Pacific Time') && await frame.locator('.tzadd .tzaddbtn').isVisible(), JSON.stringify(tzCards));
  const tzSrc = frame.getByRole('combobox', { name: 'Time zone of the time above' });
  await tzSrc.click();
  await tzSrc.fill('tokyo');
  await frame.locator('[role=listbox]:visible [role=option]').first().click();
  check('Time zones: choosing the source place converts from it', (await tzSrc.inputValue()) === 'Tokyo, Japan' && /Tokyo time\.|in Tokyo/.test(await text()), await tzSrc.inputValue());
  await tzSrc.click();
  await tzSrc.fill('zzzz');
  await tzSrc.press('Escape');
  check('Time zones: Escape puts back the chosen place', (await tzSrc.inputValue()) === 'Tokyo, Japan', await tzSrc.inputValue());
  await frame.getByRole('button', { name: 'Remove Mumbai' }).click();
  const tzLeft = await frame.locator('.tzcard:not(.tzadd)').evaluateAll((c) => c.map((x) => x.innerText.split('\n')[0]));
  check('Time zones: the × on a card removes that place only, and your own zone has none', !tzLeft.includes('Mumbai') && tzLeft.includes('Pacific Time') && (await frame.locator('.tzcard').first().locator('.tzx').count()) === 0, JSON.stringify(tzLeft));
  // ---------- Shared: sample text, chosen tabs, dropping a file, the report line ----------
  const sbx = () => page.frames().find((x) => x.url().includes('/sandbox/'));
  await page.goto(`${BASE}/word-counter/`);
  await frame.locator('#text').waitFor();
  await frame.locator('#text').click();
  await page.keyboard.type('hello brave world');
  check('Sample text: typing after the first click replaces the sample, not adds to it', (await frame.locator('#text').inputValue()) === 'hello brave world', await frame.locator('#text').inputValue());
  await frame.locator('#text').click();
  await page.keyboard.press('End');
  await page.keyboard.type(' again');
  check('Sample text: your own text is edited as usual', (await frame.locator('#text').inputValue()) === 'hello brave world again', await frame.locator('#text').inputValue());
  check('Report line: a space between "Tell us." and "Read the code"', /Tell us\. Read the code/.test(await page.locator('p.report').innerText()), await page.locator('p.report').innerText());
  await page.goto(`${BASE}/find-and-replace/`);
  await frame.locator('#find').waitFor();
  await frame.locator('#find').click();
  await page.keyboard.type('apples');
  check('Find and replace: your own Find clears the sample Replace (a new line)', (await frame.locator('#find').inputValue()) === 'apples' && (await frame.locator('#repl').inputValue()) === '', await frame.locator('#repl').inputValue());
  const dropOn = (name, type, body) => sbx().evaluate(([n, t, b]) => {
    const dt = new DataTransfer(); dt.items.add(new File([b], n, { type: t }));
    const app = document.getElementById('app');
    app.dispatchEvent(new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true }));
    app.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
  }, [name, type, body]);
  await dropOn('mine.txt', 'text/plain', 'dropped text here');
  await frame.locator('#in').evaluate((t) => new Promise((ok) => { const go = () => (t.value === 'dropped text here' ? ok() : setTimeout(go, 50)); go(); setTimeout(ok, 3000); }));
  check('Dropping a file: a single-file tool opens a dropped file it accepts', (await frame.locator('#in').inputValue()) === 'dropped text here', await frame.locator('#in').inputValue());
  await dropOn('picture.png', 'image/png', 'x');
  check('Dropping a file: one it does not accept is named and refused', /picture\.png is not a file this tool opens/.test(await text()), (await text()).slice(0, 200));
  await page.goto(`${BASE}/dice-roller/`);
  await frame.locator('button[aria-pressed=true]').first().waitFor();
  const tabLook = await sbx().evaluate(() => {
    const sel = document.querySelector('button[aria-pressed=true]'), go = document.querySelector('button.primary');
    return { selPrimary: sel.classList.contains('primary'), selBg: getComputedStyle(sel).backgroundColor, goBg: getComputedStyle(go).backgroundColor };
  });
  check('Tabs: the chosen tab is styled apart from the main action button', !tabLook.selPrimary && tabLook.selBg !== tabLook.goBg, JSON.stringify(tabLook));

  // ---------- Batch 3: everyday tools ----------
  // Keys pressed on the page around the tool reach it, and the time shows in the tab's title.
  await page.goto(`${BASE}/stopwatch/`);
  await frame.getByText('Stopwatch ready').waitFor();
  await page.locator('h1').click();
  await page.keyboard.press(' ');
  await frame.getByRole('button', { name: 'Stop', exact: true }).waitFor({ timeout: 5000 }).catch(() => {});
  const swRunning = await frame.getByRole('button', { name: 'Stop', exact: true }).count();
  await page.waitForTimeout(1200);
  await page.keyboard.press('l');
  await frame.locator('.results tbody tr').first().waitFor({ timeout: 3000 }).catch(() => {});
  const title = await page.title();
  check('Stopwatch: Space and L pressed on the page start it and record a lap; the tab title shows the time',
    swRunning === 1 && (await frame.locator('.results tbody tr').count()) === 1 && /^\d\d:\d\d · /.test(title), `${swRunning} ${title}`);
  check('Stopwatch: no sound settings, which mean nothing here', !(await frame.getByText('Sound when time is up').isVisible()));
  await page.keyboard.press(' ');
  await page.waitForFunction(() => !/^\d\d:\d\d · /.test(document.title), null, { timeout: 3000 }).catch(() => {});
  check('Stopwatch: stopping it puts the tab title back', !/^\d\d:\d\d · /.test(await page.title()), await page.title());
  await page.goto(`${BASE}/online-timer/`);
  await frame.locator('#dur').fill('0');
  await frame.locator('#dur').press('Enter');
  check('Timer: zero is refused with a reason', /longer than 0/.test(await text()), (await text()).slice(0, 200));

  await page.goto(`${BASE}/typing-test/`);
  await frame.getByText('Start typing to begin').waitFor();
  await page.locator('h1').click();
  await page.keyboard.type('Th', { delay: 150 });
  await frame.getByText('Keep going').waitFor({ timeout: 5000 }).catch(() => {});
  check('Typing test: typing straight away, before clicking the box, starts the test', (await frame.locator('#typing').inputValue()) === 'Th', await frame.locator('#typing').inputValue());

  await page.goto(`${BASE}/flip-a-coin/`);
  await frame.locator('.coin').waitFor();
  const coinStart = { face: await frame.locator('.coin').innerText(), results: await frame.getByRole('heading', { name: 'Results' }).isVisible(), reset: await frame.getByRole('button', { name: 'Reset the count' }).isVisible() };
  check('Coin: before the first flip, nothing looks like a result', coinStart.face === "?" && !coinStart.results && !coinStart.reset, JSON.stringify(coinStart));
  await frame.locator('.coin').click();
  const face = await frame.locator('.coin').innerText();
  check('Coin: tapping the coin flips it, and it says Heads or Tails', /^(Heads|Tails)$/.test(face) && await frame.getByRole('button', { name: 'Reset the count' }).isVisible(), face);
  await frame.getByRole('button', { name: 'Roll dice' }).click();
  check('Dice: the coin’s results are not listed under the dice', (await frame.locator('.rnd-history li:visible').count()) === 0);
  await frame.locator('.dice').click();
  await frame.getByRole('button', { name: 'Flip a coin' }).click();
  check('Coin: switching to the dice and back keeps the coin’s results', (await frame.locator('.rnd-history li:visible').count()) === 1);

  await page.goto(`${BASE}/barcode-generator/`);
  await frame.locator('#data').fill('123456789012');
  await frame.getByRole('button', { name: 'Code 128' }).click();
  check('Barcode: changing the type keeps what you typed', (await frame.locator('#data').inputValue()) === '123456789012');
  await frame.getByRole('button', { name: 'EAN-8' }).click();
  check('Barcode: a number the type cannot take shows no broken picture', !(await frame.locator('img.barcode').isVisible()) && /EAN-8|digits/i.test(await text()));

  await page.goto(`${BASE}/merge-csv/`);
  await frame.locator('.files .fn').first().waitFor();
  const csvFile = (name, body) => ({ name, mimeType: 'text/csv', buffer: Buffer.from(body) });
  await frame.locator('input[type=file][multiple]').setInputFiles(csvFile('one.csv', 'a,b\r\n1,2\r\n'));
  await frame.getByText('one.csv is in').waitFor();
  await frame.locator('input[type=file][multiple]').setInputFiles(csvFile('two.csv', 'a,b\r\n3,4\r\n'));
  await frame.getByText('2 files →').waitFor({ timeout: 5000 }).catch(() => {});
  const names = await frame.locator('.files .fn').allInnerTexts();
  check('Merge CSV: files picked one at a time are added, and the sample goes', names.join() === 'one.csv,two.csv', names.join());
  await frame.getByRole('button', { name: 'Remove one.csv' }).click();
  check('Merge CSV: × takes one file out', (await frame.locator('.files .fn').allInnerTexts()).join() === 'two.csv');

  await page.goto(`${BASE}/qr-scanner/`);
  await frame.getByText('QR code found').waitFor();
  check('QR scanner: a Wi-Fi code offers Copy password, and the sample says it is an example',
    await frame.getByRole('button', { name: 'Copy password' }).isVisible() && /Example: 1 QR code found/.test(await text()));

  await page.goto(`${BASE}/mp3-cutter/`);
  await frame.locator('#start').fill('0:01.0'); await frame.locator('#start').dispatchEvent('change');
  await frame.getByRole('button', { name: 'Start later by 0.1 seconds' }).click();
  check('MP3 cutter: +0.1 moves the start a tenth of a second', (await frame.locator('#start').inputValue()) === '0:01.1', await frame.locator('#start').inputValue());

  await page.goto(`${BASE}/everyday-tools/`);
  const groups = await page.locator('.hubgroup h2').allInnerTexts();
  check('Everyday hub: tools are grouped, and Stopwatch has its own card', groups.length >= 5 && await page.locator('.hubgroup a.card[href="/stopwatch/"]').count() === 1, groups.join(' | '));

  // ---------- Remaining UX items ----------
  await page.goto(`${BASE}/wifi-qr-code/`);
  const sign = await download(() => frame.getByRole('button', { name: 'Download a sign to print' }).click());
  check('Wi-Fi QR: a printable sign downloads as a PNG', sign.name === 'wifi-sign-Cafe-Guest.png' && sign.bytes.subarray(1, 4).toString() === 'PNG', sign.name);
  await frame.getByRole('button', { name: 'Link', exact: true }).click();
  check('QR code: the sign is offered for Wi-Fi only', !(await frame.getByRole('button', { name: 'Download a sign to print' }).isVisible()));

  await page.goto(`${BASE}/invoice-generator/`);
  await frame.locator('.invpreview > summary').click();
  await sleep(500);
  const inked = await frame.locator('.invcanvas').evaluate((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 16) if (d[i] < 128) n++; return { w: c.width, n }; });
  check('Invoice: Preview draws the first page', inked.w > 200 && inked.n > 200, JSON.stringify(inked));

  // The page puts the tool's frame into fullscreen when the tool asks (frames may not themselves).
  await page.goto(`${BASE}/stopwatch/`);
  await frame.getByRole('button', { name: 'Fullscreen' }).waitFor({ timeout: 5000 }).catch(() => {});
  if (await frame.getByRole('button', { name: 'Fullscreen' }).isVisible()) {
    await frame.getByRole('button', { name: 'Fullscreen' }).click();
    await page.waitForFunction(() => document.fullscreenElement?.matches('iframe[data-tool-frame]'), null, { timeout: 3000 }).catch(() => {});
    await sleep(300);
    const fs = { page: await page.evaluate(() => !!document.fullscreenElement?.matches('iframe[data-tool-frame]')), tool: await frame.locator('#app.tmr-fs').count() };
    check('Stopwatch: Fullscreen fills the screen with the time and its buttons', fs.page && fs.tool === 1, JSON.stringify(fs));
    let exitClick = 'clicked';
    await frame.getByRole('button', { name: 'Exit fullscreen' }).click({ timeout: 5000 }).catch((e) => { exitClick = e.message.split('\n')[0]; });
    await page.waitForFunction(() => !document.fullscreenElement, null, { timeout: 5000 }).catch(() => {});
    await frame.locator('#app:not(.tmr-fs)').waitFor({ timeout: 3000 }).catch(() => {});
    const fsAfter = { page: await page.evaluate(() => !!document.fullscreenElement), tool: await frame.locator('#app.tmr-fs').count(), exitClick };
    check('Stopwatch: Exit fullscreen ends it', !fsAfter.page && fsAfter.tool === 0, JSON.stringify(fsAfter));
  } else if (ENGINE === 'chromium') check('Stopwatch: Fullscreen is offered', false);

  await page.goto(`${BASE}/word-counter/`);
  await frame.locator('textarea').first().fill('ledger ledger balance invoice');
  await sleep(300);
  check('Word counter: keyword density lists only words used more than once', (await frame.locator('table td:first-child').allInnerTexts()).join() === 'ledger', (await frame.locator('table td:first-child').allInnerTexts()).join());

  await page.goto(`${BASE}/find-and-replace/`);
  check('Find and replace: the boxes have visible labels', await frame.getByLabel('Find', { exact: true }).count() === 1 && await frame.getByLabel('Replace with').count() === 1);

  await page.goto(`${BASE}/compare-csv/`);
  await frame.locator('#old').waitFor();
  await frame.locator('.csvsrc').nth(1).evaluate((el) => {
    const dt = new DataTransfer(); dt.items.add(new File(['id,name\r\n9,Dropped\r\n'], 'newer.csv', { type: 'text/csv' }));
    el.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
  });
  await sleep(300);
  check('Compare CSV: a file dropped on the second box goes into that box', (await frame.locator('#new').inputValue()).includes('Dropped') && !(await frame.locator('#old').inputValue()).includes('Dropped'));

  // The camera: the page opens it for the QR scanner and passes the pictures in. Fake cameras
  // exist in Chromium and Firefox only.
  if (ENGINE !== 'webkit') {
    const camBrowser = ENGINE === 'chromium'
      ? await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] })
      : await firefox.launch({ firefoxUserPrefs: { 'media.navigator.streams.fake': true, 'media.navigator.permission.disabled': true } });
    const camPage = await (await camBrowser.newContext(ENGINE === 'chromium' ? { permissions: ['camera'] } : {})).newPage();
    const camFrame = camPage.frameLocator('iframe[data-tool-frame]');
    await camPage.goto(`${BASE}/qr-scanner/`);
    await camFrame.getByText('QR code found').waitFor();
    await camFrame.getByRole('button', { name: 'Use camera' }).click();
    await camFrame.locator('.qrcambox').waitFor({ timeout: 8000 }).catch(() => {});
    const shown = await camFrame.locator('.qrcambox canvas').evaluate((c) => c.width > 0).catch(() => false);
    await camFrame.getByRole('button', { name: 'Stop camera' }).click().catch(() => {});
    await sleep(300);
    check('QR scanner: Use camera shows the live picture, and Stop ends it', shown && await camFrame.locator('.qrcambox').isHidden() && await camFrame.getByRole('button', { name: 'Use camera' }).isVisible());
    await camBrowser.close();
  }

  // ---------- PDF first screen: drop box, size chips, one drop = one copy ----------
  const onePdf = Buffer.from('JVBERi0xLjQKMSAwIG9iago8PC9UeXBlL0NhdGFsb2cvUGFnZXMgMiAwIFI+PgplbmRvYmoKMiAwIG9iago8PC9UeXBlL1BhZ2VzL0tpZHNbMyAwIFJdL0NvdW50IDE+PgplbmRvYmoKMyAwIG9iago8PC9UeXBlL1BhZ2UvUGFyZW50IDIgMCBSL01lZGlhQm94WzAgMCAyMDAgMjAwXT4+CmVuZG9iagp4cmVmCjAgNAowMDAwMDAwMDAwIDY1NTM1IGYgCjAwMDAwMDAwMDkgMDAwMDAgbiAKMDAwMDAwMDA1NCAwMDAwMCBuIAowMDAwMDAwMTA1IDAwMDAwIG4gCnRyYWlsZXIKPDwvU2l6ZSA0L1Jvb3QgMSAwIFI+PgpzdGFydHhyZWYKMTcwCiUlRU9GCg==', 'base64');
  await page.goto(`${BASE}/pdf-workspace/`);
  await frame.getByText('Your PDF: 5 pages from 2 files.').waitFor();
  check('PDF workspace: opens on a drop box, with the sample marked as an example', await frame.locator('.dropzone').isVisible() && /Example/i.test(await frame.locator('.sit-example').innerText()));
  await sbx().evaluate((b64) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const dt = new DataTransfer(); dt.items.add(new File([bytes], 'one.pdf', { type: 'application/pdf' }));
    document.getElementById('app').dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
  }, onePdf.toString('base64'));
  await frame.getByText(/Your PDF: 1 page/).waitFor({ timeout: 8000 }).catch(() => {});
  const wsLine = await text().then((t) => (t.match(/Your PDF:[^\n]*/) || [''])[0]);
  check('PDF workspace: a dropped PDF is added once (it used to be added twice)', /^Your PDF: 1 page\b(?! from)/.test(wsLine), wsLine);
  check('PDF workspace: once your file is in, the drop box gives way to the Add PDFs bar', !(await frame.locator('.dropzone').isVisible()) && await frame.getByRole('button', { name: 'Add PDFs' }).isVisible());

  await page.goto(`${BASE}/merge-pdf/`);
  await frame.locator('.dropzone').waitFor();
  const bigBox = await frame.locator('.dropzone').evaluate((e) => e.offsetHeight);
  await frame.locator('input[type=file][multiple]').first().setInputFiles({ name: 'one.pdf', mimeType: 'application/pdf', buffer: onePdf });
  await frame.getByText('one.pdf').first().waitFor();
  const slimBox = await frame.locator('.dropzone').evaluate((e) => e.offsetHeight);
  check('Merge PDF: the drop box shrinks to a slim bar after your own file, and Clear appears', slimBox < bigBox / 2 && await frame.getByRole('button', { name: 'Clear' }).isVisible(), `${bigBox} -> ${slimBox}`);

  await page.goto(`${BASE}/compress-pdf/`);
  await frame.getByText('pictures recompressed').waitFor({ timeout: 30000 });
  await frame.getByRole('button', { name: '500 KB', exact: true }).click();
  await frame.getByText(/Under 500 KB/).waitFor({ timeout: 30000 }).catch(() => {});
  check('Compress PDF: a size chip sets the target and is shown as chosen', /Under 500 KB/.test(await text()) && (await frame.getByRole('button', { name: '500 KB', exact: true }).getAttribute('aria-pressed')) === 'true', (await text()).slice(0, 300));
  await page.goto(`${BASE}/compress-pdf-to-100kb/`);
  await frame.getByRole('button', { name: '100 KB', exact: true }).waitFor();
  check('Compress PDF to 100 KB: opens with the 100 KB chip chosen', (await frame.getByRole('button', { name: '100 KB', exact: true }).getAttribute('aria-pressed')) === 'true');

  check('no script errors', errors.length === 0, errors.join('\n   '));
  await browser.close();
} finally {
  server.kill();
}
console.log(failed ? `[${ENGINE}] ${failed} failed` : `[${ENGINE}] all passed`);
process.exit(failed ? 1 : 0);
