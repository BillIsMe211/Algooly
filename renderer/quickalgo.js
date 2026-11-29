// QuickAlgo window (global launcher). Opened by the main process via a global shortcut (default Alt+S),
// so it works over any app. Search the library, pick a result: its code goes to the clipboard.
(() => {
  const api = window.api, MAX = 30;
  const $ = s => document.querySelector(s), input = $('#q'), list = $('#list'), box = $('#box');
  let items = [], snips = [], lang = 'vi', codeLang = 'cpp', results = [], active = 0;
  const T = () => I18N[lang] || I18N.vi;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const title = it => { const n = it.names || {}; return n[lang] || n.en || n.vi || Object.values(n).find(Boolean) || it.id; };

  // Same effective library the main window shows: built-in + custom items, minus deleted, plus edits.
  // Settings live in localStorage, which both file:// windows share.
  function load() {
    let S = {}; try { S = JSON.parse(localStorage.getItem('algosearch') || '{}'); } catch (e) {}
    const ov = S.ov || {}, del = S.del || [];
    items = [...api.data().items.filter(i => !del.includes(i.id)), ...(S.custom || [])].map(it => {
      const o = ov[it.id]; if (!o) return it;
      const r = Object.assign({}, it, o); r.names = Object.assign({}, it.names, o.names); r.codes = Object.assign({}, it.codes, o.codes); return r;
    });
    lang = I18N[S.lang] ? S.lang : 'vi'; codeLang = S.codeLang || 'cpp';
    snips = (Array.isArray(S.snippets) ? S.snippets : []).filter(x => x && x.on !== false && typeof x.code === 'string' && x.code.trim());
  }

  // Lowercase + strip accents so "do thi" finds "Đồ thị".
  const fold = s => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

  // Substring beats fuzzy. Fuzzy = letters in order with few gaps, only for 3+ chars so short queries stay precise.
  // Fuzzy is for names/ids only: on category tags it matches noise ("dsu" -> "Data structures").
  function match(tok, hay, fuzzy) {
    const i = hay.indexOf(tok);
    if (i >= 0) return 100 - Math.min(i, 50) + (i === 0 || /[\s\-_/(]/.test(hay[i - 1]) ? 40 : 0);
    if (!fuzzy || tok.length < 3) return 0;
    let p = -1, gaps = 0;
    for (const c of tok) { const n = hay.indexOf(c, p + 1); if (n < 0) return 0; if (p >= 0) gaps += n - p - 1; p = n; }
    return gaps > tok.length * 2 ? 0 : Math.max(1, 40 - gaps);
  }

  // The library has no tag field: names (all languages), id and category names act as tags.
  function fieldsOf(it) {
    const names = it.names || {}, cat = (window.CATS || {})[it.cat] || {};
    return [
      ...Object.keys(names).filter(k => names[k]).map(k => [fold(names[k]), k === lang ? 3 : 2, true]),
      [fold(it.id), 2, true],
      ...Object.values(cat).map(v => [fold(v), 1, false])
    ];
  }

  // Code to copy: current code language, else the first language that has code.
  function codeOf(it) {
    const c = it.codes || {}, own = c[codeLang];
    const arr = own && own.length ? own : (Object.values(c).find(a => a && a.length) || []);
    return arr.map(x => x.code).join('\n\n');
  }

  const score = (toks, fields) => { let total = 0; for (const t of toks) { let best = 0; for (const [h, w, fz] of fields) best = Math.max(best, match(t, h, fz) * w); if (!best) return 0; total += best; } return total; };
  // Snippet keywords are the user's own tags: matched like names, and snippets rank a little above library algorithms.
  const snipFields = x => [[fold(x.name), 3, true], ...String(x.keys || '').split(/[,;\n]+/).map(k => fold(k).trim()).filter(Boolean).map(k => [k, 2, true])];
  const nameOf = r => r.snip ? (r.it.name || T().snUntitled) : title(r.it);
  function search(q) {
    const toks = fold(q).split(/\s+/).filter(Boolean);
    if (!toks.length) return [];
    const out = [];
    for (const it of items) { if (!codeOf(it)) continue; const sc = score(toks, fieldsOf(it)); if (sc) out.push({ it, snip: false, sc }); } // no code = nothing to copy
    for (const it of snips) { const sc = score(toks, snipFields(it)); if (sc) out.push({ it, snip: true, sc: sc * 1.25 }); }
    return out.sort((a, b) => b.sc - a.sc || nameOf(a).localeCompare(nameOf(b), lang)).slice(0, MAX);
  }

  function setActive(i) {
    if (!results.length) return;
    active = (i + results.length) % results.length;
    list.querySelectorAll('.qa-item').forEach((el, k) => { el.classList.toggle('on', k === active); el.setAttribute('aria-selected', k === active); });
    input.setAttribute('aria-activedescendant', 'qa-o' + active);
    list.children[active].scrollIntoView({ block: 'nearest' });
  }

  function render() {
    const shown = input.value.trim().length > 0;
    list.hidden = !shown; input.setAttribute('aria-expanded', shown); input.removeAttribute('aria-activedescendant');
    if (!shown) return;
    if (!results.length) { list.innerHTML = `<div class="qa-empty">${esc(T().qaEmpty)}</div>`; return; }
    list.innerHTML = results.map((r, i) => {
      const cat = ((window.CATS || {})[r.it.cat] || {})[lang] || '';
      return `<div class="qa-item" role="option" id="qa-o${i}" data-i="${i}"><span class="qa-n">${esc(nameOf(r))}</span>${r.snip ? `<span class="qa-tag">${esc(T().qaSnippet)}</span>` : `<span class="qa-c">${esc(cat)}</span>`}</div>`;
    }).join('');
    setActive(0);
  }

  const hide = () => api.inv('qa-hide');
  function pick(i) {
    const r = results[i]; if (r) api.inv('qa-copy', { text: r.snip ? r.it.code : codeOf(r.it), msg: T().qaCopied(nameOf(r)) }); // main copies, closes us and shows the toast
  }

  api.on('qa-open', () => {
    load(); input.placeholder = T().qaPh; input.setAttribute('aria-label', T().qaPh);
    input.value = ''; results = []; render(); input.focus();
  });

  // The transparent window is sized to its content so it never blocks clicks on apps underneath.
  new ResizeObserver(() => api.inv('qa-size', Math.ceil(box.getBoundingClientRect().height) + 40)).observe(box);

  document.addEventListener('mousedown', e => { if (!e.target.closest('.qa-box')) hide(); });
  list.addEventListener('mousedown', e => e.preventDefault()); // keep focus in the input
  list.addEventListener('mousemove', e => { const el = e.target.closest('.qa-item'); if (el && +el.dataset.i !== active) setActive(+el.dataset.i); });
  list.addEventListener('click', e => { const el = e.target.closest('.qa-item'); if (el) pick(+el.dataset.i); });
  input.addEventListener('input', () => { results = search(input.value); render(); });
  input.addEventListener('keydown', e => {
    if (e.isComposing || e.keyCode === 229) return; // IME (e.g. Vietnamese Telex) still composing
    if (e.key === 'Escape') { e.preventDefault(); hide(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); pick(active); }
    else if (e.key === 'Tab') e.preventDefault();
  });
})();
