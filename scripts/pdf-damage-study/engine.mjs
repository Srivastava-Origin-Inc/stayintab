import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const WORK = process.env.WORK || `${tmpdir()}/sit-pdf-damage`;
// Loads the site's built sit-pdf wasm engine (no-modules build) into Node.
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const PKG = ROOT + 'site/public/sandbox/pkg/sit-pdf';
globalThis.self = globalThis;
vm.runInThisContext(readFileSync(PKG + '/bytes.js', 'utf8'));
vm.runInThisContext(readFileSync(PKG + '/engine.js', 'utf8'));
const wb = vm.runInThisContext('wasm_bindgen');
const b = atob(self.__SIT_WASM); const bytes = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) bytes[i] = b.charCodeAt(i);
await wb({ module_or_path: bytes });
export const api = wb;
