import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'edit-pdf', crate: 'sit-pdf', glyph: 'EDIT', hub: 'pdf', name: 'Edit PDF', h1: 'Edit a PDF: add text, ticks and white-out',
  title: 'Edit PDF Free: Add Text, Ticks, Dates and White-out, No Upload',
  description: 'Type on any PDF, tick boxes, add dates, pictures and your signature, cover mistakes with white-out. Fill forms that have no fields. Nothing is uploaded.',
  blurb: 'Type on a PDF, tick boxes, white-out.', frameHeight: 1120, modules: ['/sandbox/pdfjs-boot.mjs'],
  intro: 'Most PDF edits people need are small: fill in a form that has no fillable fields, tick a box, add a date, correct a number, or put a note on a page. This tool lets you click anywhere on a page and type, in any size and colour, add ticks and crosses, cover something with a white box and type over it, and draw a rectangle to highlight a section. Everything you add is real text and vector shapes in the PDF, so it prints sharply and stays selectable, and the original content is untouched underneath. You can also add a picture, such as a logo, a stamp or a photo, and sign with a typed, drawn or uploaded signature. The document never leaves your device, which matters for the tax forms, leases and applications people usually need to fill in.',
  steps: ['Open the PDF. A sample letter with a note and a tick already added is loaded to try.', 'Pick Text, Tick, Cross, White-out or Box, then click the page where it should go.', 'Type, drag the left handle to move text, and drag a shape’s corner to resize it. Change size, colour and bold for the selected item.', 'Move between pages with the arrows, then download the edited PDF.'],
  faq: [
    ['Can I change the existing text?', 'Not directly: text in a PDF is drawn in fixed positions with the document’s own fonts, and rewriting it in place usually breaks the layout. Cover the old text with White-out and type the new text on top. On screen and on paper the result looks like an edit.'],
    ['Is white-out safe for hiding private information?', 'No. White-out covers text visually, but the original is still in the file and can be copied out. To remove information for good, use Redact PDF, which deletes it from the file.'],
    ['Which characters can I type?', 'Latin letters including accents, digits, €, curly quotes and common symbols, which the standard PDF font contains. Other scripts would need an embedded font and are saved as “?”, and the tool tells you.'],
    ['Is my PDF uploaded?', 'No. Your changes are added in this tab, which has no network access.'],
  ],
  related: ['fill-pdf-form', 'sign-pdf', 'redact-pdf', 'create-fillable-pdf', 'pdf-to-word'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'What you can add', list: ['Text: click where it should start and type. Press Enter for a new line. Choose size, colour and bold.', 'Ticks and crosses: for check boxes on forms without fillable fields.', 'White-out: a white box that covers whatever is under it; type on top to correct a detail.', 'Box: an outline to draw attention to a section.', 'Today’s date: placed as text you can move.'], p: ['Each addition can be moved, resized and removed, and Undo steps back through changes.'] },
  { h: 'Filling a form that has no fields', p: ['Many forms are scans or printed layouts with lines to write on. Zoom out to see the whole page, click just above each line and type. Use 10 or 11 point text for most forms, which matches typed forms, and ticks for check boxes. If the PDF has real fields, Fill PDF form is quicker and keeps the answers in the fields. To sign, use Sign PDF on the result.'] },
  { h: 'How the result is built', p: ['Your additions are written into the page as real PDF text in Helvetica and as vector shapes, on top of the existing content. Nothing of the original is removed or re-rendered, so the file stays sharp, small and searchable, and other PDF features such as links and bookmarks keep working.'] },
];
