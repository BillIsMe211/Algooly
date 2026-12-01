(() => {
const api = window.api;
const $ = s => document.querySelector(s), esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ic = (d, w = 13, extra = '') => `<svg width="${w}" height="${w}" viewBox="0 0 13 13" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
const IC = {
  ide: '<svg width="17" height="17" viewBox="0 0 17 17" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="M5.4 5L2 8.5 5.4 12M11.6 5L15 8.5 11.6 12M9.6 3.5L7.4 13.5"/></svg>',
  hist: '<svg width="17" height="17" viewBox="0 0 17 17" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M2 4.5A1.5 1.5 0 013.5 3H7l1.5 1.8h5A1.5 1.5 0 0115 6.3v6.2a1.5 1.5 0 01-1.5 1.5h-10A1.5 1.5 0 012 12.5z"/></svg>',
  bm: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M4 2.5h8v11l-4-2.8-4 2.8z"/></svg>',
  clock: '<svg width="17" height="17" viewBox="0 0 17 17" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><circle cx="8.5" cy="8.5" r="6.2"/><path d="M8.5 5v3.8l2.4 1.4"/></svg>',
  log: '<svg width="17" height="17" viewBox="0 0 17 17" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><g fill="currentColor" fill-opacity="0.38" stroke="none"><rect x="2.1" y="11.5" width="1.7" height="3.5" rx="0.3"/><rect x="4.8" y="8.5" width="1.7" height="6.5" rx="0.3"/><rect x="7.5" y="10" width="1.7" height="5" rx="0.3"/><rect x="10.2" y="6.4" width="1.7" height="8.6" rx="0.3"/><rect x="12.9" y="4.8" width="1.7" height="10.2" rx="0.3"/></g><path d="M1.9 9.5l5.4-4.7 1.5 1.4 5.6-4.1"/><path d="M12.1 2l2.4.1-.2 2.4"/></svg>',
  sun: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><circle cx="8" cy="8" r="3"/><path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M12.6 3.4l-1.1 1.1M4.5 11.5l-1.1 1.1"/></svg>',
  moon: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M13.2 10.1A5.5 5.5 0 015.9 2.8a5.5 5.5 0 107.3 7.3z"/></svg>',
  cp: ic('<rect x="4" y="4" width="7.5" height="7.5" rx="1.5"/><path d="M9 4V3a1 1 0 00-1-1H3a1 1 0 00-1 1v5a1 1 0 001 1h1"/>'),
  check: ic('<path d="M2.5 6.8l2.6 2.6 5.4-5.8"/>'),
  plus: ic('<path d="M6.5 2.5v8M2.5 6.5h8"/>'),
  x: '<svg width="10" height="10" viewBox="0 0 10 10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M1.5 1.5l7 7M8.5 1.5l-7 7"/></svg>'
};
const IS_MAC = /Mac/.test(navigator.userAgent);
const IS_ELECTRON = /\bElectron\b/i.test(navigator.userAgent);

const KEY_DEF = { new: 'Ctrl+N', newFolder: 'Ctrl+Shift+N', viewIde: 'Ctrl+1', viewHist: 'Ctrl+2', find: 'Ctrl+K', settings: 'Ctrl+,', rename: 'F2', copy: 'Ctrl+C', cut: 'Ctrl+X', paste: 'Ctrl+V', del: 'Delete', esc: 'Escape' };
const keyOf = a => (S.keys && Object.prototype.hasOwnProperty.call(S.keys, a)) ? String(S.keys[a] || '') : (KEY_DEF[a] || '');
const PUNCT = { Comma: ',', Period: '.', Slash: '/', Backslash: '\\', Minus: '-', Equal: '=', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backquote: '`' };
const NAMED = { ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', ' ': 'Space', Enter: 'Enter', Tab: 'Tab', Backspace: 'Backspace', Delete: 'Delete', Escape: 'Escape', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown', Insert: 'Insert' };
function chordOf(e) {
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return null;
  const m = []; if (e.ctrlKey || e.metaKey) m.push('Ctrl'); if (e.altKey) m.push('Alt'); if (e.shiftKey) m.push('Shift');
  let k; if (/^Key[A-Z]$/.test(e.code)) k = e.code.slice(3); else if (/^Digit\d$/.test(e.code)) k = e.code.slice(5); else if (/^F\d{1,2}$/.test(e.key)) k = e.key;
  else k = PUNCT[e.code] || NAMED[e.key] || (e.key && e.key.length === 1 ? e.key.toUpperCase() : null);
  return k ? [...m, k].join('+') : null;
}
const isKey = (e, a) => { const k = keyOf(a); return !!k && chordOf(e) === k; };
const validChord = c => /\+/.test(c) || /^(F\d{1,2}|Delete)$/.test(c);
const fmtChord = c => c ? c.split('+').map(p => IS_MAC && p === 'Ctrl' ? 'Cmd' : p === 'Escape' ? 'Esc' : p).join(' + ') : '';
const keyLabel = a => fmtChord(keyOf(a)).replace(/ \+ /g, '+').replace('Delete', 'Del');
const BOLT = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 3v7h6l-8 11v-7H5z"/></svg>';

const PRESETS = {
  sunset: 'linear-gradient(135deg,#f6a56b,#e0607e 55%,#5b4a9e)',
  ocean: 'linear-gradient(135deg,#69c3d8,#3a7bd5 55%,#1d2f6f)',
  forest: 'linear-gradient(135deg,#a8d5a2,#4f9a7a 55%,#1f4a4f)',
  dusk: 'linear-gradient(135deg,#8e9eab,#5a5f8f 55%,#232a4a)'
};
const DEF = { lang: 'vi', theme: 'light', bgUrl: '', preset: '', overlay: .45, blur: 0, panel: .78, tint: '', codeLang: 'cpp', keys: {}, historyLayout: 'cards', historyOrder: [], verdictLabels: {} };
let S = Object.assign({}, DEF);
try { Object.assign(S, JSON.parse(localStorage.getItem('algosearch') || '{}')); } catch (e) {}
if (!S.keys || typeof S.keys !== 'object') S.keys = {};
if (!S.verdictLabels || typeof S.verdictLabels !== 'object' || Array.isArray(S.verdictLabels)) S.verdictLabels = {};
try { const vRaw = JSON.parse(localStorage.getItem('algosearch.verdictLabels') || 'null'); if (vRaw && typeof vRaw === 'object' && !Array.isArray(vRaw)) Object.assign(S.verdictLabels, vRaw); else localStorage.setItem('algosearch.verdictLabels', JSON.stringify(S.verdictLabels)); } catch (e) {}
if (S.historyLayout !== 'tree' && S.historyLayout !== 'list') S.historyLayout = 'cards';
if (!Array.isArray(S.historyOrder)) S.historyOrder = [];
let persistT; const persist = () => { clearTimeout(persistT); persistT = setTimeout(() => { try { localStorage.setItem('algosearch', JSON.stringify(S)); } catch (e) {} }, 120); };
const persistNow = () => { clearTimeout(persistT); try { localStorage.setItem('algosearch', JSON.stringify(S)); } catch (e) {} };

const STD_VERDICTS = ['AC', 'WA', 'TLE', 'RTE', 'MLE'];
function verdictLabel(code) {
  const k = String(code || '').toUpperCase();
  const custom = S.verdictLabels && typeof S.verdictLabels[k] === 'string' ? S.verdictLabels[k].trim() : '';
  return custom || k;
}
function setVerdictLabel(code, next) {
  const k = String(code || '').toUpperCase();
  if (!STD_VERDICTS.includes(k)) return;
  if (!S.verdictLabels || typeof S.verdictLabels !== 'object') S.verdictLabels = {};
  const clean = String(next || '').trim().slice(0, 18);
  if (!clean || clean === k) delete S.verdictLabels[k];
  else S.verdictLabels[k] = clean;
  try { localStorage.setItem('algosearch.verdictLabels', JSON.stringify(S.verdictLabels)); } catch (e) {}
  persistNow();
  if (window.History && History.rerender) History.rerender();
  if (window.Progress && Progress.rerender) Progress.rerender();
}

let st = { view: 'ide', stab: 'gen' };
const T = () => I18N[S.lang] || I18N.vi;

function hexRgb(h) { const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(h || ''); return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)].join(',') : ''; }
function syncQuickThemeBtn() {
  const btn = $('#quickThemeBtn');
  if (!btn) return;
  const t = T();
  btn.innerHTML = S.theme === 'dark' ? IC.sun : IC.moon;
  const lbl = t.ideSwitchTheme || 'Toggle Light/Dark theme';
  btn.title = lbl;
  btn.setAttribute('aria-label', lbl);
}
function applyLook() {
  const r = document.documentElement, hasBg = !!(S.bgUrl || S.preset);
  r.dataset.theme = S.theme; document.body.classList.toggle('has-bg', hasBg);
  r.style.setProperty('--ov-a', hasBg ? S.overlay : 0); r.style.setProperty('--bg-blur', S.blur + 'px');
  const bgEl = $('#bg'); if (bgEl) { bgEl.style.filter = S.blur > 0 ? '' : 'none'; bgEl.style.backgroundImage = S.bgUrl ? `url("${S.bgUrl}")` : (PRESETS[S.preset] || 'none'); }
  r.style.setProperty('--panel-a', hasBg ? S.panel : 1); r.style.setProperty('--pblur', hasBg ? '10px' : '0px');
  const tc = hexRgb(S.tint); if (tc) r.style.setProperty('--ov-color', tc); else r.style.removeProperty('--ov-color');
  r.lang = S.lang;
  syncQuickThemeBtn();
  if (window.IDE && IDE.syncTheme) IDE.syncTheme();
}

