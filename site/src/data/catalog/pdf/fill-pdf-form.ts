import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'fill-pdf-form', crate: 'sit-pdf', glyph: 'FORM', hub: 'pdf', name: 'Fill PDF form', h1: 'Fill in a PDF form',
  title: 'Fill PDF Form Online: Type, Tick Boxes, Flatten, No Upload',
  description: 'Fill in a PDF form in your browser: text fields, check boxes, radio buttons and drop-downs, right on the page. Save it editable or flattened.',
  blurb: 'Type into a PDF form’s fields, then save.', frameHeight: 1180, modules: ['/sandbox/pdfjs-boot.mjs'],
  intro: 'Government forms, tax slips, applications, permission slips and HR paperwork often come as fillable PDFs. This tool shows the form’s fields right on the page so you can type into them, tick check boxes, choose radio buttons and pick from drop-down lists, or fill them as a simple list if that is easier on a phone. Required fields are flagged. Save the form with its fields still editable, or flattened so the answers become part of the page and can no longer be changed, which some offices ask for. Because forms are full of personal details such as your address, date of birth and ID numbers, everything happens in your browser and nothing is uploaded.',
  steps: ['Open the PDF form. A sample membership form, partly filled, is loaded to try.', 'Type into the fields on the page, or switch to the list view.', 'Tick “Flatten” if the form should not be editable after you send it.', 'Download the filled PDF.'],
  faq: [
    ['My form has no fields to fill.', 'Some PDFs are just printed forms with lines and boxes. Use Edit PDF to click on the page and type wherever you need, add ticks and today’s date.'],
    ['What does flatten mean?', 'Flattening turns the fields into ordinary page content: the answers look the same but can no longer be edited or cleared. Keep an unflattened copy if you may need to change something later.'],
    ['Why does it say XFA form, or show “Please wait…”?', 'XFA is an Adobe-only form format. In a dynamic XFA form the real pages are built by Adobe Reader when the file opens, so browsers and other apps, this one included, only see a “Please wait…” page. Fill it in the free Adobe Acrobat Reader on a computer. Canadian immigration (IRCC) forms such as IMM 5710 are like this, and also need Reader to validate the answers and create their barcode page.'],
    ['Is my form uploaded?', 'No. It is filled in this tab, which has no network access.'],
  ],
  related: ['flatten-pdf', 'edit-pdf', 'sign-pdf', 'merge-pdf', 'create-fillable-pdf', 'unlock-pdf'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'The kinds of fields', list: ['Text fields: single line, multi-line, and boxes with one character per cell, such as postal codes and ID numbers.', 'Check boxes: ticked or not.', 'Radio buttons: one choice from a group.', 'Drop-down and list boxes: pick an option.', 'Signature fields: shown but not filled; use Sign PDF to add a signature picture.'], p: ['Read-only fields are shown but cannot be changed, as the form’s author intended.'] },
  { h: 'Editable or flattened', p: ['An editable copy keeps the fields, so you or the recipient can change answers later, and it is what most online portals expect. A flattened copy turns the answers into ordinary page content: it looks the same everywhere, cannot be accidentally cleared, and is sometimes required for printing or signing. Flattening is permanent, so keep the editable copy too.'] },
  { h: 'Forms that do not work', p: ['XFA forms, an old Adobe format used by some government agencies, only work in Adobe Reader. Forms with calculations or scripts (totals that add themselves up) are filled with your values, but their scripts do not run here, so type totals yourself. Password-protected forms must be unlocked first with the password you were given.'] },
];
