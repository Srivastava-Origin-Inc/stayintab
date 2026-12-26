import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'sign-pdf', crate: 'sit-pdf', glyph: 'SIGN', hub: 'pdf', name: 'Sign PDF', h1: 'Sign a PDF',
  title: 'Sign PDF Online Free: Type, Draw or Upload a Signature, No Upload',
  description: 'Add your signature to a PDF: type it, draw it or use a photo of it, place it on any page and download. The document never leaves your browser.',
  blurb: 'Type, draw or upload a signature and place it.', frameHeight: 1200, modules: ['/sandbox/pdfjs-boot.mjs'],
  intro: 'Sign a lease, an offer letter, a consent form or an invoice without printing and scanning it. Make your signature by typing your name, drawing it with a mouse, trackpad or finger, or uploading a photo of it on paper, which is cut out from the white background automatically. Place it on any page, drag it into position, resize it, and add today’s date if the form asks for one. The signed PDF is created in your browser and the document is never uploaded, which matters for exactly the kind of paperwork people sign: contracts, employment documents, medical and financial forms.',
  steps: [
    'Open the PDF. A sample agreement is loaded so you can try it first.',
    'Make your signature: Type your name, Draw it, or Upload a photo of it.',
    'Go to the right page and click Place signature on this page. Tick “Add today’s date” if needed.',
    'Drag the signature into place and drag its corner to resize it. Place it on other pages the same way.',
    'Click Download signed PDF.',
  ],
  faq: [
    ['Is this a legally valid signature?', 'It adds an electronic signature: a picture of your signature on the page, the same as signing a printout and scanning it. Many everyday documents accept this, and laws such as the US ESIGN Act and Canada’s electronic commerce laws recognise electronic signatures in many situations, but some documents require a certificate-based digital signature or a wet signature. If in doubt, ask whoever sent you the document.'],
    ['Is my document uploaded?', 'No. The PDF is opened and signed inside this tab, which is blocked from making network requests. Your signature is not stored anywhere either.'],
    ['Can I sign on a phone?', 'Yes. Choose Draw and sign with your finger, then drag the signature into place on the page.'],
    ['Can the signature be removed later?', 'It is added on top of the page like any picture, so PDF editors can move or remove it, as with most electronic signatures. For tamper evidence you need a certificate-based digital signature.'],
  ],
  related: ['flatten-pdf', 'invoice-generator', 'organize-pdf', 'merge-pdf', 'compress-pdf', 'transparent-signature', 'create-fillable-pdf', 'pdf-workspace', 'fill-pdf-form'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'Three ways to make your signature',
    list: [
      'Type: write your name and pick a style. Quick, and fine for most everyday forms.',
      'Draw: sign with a mouse, a trackpad or your finger on a phone or tablet. The strokes are trimmed to the ink, with a clear background, so the signature sits over the page’s lines and text.',
      'Upload: take a photo of your signature on white paper. “Make white paper transparent” cuts the paper away, leaving only the ink, so it looks signed rather than pasted.',
    ],
    p: [],
  },
  {
    h: 'Placing it precisely',
    p: [
      'Each placement can be dragged anywhere on the page and resized from its corner without distortion. Select one and use the arrow keys to nudge it, or press Delete to remove it. Place the same signature on as many pages as the document needs, such as initials on every page of a lease, and tick the date option when a form asks for the date beside the signature.',
      'The position you see is converted to exact PDF coordinates when you download, including on pages that are rotated or cropped, so the signature lands where you put it in every PDF reader.',
    ],
  },
  {
    h: 'Electronic signatures and their limits',
    p: [
      'What this tool adds is a picture of your signature, which is what most people mean by “signing a PDF”. It is accepted for many agreements, forms and invoices. It is not a certificate-based digital signature, which uses cryptography to prove who signed and that nothing changed afterwards; some government, banking and real-estate processes require those and provide their own systems for them.',
      'Because the document never leaves your device, you can sign things you would not upload to a signing service: employment contracts, medical consent forms and financial documents.',
    ],
  },
];
