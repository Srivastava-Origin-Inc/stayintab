// Every tool, in menu order, with the groups they belong to. Each tool's page copy and Guide live in
// its own file, catalog/<group>/<slug>.ts (listed in catalog/index.ts), so every tool page has the
// same structure. Help text is our own writing. Sample data on every page is invented.

import { entries } from './catalog/index.ts';
import type { Hub, Tool } from './types.ts';
export type { Hub, Tool } from './types.ts';

// Order of the groups in menus and on the home page.
export const hubOrder: Hub[] = ['developer', 'pdf', 'image', 'everyday', 'calculators', 'payments'];

// The most used tools, shown first on the home page.
export const popular = ['pdf-workspace', 'merge-pdf', 'compress-pdf', 'sign-pdf', 'compress-image', 'jpg-to-pdf', 'pdf-to-jpg', 'json-formatter', 'qr-code-generator'];

export const tools: Tool[] = entries.map((e) => e.tool);

// Tools shown in menus and grids; format-pair pages are listed under their parent instead.
export const mainTools = () => tools.filter((t) => !t.variantOf);
export const variantsOf = (slug: string) => tools.filter((t) => t.variantOf === slug);

export const bySlug = Object.fromEntries(tools.map((t) => [t.slug, t]));
export const hubs: Record<Hub, { path: string; name: string; h1: string; intro: string }> = {
  developer: {
    path: '/developer-tools/',
    name: 'Developer tools',
    h1: 'Developer tools that run in your browser',
    intro: 'Formatters, validators, compare and hashing. Each runs as WebAssembly in a sandbox with no network access, so what you paste stays in this tab.',
  },
  pdf: {
    path: '/pdf-tools/',
    name: 'PDF tools',
    h1: 'PDF tools that never upload your files',
    intro: 'Merge, split, compress, sign and organize PDFs, or turn pages into images. Nothing is uploaded, so statements, contracts and ID scans stay on your device.',
  },
  image: {
    path: '/image-tools/',
    name: 'Image tools',
    h1: 'Image tools that keep your photos on your device',
    intro: 'Compress, resize, crop and convert images in your browser. Nothing is uploaded, and the copies you save leave out location and camera data.',
  },
  everyday: {
    path: '/everyday-tools/',
    name: 'Everyday tools',
    h1: 'Everyday tools, private by design',
    intro: 'Text and spreadsheet tools, QR codes and barcodes, timers and random pickers, invoices and an MP3 cutter, all working in your browser. What you type stays in this tab.',
  },
  calculators: {
    path: '/calculators/',
    name: 'Calculators',
    h1: 'Calculators that keep your numbers private',
    intro: 'Percentages, ages and dates, unit conversion, time zones, and Canadian mortgage and loan payments, worked out in your browser with the working shown.',
  },
  payments: {
    path: '/payments-tools/',
    name: 'Payments tools',
    h1: 'Payments tools that run offline',
    intro: 'Payment files and messages (ACH, CPA 005, pain.001, camt.053, MT940, MT103), IBANs, BICs, Canadian and US routing numbers, payment references and structured addresses. Built for people who handle payment data and cannot paste it into a website that uploads it.',
  },
};
