// The shape of a tool page. Each page's data is in catalog/<group>/<slug>.ts.

export type Hub = 'developer' | 'pdf' | 'image' | 'everyday' | 'calculators' | 'payments';

export interface Tool {
  slug: string;
  crate: string;          // Rust crate under /crates, built to /sandbox/pkg/<crate>
  glyph: string;          // short mark shown on the tool's tile
  hub: Hub;
  name: string;           // short card name
  h1: string;
  title: string;          // <title>, under ~60 chars before the brand
  description: string;    // meta description, under ~155 chars
  blurb: string;          // one line for cards
  frameHeight: number;    // initial iframe height before the tool reports its own: its settled height at 1280 px wide, so the page does not jump
  intro: string;
  steps: string[];
  table?: { caption: string; head: [string, string]; rows: [string, string][] };
  faq: [string, string][];
  related: string[];
  ui?: string;            // sandbox screen to run, when it is another tool's (format-pair pages)
  preset?: Record<string, unknown>; // starting setup handed to that screen
  modules?: string[];     // extra same-origin ES modules the frame loads (pdf.js)
  worker?: boolean;       // the frame may start a blob: worker (heavy engines); none may otherwise
  print?: boolean;        // the frame may open the print dialog (sandbox allow-modals): Save as PDF
  camera?: boolean;       // the frame may ask for the camera (QR scanner); _headers must allow it on both pages too
  inlineStyles?: boolean; // the frame allows inline styles (Mermaid's diagrams carry their own)
  media?: boolean;        // the frame may play audio or video from blob: URLs it made itself (local files)
  variantOf?: string;     // a focused page for one use of another tool: kept out of menus
}

// A Guide section on a tool page.
export interface Section {
  h: string;
  p: string[];
  list?: string[];
}