function renderChrome() {
  const t = T();
  $('#setLabel').textContent = t.settings;
  const im = st.view === 'ide', hm = st.view === 'history', pm = st.view === 'progress', svm = st.view === 'saved';
  $('#main').classList.toggle('ide-mode', im);
  $('#main').classList.toggle('hist-mode', hm);
  $('#main').classList.toggle('prog-mode', pm);
  $('#main').classList.toggle('snip-mode', st.view === 'snip');
  $('#main').classList.toggle('saved-mode', svm);
  $('#hTitle').textContent = hm ? t.histTitle : pm ? t.plTitle : st.view === 'snip' ? t.snTitle : svm ? t.saved : (t.ideTitle || 'Code IDE');
  syncQuickThemeBtn();
  renderNetworkStatus();
  if (im && window.IDE && IDE.updateStatusBar) {
    IDE.updateStatusBar();
  } else {
    const sc = $('#stCount'); if (sc) sc.textContent = t.ready || '';
    const cur = $('#stCursor'); if (cur) cur.textContent = '';
  }

  const svCount = window.SavedView ? SavedView.count() : 0;
  const views = [
    ['ide', IC.ide, t.ideNav || 'IDE', ''],
    ['saved', IC.bm, t.saved, svCount],
    ['history', IC.hist, t.history, window.History ? History.count() : 0],
    ['progress', IC.log, t.plTitle, window.Progress ? Progress.count() : 0],
    ['snip', BOLT, t.snTitle, window.Snippets ? Snippets.count() : 0]
  ];
  $('#views').innerHTML = views.map(v => `<button class="nv ${st.view === v[0] ? 'on' : ''}" data-view="${v[0]}" data-tip="${esc(v[2])}" ${v[3] !== '' ? `data-tipn="${esc(v[3])}"` : ''} aria-label="${esc(v[2])}">${v[1]}<span>${esc(v[2])}</span>${v[3] !== '' ? `<span class="n">${esc(v[3])}</span>` : ''}</button>`).join('');
  const sb = $('#openSettings');
  sb.dataset.tip = t.settings;
  sb.setAttribute('aria-label', t.settings);
}

function renderNetworkStatus() {
  const online = navigator.onLine && window.systemNetworkOnline !== false, status = $('#networkStatus');
  if (!status) return;
  status.classList.toggle('online', online); status.classList.toggle('offline', !online);
  $('#networkLabel').textContent = online ? T().online : T().offline;
  status.dataset.tip = $('#networkLabel').textContent;
}
window.addEventListener('online', () => { window.browserNetworkOnline = true; renderNetworkStatus(); });
window.addEventListener('offline', () => { window.browserNetworkOnline = false; renderNetworkStatus(); });
api.on('network-status', online => { window.systemNetworkOnline = !!online; renderNetworkStatus(); });
api.inv('network-status').then(online => { window.systemNetworkOnline = !!online; renderNetworkStatus(); });

