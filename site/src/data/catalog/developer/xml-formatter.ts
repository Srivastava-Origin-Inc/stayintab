import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'xml-formatter',
  crate: 'sit-xml',
  glyph: '</>',
  hub: 'developer',
  name: 'XML formatter',
  h1: 'XML formatter and validator',
  title: 'XML Formatter and Validator (runs locally)',
  description: 'Pretty-print, minify and check XML is well formed, with the line of every error. Runs in your browser; nothing is uploaded.',
  blurb: 'Indent, minify and check XML is well formed.',
  frameHeight: 560,
  intro: 'Paste XML to indent it, minify it, or check that it is well formed: tags closed in order, one root element, attributes quoted. It never loads DTDs or external entities, which also makes it safe for XML from unknown sources. Everything runs in WebAssembly inside a sandbox with no network access.',
  steps: [
    'Paste XML or choose Open file.',
    'Press Format to indent, or Minify to remove whitespace between tags.',
    'Errors show the line and column of the first problem.',
    'Copy or Save the result.',
  ],
  table: {
    caption: 'Common XML errors',
    head: ['Error', 'Usual cause'],
    rows: [
      ['end tag does not match', 'Tags closed in the wrong order, or a typo in a closing tag.'],
      ['more than one root element', 'XML needs exactly one top-level element; wrap the rest in one.'],
      ['unescaped &', 'Write &amp; for an ampersand in text or attributes.'],
      ['document ended early', 'A start tag was never closed.'],
    ],
  },
  faq: [
    ['Does it validate against an XSD schema?', 'Not yet. It checks that the XML is well formed. For ISO 20022 payment messages, the ISO 20022 viewer adds message-specific checks.'],
    ['Are entities or DTDs resolved?', 'No. A DOCTYPE is kept as text and never fetched or expanded.'],
    ['Is the XML uploaded?', 'No. The work happens in a sandboxed frame that cannot make network requests.'],
  ],
  related: ['json-formatter', 'iso20022-viewer', 'text-compare', 'sql-formatter'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'Well-formed versus valid',
    p: [
      'XML has two levels of correctness. A document is well formed when it follows the basic syntax rules, which every XML parser requires. It is valid when it also matches a schema (an XSD or DTD) that says which elements may appear and in what order. This tool checks the first level. If a system rejects your XML with a schema error, the document is already well formed and the problem is in the content.',
    ],
  },
  {
    h: 'The rules that catch people out',
    p: ['Most well-formedness errors come from a short list of rules.'],
    list: [
      'Exactly one root element contains everything else.',
      'Every start tag has a matching end tag, closed in reverse order: <a><b></b></a>, never <a><b></a></b>. An empty element can be written <c/>.',
      'Names are case-sensitive: <Amount> and </amount> do not match.',
      'Attribute values are quoted, with single or double quotes.',
      'A bare & or < in text must be written &amp; or &lt;.',
      'The <?xml ... ?> declaration, if present, comes first with nothing before it.',
    ],
  },
  {
    h: 'What formatting changes',
    p: [
      'Format puts each element on its own line with the indent you choose. Minify removes the whitespace between tags. In both modes, spaces at the start and end of text inside an element are trimmed, which suits data formats where layout carries no meaning. If whitespace inside elements matters to you, for example text marked xml:space="preserve", keep the original.',
      'Comments, processing instructions, CDATA sections, namespace prefixes and attribute order are kept as written.',
    ],
  },
  {
    h: 'Safe with untrusted XML',
    p: [
      'XML parsers that resolve external entities can be tricked into reading local files or calling other servers (an XXE attack), and entity expansion can be used to exhaust memory. This tool never loads a DTD or expands an external entity; a DOCTYPE is kept as text. Together with the sandbox, which cannot make network requests, that makes it safe to inspect XML from an unknown source.',
    ],
  },
];
