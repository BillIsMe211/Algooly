// QuickAlgo Snippets: standalone code snippets used by QuickAlgo (Alt+S).
// Stored in the app settings (S.snippets), which the QuickAlgo window reads. Editor = same overlay technique and
// syntax checking as the problem solution editor.
window.Snippets = (() => {
  let C, api, built = false, active = false, sel = '', q = '', diag = [], diagTool = '', chkT = null, chkSeq = 0, saveT = null, expFmt = 'json';
  const $ = s => document.querySelector(s), T = () => C.T(), esc = s => C.esc(s), list = () => C.S.snippets;
  const fold = s => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  const LANGS = ['cpp', 'py', 'text'], label = l => l === 'cpp' ? 'C++' : l === 'py' ? 'Python' : T().snPlain;
  const uid = () => 'sn:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const cur = () => list().find(x => x.id === sel);
  const save = () => { clearTimeout(saveT); saveT = setTimeout(C.persist, 250); }, flush = () => { clearTimeout(saveT); C.persist(); };
  const ic = d => `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const I = { plus: ic('<path d="M7 2.5v9M2.5 7h9"/>'), imp: ic('<path d="M7 2v7M4.2 6.4L7 9.2l2.8-2.8M2.5 11.5h9"/>'), exp: ic('<path d="M7 9.2V2.2M4.2 4.8L7 2l2.8 2.8M2.5 11.5h9"/>'), dup: ic('<rect x="4.5" y="4.5" width="7" height="7" rx="1.4"/><path d="M9.5 4.5V3.4a1 1 0 0 0-1-1H3.4a1 1 0 0 0-1 1v5.1a1 1 0 0 0 1 1h1.1"/>'), del: ic('<path d="M2.4 3.6h9.2M5.4 3.6V2.3h3.2v1.3M3.6 3.6l.5 8h5.8l.5-8M5.8 6v3.6M8.2 6v3.6"/>') };

  const seed = () => [{
    id: uid(),
    on: true,
    name: 'C++ Template',
    keys: 'template, io, fastio, freopen, cpp',
    lang: 'cpp',
    code: [
      '#include <bits/stdc++.h>',
      'using namespace std;',
      '',
      'int main() {',
      '    ios_base::sync_with_stdio(false);',
      '    cin.tie(nullptr);',
      '#ifndef ONLINE_JUDGE',
      '    freopen("input.txt", "r", stdin);',
      '    freopen("output.txt", "w", stdout);',
      '#endif',
      '',
      '    return 0;',
      '}',
      ''
    ].join('\n')
  }];

  // ---------- list
  function renderRows() {
    const t = T(), box = $('#snRows'), cnt = $('#snCount'); if (!box) return;
    const k = fold(q).trim(), rows = list().filter(s => !k || fold(s.name + ' ' + s.keys).includes(k));
    cnt.textContent = t.snCount(list().length);
    box.innerHTML = rows.length ? rows.map(s => `<div class="sn-row ${s.id === sel ? 'on' : ''} ${s.on === false ? 'off' : ''}" role="option" aria-selected="${s.id === sel}" data-snid="${esc(s.id)}"><div class="sn-rn"><b>${esc(s.name || t.snUntitled)}</b><small>${esc(s.keys)}</small></div><span class="sn-chip">${esc(label(s.lang))}</span></div>`).join('')
      : `<div class="sn-empty">${esc(list().length ? t.snNone : t.snEmpty)}</div>`;
  }

  // ---------- editor
  const gutterHtml = n => { const bad = new Set(diag.map(d => d.line)); let h = ''; for (let k = 1; k <= n; k++) h += (k > 1 ? '\n' : '') + (bad.has(k) ? `<b class="er">${k}</b>` : k); return h; };
  const vcol = (text, col) => { let v = 0; for (let k = 0; k < Math.min(col - 1, text.length); k++) v += text[k] === '\t' ? 4 - v % 4 : 1; return v; };
  function paintCode() {
    const ta = $('#snTa'), s = cur(); if (!ta || !s) return; const v = ta.value;
    $('#snHl code').innerHTML = (s.lang === 'text' || v.length > 120000 ? esc(v) : Syntax.html(v, s.lang)) + '\n';
    $('#snGut').innerHTML = gutterHtml(v.split('\n').length);
  }
  function paintDiag() {
    const ta = $('#snTa'), s = cur(), box = $('#snDiag'), bar = $('#snChk'); if (!ta || !s || !box || !bar) return;
    const lines = ta.value.split('\n'), t = T(), has = s.lang !== 'text' && ta.value.trim().length > 0;
    $('#snGut').innerHTML = gutterHtml(lines.length);
    box.innerHTML = diag.map(d => { const ln = Math.min(d.line, lines.length), text = lines[ln - 1] || '', tok = (/^\w+|^\S/.exec(text.slice(d.col - 1)) || [''])[0].length; return `<div class="hdl" style="top:${(ln - 1) * 18}px"><i style="left:${vcol(text, d.col)}ch;width:${Math.max(1, tok)}ch"></i></div>`; }).join('');
    bar.hidden = !has;
    bar.innerHTML = !diag.length ? `<span class="hchk-ok">✓ ${esc(t.chkOk)}</span><small>${esc(diagTool || t.chkQuick)}</small>`
      : `<button class="sn-jump" data-snjump="${diag[0].line}" title="${esc(t.chkJump)}"><b>✕ ${diag.length} ${esc(diag.length === 1 ? t.chkError : t.chkErrors)}</b><span>${esc(t.chkLine)} ${diag[0].line}: ${esc(diag[0].msg)}</span></button>`;
  }
  async function runCheck() {
    const ta = $('#snTa'), s = cur(); if (!ta || !s) return; const code = ta.value, lang = s.lang, seq = ++chkSeq;
    if (lang === 'text' || !code.trim()) { diag = []; diagTool = ''; return paintDiag(); }
    diag = Syntax.check(code, lang, T()); diagTool = ''; paintDiag();
    // A snippet is usually a fragment: without its own #include, check it with the usual contest prelude in front (2 lines)
    const pre = lang === 'cpp' && !/^\s*#\s*include/m.test(code) ? '#include <bits/stdc++.h>\nusing namespace std;\n' : '', skip = pre ? 2 : 0;
    const r = await api.inv('h-check', lang, pre + code);
    if (seq !== chkSeq || !r || r.error || !r.tool || !$('#snTa') || $('#snTa').value !== code) return; // no compiler found: keep the quick check
    diag = r.diags.filter(d => d.line > skip).map(d => ({ ...d, line: d.line - skip })); diagTool = r.tool; paintDiag();
  }
  const scheduleCheck = fast => { clearTimeout(chkT); chkT = setTimeout(runCheck, fast ? 60 : 900); };
  function jump(n) {
    const ta = $('#snTa'), ed = $('#snMain .hed'); if (!ta) return; const v = ta.value; let idx = 0;
    for (let k = 1; k < n; k++) { const j = v.indexOf('\n', idx); if (j < 0) break; idx = j + 1; }
    ta.focus(); ta.setSelectionRange(idx, idx); if (ed) ed.scrollTop = Math.max(0, (n - 3) * 18);
  }
  function renderEditor() {
    const t = T(), box = $('#snMain'), s = cur(); if (!box) return; diag = []; diagTool = '';
    if (!s) { box.innerHTML = `<div class="sn-blank"><i class="sn-bolt">${C.BOLT}</i><p>${esc(t.snPick)}</p><button class="hb pri" data-sn="new">${I.plus}<span>${esc(t.snNew)}</span></button></div>`; return; }
    box.innerHTML = `<div class="sn-fields"><label><span>${esc(t.snName)}</span><input id="snName" class="sn-in" value="${esc(s.name)}" placeholder="${esc(t.snUntitled)}" autocomplete="off" spellcheck="false"></label><label><span>${esc(t.snKeys)}</span><input id="snKeys" class="sn-in" value="${esc(s.keys)}" placeholder="${esc(t.snKeysPh)}" autocomplete="off" spellcheck="false"></label></div>
      <div class="sn-bar"><div class="sn-seg" role="tablist">${LANGS.map(l => `<button role="tab" aria-selected="${l === s.lang}" class="${l === s.lang ? 'a' : ''}" data-snlang="${l}">${esc(label(l))}</button>`).join('')}</div><div id="snChk" class="sn-chk" hidden></div></div>
      <div class="sn-code"><div class="hed"><div id="snGut" class="gut"></div><div class="hcode"><div id="snDiag" class="hdiag" aria-hidden="true"></div><pre id="snHl" class="hhl"><code></code></pre><textarea id="snTa" class="hta" spellcheck="false" autocomplete="off" autocapitalize="off" wrap="off" aria-label="${esc(t.snCode)}"></textarea></div></div></div>
      <div class="sn-act"><label class="sn-tog"><input type="checkbox" id="snOn" ${s.on === false ? '' : 'checked'}><span>${esc(t.snShow)}</span></label><span class="sp"></span><button class="hb ic" data-sn="dup" title="${esc(t.snDup)}" aria-label="${esc(t.snDup)}">${I.dup}</button><button class="hb ic sn-del" data-sn="del" title="${esc(t.del)}" aria-label="${esc(t.del)}">${I.del}</button></div>`;
    $('#snTa').value = s.code; paintCode(); scheduleCheck(true);
  }

  function render() {
    const e = $('#sview'); if (!e) return; const t = T();
    if (!sel || !cur()) sel = list()[0] ? list()[0].id : '';
    e.innerHTML = `<div class="sn"><aside class="sn-side"><div class="sn-top"><input id="snq" class="sn-in" placeholder="${esc(t.snSearch)}" value="${esc(q)}" autocomplete="off" spellcheck="false"><button class="hb ic" data-sn="new" title="${esc(t.snNew)}" aria-label="${esc(t.snNew)}">${I.plus}</button></div><div class="sn-count" id="snCount"></div><div class="sn-rows" id="snRows" role="listbox"></div><div class="sn-foot"><button class="hb" data-sn="import">${I.imp}<span>${esc(t.snImport)}</span></button><span class="sel sn-exp-sel"><select id="snExpFmt" aria-label="Export format">${['json', 'md', 'txt'].map(f => `<option value="${f}" ${expFmt === f ? 'selected' : ''}>.${f}</option>`).join('')}</select></span><button class="hb" data-sn="export">${I.exp}<span>${esc(t.snExport)}</span></button></div></aside><section class="sn-main" id="snMain"></section></div>`;
    renderRows(); renderEditor();
  }

  // ---------- actions
  function create() {
    if (!active) { C.setView('snip'); }
    const s = { id: uid(), name: '', keys: '', lang: 'cpp', code: '', on: true };
    list().unshift(s); sel = s.id; q = ''; flush(); render(); C.renderChrome(); const n = $('#snName'); if (n) n.focus();
  }
  function remove() {
    const s = cur(); if (!s || !confirm(T().delConfirm)) return;
    const i = list().indexOf(s); list().splice(i, 1); sel = (list()[i] || list()[i - 1] || {}).id || ''; flush(); render(); C.renderChrome();
  }
  function duplicate() {
    const s = cur(); if (!s) return; const c = { ...s, id: uid(), name: (s.name || T().snUntitled) + T().snCopy };
    list().splice(list().indexOf(s) + 1, 0, c); sel = c.id; flush(); render(); C.renderChrome();
  }
  async function exportAll() {
    const fmt = ($('#snExpFmt') && $('#snExpFmt').value) || expFmt || 'json';
    let out = '';
    if (fmt === 'md') {
      out = list().map(s => `## ${s.name || T().snUntitled}\n${s.keys ? `_${s.keys}_\n` : ''}\n\`\`\`${s.lang === 'py' ? 'python' : s.lang === 'text' ? 'txt' : 'cpp'}\n${String(s.code || '').trimEnd()}\n\`\`\`\n`).join('\n');
    } else if (fmt === 'txt') {
      out = list().map(s => `=== ${s.name || T().snUntitled} [${label(s.lang)}] ===\n${s.keys ? `Keys: ${s.keys}\n` : ''}\n${String(s.code || '').trimEnd()}\n`).join('\n\n');
    } else {
      out = JSON.stringify({ app: 'Algooly', type: 'quickalgo-snippets', version: 1, snippets: list() }, null, 2);
    }
    const r = await api.inv('snip-export', out, fmt);
    if (r && r.ok) C.toast(T().snExported); else if (r && r.error) C.toast(r.error);
  }
  function parseSnippetImport(res) {
    const raw = String((res && res.text) || '').replace(/^\uFEFF/, '');
    if (!raw.trim()) return [];
    try {
      const data = JSON.parse(raw);
      const arr = Array.isArray(data) ? data : data && Array.isArray(data.snippets) ? data.snippets : null;
      if (arr) return arr;
    } catch (e) {}
    const ext = String((res && res.ext) || '').toLowerCase();
    const mapLang = l => /^(py|python)$/.test(l) ? 'py' : /^(cpp|c\+\+|cc|cxx|c|h|hpp)$/.test(l) ? 'cpp' : 'text';
    if (ext === 'md' || /```/.test(raw)) {
      const out = [], re = /(?:^|\n)##\s+([^\n]+)\n(?:_([^\n]+)_\n)?[\s\S]*?```([a-z0-9_+.-]*)\r?\n([\s\S]*?)```/gi;
      let m;
      while ((m = re.exec(raw))) {
        out.push({ name: m[1].trim(), keys: (m[2] || '').trim(), lang: mapLang(String(m[3] || '').toLowerCase()), code: m[4], on: true });
      }
      if (out.length) return out;
    }
    const baseName = String((res && res.name) || '').replace(/\.[^.]+$/, '') || T().snUntitled;
    return [{ name: baseName, keys: ext || '', lang: mapLang(ext), code: raw, on: true }];
  }
  async function importAll() {
    const r = await api.inv('snip-import'); if (!r || r.canceled) return; if (r.error) return C.toast(r.error);
    const arr = parseSnippetImport(r);
    let n = 0;
    for (const x of arr) {
      if (!x || typeof x.code !== 'string' || typeof x.name !== 'string') continue;
      if (list().some(s => s.name === x.name && s.code === x.code)) continue;
      list().unshift({ id: uid(), name: x.name.slice(0, 120), keys: typeof x.keys === 'string' ? x.keys.slice(0, 200) : '', lang: LANGS.includes(x.lang) ? x.lang : 'text', code: x.code.slice(0, 200000), on: x.on !== false }); n++;
    }
    if (!n) return C.toast(T().snImportBad);
    flush(); render(); C.toast(T().snImported(n)); C.renderChrome();
  }

  function onClick(e) {
    const g = s => e.target.closest(s); let x;
    if ((x = g('[data-sn]'))) { const a = x.dataset.sn; return a === 'new' ? create() : a === 'del' ? remove() : a === 'dup' ? duplicate() : a === 'import' ? importAll() : exportAll(); }
    if ((x = g('[data-snjump]'))) return jump(+x.dataset.snjump);
    if ((x = g('[data-snlang]'))) { const s = cur(); if (!s || s.lang === x.dataset.snlang) return; s.lang = x.dataset.snlang; flush(); renderRows(); renderEditor(); return; }
    if ((x = g('[data-snid]'))) { if (x.dataset.snid === sel) return; sel = x.dataset.snid; renderRows(); renderEditor(); }
  }
  function onInput(e) {
    const t = e.target, s = cur();
    if (t.id === 'snq') { q = t.value; return renderRows(); }
    if (!s) return;
    if (t.id === 'snName') { s.name = t.value; renderRows(); return save(); }
    if (t.id === 'snKeys') { s.keys = t.value; renderRows(); return save(); }
    if (t.id === 'snTa') { s.code = t.value; paintCode(); scheduleCheck(); save(); }
  }
  function onChange(e) {
    if (e.target.id === 'snExpFmt') { expFmt = e.target.value; return; }
    const s = cur(); if (e.target.id === 'snOn' && s) { s.on = e.target.checked; flush(); renderRows(); }
  }
  function onKey(e) {
    if (e.target.id !== 'snTa') return;
    if (e.key === 'Tab' && !e.ctrlKey && !e.metaKey && !e.altKey) { // indent with 4 spaces instead of leaving the editor
      e.preventDefault(); const ta = e.target, a = ta.selectionStart, b = ta.selectionEnd;
      ta.setRangeText('    ', a, b, 'end'); ta.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }

  function init(core) {
    C = core; api = core.api;
    if (!Array.isArray(C.S.snippets)) { C.S.snippets = seed(); C.persist(); }
    const v = $('#sview'); v.addEventListener('click', onClick); v.addEventListener('input', onInput); v.addEventListener('change', onChange); v.addEventListener('keydown', onKey);
  }
  return { init, show() { active = true; render(); }, hide() { active = false; flush(); }, rerender() { if (active) render(); }, create, count: () => (C && Array.isArray(C.S.snippets) ? C.S.snippets.length : 0) };
})();