const reduceMotion = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
function animIn(el, cls = 'enter') { if (!el || reduceMotion()) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
function softHide(el, ms = 150) {
  const base = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'hidden'); let timer = 0;
  Object.defineProperty(el, 'hidden', { configurable: true,
    get() { return base.get.call(this) || this.classList.contains('closing'); },
    set(v) {
      v = !!v; clearTimeout(timer);
      if (v && !base.get.call(this) && !reduceMotion()) { this.classList.add('closing'); timer = setTimeout(() => { this.classList.remove('closing'); base.set.call(this, true); }, ms); }
      else { this.classList.remove('closing'); base.set.call(this, v); }
    } });
}
['#modal', '#warnModal', '#toast'].forEach(sel => { const e = $(sel); if (e) softHide(e); });

const appEl = $('#app'); appEl.classList.add('side-collapsed');
const tipEl = $('#tip'); let tipTimer = 0, tipHide = 0, tipFor = null;
function showTip(el) {
  const txt = el.dataset.tip; if (!txt) return;
  const n = el.dataset.tipn; clearTimeout(tipHide);
  tipEl.innerHTML = `<span>${esc(txt)}</span>` + (n !== undefined && n !== '' ? `<em>${esc(n)}</em>` : ''); tipEl.hidden = false; tipEl.classList.remove('show');
  const r = el.getBoundingClientRect(), tw = tipEl.offsetWidth, th = tipEl.offsetHeight;
  let x = r.right + 10, y = r.top + r.height / 2 - th / 2;
  tipEl.classList.toggle('below', false);
  x = Math.max(8, Math.min(x, window.innerWidth - tw - 8)); y = Math.max(8, Math.min(y, window.innerHeight - th - 8));
  tipEl.style.left = x + 'px'; tipEl.style.top = y + 'px'; tipEl.classList.add('show'); tipFor = el;
}
function hideTip(now) {
  clearTimeout(tipTimer); tipFor = null; tipEl.classList.remove('show'); clearTimeout(tipHide);
  if (now) tipEl.hidden = true; else tipHide = setTimeout(() => { if (!tipEl.classList.contains('show')) tipEl.hidden = true; }, 140);
}
document.addEventListener('mouseover', e => {
  const el = e.target.closest && e.target.closest('[data-tip]'); if (!el || el === tipFor) return;
  clearTimeout(tipTimer); tipTimer = setTimeout(() => showTip(el), 110);
});
document.addEventListener('mouseout', e => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el && !el.contains(e.relatedTarget)) hideTip(); });
document.addEventListener('mousedown', () => hideTip(true), true);
window.addEventListener('blur', () => hideTip(true));
{
  const tb = $('#titlebar'), setMax = v => tb.classList.toggle('is-max', !!v);
  api.on('maxstate', setMax); api.inv('win-ismax').then(setMax).catch(() => {});
  api.on('pop', () => animIn(appEl, 'popin'));
  api.on('goto', v => { if (v === 'history') { if (!$('#modal').hidden) $('#modal').hidden = true; setView('history'); } });
}
appEl.classList.add('boot'); requestAnimationFrame(() => requestAnimationFrame(() => appEl.classList.remove('boot')));

