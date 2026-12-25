import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'grayscale-pdf', crate: 'sit-pdfpages', glyph: 'B&W', hub: 'pdf', name: 'Grayscale PDF', h1: 'Convert a PDF to grayscale (black and white)',
  title: 'Grayscale PDF: Convert a PDF to Black and White',
  description: 'Turn a colour PDF into shades of gray for cheaper black-and-white printing or forms that ask for it. Text stays sharp and searchable. Free, no upload.',
  blurb: 'Colour to shades of gray; text stays text.', frameHeight: 1150, modules: ['/sandbox/pdfjs-boot.mjs'],
  intro: 'Make a colour PDF black and white: to print it on a black-and-white printer without surprises, to save colour ink, to meet a submission rule that asks for grayscale, or to check how a document reads without colour. Text, lines, shapes, photos, charts and gradients are all turned into the shade of gray they would print as, while the text stays real text, so it remains sharp, selectable and searchable and the file stays small. The tool checks every page afterwards and tells you if any colour is left; it can turn just those pages into gray pictures. Nothing is uploaded.',
  steps: ['Open the PDF. A colourful sample is converted so you can compare before and after.', 'Read the result: what was converted, and the check that no colour is left.', 'If a page still has colour, turn just that page into a gray picture with one click.', 'Download the grayscale PDF.'],
  faq: [
    ['Does the text stay searchable?', 'Yes. Text keeps its fonts and stays text; only its colour changes. Only pages you choose to turn into pictures lose selectable text.'],
    ['How are colours turned into gray?', 'Each colour becomes the gray of the same brightness, using the standard weighting of red, green and blue that matches how bright colours look to the eye. Dark blue becomes dark gray and yellow becomes light gray, as they would print.'],
    ['Why might some colour be left?', 'A few PDF features, such as special printing inks with several colours or some kinds of shading, cannot be changed in place. The check finds them, names the pages, and offers to turn those pages into gray pictures.'],
    ['Is my PDF uploaded?', 'No. The conversion and the check run in this tab.'],
  ],
  related: ['compress-pdf', 'resize-pdf', 'pdf-to-jpg', 'crop-pdf'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'What gets converted', p: ['The tool changes colour where the PDF defines it, rather than taking a picture of each page:'], list: ['Text, lines and shapes set in RGB, CMYK, Lab or indexed colour become gray.', 'Photos and other pictures are converted to grayscale pictures; palette pictures only have their palette changed.', 'Gradients and shaded backgrounds are converted where their colours are defined by a formula, which covers most charts and slide backgrounds.', 'Drawings reused across pages, form field colours, comments and link borders are converted too.', 'Spot colours (special inks) are converted to the gray of their full-strength colour.'] },
  { h: 'The check after converting', p: ['After converting, the tool draws every page and looks for any pixel that still has colour. If there is none, it says so. If a page still shows colour, usually because of an unusual kind of shading or a multi-ink colour space, it names the page and offers to turn only those pages into gray pictures at 200 dpi. Those pages look the same but their text can no longer be selected, so the tool never does this without asking. You can also choose to turn every page into a gray picture, for example for a printer that misreads colour in vector files.'] },
  { h: 'Saving ink and meeting rules', p: ['Printers often use colour ink for black text in a colour document, and some print shops charge colour rates for any page that contains colour. A grayscale PDF prints with black ink only and is counted as black and white. Some applications and courts also ask for documents in black and white; converting first means what you submit looks the way it will be printed.'] },
];
