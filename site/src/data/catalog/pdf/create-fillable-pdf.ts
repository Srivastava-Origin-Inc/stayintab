import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'create-fillable-pdf', crate: 'sit-pdf', ui: 'pdf-workspace', preset: { task: 'form' },
  glyph: 'FORM+', hub: 'pdf', name: 'Create fillable PDF form', h1: 'Create a fillable PDF form',
  title: 'Create Fillable PDF Form: Add Text Fields and Checkboxes, Free',
  description: 'Add fillable text fields, dates, checkboxes and dropdowns to any PDF, so others can fill it in any PDF reader. Free, no upload, no account.',
  blurb: 'Add text fields, checkboxes and dropdowns to a PDF.', frameHeight: 1180, modules: ['/sandbox/pdfjs-boot.mjs'], worker: true,
  intro: 'Turn a printed-style PDF, such as an application, an order form or a sign-up sheet, into a form people can fill in on their computer or phone. Drag where each answer goes to add a text field, a paragraph box, a date, a checkbox or a dropdown with your own choices, and give each field a name. The fields are standard PDF form fields, so they work in Adobe Reader, Preview, browsers and phone PDF apps, and the form can then be filled with Fill PDF form. Everything happens in your browser: the document is never uploaded, and there is no account or watermark.',
  steps: ['Add your PDF. Made-up samples are loaded to try.', 'Under Form, choose Text field, Paragraph, Date, Checkbox or Dropdown.', 'Drag on the page where the answer goes; name the field (and type the choices for a dropdown).', 'Click Download PDF.'],
  faq: [
    ['Will the fields work in Adobe Reader?', 'Yes. They are standard AcroForm fields, which Adobe Reader, Preview on Mac, Chrome, Edge, Firefox and most phone PDF apps can fill and save.'],
    ['Can I make a field required?', 'Yes: select it and tick Required. Readers that support it ask for an answer before the form is submitted or printed.'],
    ['Can I add fields to a scanned form?', 'Yes. Fields go on top of any page, scanned or not.'],
    ['Is my PDF uploaded?', 'No. The fields are added by WebAssembly in this tab, which is blocked from the network.'],
  ],
  related: ['fill-pdf-form', 'pdf-workspace', 'edit-pdf'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'Kinds of fields', p: ['Text field for a single line such as a name; Paragraph for longer answers; Date for a date; Checkbox for yes or no; Dropdown for a choice from your own list, typed with commas between the choices. Each field has a name, which is what the filled-in answers are called when the form is collected; names are made unique automatically.'], list: ['Select a field to rename it, mark it required, or change its choices.', 'Drag to move a field; drag its corner to resize it.', 'The fields keep working after page numbers, a watermark, compression or a password are added.'] },
  { h: 'Filling the form', p: ['Anyone can fill the form in Adobe Reader, Preview, a browser or a phone PDF app, or here with Fill PDF form, which can also flatten the answers into the page when the form is final.'] },
];
