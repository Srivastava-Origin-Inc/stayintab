import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'yaml-json',
  crate: 'sit-yaml',
  glyph: 'yml',
  hub: 'developer',
  name: 'YAML ↔ JSON',
  h1: 'YAML to JSON and JSON to YAML converter',
  title: 'YAML to JSON and JSON to YAML Converter (local)',
  description: 'Convert YAML to JSON and JSON to YAML in your browser, with YAML 1.2 rules, anchors expanded and clear error positions.',
  blurb: 'Convert both ways, with YAML 1.2 rules.',
  frameHeight: 600,
  intro: 'Convert Kubernetes manifests, CI pipelines, OpenAPI specs and config files between YAML and JSON. YAML to JSON expands anchors and aliases, turns a multi-document file into a JSON array, and warns about anything JSON cannot represent. JSON to YAML quotes strings that would otherwise change type, such as "yes" or "0123". Config files often hold credentials, so everything runs locally.',
  steps: [
    'Choose YAML → JSON or JSON → YAML.',
    'Paste the source or open a file; the result updates as you type.',
    'Read any warnings, then copy or save the result.',
  ],
  faq: [
    ['Which YAML version does it follow?', 'YAML 1.2, the current standard. Under 1.2, yes, no, on and off are strings, not booleans, unlike older YAML 1.1 tools.'],
    ['Are comments kept?', 'No. JSON has no comments, so they are dropped going to JSON, and there are none to bring back going to YAML.'],
    ['Is my config uploaded?', 'No. Conversion runs in WebAssembly in a sandbox with no network access.'],
  ],
  related: ['json-formatter', 'json-compare', 'csv-json'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'YAML 1.2 and the surprises of older YAML',
    p: [
      'This converter follows YAML 1.2, the current version. Many older tools follow YAML 1.1, where unquoted yes, no, on, off, y and n are booleans. That is behind the well-known “Norway problem”: the country code NO turning into false. Under YAML 1.2 these are ordinary strings, and the converter keeps them as strings.',
      'Some YAML 1.2 rules still catch people out. An unquoted 01234 is the number 1234, so ZIP codes and IDs lose their leading zero; 1.10 is the number 1.1, so version strings change. Put such values in quotes in the YAML to keep them as text.',
    ],
  },
  {
    h: 'YAML to JSON',
    list: [
      'Anchors (&name) and aliases (*name) are expanded, so the JSON contains the repeated values in full.',
      'Merge keys (<<: *defaults), used in docker-compose and CI files, are applied: the mapping gets the anchored keys it does not set itself.',
      'A file with several documents separated by --- becomes a JSON array, one item per document, as in a Kubernetes manifest that holds many resources.',
      'Keys keep their order.',
      'JSON keys must be strings, so keys such as 1 or true are turned into the strings "1" and "true", with a warning.',
      'Values JSON cannot hold, such as .inf and .nan, become strings, with a warning.',
      'Comments are dropped, because JSON has no comments.',
    ],
    p: [],
  },
  {
    h: 'JSON to YAML',
    p: [
      'Every JSON document is valid YAML 1.2, but the result is hard to read. The converter writes block-style YAML with one key per line. Strings that YAML would otherwise read as another type, such as "true", "123" or "null", are quoted so that converting back gives exactly the same JSON. Strings with line breaks are written as YAML block text where possible.',
    ],
  },
  {
    h: 'Reading errors',
    p: [
      'YAML is sensitive to indentation. Most errors come from a tab used for indentation (YAML allows only spaces), a list item indented differently from its siblings, or a colon inside an unquoted value. The error message gives the line and column where the parser stopped; the mistake is usually on that line or the one above.',
      'Config files often contain database passwords, API tokens and internal hostnames. This converter runs in a sandbox that cannot make network requests, so they stay on your machine.',
    ],
  },
];
