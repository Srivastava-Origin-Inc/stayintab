// Checks, in a real browser, that tools which open files can also save their result:
//  - Base64: encoding a file saves <name>.b64.txt that decodes back to the file,
//  - Hash generator: Save checksums writes BSD-style lines with the right digests,
//  - ISO 20022 viewer: Export CSV writes one row per transaction or entry, and text a
//    spreadsheet would run as a formula is neutralised.
// Run after `npm run build`. Usage: node tests/export.test.mjs
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const PORT = 4329;
const BASE = `http://localhost:${PORT}`;
const FILE = { name: 'sample-data.bin', mimeType: 'application/octet-stream', buffer: Buffer.from([0, 1, 2, 250, 251, 252, 72, 105]) };

const server = spawn('npx', ['astro', 'preview', '--ignore-lock', '--port', String(PORT)], { stdio: 'ignore' });
let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : `\n   ${detail}`}`);
  if (!ok) failed++;
};
try {
  for (let i = 0; i < 50; i++) { try { await fetch(BASE); break; } catch { await sleep(200); } }
  const browser = await chromium.launch();
  const context = await browser.newContext({ acceptDownloads: true });

  const open = async (slug) => {
    const page = await context.newPage();
    // Stand in for any other script on the page (Cloudflare's, ads later): it listens to window
    // messages. Files must not pass that way; they go over the frame's private channel.
    await page.addInitScript(() => {
      window.__seen = [];
      addEventListener('message', (e) => {
        const d = e.data;
        if (d && (d.sitDownload || d instanceof ArrayBuffer || Object.values(d).some((v) => v instanceof ArrayBuffer || (v && v.bytes)))) window.__seen.push(Object.keys(d).join());
      });
    });
    await page.goto(`${BASE}/${slug}/`);
    const frame = page.frameLocator('iframe[data-tool-frame]');
    await frame.locator('#app button').first().waitFor();
    return { page, frame };
  };
  const download = async (page, click) => {
    const [d] = await Promise.all([page.waitForEvent('download'), click()]);
    const seen = await page.evaluate(() => window.__seen);
    check('the file did not pass through window messages', seen.length === 0, seen.join('; '));
    return { name: d.suggestedFilename(), text: (await readFile(await d.path())).toString('utf8') };
  };

  {
    const { page, frame } = await open('base64');
    await frame.locator('input[type=file]').setInputFiles(FILE);
    const d = await download(page, () => frame.getByRole('button', { name: 'Save', exact: true }).click());
    check('Base64: saves the encoded file with its name', d.name === 'sample-data.bin.b64.txt', d.name);
    check('Base64: saved text decodes to the file', Buffer.from(d.text.trim(), 'base64').equals(FILE.buffer), d.text);
    await frame.getByRole('button', { name: 'Decode', exact: true }).click();
    check('Base64: decode mode still offers Save bytes', await frame.getByRole('button', { name: 'Save bytes' }).isVisible());
    await page.close();
  }

  {
    const { page, frame } = await open('hash-generator');
    await frame.locator('input[type=file]').setInputFiles(FILE);
    await frame.getByText('Hashing file sample-data.bin').waitFor();
    const d = await download(page, () => frame.getByRole('button', { name: 'Save checksums' }).click());
    check('Hash: file is named after the hashed file', d.name === 'sample-data.bin.checksums.txt', d.name);
    const want = (alg) => createHash(alg).update(FILE.buffer).digest('hex');
    for (const [tag, alg] of [['MD5', 'md5'], ['SHA256', 'sha256'], ['SHA512', 'sha512'], ['SHA3-256', 'sha3-256']]) {
      const line = `${tag} (sample-data.bin) = ${want(alg)}`;
      check(`Hash: ${tag} line is correct`, d.text.split('\n').includes(line), d.text);
    }
    await page.close();
  }

  {
    const { page, frame } = await open('iso20022-viewer');
    const d = await download(page, () => frame.getByRole('button', { name: 'Export CSV' }).click());
    const rows = d.text.replace(/^﻿/, '').trim().split('\r\n');
    check('ISO 20022: pacs.008 export is named after the message', d.name === 'TEST-20261201-0001-transactions.csv', d.name);
    check('ISO 20022: header plus one row per transaction', rows.length === 3 && rows[0].startsWith('End-to-end ID,Amount,Currency'), rows.join(' | '));
    check('ISO 20022: amounts and parties are in the row', rows[1].startsWith('INV-2026-042,1250.00,CAD,Example Debtor Ltd,TESTCATTXXX'), rows[1]);

    await frame.getByRole('button', { name: 'camt.053 sample' }).click();
    const c = await download(page, () => frame.getByRole('button', { name: 'Export CSV' }).click());
    const crow = c.text.replace(/^﻿/, '').trim().split('\r\n');
    check('ISO 20022: camt.053 exports every entry', c.name === 'STMT-20261202-entries.csv' && crow.length === 4, `${c.name}: ${crow.join(' | ')}`);

    const evil = (await frame.locator('textarea').inputValue()).replace('<Ustrd>Invoice 42</Ustrd>', '<Ustrd>=HYPERLINK("x","y")</Ustrd>');
    await frame.locator('textarea').fill(evil);
    await frame.getByRole('button', { name: 'View', exact: true }).click();
    const e = await download(page, () => frame.getByRole('button', { name: 'Export CSV' }).click());
    check('ISO 20022: formula-like text is neutralised', e.text.includes(`"'=HYPERLINK(""x"",""y"")"`), e.text);

    await frame.locator('textarea').fill('<not xml');
    await frame.getByRole('button', { name: 'View', exact: true }).click();
    check('ISO 20022: no export button for a message that does not parse', await frame.getByRole('button', { name: 'Export CSV' }).isHidden());
    await page.close();
  }
  await browser.close();
} finally {
  server.kill();
}
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
