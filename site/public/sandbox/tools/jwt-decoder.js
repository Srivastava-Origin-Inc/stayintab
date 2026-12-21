SIT.mount((app, api) => {
  const { h, msg } = SIT;
  // Synthetic sample token, signed with the demo secret shown below. Not a real credential.
  const SAMPLE = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyXzEwNDIiLCJuYW1lIjoiU2FtcGxlIFVzZXIiLCJpc3MiOiJodHRwczovL2F1dGguZXhhbXBsZS5jb20iLCJhdWQiOiJhcGkuZXhhbXBsZS5jb20iLCJpYXQiOjE3NjU5MDAwMDAsImV4cCI6NDA3MDkwODgwMH0.VhZAiiSveFeO0dsjD5rojxtVcq4WuMKqr68kJKIy6wI';
  const input = h('textarea', { id: 'token', spellcheck: 'false', 'aria-label': 'JWT', rows: 4, style: 'min-height:96px;height:110px;word-break:break-all' }, SAMPLE);
  const result = h('div');
  const secret = h('input', { type: 'text', id: 'secret', value: 'stayintab-demo-secret-for-testing', style: 'flex:1;min-width:220px;font-family:var(--mono)', 'aria-label': 'Secret', autocomplete: 'off', spellcheck: 'false' });
  const b64 = h('input', { type: 'checkbox', id: 'b64' });
  const vout = h('div');
  const statusText = { 'expired': ['bad', 'Expired'], 'valid time': ['ok', 'Within its valid time'], 'not yet valid': ['bad', 'Not valid yet'], 'no expiry': ['note', 'No expiry set'], 'unknown': ['note', 'Unknown'] };
  const decode = () => {
    vout.replaceChildren();
    const r = SIT.parse(api.decode(input.value, Date.now() / 1000));
    if (!r.ok) { result.replaceChildren(msg('bad', r.error), r.header ? h('pre', { class: 'code' }, r.header) : ''); return; }
    const [kind, label] = statusText[r.status] || ['note', r.status];
    const claims = r.claims.length ? h('div', { class: 'scroll' }, h('table', {}, h('tbody', {}, r.claims.map((c) =>
      h('tr', {}, h('th', {}, c.label), h('td', { class: 'mono' }, c.claim), h('td', { class: 'mono' }, String(c.value)), h('td', {}, c.time ? `${c.time} · ${c.relative}` : '')))))) : '';
    result.replaceChildren(
      msg(kind, `${label}${r.alg ? ` · signed with ${r.alg}` : ''}${r.kid ? ` · key ${r.kid}` : ''}`),
      claims,
      ...(r.warnings || []).map((w) => msg('bad', w)),
      h('div', { class: 'two', style: 'margin-top:10px' },
        h('div', {}, h('h4', {}, 'Header'), h('pre', { class: 'code' }, r.header)),
        h('div', {}, h('h4', {}, 'Payload'), h('pre', { class: 'code' }, r.payload))));
  };
  const verify = () => {
    const r = SIT.parse(api.verify(input.value, secret.value, b64.checked));
    if (!r.ok) { vout.replaceChildren(msg('note', r.error)); return; }
    vout.replaceChildren(r.valid ? msg('ok', `Signature valid (${r.alg}) with this secret.`) : msg('bad', `Signature does not match this secret (${r.alg}).`), ...(r.warnings || []).map((w) => msg('note', w)));
  };
  input.addEventListener('input', decode);
  app.append(
    input,
    h('p', { class: 'sample' }, SIT.sampleHint('Synthetic sample token and demo secret. Replace them with your own.')),
    result,
    h('h4', {}, 'Verify an HMAC signature (HS256, HS384, HS512)'),
    h('div', { class: 'bar' }, secret, h('label', { class: 'opt' }, b64, 'Secret is Base64'), h('button', { type: 'button', class: 'primary', onclick: verify }, 'Verify')),
    vout);
  decode();
});