function renderMd(md) {
  const maths = []; const hold = (tex, disp) => { maths.push([tex, disp]); return `@@M${maths.length - 1}@@`; };
  md = String(md || '').split(/(```[\s\S]*?```|`[^`\n]+`)/g).map((p, i) => i % 2 ? p : p.replace(/\$\$([\s\S]+?)\$\$/g, (_, m) => hold(m, true)).replace(/\$((?:\\.|[^$\\\n])+?)\$/g, (_, m) => hold(m, false))).join('');
  const html = window.marked ? marked.parse(md, { gfm: true }) : `<pre>${esc(md)}</pre>`;
  return html.replace(/@@M(\d+)@@/g, (_, n) => { const [tex, d] = maths[+n]; try { return katex.renderToString(tex, { displayMode: d, throwOnError: true, strict: 'ignore' }); } catch (e) { return `<code>${esc(tex)}</code>`; } });
}

function closeMenu() { const m = document.querySelector('.ctx:not(.out)'); if (!m) return; if (reduceMotion()) return m.remove(); m.classList.add('out'); setTimeout(() => m.remove(), 110); }
function menu(x, y, its) {
  closeMenu(); const el = document.createElement('div'); el.className = 'ctx';
  el.innerHTML = its.map((it, i) => it.sep ? '<div class="sep"></div>' : `<button class="ci ${it.danger ? 'danger' : ''}" data-ci="${i}" ${it.off ? 'disabled' : ''}><span>${esc(it.label)}</span>${it.keys ? `<kbd>${esc(it.keys)}</kbd>` : ''}</button>`).join('');
  const margin = 6, viewportWidth = innerWidth, viewportHeight = innerHeight;
  el.style.maxWidth = `${Math.max(0, viewportWidth - margin * 2)}px`;
  el.style.maxHeight = `${Math.max(0, viewportHeight - margin * 2)}px`;
  el.style.overflowY = 'auto'; el.style.overflowX = 'hidden';
  document.body.appendChild(el);
  const width = el.offsetWidth, height = el.offsetHeight;
  const left = x + width > viewportWidth - margin ? x - width : x;
  const top = y + height > viewportHeight - margin ? y - height : y;
  el.style.left = `${Math.max(margin, Math.min(left, viewportWidth - width - margin))}px`;
  el.style.top = `${Math.max(margin, Math.min(top, viewportHeight - height - margin))}px`;
  el.addEventListener('click', e => { const b = e.target.closest('[data-ci]'); if (!b) return; const it = its[+b.dataset.ci]; closeMenu(); if (it.run) it.run(); });
}

function ask(title, val = '', ph = '') {
  return new Promise(res => {
    const w = document.createElement('div'); w.className = 'askwrap';
    w.innerHTML = `<div class="mask"></div><div class="dlg askd"><h2>${esc(title)}</h2><input id="askIn" value="${esc(val)}" placeholder="${esc(ph)}" spellcheck="false"><div class="dlgf"><button class="btn" data-a="0">${esc(T().cancel)}</button><button class="btn pri" data-a="1">${esc(T().ok)}</button></div></div>`;
    document.body.appendChild(w); const inp = w.querySelector('input'); inp.focus(); inp.select(); const done = v => { w.remove(); res(v); };
    w.addEventListener('click', e => { if (e.target.classList.contains('mask')) return done(null); const b = e.target.closest('[data-a]'); if (b) done(b.dataset.a === '1' ? inp.value.trim() : null); });
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); done(inp.value.trim()); } if (e.key === 'Escape') { e.stopPropagation(); done(null); } });
  });
}

function showHistoryHelp() {
  const t = T(); $('#modal').hidden = false;
  $('#dlgBody').innerHTML = `<h2>${esc(t.histHelpTitle)}</h2><p class="hint">${esc(t.histHelpBody)}</p><ul class="history-help-list"><li>${esc(t.histHelpCapture)}</li><li>${esc(t.histHelpCode)}</li><li>${esc(t.histHelpAuto)}</li></ul><div class="dlgf"><span></span><button class="btn pri" id="closeDlg">${esc(t.close)}</button></div>`;
}

function setView(v) {
  if (v === 'lib') v = 'ide';
  st.view = v;
  $('#main').classList.toggle('ide-mode', v === 'ide');
  $('#main').classList.toggle('hist-mode', v === 'history');
  $('#main').classList.toggle('prog-mode', v === 'progress');
  $('#main').classList.toggle('snip-mode', v === 'snip');
  $('#main').classList.toggle('saved-mode', v === 'saved');
  if (v === 'history') History.show(); else History.hide();
  if (v === 'progress' && window.Progress) Progress.show(); else if (window.Progress) Progress.hide();
  if (v === 'snip') Snippets.show(); else Snippets.hide();
  if (v === 'saved' && window.SavedView) SavedView.show(); else if (window.SavedView) SavedView.hide();
  if (v === 'ide' && window.IDE) IDE.show(); else if (window.IDE) IDE.hide();
  renderChrome();
  animIn(v === 'history' ? $('#hview') : v === 'progress' ? $('#pview') : v === 'snip' ? $('#sview') : v === 'saved' ? $('#savedview') : $('#ideRoot'));
}

function newItem() {
  if (st.view === 'snip') return Snippets.create();
  if (st.view === 'history') return History.create();
  if (st.view === 'ide' && window.IDE) return IDE.newTab();
}

function toast(m) {
  const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => t.hidden = true, 1500);
}

function openModelWarn() {
  const t = T(), m = $('#warnModal'); if (!m) return;
  const rich = x => esc(x).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  $('#warnTitle').textContent = t.modelWarnTitle;
  $('#warnBody').innerHTML = `<p>${rich(t.modelWarn1)}</p><p>${rich(t.modelWarn2)}</p>`;
  $('#warnClose').setAttribute('aria-label', t.close || 'Close'); $('#warnOk').textContent = t.modelWarnOk;
  m.hidden = false; $('#warnOk').focus();
}

async function openSettings(forceTab) {
  if (typeof forceTab === 'string') st.stab = forceTab;
  const t = T(), m = $('#modal'); m.hidden = false; const tab = st.stab || 'gen';
  const sl = (k, lab, min, max, step, v) => `<div class="sl"><label for="s_${k}">${esc(lab)}</label><input id="s_${k}" data-k="${k}" type="range" min="${min}" max="${max}" step="${step}" value="${v}"><output>${k === 'blur' ? v + 'px' : Math.round(v * 100) + '%'}</output></div>`;
  let body = '';
  if (tab === 'gen') {
    const c = await api.inv('cfg-get'), startOnLogin = !!c.startupSupported && !!c.startOnLogin;
    body = `<h5>${esc(t.stTheme)}</h5><div class="seg">${['light', 'dark'].map(x => `<button data-theme="${x}" class="${S.theme === x ? 'on' : ''}">${esc(t[x])}</button>`).join('')}</div>
    <h5>${esc(t.stLang)}</h5><div class="seg">${[['en', 'English'], ['vi', 'Tiếng Việt'], ['ru', 'Русский']].map(x => `<button data-lang="${x[0]}" class="${S.lang === x[0] ? 'on' : ''}">${x[1]}</button>`).join('')}</div>
    <h5>${esc(t.startupSection)}</h5><div class="tog"><button class="sw ${startOnLogin ? 'on' : ''}" id="swStartLogin" role="switch" aria-checked="${startOnLogin}" aria-label="${esc(t.startOnLogin)}" ${c.startupSupported ? '' : 'disabled'}></button><span>${esc(t.startOnLogin)}</span></div>
    <p class="hint">${esc(c.startupSupported ? t.startOnLoginHint : t.startOnLoginUnsupported)}</p>${c.startupError ? `<p class="hint err">${esc(t.startOnLoginFailed(c.startupError))}</p>` : ''}
    <h5>${esc(t.historyBackupTitle)}</h5><p class="hint">${esc(t.historyBackupHint)}</p><div class="row"><span class="sel"><select id="histExpFmt" aria-label="History export format"><option value="zip">.zip</option><option value="algooly">.algooly</option><option value="json">.json</option></select></span><button id="exportZip" class="btn">${esc(t.exportZip)}</button><button id="importZip" class="btn">${esc(t.importZip)}</button><button id="importFolder" class="btn">${esc(t.importFolder)}</button></div>`;
  } else if (tab === 'bg') {
    body = `<p class="hint">${esc(t.stBgHint)}</p>
    <div class="bgprev" id="bgprev" style="background-image:${S.bgUrl ? `url('${S.bgUrl}')` : (PRESETS[S.preset] || 'none')}"><i></i></div>
    <div class="row"><button class="btn pri" id="pickBg">${esc(t.pick)}</button><button class="btn" id="noBg">${esc(t.removeBg)}</button></div>
    <h5>${esc(t.presets)}</h5><div class="pres">${Object.keys(PRESETS).map(k => `<button data-preset="${k}" class="${!S.bgUrl && S.preset === k ? 'on' : ''}" style="background:${PRESETS[k]}" aria-label="${k}"></button>`).join('')}</div>
    ${sl('overlay', t.overlay, 0, 0.9, 0.01, S.overlay)}${sl('blur', t.blur, 0, 20, 1, S.blur)}${sl('panel', t.panel, 0.3, 1, 0.01, S.panel)}
    <div class="sl"><label>${esc(t.tint)}</label><div class="row"><input type="color" id="tintC" value="${S.tint || (S.theme === 'dark' ? '#0b0f1a' : '#ffffff')}"><button class="btn" id="tintAuto">${esc(t.tintAuto)}</button></div><span></span></div>
    <p class="hint">${esc(t.dropHint)}</p><button class="btn" id="resetAdj">${esc(t.reset)}</button>`;
  } else if (tab === 'hist') {
    const [c, det] = await Promise.all([api.inv('cfg-get'), api.inv('ide-detect-compilers').catch(() => ({}))]);
    const models = Array.isArray(c.modelList) ? [...new Set(c.modelList.filter(n => typeof n === 'string').map(n => n.trim()).filter(Boolean))] : [];
    const selectedModel = models.includes(c.model) ? c.model : '';
    const modelOptions = models.map(model => `<option value="${esc(model)}" ${model === selectedModel ? 'selected' : ''}>${esc(model)}</option>`).join('');
    const modelStatus = c.modelListLoaded ? (models.length ? t.modelsOk(models.length) : t.modelsNone) : '';
    const compBadge = info => info && info.found ? `<span class="badge" style="background:var(--ok-bg);color:var(--ok-t)">${esc(t.ideFound || 'Detected')}: ${esc(info.path)}</span>` : `<span class="badge" style="background:var(--hi-bg);color:var(--hi-t)">${esc(info && info.invalidCustom ? (t.ideCustomInvalid || 'Invalid') : (t.ideNotFound || 'Not found'))}</span>`;
    body = `<h5>${esc(t.histFolder)}</h5><div class="pathbox">${esc(c.root)}</div><div class="row"><button class="btn pri" id="pickRoot">${esc(t.chooseFolder)}</button><button class="btn" id="openRoot">${esc(t.openRoot)}</button></div>
    <h5>${esc(t.ideCompilerSection || 'Compilers & IDE')}</h5>
    <div class="comp-grid">
      <label class="comp-row"><span>${esc(t.ideCPath || 'C (gcc)')} ${compBadge(det.c)}</span><input id="cCompIn" class="hkin" value="${esc(c.cCompilerPath || '')}" placeholder="gcc / clang" spellcheck="false"></label>
      <label class="comp-row"><span>${esc(t.ideCppPath || 'C++ (g++)')} ${compBadge(det.cpp)}</span><input id="cppCompIn" class="hkin" value="${esc(c.cppCompilerPath || '')}" placeholder="g++ / clang++" spellcheck="false"></label>
      <label class="comp-row"><span>${esc(t.idePyPath || 'Python')} ${compBadge(det.py)}</span><input id="pyCompIn" class="hkin" value="${esc(c.pythonPath || '')}" placeholder="python3 / python" spellcheck="false"></label>
    </div>
    <div class="row" style="margin-top:8px"><button type="button" class="btn pri" id="saveCompilers">${esc(t.ideDetectBtn || 'Detect & Save')}</button></div>
    <h5>${esc(t.provider)}</h5><div class="row"><select id="providerIn" class="hkin"><option value="gemini" ${c.provider !== 'openai-compatible' ? 'selected' : ''}>Gemini</option><option value="openai-compatible" ${c.provider === 'openai-compatible' ? 'selected' : ''}>OpenAI-compatible</option></select></div>
    ${c.provider === 'openai-compatible' ? `<h5>${esc(t.baseUrl)}</h5><div class="row"><input id="baseUrlIn" class="hkin" style="flex:1;min-width:200px" value="${esc(c.baseUrl || '')}" spellcheck="false" placeholder="https://api.openai.com/v1"></div>` : ''}
    <h5>${esc(t.aiKey)} <button type="button" class="info-tip" title="${esc(t.aiKeyHint)}" aria-label="${esc(t.aiKeyHint)}">i</button> ${c.hasKey ? `<span class="badge" style="background:var(--ok-bg);color:var(--ok-t)">${esc(t.hasKey)}</span>` : ''}</h5>
    <div class="row"><input id="keyIn" type="password" class="hkin" style="flex:1;min-width:200px" autocomplete="off" placeholder="${c.hasKey ? '••••••••••••••••' : 'API key'}"><button class="btn pri" id="saveKey">${esc(t.saveKey)}</button>${c.hasKey ? `<button class="btn warn" id="clearKey">${esc(t.clearKey)}</button>` : ''}</div>
    <h5>${esc(t.model)}</h5><div class="row"><select id="modelOptions" class="hkin" style="flex:1;min-width:200px" data-current="${esc(selectedModel)}"><option value="" ${selectedModel ? '' : 'selected'}>${esc(t.chooseModel)}</option>${modelOptions}</select><button type="button" class="warn-btn" id="modelWarn" title="${esc(t.modelWarnLabel)}" aria-label="${esc(t.modelWarnLabel)}" aria-haspopup="dialog">!</button><button class="btn" id="loadModels">${esc(t.loadModels)}</button></div><p class="hint ${models.length ? 'okm' : ''}" id="aiMsg">${esc(modelStatus)}</p>
    <div class="tog"><button class="sw ${c.autoName ? 'on' : ''}" id="swAutoName" role="switch" aria-checked="${c.autoName}"></button><span>${esc(t.autoName)}</span></div>
    <div class="tog"><button class="sw ${c.autoLink ? 'on' : ''}" id="swAutoLink" role="switch" aria-checked="${c.autoLink}"></button><span>${esc(t.autoLink)}</span></div>`;
  } else if (tab === 'about') {
    body = `<h5>${esc(t.about)}</h5><p class="hint">${esc(t.author)}</p><div class="about-links"><a role="button" data-ext="https://github.com/BillIsMe211">${esc(t.github)} · github.com/BillIsMe211</a><div class="row"><span>${esc(t.contactEmail)}: <b>alphabezzy2n1@gmail.com</b></span></div></div>`;
  } else {
    const c = await api.inv('cfg-get');
    webHotkeyVerdict = c.hotkeyVerdict || '';
    const rows = [['capture', c.hotkey], ['captureRegion', c.hotkeyRegion], ['captureAppend', c.hotkeyAppend], ['new'], ['newFolder'], ['viewIde'], ['viewHist'], ['find'], ['settings'], ['rename'], ['copy'], ['cut'], ['paste'], ['del'], ['esc']];
    const row = r => `<tr><td><input class="hkin kin" readonly data-kact="${r[0]}" value="${esc(GLOBAL_KEYS[r[0]] ? fmtChord(r[1] || '').replace(/Super/g, IS_MAC ? 'Cmd' : 'Win') : fmtChord(keyOf(r[0])))}" placeholder="${esc(t.kOff)}" spellcheck="false" aria-label="${esc(KEY_LABEL(r[0]))}"></td><td>${esc(KEY_LABEL(r[0]))}</td></tr>`;
    body = `<p class="hint">${esc(t.kHint)}</p><h5>QuickAlgo & Overlays</h5><table class="ktab">${row(['quickAlgo', c.hotkeyQuick])}${row(['verdictDrawer', c.hotkeyVerdict])}</table><h5>${esc(t.sKeys)}</h5><table class="ktab">${rows.map(row).join('')}<tr><td><kbd>⌖ ${esc(t.kRightKey)}</kbd></td><td>${esc(t.kRight)}</td></tr></table><div class="row" style="margin-top:12px"><button class="link" id="kReset" type="button">${esc(t.kReset)}</button></div>`;
  }
  $('#dlgBody').innerHTML = `<h2>${esc(t.settings)}</h2><div class="stabs">${[['gen', t.sGeneral], ['bg', t.sBgTab], ['hist', t.sHist], ['keys', t.sKeys], ['about', t.about]].map(x => `<button data-stab="${x[0]}" class="${tab === x[0] ? 'on' : ''}">${esc(x[1])}</button>`).join('')}</div>${body}<div class="dlgf"><span></span><button class="btn pri" id="closeDlg">${esc(t.close)}</button></div>`;
}

async function setBg(src) { const u = await api.pickBg(src); if (u) { S.bgUrl = u; S.preset = ''; persistNow(); applyLook(); if (!$('#modal').hidden) openSettings(); } }

document.addEventListener('click', e => {
  const g = s => e.target.closest(s); let x;
  if (g('#quickThemeBtn')) {
    S.theme = S.theme === 'dark' ? 'light' : 'dark';
    persistNow();
    api.setTheme(S.theme);
    applyLook();
    return;
  }
  if ((x = g('[data-w]'))) return api.win(x.dataset.w);
  if ((x = g('[data-ext]'))) { e.preventDefault(); return api.openExt(x.dataset.ext); }
  if ((x = g('[data-view]'))) return setView(x.dataset.view);
  if ((x = g('[data-stab]'))) { st.stab = x.dataset.stab; return openSettings().then(() => $('#dlgBody').querySelectorAll('.stabs ~ *').forEach(n => animIn(n))); }
  if (g('#saveCompilers')) { api.inv('cfg-set', { cCompilerPath: ($('#cCompIn') && $('#cCompIn').value.trim()) || '', cppCompilerPath: ($('#cppCompIn') && $('#cppCompIn').value.trim()) || '', pythonPath: ($('#pyCompIn') && $('#pyCompIn').value.trim()) || '' }).then(() => openSettings('hist')); return; }
  if (g('#pickRoot')) { api.inv('h-pickroot').then(() => openSettings()); return; }
  if (g('#openRoot')) { api.inv('h-open'); return; }
  if (g('#saveKey')) { const v = $('#keyIn').value.trim(); if (!v) return; api.inv('key-set', v).then(() => { toast(T().keySaved); openSettings(); }); return; }
  if (g('#clearKey')) { api.inv('key-set', '').then(() => { toast(T().keyCleared); openSettings(); }); return; }
  if (g('#modelWarn')) { openModelWarn(); return; }
  if (g('#warnClose') || g('#warnOk') || g('#warnModal .mask')) { $('#warnModal').hidden = true; return; }
  if (g('#loadModels')) {
    const b = g('#loadModels'), msg = $('#aiMsg'), list = $('#modelOptions'), current = list.dataset.current;
    b.disabled = true; msg.textContent = '';
    api.inv('ai-models').then(r => {
      b.disabled = false;
      if (r && r.error) { msg.className = 'hint err'; msg.textContent = r.error === 'NO_KEY' ? T().noKey : T().modelsFailed(r.error); return; }
      if (!Array.isArray(r)) { msg.className = 'hint err'; msg.textContent = T().modelsFailed('Invalid response'); return; }
      const models = [...new Set(r.filter(n => typeof n === 'string').map(n => n.trim()).filter(Boolean))], options = document.createDocumentFragment();
      for (const n of models) { const option = document.createElement('option'); option.value = n; option.textContent = n; options.appendChild(option); }
      const selected = models.includes(current) ? current : '', placeholder = list.options[0];
      list.replaceChildren(placeholder, options); list.value = selected; list.dataset.current = selected; api.inv('cfg-set', { model: selected });
      const count = list.options.length - 1;
      if (!count) { msg.className = 'hint err'; msg.textContent = T().modelsNone; return; }
      msg.className = 'hint okm'; msg.textContent = T().modelsOk(count);
    }).catch(err => { b.disabled = false; msg.className = 'hint err'; msg.textContent = T().modelsFailed(err.message || String(err)); });
    return;
  }
  if (g('#swAutoLink')) { const on = !g('#swAutoLink').classList.contains('on'); api.inv('cfg-set', { autoLink: on }).then(() => openSettings()); return; }
  if (g('#swAutoName')) { const on = !g('#swAutoName').classList.contains('on'); api.inv('cfg-set', { autoName: on }).then(() => openSettings()); return; }
  if (g('#swStartLogin')) { const on = !g('#swStartLogin').classList.contains('on'); api.inv('cfg-set', { startOnLogin: on }).then(c => { if (c && c.startupError) toast(T().startOnLoginFailed(c.startupError)); openSettings(); }).catch(err => { toast(T().startOnLoginFailed(err.message || String(err))); openSettings(); }); return; }
  if (g('#exportZip') || g('#importZip') || g('#importFolder')) {
    const isExp = !!g('#exportZip'), isFolder = !!g('#importFolder'), btn = isExp ? g('#exportZip') : isFolder ? g('#importFolder') : g('#importZip');
    if (btn.disabled) return;
    btn.disabled = true; const old = btn.textContent; btn.textContent = isExp ? T().exporting : T().importing;
    const args = isExp ? [($('#histExpFmt') && $('#histExpFmt').value) || 'zip'] : [];
    return api.inv(isExp ? 'h-export-zip' : isFolder ? 'h-import-folder' : 'h-import-zip', ...args).then(r => {
      if (!r || r.canceled) return;
      if (r.error) return toast(r.error);
      const imported = (r.imported || 0) + (r.importedGroups || 0);
      toast(isExp ? T().exportDone(r.count) : (imported ? T().folderImportDone(imported) : T().importNone));
    }).finally(() => { btn.disabled = false; btn.textContent = old; });
  }
  if (g('#kReset')) {
    S.keys = {}; persistNow(); renderChrome();
    api.inv('cfg-set', { hotkey: 'Ctrl+Alt+S', hotkeyRegion: 'Ctrl+Alt+R', hotkeyAppend: 'Ctrl+Alt+A', hotkeyQuick: 'Alt+S', hotkeyVerdict: 'Ctrl+Alt+V' }).then(c => { webHotkeyVerdict = (c && c.hotkeyVerdict) || 'Ctrl+Alt+V'; openSettings(); });
    return;
  }
  if (g('#openSettings')) return openSettings();
  if (g('#closeDlg') || g('#modal .mask')) { $('#modal').hidden = true; return; }
  if ((x = g('button[data-theme]'))) { S.theme = x.dataset.theme; persistNow(); api.setTheme(S.theme); applyLook(); return openSettings(); }
  if ((x = g('[data-lang]'))) { S.lang = x.dataset.lang; api.setLang(S.lang); persistNow(); applyLook(); renderChrome(); History.rerender(); if (window.Progress) Progress.rerender(); if (window.IDE) IDE.rerender(); if (window.SavedView) SavedView.rerender(); Snippets.rerender(); return openSettings(); }
  if ((x = g('[data-preset]'))) { S.preset = x.dataset.preset; S.bgUrl = ''; persist(); applyLook(); return openSettings(); }
  if (g('#pickBg')) return setBg(null);
  if (g('#noBg')) { S.bgUrl = ''; S.preset = ''; persist(); applyLook(); return openSettings(); }
  if (g('#tintAuto')) { S.tint = ''; persist(); applyLook(); return openSettings(); }
  if (g('#resetAdj')) { Object.assign(S, { overlay: DEF.overlay, blur: DEF.blur, panel: DEF.panel, tint: '' }); persist(); applyLook(); return openSettings(); }
});

document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset && t.dataset.k) { S[t.dataset.k] = +t.value; t.nextElementSibling.textContent = t.dataset.k === 'blur' ? t.value + 'px' : Math.round(t.value * 100) + '%'; persist(); applyLook(); }
  if (t.id === 'tintC') { S.tint = t.value; persist(); applyLook(); }
});

document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'providerIn') { api.inv('cfg-set', { provider: t.value }).then(() => openSettings()); return; }
  if (t.id === 'baseUrlIn') { api.inv('cfg-set', { baseUrl: t.value.trim() }).then(() => openSettings()); return; }
  if (t.id === 'modelOptions') { t.dataset.current = t.value; api.inv('cfg-set', { model: t.value }); }
});

const GLOBAL_KEYS = { capture: 'hotkey', captureRegion: 'hotkeyRegion', captureAppend: 'hotkeyAppend', quickAlgo: 'hotkeyQuick', verdictDrawer: 'hotkeyVerdict' };
const KEY_LABEL = a => ({ capture: T().kCapture, captureRegion: T().kCaptureRegion, captureAppend: T().kCaptureAppend, new: T().kNew, newFolder: T().kNewFolder, viewIde: T().kViewLib, viewHist: T().kViewHist, find: T().kFind, quickAlgo: T().kQuickAlgo, verdictDrawer: T().kVerdictDrawer, settings: T().kSettings, rename: T().kRename, copy: T().kCopy, cut: T().kCut, paste: T().kPaste, del: T().kDel, esc: T().kEsc }[a] || a);
function captureKey(e) {
  const el = e.target, a = el.dataset.kact; if (e.key === 'Tab') return;
  e.preventDefault(); e.stopPropagation();
  if (e.key === 'Escape') { el.blur(); return; }
  if (e.key === 'Backspace') { if (GLOBAL_KEYS[a]) return api.inv('cfg-set', { [GLOBAL_KEYS[a]]: '' }).then(c => { if (c && 'hotkeyVerdict' in c) webHotkeyVerdict = c.hotkeyVerdict || ''; openSettings(); }); S.keys[a] = ''; persistNow(); return openSettings(); }
  if (GLOBAL_KEYS[a]) {
    const v = accel(e); if (!v) return;
    return api.inv('cfg-get').then(cc => {
      const dup = Object.keys(GLOBAL_KEYS).find(k => k !== a && cc[GLOBAL_KEYS[k]] === v); if (dup) return toast(`${T().kUsed}: ${KEY_LABEL(dup)}`);
      return api.inv('cfg-set', { [GLOBAL_KEYS[a]]: v }).then(c => { if (c && 'hotkeyVerdict' in c) webHotkeyVerdict = c.hotkeyVerdict || ''; openSettings(); if (IS_ELECTRON && !c[GLOBAL_KEYS[a] + 'Ok']) toast(T().hotkeyFail); });
    });
  }
  const ch = chordOf(e); if (!ch) return;
  if (!validChord(ch)) { toast(T().kNeedMod); return; }
  const dup = Object.keys(KEY_DEF).find(x => x !== a && keyOf(x) === ch); if (dup) { toast(`${T().kUsed}: ${KEY_LABEL(dup)}`); return; }
  S.keys[a] = ch; persistNow(); renderChrome(); openSettings();
}
function accel(e) {
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return null;
  const m = []; if (e.ctrlKey) m.push('Ctrl'); if (e.altKey) m.push('Alt'); if (e.shiftKey) m.push('Shift'); if (e.metaKey) m.push('Super'); if (!m.length) return null;
  let k = null; if (/^Key[A-Z]$/.test(e.code)) k = e.code.slice(3); else if (/^Digit\d$/.test(e.code)) k = e.code.slice(5); else if (/^F\d{1,2}$/.test(e.key)) k = e.key;
  else k = { ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', ' ': 'Space', Enter: 'Enter', Tab: 'Tab', Backspace: 'Backspace', Delete: 'Delete', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown', Insert: 'Insert' }[e.key];
  return k ? [...m, k].join('+') : null;
}

document.addEventListener('mousedown', e => { if (!e.target.closest('.ctx')) closeMenu(); }, true);
document.addEventListener('click', e => { const m = document.querySelector('.ctx'); if (m && !m.contains(e.target)) closeMenu(); }, true);
document.addEventListener('scroll', e => { const m = document.querySelector('.ctx'); if (m && !m.contains(e.target)) closeMenu(); }, true);
window.addEventListener('blur', closeMenu);

document.addEventListener('keydown', e => {
  if (document.querySelector('.askwrap')) return;
  const inCM = !!(e.target && e.target.closest && e.target.closest('.CodeMirror'));
  if (e.target && e.target.dataset && e.target.dataset.kact) { captureKey(e); return; }
  if (e.key === 'Tab' && e.target && e.target.id === 'hta') return;
  if (e.key === 'Escape' && document.querySelector('.ctx')) { e.preventDefault(); e.stopImmediatePropagation(); closeMenu(); return; }
  if (e.key === 'Escape' && qvWebWrap) { e.preventDefault(); e.stopImmediatePropagation(); closeWebVerdictDrawer(); return; }
  const ch = chordOf(e);
  if (!IS_ELECTRON && webHotkeyVerdict && accel(e) === webHotkeyVerdict) { e.preventDefault(); e.stopImmediatePropagation(); return toggleWebVerdictDrawer(); }
  if (st.view === 'ide' && !inCM && (e.ctrlKey || e.metaKey) && !e.altKey && e.code === 'KeyS') {
    e.preventDefault();
    if (window.IDE) IDE.saveCurrent(e.shiftKey);
    return;
  }
  if (ch) {
    if (!inCM && ch === keyOf('new')) { e.preventDefault(); return newItem(); }
    if (ch === keyOf('viewIde')) { e.preventDefault(); return setView('ide'); }
    if (ch === keyOf('viewHist')) { e.preventDefault(); return setView('history'); }
    if (ch === keyOf('settings')) { e.preventDefault(); return openSettings(); }
  }
  if (isKey(e, 'find')) {
    e.preventDefault();
    const f = st.view === 'history' ? $('#hq') : st.view === 'progress' ? $('#pq') : st.view === 'snip' ? $('#snq') : st.view === 'saved' ? $('#svQ') : null;
    if (f) { f.focus(); f.select(); }
    return;
  }
  if (isKey(e, 'esc')) {
    if (!$('#warnModal').hidden) { $('#warnModal').hidden = true; return; }
    if (!$('#modal').hidden) $('#modal').hidden = true;
  }
});

window.addEventListener('dragover', e => e.preventDefault());
window.addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f && /^image\//.test(f.type)) setBg(api.pathOf(f)); });

// ---------- Quick Verdict Drawer (Web preview on-demand overlay; destroyed cleanly on close/blur)
let webHotkeyVerdict = 'Ctrl+Alt+V';
let qvWebWrap = null, qvWebFrame = null;
function onWebDrawerBlur() {
  setTimeout(() => {
    if (!qvWebWrap) return;
    const ae = document.activeElement;
    if (ae && (ae === qvWebFrame || qvWebWrap.contains(ae))) return;
    closeWebVerdictDrawer();
  }, 60);
}
function closeWebVerdictDrawer() {
  window.removeEventListener('blur', onWebDrawerBlur);
  if (qvWebFrame) { try { qvWebFrame.src = 'about:blank'; } catch (e) {} }
  if (qvWebWrap) qvWebWrap.remove();
  qvWebWrap = null;
  qvWebFrame = null;
}
function openWebVerdictDrawer() {
  if (qvWebWrap) return;
  const wrap = document.createElement('div');
  wrap.className = 'qv-web-wrap';
  const frame = document.createElement('iframe');
  frame.className = 'qv-web-frame';
  frame.title = T().qvTitle || 'Quick Verdict';
  frame.src = `verdict-drawer.html?theme=${encodeURIComponent(S.theme)}&lang=${encodeURIComponent(S.lang)}`;
  wrap.addEventListener('mousedown', e => { if (e.target === wrap) closeWebVerdictDrawer(); });
  wrap.appendChild(frame);
  document.body.appendChild(wrap);
  qvWebWrap = wrap;
  qvWebFrame = frame;
  window.addEventListener('blur', onWebDrawerBlur);
  frame.addEventListener('load', () => { try { frame.contentWindow?.focus(); } catch (e) {} }, { once: true });
}
function toggleWebVerdictDrawer() {
  if (qvWebWrap) closeWebVerdictDrawer();
  else openWebVerdictDrawer();
}
window.addEventListener('message', e => {
  if (e.origin !== window.location.origin || !e.data || typeof e.data !== 'object') return;
  if (e.data.type === 'qv-close') { closeWebVerdictDrawer(); return; }
  if (e.data.type === 'qv-submitted') {
    if (window.History && typeof History.reload === 'function') History.reload();
    else if (window.History && typeof History.rerender === 'function') History.rerender();
    return;
  }
  if (e.data.type === 'qv-labels-changed') {
    const payload = e.data.verdictLabels;
    if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
      S.verdictLabels = Object.assign({}, payload);
      try { localStorage.setItem('algosearch.verdictLabels', JSON.stringify(S.verdictLabels)); } catch (err) {}
    } else {
      try { const next = JSON.parse(localStorage.getItem('algosearch.verdictLabels') || '{}'); S.verdictLabels = next && typeof next === 'object' ? next : {}; } catch (err) {}
    }
    persistNow();
    if (window.History && History.rerender) History.rerender();
    if (window.Progress && Progress.rerender) Progress.rerender();
    return;
  }
  if (e.data.type === 'qv-open-item') {
    closeWebVerdictDrawer();
    if (e.data.id && window.__core && window.__core.openHistoryProblem) window.__core.openHistoryProblem(e.data.id);
  }
});
api.inv('cfg-get').then(c => { if (c && 'hotkeyVerdict' in c) webHotkeyVerdict = c.hotkeyVerdict || ''; }).catch(() => {});

// ---------- bootstrap
api.setLang(S.lang);
applyLook();
window.__core = {
  S, st, T, esc, BOLT,
  complexities: () => {
    const set = new Set(['O(1)', 'O(log n)', 'O(n)', 'O(n log n)', 'O(n^2)', 'O(2^n)']);
    if (window.History && History.getItems) {
      for (const it of History.getItems()) {
        if (it && it.meta && it.meta.complexity) set.add(it.meta.complexity);
      }
    }
    return [...set];
  },
  isKey, keyLabel, IC, toast, menu, closeMenu, ask, setView,
  openHistoryProblem: id => { setView('history'); History.open(id); },
  openInIde: id => { setView('ide'); if (window.IDE) IDE.openProblem(id); },
  renderMd, openSettings, showHistoryHelp, api,
  persist: persistNow,
  renderChrome: () => renderChrome(),
  verdictLabel, setVerdictLabel
};
if (window.IDE) IDE.init(window.__core);
if (window.SavedView) SavedView.init(window.__core);
History.init(window.__core);
if (window.Progress) Progress.init(window.__core);
Snippets.init(window.__core);
window.__algo = {
  setView, S, st, openSettings, applyLook,
  toggleVerdictDrawer: toggleWebVerdictDrawer,
  verdictLabel, setVerdictLabel,
  setState: o => { Object.assign(st, o); renderChrome(); }
};
setView('ide');
})();
