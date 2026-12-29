// The toolbar popup: search StayInTab's tools and open one in a new tab. The tool list ships
// inside the extension (tools.json), so searching sends nothing anywhere.
const SITE = 'https://stayintab.com/';
const { tools, popular } = await (await fetch('tools.json')).json();
const q = document.getElementById('q'), list = document.getElementById('list'), label = document.getElementById('label');
let shown = [], sel = 0;

const open = (url) => { chrome.tabs.create({ url }); window.close(); };
const item = (t, i) => {
  const a = document.createElement('a');
  a.href = SITE + t.s + '/'; a.setAttribute('role', 'option'); a.setAttribute('aria-selected', String(i === sel));
  a.innerHTML = '<span class="g"></span><span class="n"><span></span><small></small></span>';
  a.querySelector('.g').textContent = t.g; a.querySelector('.n span').textContent = t.n; a.querySelector('small').textContent = t.b;
  a.addEventListener('click', (e) => { e.preventDefault(); open(a.href); });
  const li = document.createElement('li'); li.append(a); return li;
};
function render() {
  const words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
  // Tools whose name has the words come first ("merge" finds Merge PDF before PDF workspace).
  const score = (t) => { const n = t.n.toLowerCase(); return words.filter((w) => n.includes(w)).length * 2 + (n.startsWith(words[0]) ? 1 : 0); };
  shown = words.length ? tools.filter((t) => words.every((w) => t.k.includes(w))).map((t, i) => [score(t), i, t]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map((x) => x[2]).slice(0, 40)
    : popular.map((s) => tools.find((t) => t.s === s)).filter(Boolean);
  label.textContent = words.length ? (shown.length ? `${shown.length === 40 ? '40+' : shown.length} matching` : 'No matching tool') : 'Most used';
  sel = Math.min(sel, Math.max(0, shown.length - 1));
  list.replaceChildren(...shown.map(item));
  if (!shown.length) { const li = document.createElement('li'); li.className = 'empty'; li.textContent = 'Try another word, or browse all tools below.'; list.append(li); }
}
q.addEventListener('input', () => { sel = 0; render(); });
q.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % Math.max(1, shown.length); render(); list.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }); }
  if (e.key === 'Enter' && shown[sel]) open(SITE + shown[sel].s + '/');
});
document.querySelector('[data-open]').addEventListener('click', (e) => { e.preventDefault(); open(e.currentTarget.href); });
render();
