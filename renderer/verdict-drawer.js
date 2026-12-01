(() => {
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const drawer = $('#qvDrawer');
  const stage = $('#qvStage');
  const listEl = $('#qvList');
  const flyout = $('#qvFlyout');
  const codeEl = $('#qvCode');
  const langBtn = $('#qvLangBtn');
  const flyVerdictEl = $('#qvFlyVerdict');
  const flyNameEl = $('#qvFlyName');
  const flyTtaEl = $('#qvFlyTta');
  const flyHintEl = $('#qvFlyHint');

  let items = [];
  let activeId = '';
  let activeVerdict = '';
  let activeLang = 'cpp';
  let submitting = false;
  let hoverInside = false;
  let lang = 'en';
  let tickTimer = 0;
  let focusTimer = 0;
  let removeTimers = new Set();
  let unsubs = [];

  const isElectronBridge = () => !!(window.qv && typeof window.qv.list === 'function');

  function getSavedState() {
    try { return JSON.parse(localStorage.getItem('algosearch') || '{}'); } catch (e) { return {}; }
  }

  function vLabel(code) {
    const key = String(code || '').trim().toUpperCase();
    let map = null;
    try { map = JSON.parse(localStorage.getItem('algosearch.verdictLabels') || 'null'); } catch (e) {}
    if (!map || typeof map !== 'object') map = getSavedState().verdictLabels;
    const custom = map && typeof map[key] === 'string' ? map[key].trim() : '';
    return custom || key;
  }

  function setVerdictLabel(code, nextName) {
    const key = String(code || '').trim().toUpperCase();
    if (!key) return;
    const clean = String(nextName || '').trim().slice(0, 18);
    const saved = getSavedState();
    let baseMap = null;
    try { baseMap = JSON.parse(localStorage.getItem('algosearch.verdictLabels') || 'null'); } catch (e) {}
    const nextMap = Object.assign({}, (baseMap && typeof baseMap === 'object' ? baseMap : saved.verdictLabels) || {});
    if (!clean || clean === key) delete nextMap[key];
    else nextMap[key] = clean;
    saved.verdictLabels = nextMap;
    try {
      localStorage.setItem('algosearch.verdictLabels', JSON.stringify(nextMap));
      localStorage.setItem('algosearch', JSON.stringify(saved));
    } catch (e) {}
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'qv-labels-changed', verdictLabels: nextMap }, window.location.origin);
    }
  }

  function applyThemeFromQueryOrStorage() {
    const q = new URLSearchParams(window.location.search);
    const saved = getSavedState();
    const t = q.get('theme') || saved.theme || document.documentElement.dataset.theme || 'light';
    document.documentElement.dataset.theme = t === 'dark' ? 'dark' : 'light';
    lang = q.get('lang') || saved.lang || 'en';
    document.documentElement.lang = lang;
    if (saved.codeLang === 'py') activeLang = 'py';
  }

  function T() {
    const dict = (window.I18N && (window.I18N[lang] || window.I18N.en)) || {};
    return {
      title: dict.qvTitle || 'Quick Verdict',
      sub: n => (typeof dict.qvSub === 'function' ? dict.qvSub(n) : `${n} pending screenshot${n === 1 ? '' : 's'}`),
      emptyTitle: dict.qvEmptyTitle || 'All caught up',
      emptyBody: dict.qvEmptyBody || 'No uncompleted problem screenshots without a verdict or solution.',
      cxPh: dict.qvCxPh || 'O(...)',
      codePh: dict.qvCodePh || '// Paste code (Enter: save to Coding History, Shift+Enter: newline)',
      flyHint: dict.qvFlyHint || 'Enter ↵ Save · Shift+Enter ↵ Newline · Esc Cancel',
      saving: dict.qvSaving || 'Saving…',
      close: dict.close || 'Close',
      refresh: dict.qvRefresh || 'Refresh',
      cancel: dict.cancel || 'Cancel'
    };
  }

  function fmtClock(ms) {
    const sec = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return h > 0
      ? `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
      : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function detectLang(code, fallback) {
    const src = String(code || '').trim();
    if (!src) return fallback === 'py' ? 'py' : 'cpp';
    if (/(^|\n)\s*#\s*include\b|\bstd::|\busing\s+namespace\s+std\b|\bint\s+main\s*\(|\bcin\s*>>|\bcout\s*<<|;\s*$/m.test(src)) return 'cpp';
    if (/(^|\n)\s*(def\s+\w+\s*\(|import\s+\w+|from\s+\w+\s+import\b|elif\s+.+:|if\s+__name__\s*==)|\bprint\s*\(|\bsys\.stdin\b/m.test(src)) return 'py';
    return fallback === 'py' ? 'py' : 'cpp';
  }

  async function bridgeList() {
    if (isElectronBridge()) return window.qv.list();
    const res = await fetch('/api/inv', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ch: 'qv-list', args: [] })
    });
    const j = await res.json();
    return j && j.result !== undefined ? j.result : j;
  }

  async function bridgeSubmit(payload) {
    if (isElectronBridge()) return window.qv.submit(payload);
    const res = await fetch('/api/inv', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ch: 'qv-submit', args: [payload] })
    });
    const j = await res.json();
    const out = j && j.result !== undefined ? j.result : j;
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'qv-submitted', payload: out }, window.location.origin);
    }
    return out;
  }

  function bridgeClose() {
    cleanup();
    if (isElectronBridge()) {
      window.qv.close();
      return;
    }
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'qv-close' }, window.location.origin);
    }
  }

  function bridgeHover(on) {
    if (isElectronBridge() && typeof window.qv.hover === 'function') {
      window.qv.hover(!!on);
    }
  }

  function bridgeOpenItem(id) {
    if (isElectronBridge() && typeof window.qv.openItem === 'function') {
      window.qv.openItem(id);
      return;
    }
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'qv-open-item', id }, window.location.origin);
    }
  }

  function setHeaderText() {
    const t = T();
    $('#qvTitle').textContent = t.title;
    $('#qvSub').textContent = t.sub(items.length);
    $('#qvClose').title = t.close;
    $('#qvClose').setAttribute('aria-label', t.close);
    $('#qvRefresh').title = t.refresh;
    $('#qvRefresh').setAttribute('aria-label', t.refresh);
    $('#qvFlyClose').setAttribute('aria-label', t.cancel);
    codeEl.placeholder = t.codePh;
    flyHintEl.textContent = submitting ? t.saving : t.flyHint;
  }

  function renderCards() {
    const t = T();
    setHeaderText();
    if (!items.length) {
      closeFlyout();
      listEl.innerHTML = `<div class="qv-empty"><b>${esc(t.emptyTitle)}</b><span>${esc(t.emptyBody)}</span></div>`;
      return;
    }
    const now = Date.now();
    listEl.innerHTML = items.map(item => {
      const isAct = item.id === activeId;
      const rotStyle = item.thumbRot ? ` style="transform:rotate(${item.thumbRot}deg)"` : '';
      return `<article class="qv-card${isAct ? ' is-active' : ''}" data-qvid="${esc(item.id)}" role="listitem">
        <div class="qv-top">
          <button type="button" class="qv-thumb-btn" data-qvopen="${esc(item.id)}" aria-label="${esc(item.name)}">
            ${item.thumbUrl ? `<img class="qv-thumb" src="${esc(item.thumbUrl)}" alt="${esc(item.name)}"${rotStyle}>` : ''}
          </button>
          <div class="qv-info">
            <div class="qv-name" title="${esc(item.name)}">${esc(item.name)}</div>
            <div class="qv-meta">
              <span class="qv-site">${esc(item.site || item.folderName || '')}</span>
              <span class="qv-timer" data-created="${item.createdAt}">${fmtClock(now - item.createdAt)}</span>
            </div>
          </div>
        </div>
        <div class="qv-controls">
          <input class="qv-cx" type="text" data-qvcx="${esc(item.id)}" value="${esc(item.complexity || '')}" placeholder="${esc(t.cxPh)}" aria-label="Complexity for ${esc(item.name)}" spellcheck="false" autocomplete="off">
          <div class="qv-pills" role="group" aria-label="Verdict for ${esc(item.name)}">
            ${['AC', 'WA', 'TLE', 'RTE'].map(v => { const lbl = vLabel(v); return `<button type="button" class="qv-pill ${v}${isAct && activeVerdict === v ? ' is-selected' : ''}" data-qvverdict="${v}" data-qvid="${esc(item.id)}" aria-label="${esc(lbl)} for ${esc(item.name)}" aria-pressed="${isAct && activeVerdict === v}">${esc(lbl)}</button>`; }).join('')}
          </div>
        </div>
      </article>`;
    }).join('');
  }

  function updateLiveTimers() {
    const now = Date.now();
    listEl.querySelectorAll('.qv-timer[data-created]').forEach(el => {
      const created = Number(el.dataset.created) || now;
      el.textContent = fmtClock(now - created);
    });
    if (activeId && !flyout.hidden) {
      const it = items.find(x => x.id === activeId);
      if (it) flyTtaEl.textContent = fmtClock(now - it.createdAt);
    }
  }

  function positionFlyoutForCard(cardEl) {
    if (!cardEl || !flyout) return;
    const vw = window.innerWidth || 760;
    const vh = window.innerHeight || 720;
    const r = cardEl.getBoundingClientRect();
    const fh = Math.max(250, flyout.offsetHeight || 250);
    if (vw <= 680) {
      flyout.style.top = `${Math.max(12, Math.min(vh - fh - 12, r.bottom + 6))}px`;
      return;
    }
    const maxTop = Math.max(12, vh - fh - 12);
    const top = Math.max(10, Math.min(maxTop, r.top));
    flyout.style.top = `${Math.round(top)}px`;
  }

  function openFlyout(id, verdict) {
    const item = items.find(x => x.id === id);
    if (!item) return;
    activeId = id;
    activeVerdict = verdict;

    listEl.querySelectorAll('.qv-card').forEach(c => {
      const match = c.dataset.qvid === id;
      c.classList.toggle('is-active', match);
      c.querySelectorAll('.qv-pill').forEach(p => {
        const sel = match && p.dataset.qvverdict === verdict;
        p.classList.toggle('is-selected', sel);
        p.setAttribute('aria-pressed', String(sel));
      });
    });

    flyVerdictEl.textContent = vLabel(verdict);
    flyVerdictEl.dataset.qvverdict = verdict;
    flyVerdictEl.className = `qv-fly-verdict ${verdict}`;
    flyNameEl.textContent = item.name;
    flyTtaEl.textContent = fmtClock(Date.now() - item.createdAt);
    langBtn.textContent = activeLang === 'py' ? 'Py' : 'C++';
    flyHintEl.textContent = T().flyHint;

    const cardEl = [...listEl.querySelectorAll('.qv-card')].find(c => c.dataset.qvid === id);
    flyout.hidden = false;
    flyout.classList.remove('is-open');
    positionFlyoutForCard(cardEl);
    void flyout.offsetWidth;
    flyout.classList.add('is-open');

    clearTimeout(focusTimer);
    focusTimer = setTimeout(() => {
      if (!flyout.hidden) codeEl.focus();
    }, 30);
  }

  function closeFlyout() {
    activeId = '';
    activeVerdict = '';
    flyout.classList.remove('is-open');
    flyout.hidden = true;
    codeEl.value = '';
    listEl.querySelectorAll('.qv-card').forEach(c => {
      c.classList.remove('is-active');
      c.querySelectorAll('.qv-pill').forEach(p => {
        p.classList.remove('is-selected');
        p.setAttribute('aria-pressed', 'false');
      });
    });
  }

  async function submitActive() {
    if (submitting || !activeId || !activeVerdict) return;
    const item = items.find(x => x.id === activeId);
    if (!item) return closeFlyout();

    const cxInput = [...listEl.querySelectorAll('.qv-cx')].find(inp => inp.dataset.qvcx === activeId);
    const complexity = cxInput ? cxInput.value.trim() : (item.complexity || '');
    const code = codeEl.value;
    const submittedId = activeId;
    const submittedVerdict = activeVerdict;
    const detected = detectLang(code, activeLang);

    submitting = true;
    flyHintEl.textContent = T().saving;
    try {
      const res = await bridgeSubmit({
        id: submittedId,
        verdict: submittedVerdict,
        complexity,
        code,
        lang: detected,
        submittedAt: Date.now()
      });
      if (!res || res.error) {
        flyHintEl.textContent = (res && res.error) || 'Failed';
        return;
      }

      closeFlyout();
      const cardEl = [...listEl.querySelectorAll('.qv-card')].find(c => c.dataset.qvid === submittedId);
      items = items.filter(x => x.id !== submittedId);
      setHeaderText();

      if (cardEl) {
        cardEl.classList.add('is-removing');
        const rt = setTimeout(() => {
          removeTimers.delete(rt);
          cardEl.remove();
          if (!items.length) renderCards();
        }, 195);
        removeTimers.add(rt);
      } else {
        renderCards();
      }
    } catch (e) {
      flyHintEl.textContent = String((e && e.message) || e || 'Error');
    } finally {
      submitting = false;
    }
  }

  async function loadItems() {
    try {
      const res = await bridgeList();
      if (res && !res.error) {
        if (res.theme) document.documentElement.dataset.theme = res.theme === 'dark' ? 'dark' : 'light';
        if (res.lang) lang = res.lang;
        items = Array.isArray(res.items) ? res.items : [];
      } else {
        items = [];
      }
    } catch (e) {
      items = [];
    }
    renderCards();
  }

  function onMouseMove(e) {
    const inside = !!(e.target && e.target.closest && (e.target.closest('#qvDrawer') || (!flyout.hidden && e.target.closest('#qvFlyout'))));
    if (inside !== hoverInside) {
      hoverInside = inside;
      bridgeHover(inside);
    }
  }

  function onStageMouseDown(e) {
    if (!e.target.closest('#qvDrawer') && !e.target.closest('#qvFlyout')) {
      bridgeClose();
    }
  }

  function onStageClick(e) {
    const g = sel => e.target.closest(sel);
    const pill = g('.qv-pill[data-qvverdict]');
    if (pill) {
      const id = pill.dataset.qvid;
      const v = pill.dataset.qvverdict;
      if (activeId === id && activeVerdict === v && !flyout.hidden) {
        codeEl.focus();
      } else {
        openFlyout(id, v);
      }
      return;
    }
    const openBtn = g('.qv-thumb-btn[data-qvopen]');
    if (openBtn) {
      bridgeOpenItem(openBtn.dataset.qvopen);
      return;
    }
    if (g('#qvClose')) { bridgeClose(); return; }
    if (g('#qvRefresh')) { loadItems(); return; }
    if (g('#qvFlyClose')) { closeFlyout(); return; }
    if (g('#qvLangBtn')) {
      activeLang = activeLang === 'cpp' ? 'py' : 'cpp';
      langBtn.textContent = activeLang === 'py' ? 'Py' : 'C++';
      codeEl.focus();
    }
  }

  function startInlineVerdictEdit(target, code) {
    if (!target || target.querySelector('.qv-vd-edit')) return;
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.className = 'qv-vd-edit';
    inp.maxLength = 18;
    inp.value = vLabel(code);
    inp.setAttribute('aria-label', `Edit label for ${code}`);
    target.replaceChildren(inp);
    inp.focus();
    inp.select();
    let done = false;
    const finish = save => {
      if (done) return;
      done = true;
      if (save) setVerdictLabel(code, inp.value);
      renderCards();
      if (activeId && activeVerdict && !flyout.hidden) {
        flyVerdictEl.textContent = vLabel(activeVerdict);
      }
    };
    inp.addEventListener('click', ev => ev.stopPropagation());
    inp.addEventListener('keydown', ev => {
      if (ev.key === 'Enter') { ev.preventDefault(); ev.stopPropagation(); finish(true); }
      else if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); finish(false); }
    });
    inp.addEventListener('blur', () => finish(true));
  }

  function onStageDblClick(e) {
    const el = e.target.closest('.qv-pill[data-qvverdict], .qv-fly-verdict[data-qvverdict]');
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    startInlineVerdictEdit(el, el.dataset.qvverdict);
  }

  function onInput(e) {
    if (e.target.classList && e.target.classList.contains('qv-cx')) {
      const id = e.target.dataset.qvcx;
      const item = items.find(x => x.id === id);
      if (item) item.complexity = e.target.value;
      return;
    }
    if (e.target === codeEl) {
      const detected = detectLang(codeEl.value, activeLang);
      if (codeEl.value.trim()) {
        activeLang = detected;
        langBtn.textContent = activeLang === 'py' ? 'Py' : 'C++';
      }
    }
  }

  function onKeyDown(e) {
    if (e.target === codeEl && e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && !e.isComposing) {
      e.preventDefault();
      e.stopPropagation();
      submitActive();
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      if (!flyout.hidden) closeFlyout();
      else bridgeClose();
    }
  }

  function onListScroll() {
    if (activeId && !flyout.hidden) {
      const cardEl = [...listEl.querySelectorAll('.qv-card')].find(c => c.dataset.qvid === activeId);
      positionFlyoutForCard(cardEl);
    }
  }

  function cleanup() {
    clearInterval(tickTimer); tickTimer = 0;
    clearTimeout(focusTimer); focusTimer = 0;
    for (const t of removeTimers) clearTimeout(t);
    removeTimers.clear();
    for (const u of unsubs) { try { u(); } catch (e) {} }
    unsubs = [];
    if (isElectronBridge() && typeof window.qv.removeAll === 'function') {
      window.qv.removeAll();
    }
    document.removeEventListener('mousemove', onMouseMove);
    stage.removeEventListener('mousedown', onStageMouseDown);
    stage.removeEventListener('click', onStageClick);
    stage.removeEventListener('dblclick', onStageDblClick);
    stage.removeEventListener('input', onInput);
    document.removeEventListener('keydown', onKeyDown);
    listEl.removeEventListener('scroll', onListScroll);
    window.removeEventListener('beforeunload', cleanup);
  }

  applyThemeFromQueryOrStorage();
  setHeaderText();
  document.addEventListener('mousemove', onMouseMove);
  stage.addEventListener('mousedown', onStageMouseDown);
  stage.addEventListener('click', onStageClick);
  stage.addEventListener('dblclick', onStageDblClick);
  stage.addEventListener('input', onInput);
  document.addEventListener('keydown', onKeyDown);
  listEl.addEventListener('scroll', onListScroll);
  window.addEventListener('beforeunload', cleanup);

  tickTimer = setInterval(updateLiveTimers, 1000);

  if (isElectronBridge() && typeof window.qv.on === 'function') {
    unsubs.push(window.qv.on('qv-open', () => {
      applyThemeFromQueryOrStorage();
      drawer.classList.add('is-open');
      loadItems();
    }));
    unsubs.push(window.qv.on('qv-refresh', () => {
      loadItems();
    }));
  }

  requestAnimationFrame(() => {
    drawer.classList.add('is-open');
  });
  loadItems();

  window.QuickVerdictDrawer = {
    refresh: loadItems,
    close: bridgeClose,
    cleanup
  };
})();
