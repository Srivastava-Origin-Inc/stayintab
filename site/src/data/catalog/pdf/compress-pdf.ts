import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'compress-pdf',
  crate: 'sit-pdf',
  glyph: 'PDF↓',
  hub: 'pdf',
  name: 'Compress PDF',
  h1: 'Compress PDF: reduce PDF file size for free',
  title: 'Compress PDF: Reduce PDF File Size Free, No Upload',
  description: 'Make PDFs smaller by recompressing the photos and scans inside them. Three strength levels, text stays sharp and selectable. Runs in your browser, no upload.',
  blurb: 'Shrink PDFs with photos and scans. Text stays sharp.',
  frameHeight: 1290, modules: ['/sandbox/pdfjs-boot.mjs'], worker: true,
  intro: 'Make a PDF small enough to email, upload to a portal with a size limit, or store. Most of a large PDF’s size is usually its pictures: scanned pages, photos, screenshots. This tool recompresses those pictures as JPEG and scales down very large ones, while leaving the text, fonts and vector drawings exactly as they were, so text stays sharp and selectable. Pick Smallest file, Balanced or Best quality and see the size before and after; each picture is replaced only when the new version is clearly smaller. The PDF is compressed inside your browser and never uploaded, which matters for the documents people most often need to shrink: tax returns, bank statements, signed contracts and ID scans.',
  steps: [
    'Click Open PDFs and choose one PDF, or several to compress them all at once. A sample with large photos is loaded so you can try it first.',
    'Choose a level: Smallest file, Balanced or Best quality.',
    'Check the size after compression, and compare the original and compressed pages side by side, zoomed in.',
    'Click Download compressed PDF, or, for several, download each one or all of them as a ZIP.',
  ],
  table: {
    caption: 'Which level to choose',
    head: ['Level', 'Use it for'],
    rows: [
      ['Smallest file', 'Email attachments and upload limits such as 2 MB or 5 MB'],
      ['Balanced', 'Everyday documents: looks the same on screen, prints well'],
      ['Best quality', 'Photo-heavy documents you will print or zoom into'],
    ],
  },
  faq: [
    ['Can I compress several PDFs at once?', 'Yes. Choose or drop several PDFs together: each is compressed with the same level or target size, listed with its size before and after, and you can download them one by one or all together as a ZIP.'],
    ['Is my PDF uploaded?', 'No. It is read, compressed and written by WebAssembly inside this tab, which is blocked from making network requests.'],
    ['Why did my PDF hardly shrink?', 'Text, fonts and vector drawings are already compact, so a PDF made mostly of text has little to gain. The biggest savings come from scanned documents and PDFs with photos.'],
    ['Will the text still be selectable?', 'Yes. Only pictures are recompressed. Text, links and form layout are kept as they were.'],
    ['Can it compress a password-protected PDF?', 'Not until a copy without the password is saved: open it in a PDF reader with the password and save or print a new copy.'],
  ],
  related: ['merge-pdf', 'pdf-to-jpg', 'compress-image', 'grayscale-pdf'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'What gets smaller, and what does not',
    p: [
      'A PDF is a container of pages, fonts, drawings and pictures. Text and vector drawings are stored as compact instructions, so they are rarely the reason a file is large. Pictures are: a single page scanned at 300 dpi in colour can take several megabytes, and phone photos placed in a document are often far larger than they need to be on a page.',
      'This tool finds each picture, decodes it, scales it down if it is larger than the level allows, and writes it again as JPEG at the level’s quality. The new picture replaces the old one only if it is at least ten percent smaller, so pictures that are already compact are left exactly as they were. Unused objects are removed and uncompressed page data is compressed. If the result would still be larger than the original, you get the original back unchanged.',
    ],
  },
  {
    h: 'Pictures that are left alone',
    list: [
      'Black-and-white scans stored as JBIG2 or CCITT fax, which are already extremely small.',
      'CMYK pictures from print workflows, and pictures with unusual colour spaces, which could change colour if recompressed.',
      'Masks, tiny icons and pictures under 64 pixels, where there is nothing to gain.',
      'JPEG 2000 pictures, which need a different encoder.',
    ],
    p: ['Some pictures are kept exactly as they are. The report shows how many were recompressed out of how many were found, so you can see why a file did or did not shrink:'],
  },
  {
    h: 'Privacy',
    p: [
      'The PDFs people compress are often the ones they least want to share: tax returns, payslips, bank and mortgage statements, medical letters, passports and licences scanned for an application. Online compressors upload them to a server. Here the PDF is processed by WebAssembly in a sandboxed frame that is blocked from making any network request, and the compressed copy is saved straight to your device.',
    ],
  },
];
