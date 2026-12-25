import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'jwt-decoder',
  crate: 'sit-jwt',
  glyph: 'JWT',
  hub: 'developer',
  name: 'JWT decoder',
  h1: 'JWT decoder and HMAC verifier',
  title: 'JWT Decoder: Read and Verify Tokens (runs locally)',
  description: 'Decode a JSON Web Token’s header and claims, see when it expires, and check HS256/384/512 signatures. The token never leaves your browser.',
  blurb: 'Read claims and expiry; verify HS256 signatures.',
  frameHeight: 640,
  intro: 'Paste a JSON Web Token to read its header and payload as formatted JSON, with the issued, not-before and expiry times shown as dates and as “3 hours ago”. If the token uses an HMAC algorithm (HS256, HS384 or HS512), paste the secret to check the signature. A JWT is a credential: anyone holding a valid one can act as its owner. That is why this decoder runs in a sandbox that cannot send anything over the network.',
  steps: [
    'Paste a token. A leading “Bearer ” and line breaks are ignored.',
    'Read the status (valid time, expired or not yet valid), the claims and any warnings.',
    'To check an HS256/384/512 signature, enter the secret and press Verify.',
  ],
  faq: [
    ['Is it safe to paste a production token here?', 'The token stays in this tab: the decoder runs in a frame that the browser blocks from making network requests. Still, treat live tokens as secrets, and prefer expired or test tokens when you can.'],
    ['Why can’t it verify my RS256 token?', 'RS256, ES256 and PS256 tokens are checked with a public key. That is planned; for now the tool says it cannot check them rather than guessing.'],
    ['Does decoding prove the token is genuine?', 'No. Anyone can write a token with any claims. Only a valid signature checked with the right key shows the issuer made it.'],
  ],
  related: ['base64', 'json-formatter', 'unix-timestamp'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  {
    h: 'What is inside a JWT',
    p: [
      'A JSON Web Token is three pieces of Base64url text joined by dots: header.payload.signature. The header is a small JSON object naming the signing algorithm (alg) and often a key ID (kid). The payload is a JSON object of claims: statements such as who the user is and when the token expires. The signature is computed over the first two parts with a key held by the issuer. Because the first two parts are only encoded, not encrypted, anyone who has the token can read them, which is exactly what this tool does.',
    ],
  },
  {
    h: 'The registered claims',
    p: ['These claim names have agreed meanings. The tool shows the time-based ones as dates.'],
    list: [
      'iss (issuer): who created the token, often a URL.',
      'sub (subject): who the token is about, usually a user ID.',
      'aud (audience): which service the token is meant for. A service should reject tokens addressed to someone else.',
      'exp (expiration time): after this moment the token must not be accepted.',
      'nbf (not before): before this moment the token must not be accepted.',
      'iat (issued at): when the token was created.',
      'jti (JWT ID): a unique ID, useful for revoking a single token.',
    ],
  },
  {
    h: 'Decoding is not verifying',
    p: [
      'Reading a token tells you what it claims, not whether the claims are true. Anyone can write a token saying they are an administrator. What makes a token trustworthy is the signature: a server recomputes it with the right key and compares. For HS256, HS384 and HS512 the key is a shared secret, which you can enter here to check the signature locally. RS256, ES256 and similar algorithms use a public key; this tool does not check those yet and says so instead of guessing.',
      'Two mistakes cause many JWT security bugs. The first is accepting alg "none", which means the token has no signature at all; the tool warns when it sees it. The second is letting the token\'s own header choose the algorithm, so that a token signed with HMAC using a public key as the secret is accepted. Servers should decide which algorithm they expect, not take it from the token.',
    ],
  },
  {
    h: 'Reading the times',
    p: [
      'JWT times are whole seconds since 1 January 1970 UTC. The status line compares exp and nbf with your computer\'s clock. If a token you expect to work shows as expired, check the time on the machine that issued it as well as your own: servers usually allow a minute or two of clock skew. A value thirteen digits long is a sign the issuer wrote milliseconds by mistake, and the tool flags that too.',
    ],
  },
  {
    h: 'Why decode tokens locally',
    p: [
      'An unexpired access token is as good as a password until it expires. Pasting one into a website that sends it to a server hands that server your session. This decoder runs as WebAssembly in a sandboxed frame whose security policy blocks every network request, so the token and any secret you enter stay in this tab.',
    ],
  },
];
