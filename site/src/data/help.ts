// The longer Guide sections for each tool page, rendered after "How to use it". Each tool's are in
// its own file under catalog/. Our own writing. Statements about tool behaviour match the engine's tests.

import { entries } from './catalog/index.ts';
import type { Section } from './types.ts';
export type { Section } from './types.ts';

export const help: Record<string, Section[]> = Object.fromEntries(entries.map((e) => [e.tool.slug, e.help]));
