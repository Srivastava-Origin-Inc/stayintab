import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'html-minifier', crate: 'sit-minify', ui: 'code-formatter', preset: { lang: 'html', mode: 'minify' }, variantOf: 'html-formatter',
  glyph: 'H↓', hub: 'developer', name: 'HTML minifier', h1: 'HTML minifier',
  title: 'HTML Minifier: Compress HTML Safely, Free',
  description: 'Minify HTML by removing whitespace browsers do not show and comments, and minify inline CSS and JavaScript too. Shows the size saved. Nothing is uploaded.',
  blurb: 'Smaller HTML that renders the same.', frameHeight: 760,
  intro: 'Shrink an HTML page, an email template or a fragment before you publish it. The minifier removes whitespace between block-level elements and inside <head>, where browsers ignore it, turns runs of spaces and line breaks into a single space elsewhere, drops comments, and minifies the CSS inside <style> and the JavaScript inside <script>. Text, attributes and the content of <pre> and <textarea> are kept exactly, and the result is compared with your HTML before it is shown, so the page renders the same. The size before and after is shown. Everything runs in your browser.',
  steps: ['Paste your HTML or open an .html file. A sample page is loaded.', 'Leave Remove comments and “Also <script> and <style>” ticked for the smallest result.', 'Check the size saved under the result.', 'Copy the minified HTML or save it.'],
  faq: [
    ['How much smaller will my HTML get?', 'Hand-written and template HTML usually shrinks by 10 to 30 percent, more with large comments or deep indentation. If your server compresses pages with gzip or Brotli, the saving on the wire is smaller, because compression already removes much of the repeated whitespace.'],
    ['Are attribute quotes or optional tags removed?', 'No. Those optimisations save a little more but can break some templates and tools, so the minifier only removes whitespace and comments and keeps every tag and attribute as written.'],
    ['Is it safe for inline scripts?', 'Yes. JavaScript inside <script> is minified by the same engine as the JavaScript minifier, which keeps every token and every line break that could matter. JSON, templates and other non-JavaScript script types are left untouched.'],
    ['Is my HTML uploaded?', 'No. Minifying happens in this tab.'],
  ],
  related: ['html-formatter', 'css-minifier', 'javascript-minifier'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'What the minifier removes', list: ['Whitespace between block-level elements, at the start and end of blocks, and throughout <head>.', 'Extra spaces inside text: a run of spaces and line breaks becomes one space, which is how browsers show it anyway.', 'Comments, except conditional comments for old Internet Explorer and comments starting with <!--!.', 'Comments and whitespace in inline CSS and JavaScript, by the CSS and JavaScript minifiers.'], p: ['Tags, attribute values, entities such as &nbsp; and the content of <pre> and <textarea> are never changed.'] },
  { h: 'Keep the readable original', p: ['Minified HTML is hard to edit, so keep your formatted source and minify a copy each time you publish. If you only have the minified version, the HTML formatter turns it back into indented, readable markup; comments removed by minifying cannot be recovered, though, so untick Remove comments if you need them in the published copy.'] },
  { h: 'Minifying versus compression', p: ['Most web servers already send HTML compressed with gzip or Brotli, which shrinks repeated indentation very well. Minifying still helps: it reduces the size before compression, the memory the browser uses to read the page, and the bytes of pages that are inlined into emails or stored in databases. For HTML email, smaller markup also helps stay under the size at which some email apps clip a message.'] },
];
