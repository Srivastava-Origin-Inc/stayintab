import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'merge-pdf',
  crate: 'sit-pdf',
  glyph: '+PDF',
  hub: 'pdf',
  name: 'Merge PDF',
  h1: 'Merge PDF files: combine PDFs into one, free',
  title: 'Merge PDF Files Free, Without Uploading Them',
  description: 'Combine PDF files into one in your browser. Reorder files, pick pages from each, download instantly. Nothing is uploaded, so it is safe for private documents.',
  blurb: 'Combine PDFs in any order. Pick pages from each.',
  frameHeight: 953, modules: ['/sandbox/pdfjs-boot.mjs'],
  intro: 'Combine several PDF files into one document, in the order you choose. Add files with the button or drop them on the tool, move them up and down, and optionally type which pages to take from each one, such as 1-3 or 2-last. The merged PDF is built inside your browser and saved straight to your device. Most merge sites upload your files to their servers; here they never leave the tab, which matters for bank statements, contracts, tax slips, medical forms and ID scans. Links, text and images in each page are kept as they are, and nothing is added to your pages.',
  steps: [
    'Click Add PDFs, or drop PDF files onto the tool. Two sample files are loaded so you can try it first.',
    'Use the arrows to put the files in order. The first file’s pages come first.',
    'To use only some pages of a file, type them in its box, for example 1-3, 5.',
    'Name the file and click Merge and download.',
  ],
  faq: [
    ['Are my PDFs uploaded?', 'No. The merge runs as WebAssembly in this tab, in a sandbox with no network access. You can disconnect from the internet after the page loads and it still works.'],
    ['Is there a file size or count limit?', 'There is no fixed limit and no daily quota. The practical limit is your device’s memory: a few hundred megabytes in total works on most laptops, less on phones.'],
    ['Can it merge password-protected PDFs?', 'No. Open the file in a PDF reader with the password and save or print a copy without protection first. The tool tells you which file is protected.'],
    ['Will bookmarks and form fields be kept?', 'Page content, links and annotations are kept. The outline (bookmarks) of each source file and interactive form fields may not carry over; fill and flatten forms before merging if you need them.'],
  ],
  related: ['split-pdf', 'images-to-pdf', 'add-page-numbers', 'pdf-workspace'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'How merging works here',
    p: [
      'Each PDF is read inside the page, the pages you chose are copied in order into a new document, and the result is saved to your device. Pages are copied, not printed again, so text stays selectable and searchable, images keep their resolution, and the file size is close to the sum of the parts. Fonts and images shared between pages are carried along, and unused objects are dropped, so the merged file is often slightly smaller than the inputs together.',
      'Page sizes are kept as they were. Merging an A4 document with a US Letter one gives a PDF with both sizes, which every PDF reader handles. Page rotation set in the original is kept too.',
    ],
  },
  {
    h: 'Choosing pages from each file',
    p: ['Leave the box empty to take every page. Otherwise type pages and ranges separated by commas:'],
    list: [
      '1-3, 5 takes pages 1, 2, 3 and 5.',
      '2-last or 2- takes page 2 to the end, which drops a cover page.',
      'last takes only the final page, such as a signature page.',
      '3-1 takes pages in reverse order.',
    ],
  },
  {
    h: 'Files that cannot be merged',
    p: [
      'Password-protected PDFs are refused, because their contents are encrypted. Open the file with its password in your PDF reader, then save or print a copy without protection, and add that copy. PDFs that only have permission restrictions (no password to open) are usually fine.',
      'A damaged or incomplete download may not open; the tool names the file it could not read. Try downloading it again. Files that are not PDFs, such as Word documents, need saving as PDF first.',
    ],
  },
  {
    h: 'Privacy',
    p: [
      'Most online PDF tools upload your files to their servers, keep them for a while and delete them later, by their own account. Here the merge happens in this browser tab: the engine is WebAssembly running in a sandboxed frame that is blocked from making any network request. Open your browser’s developer tools, watch the Network tab while you merge, and you will see no upload. That makes it suitable for tax slips, payslips, bank statements, signed contracts and medical forms.',
    ],
  },
];
