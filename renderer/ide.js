window.IDE = (() => {
  const STORE_KEY = 'algooly.ide.v1';
  const STARTERS = {
    cpp: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    return 0;
}
`,
    c: `#include <stdio.h>
#include <stdlib.h>

int main(void) {

    return 0;
}
`,
    py: `import sys


def solve():
    input = sys.stdin.readline


if __name__ == '__main__':
    solve()
`
  };

  const CP_WORDS = {
    cpp: [
      'include', 'bits/stdc++.h', 'iostream', 'vector', 'string', 'algorithm', 'map', 'set',
      'unordered_map', 'unordered_set', 'pair', 'tuple', 'queue', 'priority_queue', 'stack',
      'deque', 'bitset', 'array', 'numeric', 'cmath', 'cstring', 'limits', 'using', 'namespace',
      'std', 'long', 'double', 'bool', 'void', 'const', 'constexpr', 'auto', 'return', 'for',
      'while', 'if', 'else', 'switch', 'break', 'continue', 'struct', 'class', 'template',
      'typename', 'push_back', 'emplace_back', 'pop_back', 'size', 'empty', 'begin', 'end',
      'rbegin', 'rend', 'lower_bound', 'upper_bound', 'binary_search', 'sort', 'stable_sort',
      'reverse', 'accumulate', 'iota', 'fill', 'min', 'max', 'swap', 'gcd', 'lcm', 'cin', 'cout',
      'endl', 'getline', 'sync_with_stdio', 'nullptr', 'make_pair', 'make_tuple', 'int64_t', 'uint64_t'
    ],
    c: [
      'include', 'stdio.h', 'stdlib.h', 'string.h', 'math.h', 'stdint.h', 'stdbool.h', 'limits.h',
      'ctype.h', 'printf', 'scanf', 'fprintf', 'fscanf', 'sprintf', 'sscanf', 'fgets', 'puts',
      'getchar', 'putchar', 'malloc', 'calloc', 'realloc', 'free', 'qsort', 'bsearch', 'memset',
      'memcpy', 'memmove', 'memcmp', 'strlen', 'strcmp', 'strncmp', 'strcpy', 'strncpy', 'strcat',
      'abs', 'labs', 'llabs', 'sqrt', 'pow', 'floor', 'ceil', 'fabs', 'size_t', 'int64_t', 'uint64_t',
      'struct', 'typedef', 'enum', 'const', 'static', 'inline', 'return', 'for', 'while', 'if', 'else', 'sizeof', 'NULL'
    ],
    py: [
      'import', 'from', 'sys', 'math', 'collections', 'defaultdict', 'Counter', 'deque', 'heapq',
      'heappush', 'heappop', 'bisect', 'bisect_left', 'bisect_right', 'itertools', 'functools',
      'lru_cache', 'cache', 'def', 'return', 'class', 'if', 'elif', 'else', 'for', 'while', 'break',
      'continue', 'pass', 'in', 'not', 'and', 'or', 'is', 'None', 'True', 'False', 'lambda',
      'len', 'range', 'enumerate', 'zip', 'sorted', 'reversed', 'sum', 'min', 'max', 'abs', 'pow',
      'divmod', 'map', 'filter', 'any', 'all', 'set', 'dict', 'list', 'tuple', 'int', 'float', 'str',
      'print', 'input', 'stdin', 'readline', 'append', 'pop', 'sort', 'split', 'join'
    ]
  };

  const ICON_COPY = '<svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="7" height="7" rx="1.4"/><path d="M9 4V2.8A1 1 0 008 1.8H2.8a1 1 0 00-1 1V8a1 1 0 001 1H4"/></svg>';
  const ICON_PLAY = '<svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M4 2.8l7 4.2-7 4.2z"/></svg>';
  const ICON_BUG = '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 6.2a2.5 2.5 0 015 0V10a2.5 2.5 0 01-5 0z"/><path d="M6.3 3.9L5 2.5M9.7 3.9L11 2.5M3 7h2.5M10.5 7H13M2.5 10.5h3M10.5 10.5h3M4 13.2l1.8-1.4M12 13.2l-1.8-1.4"/></svg>';
  const ICON_SHIELD = '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M9 2.2l5.5 2.1v4.4c0 3.4-2.3 6.1-5.5 7.1-3.2-1-5.5-3.7-5.5-7.1V4.3z"/><path d="M6.7 9.1l1.6 1.6 3.1-3.3" stroke-linecap="round"/></svg>';
  const ICON_FOLDER = '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M2.5 5.5A1.5 1.5 0 014 4h4l1.6 2H16a1.5 1.5 0 011.5 1.5v7A1.5 1.5 0 0116 16H4a1.5 1.5 0 01-1.5-1.5z"/></svg>';
  const ICON_CODE_BADGE = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 4.5L2 8l3.5 3.5M10.5 4.5L14 8l-3.5 3.5"/></svg>';

  const ICON_CHEV = '<svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 3.5l3 3 3-3"/></svg>';
  const FONT_SIZES = [12, 13, 14, 15, 16, 18];
  const TIMEOUTS = [1000, 2000, 3000, 5000, 10000];
  const LANGS = ['cpp', 'c', 'py'];

  let C, api, mounted = false, active = false, cm = null, syncingCm = false;
  let running = false, aiBusy = false, diagMarks = [];
  let stmtCache = null, stmtZoom = 1, stmtIdx = 0;
  let aiState = { open: false, text: '', codeBlock: '', error: '' };
  let lastRun = null;
  let cmRefreshQueued = false;
  const saving = new Set();

  let state = loadState();

  function defaultTab(overrides = {}) {
    const lang = LANGS.includes(overrides.lang) ? overrides.lang : 'cpp';
    const code = overrides.code != null ? overrides.code : (STARTERS[lang] || STARTERS.cpp);
    return Object.assign({
      id: 'tab_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      title: `main.${lang === 'py' ? 'py' : lang === 'c' ? 'c' : 'cpp'}`,
      lang,
      code,
      savedCode: code,
      linkedProblemId: '',
      linkedTitle: '',
      customSavePath: '',
      customDisplayPath: '',
      dirty: false
    }, overrides, { lang, code });
  }

  function loadState() {
    const base = {
      tabs: [],
      activeId: '',
      showStatement: true,
      runnerOpen: true,
      runnerTab: 'io',
      runnerHeight: 240,
      stmtWidth: 340,
      aiWidth: 360,
      stdin: '',
      tests: [{ id: 'tc_1', name: 'Sample 1', input: '', expected: '' }],
      timeoutMs: 2000,
      fontSize: 13,
      tabSize: 4
    };
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
      if (saved && typeof saved === 'object') Object.assign(base, saved);
    } catch (e) {}
    if (!Array.isArray(base.tabs) || !base.tabs.length) {
      base.tabs = [defaultTab()];
    } else {
      base.tabs = base.tabs.map(t => {
        const tab = defaultTab(t);
        // Tabs saved before the snapshot existed keep their dirty flag until the next save.
        if (t.savedCode == null) tab.savedCode = t.dirty ? null : tab.code;
        return tab;
      });
    }
    if (!base.tabs.some(t => t.id === base.activeId)) base.activeId = base.tabs[0].id;
    if (!Array.isArray(base.tests) || !base.tests.length) {
      base.tests = [{ id: 'tc_1', name: 'Sample 1', input: '', expected: '' }];
    }
    const num = (v, lo, hi, d) => Math.max(lo, Math.min(hi, Number(v) || d));
    base.fontSize = num(base.fontSize, 11, 22, 13);
    base.tabSize = Number(base.tabSize) === 2 ? 2 : 4;
    base.timeoutMs = num(base.timeoutMs, 500, 30000, 2000);
    base.runnerHeight = num(base.runnerHeight, 120, 600, 240);
    base.stmtWidth = num(base.stmtWidth, 240, 700, 340);
    base.aiWidth = num(base.aiWidth, 260, 700, 360);
    return base;
  }

  let saveTimer = 0;
  function persist() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(STORE_KEY, JSON.stringify({
          tabs: state.tabs.slice(0, 30),
          activeId: state.activeId,
          showStatement: !!state.showStatement,
          runnerOpen: !!state.runnerOpen,
          runnerTab: state.runnerTab,
          runnerHeight: state.runnerHeight,
          stmtWidth: state.stmtWidth,
          aiWidth: state.aiWidth,
          stdin: state.stdin,
          tests: state.tests.slice(0, 50),
          timeoutMs: state.timeoutMs,
          fontSize: state.fontSize,
          tabSize: state.tabSize
        }));
      } catch (e) {}
    }, 120);
  }

  const $ = s => document.querySelector(s);
  const esc = s => (C ? C.esc(s) : String(s == null ? '' : s));
  const T = () => (C ? C.T() : {});
  const curTab = () => state.tabs.find(t => t.id === state.activeId) || state.tabs[0];
  const cmMode = lang => lang === 'c' ? 'text/x-csrc' : lang === 'py' ? 'text/x-python' : 'text/x-c++src';
  const extFor = lang => lang === 'c' ? 'c' : lang === 'py' ? 'py' : 'cpp';
  const destinationLabel = tab => !tab ? '' : tab.customSavePath
    ? (tab.customDisplayPath || tab.customSavePath)
    : tab.linkedProblemId ? (tab.linkedTitle || tab.linkedProblemId) : '';
  const syncDirty = tab => { tab.dirty = tab.savedCode == null ? true : tab.code !== tab.savedCode; };
  const markSaved = tab => { tab.savedCode = tab.code; tab.dirty = false; };
  const refreshCm = () => {
    if (cmRefreshQueued) return;
    cmRefreshQueued = true;
    requestAnimationFrame(() => { cmRefreshQueued = false; if (cm) cm.refresh(); });
  };
  const langLabel = (lang, t = T()) => lang === 'c' ? (t.ideLangC || 'C17') : lang === 'py' ? (t.ideLangPy || 'Python') : (t.ideLangCpp || 'C++17');

  function registerHintHelper() {
    if (!window.CodeMirror || CodeMirror._algoolyHintRegistered) return;
    CodeMirror._algoolyHintRegistered = true;
    CodeMirror.registerHelper('hint', 'algooly', editor => {
      const cur = editor.getCursor();
      const line = editor.getLine(cur.line) || '';
      let start = cur.ch;
      while (start > 0 && /[\w.]/.test(line.charAt(start - 1))) start--;
      const token = line.slice(start, cur.ch);
      const tab = curTab();
      const lang = tab ? tab.lang : 'cpp';
      const dict = new Set(CP_WORDS[lang] || CP_WORDS.cpp);
      const bufMatches = editor.getValue().match(/[A-Za-z_]\w{2,}/g) || [];
      for (const w of bufMatches) if (w !== token) dict.add(w);
      const lower = token.toLowerCase();
      const list = [...dict].filter(w => !lower || w.toLowerCase().startsWith(lower)).sort((a, b) => a.length - b.length || a.localeCompare(b)).slice(0, 40);
      return {
        list,
        from: CodeMirror.Pos(cur.line, start),
        to: CodeMirror.Pos(cur.line, cur.ch)
      };
    });
  }

  function sanitizeHtml(html) {
    const tpl = document.createElement('template');
    tpl.innerHTML = html;
    tpl.content.querySelectorAll('script,style,iframe,object,embed,link,meta').forEach(n => n.remove());
    tpl.content.querySelectorAll('*').forEach(el => {
      for (const attr of [...el.attributes]) {
        const name = attr.name.toLowerCase();
        const val = String(attr.value || '').trim();
        if (name.startsWith('on') || ((name === 'href' || name === 'src') && /^javascript:/i.test(val))) {
          el.removeAttribute(attr.name);
        }
      }
      if (el.tagName === 'A') {
        const h = el.getAttribute('href') || '';
        if (/^https?:/i.test(h)) {
          el.dataset.ext = h;
          el.removeAttribute('href');
          el.style.cursor = 'pointer';
        } else {
          el.removeAttribute('href');
        }
      }
    });
    return tpl.innerHTML;
  }

  function renderMdSafe(md) {
    if (!md) return '';
    if (C && C.renderMd) return sanitizeHtml(C.renderMd(md));
    if (window.marked) return sanitizeHtml(marked.parse(md, { gfm: true }));
    return `<pre>${esc(md)}</pre>`;
  }

  function extractFirstCodeBlock(md) {
    const m = /```(?:[\w+-]*)\r?\n([\s\S]*?)```/.exec(String(md || ''));
    return m ? m[1] : '';
  }

  function clearDiagnostics() {
    if (!cm) return;
    while (diagMarks.length) {
      const m = diagMarks.pop();
      try { cm.removeLineClass(m, 'background', 'cm-diag-line'); } catch (e) {}
    }
    cm.clearGutter('cm-diag-gutter');
  }

  function applyDiagnostics(diags = []) {
    clearDiagnostics();
    if (!cm || !Array.isArray(diags)) return;
    const total = cm.lineCount();
    const seen = new Set();
    for (const d of diags) {
      const ln = Math.max(0, Math.min(total - 1, (Number(d.line) || 1) - 1));
      if (seen.has(ln)) continue;
      seen.add(ln);
      diagMarks.push(ln);
      cm.addLineClass(ln, 'background', 'cm-diag-line');
      const dot = document.createElement('span');
      dot.className = 'cm-diag-dot' + (d.severity === 'warning' ? ' warn' : '');
      dot.title = d.message || '';
      dot.textContent = d.severity === 'warning' ? '!' : '×';
      cm.setGutterMarker(ln, 'cm-diag-gutter', dot);
    }
  }

  function jumpToDiagnostic(line, col = 1) {
    if (!cm) return;
    const ln = Math.max(0, Math.min(cm.lineCount() - 1, (Number(line) || 1) - 1));
    const ch = Math.max(0, (Number(col) || 1) - 1);
    cm.setCursor({ line: ln, ch });
    cm.scrollIntoView({ line: ln, ch }, 90);
    cm.focus();
  }

  function updateStatusBar() {
    if (!active) return;
    const left = $('#stCount');
    const right = $('#stCursor');
    const tab = curTab();
    if (!tab) return;
    const t = T();
    if (left) {
      left.textContent = `${tab.title} · ${tab.dirty ? '● ' : ''}${destinationLabel(tab) || (t.ideNotSavedYet || 'Not saved to a folder')}`;
    }
    if (!right) return;
    const pos = cm ? cm.getCursor() : { line: 0, ch: 0 };
    const key = `${tab.lang}|${state.tabSize}|${state.fontSize}`;
    if (right.dataset.ideKey !== key) {
      right.dataset.ideKey = key;
      right.innerHTML = `<span class="st-pos"></span>
        <button type="button" class="st-btn" data-st="tab" title="${esc(t.ideTabSize || 'Tab size')}">Spaces: ${state.tabSize}</button>
        <button type="button" class="st-btn" data-st="font" title="${esc(t.ideFontSize || 'Font size')}">${state.fontSize} px</button>
        <span>UTF-8</span>
        <span class="st-sel"><select id="stLang" aria-label="${esc(t.ideLang || 'Language')}">${LANGS.map(l => `<option value="${l}" ${l === tab.lang ? 'selected' : ''}>${esc(langLabel(l, t))}</option>`).join('')}</select></span>`;
    }
    const posEl = right.querySelector('.st-pos');
    if (posEl) posEl.textContent = `Ln ${pos.line + 1}, Col ${pos.ch + 1}`;
  }

  function setLang(tab, value) {
    if (!tab) return;
    const next = LANGS.includes(value) ? value : 'cpp';
    if (next === tab.lang) return;
    const oldExt = extFor(tab.lang);
    const wasStarter = tab.code === STARTERS[tab.lang];
    tab.lang = next;
    if (tab.title.endsWith('.' + oldExt)) tab.title = tab.title.slice(0, -(oldExt.length + 1)) + '.' + extFor(next);
    if (wasStarter) {
      tab.code = STARTERS[next];
      tab.savedCode = tab.dirty ? tab.savedCode : tab.code;
    }
    syncDirty(tab);
    lastRun = null;
    persist();
    syncAll();
  }

  function bindStatusBar() {
    const bar = document.getElementById('stCursor');
    if (!bar || bar.dataset.ideBound) return;
    bar.dataset.ideBound = '1';
    bar.addEventListener('click', e => {
      const b = e.target.closest('[data-st]');
      if (!b || !active) return;
      if (b.dataset.st === 'tab') state.tabSize = state.tabSize === 2 ? 4 : 2;
      else state.fontSize = FONT_SIZES[(FONT_SIZES.indexOf(state.fontSize) + 1) % FONT_SIZES.length];
      persist();
      applyEditorPrefs();
    });
    bar.addEventListener('change', e => {
      if (e.target.id === 'stLang' && active) setLang(curTab(), e.target.value);
    });
  }

  function bindSplitter(el, { axis, sign, min, max, get, set }) {
    if (!el) return;
    const clamp = v => Math.round(Math.max(min, Math.min(max(), v)));
    el.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      e.preventDefault();
      const pos = ev => (axis === 'x' ? ev.clientX : ev.clientY);
      const start = pos(e);
      const base = get();
      el.setPointerCapture(e.pointerId);
      el.classList.add('drag');
      document.body.classList.add('ide-resizing');
      const move = ev => { set(clamp(base + sign * (pos(ev) - start))); refreshCm(); };
      const up = () => {
        el.classList.remove('drag');
        document.body.classList.remove('ide-resizing');
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', up);
        el.removeEventListener('pointercancel', up);
        persist();
        refreshCm();
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    });
    el.addEventListener('keydown', e => {
      const grow = axis === 'x' ? 'ArrowRight' : 'ArrowDown';
      const shrink = axis === 'x' ? 'ArrowLeft' : 'ArrowUp';
      if (e.key !== grow && e.key !== shrink) return;
      e.preventDefault();
      set(clamp(get() + sign * (e.key === grow ? 16 : -16)));
      persist();
      refreshCm();
    });
  }

  function mount() {
    if (mounted) return;
    const host = $('#ideRoot');
    if (!host) return;
    mounted = true;
    registerHintHelper();
    host.innerHTML = `
      <div class="ide-shell">
        <div class="ide-tabbar" id="ideTabbar"></div>
        <div class="ide-toolbar" id="ideToolbar"></div>
        <div class="ide-body" id="ideBody">
          <aside class="ide-stmt" id="ideStmtPane" hidden></aside>
          <div class="ide-split v" id="ideSplitStmt" role="separator" aria-orientation="vertical" aria-label="Resize statement pane" tabindex="0" hidden></div>
          <div class="ide-center">
            <div class="ide-editor-wrap" id="ideEditorWrap">
              <textarea id="ideCmTa"></textarea>
            </div>
            <div class="ide-split h" id="ideSplitRunner" role="separator" aria-orientation="horizontal" aria-label="Resize runner" tabindex="0"></div>
            <div class="ide-runner" id="ideRunner">
              <div class="ide-runner-head" id="ideRunnerHead"></div>
              <div class="ide-runner-body" id="ideRunnerBody"></div>
            </div>
          </div>
          <div class="ide-split v" id="ideSplitAi" role="separator" aria-orientation="vertical" aria-label="Resize assistant pane" tabindex="0" hidden></div>
          <aside class="ide-ai" id="ideAiPane" hidden></aside>
        </div>
      </div>`;

    const ta = $('#ideCmTa');
    if (window.CodeMirror && ta) {
      cm = CodeMirror.fromTextArea(ta, {
        mode: cmMode(curTab().lang),
        theme: 'algooly',
        lineNumbers: true,
        autoCloseBrackets: true,
        matchBrackets: true,
        foldGutter: true,
        gutters: ['CodeMirror-linenumbers', 'CodeMirror-foldgutter', 'cm-diag-gutter'],
        indentUnit: state.tabSize,
        tabSize: state.tabSize,
        indentWithTabs: false,
        lineWrapping: false,
        extraKeys: {
          'Ctrl-Space': ed => CodeMirror.showHint(ed, CodeMirror.hint.algooly, { completeSingle: false }),
          'Cmd-Space': ed => CodeMirror.showHint(ed, CodeMirror.hint.algooly, { completeSingle: false }),
          'Ctrl-/': 'toggleComment',
          'Cmd-/': 'toggleComment',
          'Tab': ed => {
            if (ed.somethingSelected()) ed.indentSelection('add');
            else ed.replaceSelection(' '.repeat(ed.getOption('indentUnit')), 'end');
          },
          'Shift-Tab': 'indentLess',
          'Ctrl-S': () => saveCurrent(false),
          'Cmd-S': () => saveCurrent(false),
          'Ctrl-Shift-S': () => saveCurrent(true),
          'Cmd-Shift-S': () => saveCurrent(true),
          'F9': () => run('io'),
          'Ctrl-Enter': () => run('batch'),
          'Cmd-Enter': () => run('batch')
        }
      });
      cm.on('change', () => {
        if (syncingCm) return;
        const tab = curTab();
        if (!tab) return;
        tab.code = cm.getValue();
        syncDirty(tab);
        clearDiagnostics();
        persist();
        renderTabbar();
        updateStatusBar();
      });
      cm.on('cursorActivity', () => {
        updateStatusBar();
      });
    }

    initSplitters();
    bindEvents(host);
    syncAll();
  }

  function initSplitters() {
    const body = $('#ideBody');
    const center = $('.ide-center');
    const room = (el, keep) => () => Math.max(keep, (el ? (el === body ? el.clientWidth : el.clientHeight) : 0) - keep);
    bindSplitter($('#ideSplitRunner'), {
      axis: 'y', sign: -1, min: 120, max: () => Math.max(160, (center ? center.clientHeight : 600) - 140),
      get: () => state.runnerHeight, set: v => { state.runnerHeight = v; applyRunnerHeight(); }
    });
    bindSplitter($('#ideSplitStmt'), {
      axis: 'x', sign: 1, min: 240, max: room(body, 420),
      get: () => state.stmtWidth, set: v => { state.stmtWidth = v; applyPaneWidths(); }
    });
    bindSplitter($('#ideSplitAi'), {
      axis: 'x', sign: -1, min: 260, max: room(body, 420),
      get: () => state.aiWidth, set: v => { state.aiWidth = v; applyPaneWidths(); }
    });
  }

  function applyPaneWidths() {
    const body = $('#ideBody');
    if (!body) return;
    body.style.setProperty('--stmt-w', `${state.stmtWidth}px`);
    body.style.setProperty('--ai-w', `${state.aiWidth}px`);
  }

  function applyRunnerHeight() {
    const runner = $('#ideRunner');
    if (!runner) return;
    runner.classList.toggle('collapsed', !state.runnerOpen);
    runner.style.height = state.runnerOpen ? `${state.runnerHeight}px` : '30px';
    const split = $('#ideSplitRunner');
    if (split) split.hidden = !state.runnerOpen;
  }

  function applyEditorPrefs() {
    const wrap = $('#ideEditorWrap');
    if (wrap) wrap.style.setProperty('--ide-font-size', `${state.fontSize}px`);
    if (cm) {
      cm.setOption('indentUnit', state.tabSize);
      cm.setOption('tabSize', state.tabSize);
      cm.refresh();
    }
    updateStatusBar();
  }

  function syncCmToActiveTab() {
    const tab = curTab();
    if (!cm || !tab) return;
    syncingCm = true;
    try {
      if (cm.getOption('mode') !== cmMode(tab.lang)) cm.setOption('mode', cmMode(tab.lang));
      if (cm.getValue() !== tab.code) cm.setValue(tab.code || '');
      cm.clearHistory();
      clearDiagnostics();
      if (lastRun && Array.isArray(lastRun.diagnostics)) applyDiagnostics(lastRun.diagnostics);
    } finally {
      syncingCm = false;
    }
    updateStatusBar();
    setTimeout(() => { if (cm) cm.refresh(); }, 20);
  }

  function syncAll() {
    if (!mounted) return;
    applyEditorPrefs();
    applyPaneWidths();
    applyRunnerHeight();
    renderTabbar();
    renderToolbar();
    syncCmToActiveTab();
    renderRunner();
    renderStatementPane();
    renderAiPane();
    updateStatusBar();
  }

  function renderTabbar() {
    const el = $('#ideTabbar');
    if (!el) return;
    const t = T();
    const multi = state.tabs.length > 1;
    const tabsHtml = state.tabs.map(tab => {
      const on = tab.id === state.activeId;
      const badge = tab.lang === 'c' ? 'C' : tab.lang === 'py' ? 'PY' : 'C++';
      const dirtyMark = `<i class="ide-dirty" title="${esc(t.ideUnsaved || 'Unsaved changes')}"></i>`;
      const slot = multi
        ? `<button type="button" class="ide-tx ${tab.dirty ? 'dirty' : ''}" data-ide-close="${esc(tab.id)}" aria-label="${esc(t.close || 'Close')}">${dirtyMark}<span class="ide-x">×</span></button>`
        : (tab.dirty ? `<span class="ide-tx dirty">${dirtyMark}</span>` : '');
      return `<div class="ide-tab ${on ? 'on' : ''}" data-ide-tab="${esc(tab.id)}" role="tab" aria-selected="${on}" tabindex="0" title="${esc(destinationLabel(tab) || tab.title)}">
        <span class="ide-tlang ${tab.lang}">${badge}</span>
        <span class="ide-ttitle">${esc(tab.title)}</span>
        ${slot}
      </div>`;
    }).join('');
    el.innerHTML = `<div class="ide-tabs" role="tablist">${tabsHtml}</div><button type="button" class="ide-tbtn" data-ide-act="new-tab" aria-label="${esc(t.ideNewTab || 'New tab')}" title="${esc(t.ideNewTab || 'New tab')}">+</button>`;
  }

  function renderToolbar() {
    const el = $('#ideToolbar');
    if (!el) return;
    const t = T();
    const tab = curTab();
    const dest = destinationLabel(tab);
    const hasLink = !!(tab && tab.linkedProblemId);
    el.innerHTML = `
      <button type="button" class="ide-dest ${dest ? '' : 'empty'}" data-ide-act="save-as" title="${esc(t.ideChooseFolderTip || 'Choose where to save (Ctrl+Shift+S)')}">
        ${ICON_FOLDER}<span class="ide-dest-path">${esc(dest || (t.ideNoFolder || 'No folder yet · Ctrl+S creates one'))}</span>${ICON_CHEV}
      </button>
      ${dest ? `<button type="button" class="hb ic" data-ide-act="unlink" aria-label="${esc(t.ideUnlink || 'Unlink')}" title="${esc(t.ideUnlink || 'Unlink')}">×</button>` : ''}
      <span class="sp"></span>
      ${hasLink ? `<button type="button" id="ideStmtBtn" class="hb ${state.showStatement ? 'on' : ''}" data-ide-act="toggle-stmt">${esc(t.ideStmtBtn || 'Statement')}</button>` : ''}
      <button type="button" id="ideDebugBtn" class="hb" data-ide-ai="debug" ${aiBusy ? 'disabled' : ''}>${ICON_BUG}<span>${esc(t.ideAiDebug || 'Debug')}</span></button>
      <button type="button" id="ideRunTestsBtn" class="hb" data-ide-act="run-batch" ${running ? 'disabled' : ''}>${esc(t.ideRunTests || 'Run tests')} <kbd>Ctrl+↵</kbd></button>
      <button type="button" id="ideRunBtn" class="hb pri" data-ide-act="run-io" ${running ? 'disabled' : ''}>${ICON_PLAY}<span>${running ? esc(t.ideRunning || 'Running…') : esc(t.ideRun || 'Run')}</span><kbd>F9</kbd></button>
    `;
  }

  function verdictChip(status) {
    const s = String(status || 'OK').toUpperCase();
    return `<span class="ide-badge st-${esc(s)}">${esc(s)}</span>`;
  }

  function renderRunner() {
    const head = $('#ideRunnerHead');
    const body = $('#ideRunnerBody');
    if (!head || !body) return;
    const t = T();
    const firstRun = lastRun && lastRun.runs && lastRun.runs[0];
    let summaryBadge = '';
    let metaInfo = '';

    if (running) {
      summaryBadge = `<span class="ide-badge st-RUN">${esc(t.ideRunning || 'Running…')}</span>`;
    } else if (lastRun) {
      if (lastRun.status === 'NO_COMPILER') {
        summaryBadge = verdictChip('NO_COMPILER');
      } else if (lastRun.status === 'CE') {
        summaryBadge = verdictChip('CE');
        if (lastRun.compileTimeMs != null) metaInfo = `${lastRun.compileTimeMs} ms`;
      } else if (state.runnerTab === 'tests' || (lastRun.runs && lastRun.runs.length > 1)) {
        const acCount = (lastRun.runs || []).filter(r => r.status === 'AC').length;
        const total = (lastRun.runs || []).length;
        const maxMs = Math.max(0, ...(lastRun.runs || []).map(r => Number(r.timeMs) || 0));
        summaryBadge = `<span class="ide-badge ${acCount === total && total ? 'st-AC' : 'st-WA'}">${acCount}/${total} AC</span>`;
        metaInfo = `${maxMs} ms`;
      } else if (firstRun) {
        summaryBadge = verdictChip(firstRun.status);
        metaInfo = `${firstRun.timeMs} ms · ${t.ideExitCode || 'Exit'} ${firstRun.exitCode}`;
      }
    }

    head.innerHTML = `
      <div class="ide-rtabs" role="tablist">
        <button type="button" role="tab" aria-selected="${state.runnerTab === 'io'}" class="${state.runnerTab === 'io' ? 'on' : ''}" data-ide-rtab="io">${esc(t.ideIoTab || 'I/O')}</button>
        <button type="button" role="tab" aria-selected="${state.runnerTab === 'tests'}" class="${state.runnerTab === 'tests' ? 'on' : ''}" data-ide-rtab="tests">${esc(t.ideTestsTab || 'Test cases')} <kbd>${state.tests.length}</kbd></button>
      </div>
      ${summaryBadge}
      ${metaInfo ? `<span class="ide-rmeta">${esc(metaInfo)}</span>` : ''}
      ${lastRun && lastRun.compiler ? `<span class="ide-rmeta ide-comp" title="${esc(lastRun.compiler)}">${esc(lastRun.compiler)}</span>` : ''}
      <span class="sp"></span>
      <button type="button" class="ide-chip" data-ide-act="cycle-timeout" title="${esc(t.ideTimeout || 'Timeout')}">${esc(t.ideTimeout || 'Timeout')} ${(state.timeoutMs / 1000).toFixed(state.timeoutMs % 1000 ? 1 : 0)}s</button>
      <button type="button" class="hb ic" data-ide-act="toggle-runner" aria-label="${esc(t.ideToggleRunner || 'Toggle runner')}" title="${esc(t.ideToggleRunner || 'Toggle runner')}">${state.runnerOpen ? '▾' : '▴'}</button>
    `;

    if (!state.runnerOpen) {
      body.innerHTML = '';
      return;
    }

    if (state.runnerTab === 'tests') {
      const runMap = new Map(((lastRun && lastRun.runs) || []).map(r => [r.id, r]));
      const ceBanner = lastRun && lastRun.status === 'CE'
        ? `<div class="ide-ce-box"><b>CE</b><pre>${esc(lastRun.compilerLog || '')}</pre>${renderDiagList(lastRun.diagnostics)}</div>`
        : lastRun && lastRun.status === 'NO_COMPILER'
          ? renderNoCompilerBox(lastRun.compiler)
          : '';
      body.innerHTML = `
        <div class="ide-tests-bar">
          <button type="button" class="hb" data-ide-act="add-case">+ ${esc(t.ideAddCase || 'Add case')}</button>
          <button type="button" class="hb pri" data-ide-act="run-batch" ${running ? 'disabled' : ''}>${esc(t.ideRunTests || 'Run Tests')}</button>
        </div>
        ${ceBanner}
        <div class="ide-cases">
          ${state.tests.map((tc, idx) => {
            const res = runMap.get(tc.id);
            return `<div class="ide-case" data-tc-id="${esc(tc.id)}">
              <div class="ide-case-h">
                <input class="ide-case-name" data-tc-name="${esc(tc.id)}" value="${esc(tc.name || `${t.ideCaseLabel || 'Case'} ${idx + 1}`)}" spellcheck="false">
                ${res ? `${verdictChip(res.status)}<span class="ide-rmeta">${res.timeMs} ms</span>` : ''}
                <span class="sp"></span>
                <button type="button" class="hb ic" data-tc-dup="${esc(tc.id)}" title="${esc(t.ideDupCase || 'Duplicate')}">⧉</button>
                ${state.tests.length > 1 ? `<button type="button" class="hb ic" data-tc-del="${esc(tc.id)}" title="${esc(t.ideDelCase || 'Delete')}">×</button>` : ''}
              </div>
              <div class="ide-case-grid">
                <label><span>${esc(t.ideInput || 'Input')}</span><textarea data-tc-in="${esc(tc.id)}" spellcheck="false">${esc(tc.input || '')}</textarea></label>
                <label><span>${esc(t.ideExpected || 'Expected Output')}</span><textarea data-tc-exp="${esc(tc.id)}" spellcheck="false">${esc(tc.expected || '')}</textarea></label>
                <label><span>${esc(t.ideActual || 'Actual Output')}</span><pre class="ide-pre">${esc(res ? (res.stdout || (res.stderr ? `[stderr]\n${res.stderr}` : '')) : '—')}</pre></label>
              </div>
            </div>`;
          }).join('')}
        </div>`;
      return;
    }

    const noComp = lastRun && lastRun.status === 'NO_COMPILER' ? renderNoCompilerBox(lastRun.compiler) : '';
    const stdoutText = firstRun ? firstRun.stdout : '';
    const stderrParts = [];
    if (lastRun && lastRun.compilerLog) stderrParts.push(lastRun.compilerLog);
    if (firstRun && firstRun.stderr) stderrParts.push(firstRun.stderr);
    const stderrText = stderrParts.join('\n').trim();
    const diagsHtml = lastRun ? renderDiagList(lastRun.diagnostics) : '';

    const stdoutBody = (!lastRun && !stdoutText)
      ? `<div class="ide-io-empty">${ICON_PLAY}<b>${esc(t.ideNoOutTitle || 'No output yet')}</b><span>${esc(t.ideNoOutSub || 'Press F9 to run your program')}</span></div>`
      : `<pre class="ide-pre" id="ideStdout">${esc(stdoutText)}</pre>`;

    const stderrBody = (!stderrText && !diagsHtml)
      ? `<div class="ide-io-empty">${ICON_SHIELD}<b>${esc(t.ideStderrReady || 'Ready to compile')}</b><span>${esc(t.ideStderrSub || 'Messages will appear here')}</span></div>`
      : `<pre class="ide-pre err" id="ideStderr">${esc(stderrText)}</pre>${diagsHtml}`;

    body.innerHTML = `
      ${noComp}
      <div class="ide-io-grid">
        <div class="ide-io-box">
          <div class="ide-io-head">
            <span>${esc(t.ideStdin || 'Input')} <small>STDIN</small></span>
            <button type="button" class="ide-copy-btn" data-ide-copy="stdin" title="${esc(t.copy || 'Copy')}">${ICON_COPY}</button>
          </div>
          <textarea id="ideStdin" placeholder="${esc(t.ideInput || 'Enter input here...')}" spellcheck="false">${esc(state.stdin || '')}</textarea>
        </div>
        <div class="ide-io-box">
          <div class="ide-io-head">
            <span>${esc(t.ideStdout || 'Output')} <small>STDOUT</small></span>
            <button type="button" class="ide-copy-btn" data-ide-copy="stdout" title="${esc(t.copy || 'Copy')}">${ICON_COPY}</button>
          </div>
          ${stdoutBody}
        </div>
        <div class="ide-io-box">
          <div class="ide-io-head">
            <span>${esc(t.ideStderr || 'Compiler')} <small>STDERR</small></span>
            <button type="button" class="ide-copy-btn" data-ide-copy="stderr" title="${esc(t.copy || 'Copy')}">${ICON_COPY}</button>
          </div>
          ${stderrBody}
        </div>
      </div>`;
  }

  function renderNoCompilerBox(compilerName) {
    const t = T();
    return `<div class="ide-nocomp">
      <span>${esc(t.ideNoCompiler ? t.ideNoCompiler(compilerName) : `Compiler not found (${compilerName}).`)}</span>
      <button type="button" class="hb pri" data-ide-act="open-compiler-settings">${esc(t.ideOpenSettings || 'Compiler Settings')}</button>
    </div>`;
  }

  function renderDiagList(diags = []) {
    if (!Array.isArray(diags) || !diags.length) return '';
    return `<div class="ide-diags">${diags.map(d => `
      <button type="button" class="ide-diag ${esc(d.severity || 'error')}" data-ide-jump="${Number(d.line) || 1}" data-ide-col="${Number(d.col) || 1}">
        <b>L${Number(d.line) || 1}:${Number(d.col) || 1}</b>
        <span>${esc(d.message || '')}</span>
      </button>`).join('')}</div>`;
  }

  async function refreshStatementData(problemId) {
    if (!problemId) { stmtCache = null; renderStatementPane(); return; }
    const res = await api.inv('ide-get-problem', problemId).catch(() => null);
    const item = res && !res.error ? (res.item || res) : null;
    if (item && item.id) {
      stmtCache = item;
      stmtIdx = 0;
      stmtZoom = 1;
      const tab = state.tabs.find(t => t.linkedProblemId === problemId);
      if (tab && item.name && !tab.linkedTitle) {
        tab.linkedTitle = item.name;
        renderToolbar();
        updateStatusBar();
      }
    } else {
      stmtCache = { id: problemId, error: (res && res.error) || 'NOT_FOUND', imgs: [], meta: {} };
    }
    renderStatementPane();
  }

  function renderStatementPane() {
    const pane = $('#ideStmtPane');
    if (!pane) return;
    const tab = curTab();
    const show = !!(tab && tab.linkedProblemId && state.showStatement);
    pane.hidden = !show;
    const stmtSplit = $('#ideSplitStmt');
    if (stmtSplit) stmtSplit.hidden = !show;
    if (!show) return;
    const t = T();
    if (!stmtCache || stmtCache.id !== tab.linkedProblemId) {
      pane.innerHTML = `<div class="ide-pane-head"><b>${esc(t.ideStmtTitle || 'Linked Problem')}</b><button type="button" class="hb ic" data-ide-act="toggle-stmt">×</button></div><div class="empty">${esc(t.loading || 'Loading…')}</div>`;
      refreshStatementData(tab.linkedProblemId);
      return;
    }
    const imgs = Array.isArray(stmtCache.imgs) ? stmtCache.imgs : [];
    if (stmtIdx >= imgs.length) stmtIdx = Math.max(0, imgs.length - 1);
    const curImg = imgs[stmtIdx];
    const meta = stmtCache.meta || {};
    const badges = [
      meta.site ? `<span class="hs lang">${esc(meta.site)}</span>` : '',
      meta.rating ? `<span class="hs rating">${esc(meta.rating)}</span>` : '',
      meta.solved ? `<span class="hs vd AC">${esc(C && C.verdictLabel ? C.verdictLabel('AC') : 'AC')}</span>` : ''
    ].filter(Boolean).join('');
    pane.innerHTML = `
      <div class="ide-pane-head">
        <b title="${esc(stmtCache.name || tab.linkedTitle)}">${esc(stmtCache.name || tab.linkedTitle || tab.linkedProblemId)}</b>
        <div class="row">
          ${meta.url ? `<button type="button" class="hb ic" data-ext="${esc(meta.url)}" title="${esc(t.openLink || 'Open link')}">↗</button>` : ''}
          <button type="button" class="hb ic" data-ide-act="refresh-stmt" title="Refresh">↻</button>
          <button type="button" class="hb ic" data-ide-act="toggle-stmt" title="${esc(t.close || 'Close')}">×</button>
        </div>
      </div>
      ${badges ? `<div class="ide-stmt-meta">${badges}</div>` : ''}
      ${imgs.length ? `
        <div class="ide-stmt-tools">
          <button type="button" class="hb ic" data-stmt-zoom="-0.2" title="${esc(t.zoomOut || 'Zoom out')}">-</button>
          <span>${Math.round(stmtZoom * 100)}%</span>
          <button type="button" class="hb ic" data-stmt-zoom="0.2" title="${esc(t.zoomIn || 'Zoom in')}">+</button>
          <button type="button" class="hb ic" data-stmt-zoom="reset" title="${esc(t.resetZoom || 'Reset')}">1:1</button>
          <span class="sp"></span>
          ${imgs.length > 1 ? `<button type="button" class="hb ic" data-stmt-nav="-1" ${stmtIdx === 0 ? 'disabled' : ''}>‹</button><span>${stmtIdx + 1}/${imgs.length}</span><button type="button" class="hb ic" data-stmt-nav="1" ${stmtIdx >= imgs.length - 1 ? 'disabled' : ''}>›</button>` : ''}
        </div>
        <div class="ide-stmt-imgwrap">
          <img src="${esc(curImg.url)}" alt="" style="transform:scale(${stmtZoom});transform-origin:top center">
        </div>` : `<div class="empty">${esc(t.ideStmtEmpty || 'No problem screenshot.')}</div>`}
    `;
  }

  function renderAiPane() {
    const pane = $('#ideAiPane');
    if (!pane) return;
    pane.hidden = !aiState.open;
    const aiSplit = $('#ideSplitAi');
    if (aiSplit) aiSplit.hidden = !aiState.open;
    if (!aiState.open) return;
    const t = T();
    pane.innerHTML = `
      <div class="ide-pane-head">
        <b>${esc(t.ideAiTitle || 'AI Debug Assistant')}</b>
        <button type="button" class="hb ic" data-ide-act="close-ai">×</button>
      </div>
      <div class="ide-ai-body">
        ${aiBusy ? `<div class="ide-ai-load"><i class="spin"></i><span>${esc(t.ideAiLoading || 'Analyzing error…')}</span></div>`
          : aiState.error ? `<div class="hint err">${esc(aiState.error === 'NO_KEY' ? (t.noKey || 'No API key configured.') : aiState.error)}</div>`
            : `<div class="ide-ai-md article">${renderMdSafe(aiState.text)}</div>`}
      </div>
      ${!aiBusy && aiState.text ? `<div class="ide-ai-foot">
        <button type="button" class="hb" data-ide-act="copy-ai">${esc(t.copy || 'Copy')}</button>
        ${aiState.codeBlock ? `<button type="button" class="hb pri" data-ide-act="apply-ai">${esc(t.ideAiApply || 'Apply Code')}</button>` : ''}
      </div>` : ''}
    `;
  }

  async function run(mode = 'io') {
    if (running) return;
    const tab = curTab();
    if (!tab) return;
    if (cm) tab.code = cm.getValue();
    running = true;
    state.runnerOpen = true;
    state.runnerTab = mode === 'batch' ? 'tests' : 'io';
    renderToolbar();
    applyRunnerHeight();
    renderRunner();
    try {
      const res = await api.inv('ide-run-code', {
        lang: tab.lang,
        code: tab.code,
        mode,
        stdin: state.stdin,
        tests: state.tests,
        timeoutMs: state.timeoutMs
      });
      lastRun = res || { ok: false, status: 'CE', compilerLog: 'No response from runner', diagnostics: [], runs: [] };
      if (cm) applyDiagnostics(lastRun.diagnostics || []);
    } catch (e) {
      lastRun = { ok: false, status: 'CE', compilerLog: String((e && e.message) || e), diagnostics: [], runs: [] };
    } finally {
      running = false;
      renderToolbar();
      renderRunner();
    }
  }

  async function askAi() {
    if (aiBusy) return;
    const tab = curTab();
    if (!tab) return;
    if (cm) tab.code = cm.getValue();
    aiBusy = true;
    aiState = { open: true, text: '', codeBlock: '', error: '' };
    renderToolbar();
    renderAiPane();
    try {
      const res = await api.inv('ide-ai-assist', {
        action: 'debug',
        lang: tab.lang,
        code: tab.code,
        diagnostics: (lastRun && lastRun.diagnostics) || [],
        linkedProblemId: tab.linkedProblemId || ''
      });
      if (res && res.error) {
        aiState.error = res.error;
      } else {
        aiState.text = (res && res.text) || '';
        aiState.codeBlock = extractFirstCodeBlock(aiState.text);
      }
    } catch (e) {
      aiState.error = String((e && e.message) || e);
    } finally {
      aiBusy = false;
      renderToolbar();
      renderAiPane();
    }
  }

  async function writeTabToProblem(tab, problemId, problemName = '') {
    if (!tab || !problemId) return false;
    if (cm && tab.id === state.activeId) tab.code = cm.getValue();
    const res = await api.inv('h-write', problemId, tab.lang, tab.code || '');
    if (res && res.error) {
      if (C) C.toast((T().saveFail || 'Save failed') + ': ' + res.error);
      return false;
    }
    tab.linkedProblemId = problemId;
    if (problemName) tab.linkedTitle = problemName;
    tab.customSavePath = '';
    tab.customDisplayPath = '';
    markSaved(tab);
    afterSave();
    if (C) C.toast(T().ideSavedToFolder || `Saved to ${tab.linkedTitle || problemId}`);
    return true;
  }

  async function writeTabToCustomPath(tab, rawPath) {
    const cleanPath = String(rawPath || '').trim();
    if (!tab || !cleanPath) return false;
    if (cm && tab.id === state.activeId) tab.code = cm.getValue();
    const res = await api.inv('ide-save-file', { path: cleanPath, code: tab.code || '', lang: tab.lang });
    if (res && res.error) {
      if (C) C.toast((T().saveFail || 'Save failed') + ': ' + res.error);
      return false;
    }
    tab.customSavePath = (res && res.path) || cleanPath;
    tab.customDisplayPath = (res && res.displayPath) || tab.customSavePath;
    if (res && res.name) tab.title = res.name;
    tab.linkedProblemId = '';
    tab.linkedTitle = '';
    markSaved(tab);
    stmtCache = null;
    afterSave();
    if (C) C.toast(T().ideSavedToPath ? T().ideSavedToPath(tab.customDisplayPath) : ('Saved: ' + tab.customDisplayPath));
    return true;
  }

  function afterSave() {
    persist();
    renderTabbar();
    renderToolbar();
    renderStatementPane();
    updateStatusBar();
    if (window.History && History.reload) History.reload();
  }

  async function createFolderAndSave(tab) {
    const name = tab.title.replace(/\.[^.]+$/, '') || 'solution';
    const id = await api.inv('h-new', name, null);
    if (id && id.error) {
      if (C) C.toast((T().saveFail || 'Save failed') + ': ' + id.error);
      return false;
    }
    state.showStatement = false; // a scratch folder has no statement; don't shift the layout on first save
    return writeTabToProblem(tab, id, name);
  }

  // Ctrl+S never asks anything: it writes to the tab's destination, creating a folder on first save.
  // Ctrl+Shift+S (or the path chip) opens the location picker.
  async function saveCurrent(chooseFolder = false) {
    const tab = curTab();
    if (!tab) return false;
    if (chooseFolder) return openSaveDialog();
    if (saving.has(tab.id)) return false;
    saving.add(tab.id);
    try {
      if (cm && tab.id === state.activeId) tab.code = cm.getValue();
      if (tab.customSavePath) return await writeTabToCustomPath(tab, tab.customSavePath);
      if (tab.linkedProblemId) return await writeTabToProblem(tab, tab.linkedProblemId);
      return await createFolderAndSave(tab);
    } finally {
      saving.delete(tab.id);
    }
  }

  async function openSaveDialog() {
    const tab = curTab();
    if (!tab) return false;
    if (cm) tab.code = cm.getValue();
    const scan = await api.inv('h-scan').catch(() => null);
    const problems = (scan && Array.isArray(scan.items) ? scan.items : []).slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    const t = T();
    let selectedId = tab.linkedProblemId && problems.some(p => p.id === tab.linkedProblemId) ? tab.linkedProblemId : '';

    const wrap = document.createElement('div');
    wrap.className = 'askwrap';
    wrap.innerHTML = `<div class="mask"></div><div class="dlg askd ide-pick-dlg" id="ideSaveDlg" role="dialog" aria-modal="true">
      <div class="ide-dlg-head">
        <div>
          <h2>${esc(t.ideSaveDlgTitle || 'Choose save location')}</h2>
          <p class="ide-dlg-sub">${esc(t.ideSaveDlgSub || 'Ctrl+S then saves here every time.')}</p>
        </div>
        <button type="button" class="hb ic" id="idePickX" aria-label="${esc(t.close || 'Close')}">×</button>
      </div>
      <div class="ide-file-card">
        <span class="ide-file-ic">${ICON_CODE_BADGE}</span>
        <b class="ide-file-name">${esc(tab.title)}</b>
        <span class="ide-file-lang">${esc(langLabel(tab.lang, t))}</span>
        <span class="sp"></span>
        <span class="ide-file-tag">${esc(t.ideCurrentFile || 'Current file')}</span>
      </div>
      <div class="ide-dlg-sec">
        <div class="ide-dlg-sec-h">
          <span>${esc(t.ideFolderSection || 'PROBLEM FOLDER')}</span>
          ${problems.length ? `<button type="button" class="link ide-sec-add" id="idePickNewTop">+ ${esc(t.ideCreateFolder || 'Create new problem folder')}</button>` : ''}
        </div>
        <div class="ide-pick-search">
          <svg width="14" height="14" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="8" cy="8" r="5.5"/><path d="M12.2 12.2L16 16"/></svg>
          <input id="idePickQ" placeholder="${esc(t.hSearch || 'Search by name, site, or tag...')}" spellcheck="false" autocomplete="off">
        </div>
        <div class="ide-pick-list" id="idePickList"></div>
      </div>
      <div class="ide-dlg-sec">
        <div class="ide-dlg-sec-h"><span>${esc(t.ideCustomPathSection || 'CUSTOM SAVE PATH')}</span></div>
        <div class="ide-custom-row">
          <input id="ideCustomPath" value="${esc(tab.customDisplayPath || tab.customSavePath || '')}" placeholder="${esc(t.ideCustomPathPh || 'e.g. contest/A.cpp or click Browse…')}" spellcheck="false" autocomplete="off">
          <button type="button" class="hb" id="ideBrowseBtn">${esc(t.ideBrowse || 'Browse…')}</button>
          <button type="button" class="hb" id="ideSavePathBtn">${esc(t.ideSaveToPath || 'Save to path')}</button>
        </div>
      </div>
      <div class="ide-dlg-foot">
        <span class="ide-dlg-hint" id="idePickHint">${esc(t.idePickFooterHint || 'Select a folder or enter a path to enable saving.')}</span>
        <div class="row">
          <button type="button" class="btn" id="idePickCancel">${esc(t.cancel || 'Cancel')}</button>
          <button type="button" class="btn pri" id="idePickConfirm" ${selectedId ? '' : 'disabled'}>${esc(t.ideSaveToFolder || 'Save to folder')}</button>
        </div>
      </div>
    </div>`;
    document.body.appendChild(wrap);

    const qIn = wrap.querySelector('#idePickQ');
    const listEl = wrap.querySelector('#idePickList');
    const customIn = wrap.querySelector('#ideCustomPath');
    const savePathBtn = wrap.querySelector('#ideSavePathBtn');
    const confirmBtn = wrap.querySelector('#idePickConfirm');

    const syncButtons = () => {
      confirmBtn.disabled = !selectedId;
      savePathBtn.disabled = !customIn.value.trim();
    };

    const renderRows = () => {
      const q = qIn.value.trim().toLowerCase();
      if (!problems.length) {
        listEl.innerHTML = `<div class="ide-pick-empty">
          <span class="ide-pick-empty-ic">${ICON_FOLDER}</span>
          <b>${esc(t.ideNoFoldersYet || 'No problem folders yet')}</b>
          <p>${esc(t.ideNoFoldersHint || 'Create a folder to keep this solution organized.')}</p>
          <button type="button" class="btn pri" id="idePickNew">+ ${esc(t.ideCreateFolder || 'Create new problem folder')}</button>
        </div>`;
        syncButtons();
        return;
      }
      const rows = problems.filter(p => !q || `${p.name} ${p.meta && p.meta.site || ''} ${p.day || ''}`.toLowerCase().includes(q)).slice(0, 60);
      listEl.innerHTML = rows.length ? rows.map(p => `<button type="button" class="ide-pick-row ${selectedId === p.id ? 'on' : ''}" data-pick-id="${esc(p.id)}"><b>${esc(p.name)}</b><span>${esc([p.meta && p.meta.site, p.day].filter(Boolean).join(' · '))}</span></button>`).join('')
        : `<div class="empty">${esc(t.none || 'No matching problems.')}</div>`;
      syncButtons();
    };
    renderRows();
    if (problems.length) qIn.focus();
    else customIn.focus();

    const close = () => wrap.remove();

    const saveFolder = async pid => {
      const found = problems.find(p => p.id === pid);
      close();
      await writeTabToProblem(tab, pid, found ? found.name : pid);
    };

    const createFolderAndSave = async () => {
      const name = await C.ask(t.newProblemPrompt || 'New problem name', tab.title.replace(/\.[^.]+$/, ''));
      if (!name) return;
      const newId = await api.inv('h-new', name, null);
      if (newId && newId.error) { C.toast(newId.error); return; }
      close();
      await writeTabToProblem(tab, newId, name);
    };

    wrap.addEventListener('click', async e => {
      if (e.target.classList.contains('mask') || e.target.id === 'idePickCancel' || e.target.id === 'idePickX') return close();
      const row = e.target.closest('[data-pick-id]');
      if (row) {
        selectedId = row.dataset.pickId;
        renderRows();
        return;
      }
      if (e.target.id === 'idePickConfirm' && selectedId) {
        await saveFolder(selectedId);
        return;
      }
      if (e.target.id === 'idePickNew' || e.target.id === 'idePickNewTop') {
        await createFolderAndSave();
        return;
      }
      if (e.target.id === 'ideBrowseBtn') {
        const picked = await api.inv('ide-pick-save-path', {
          suggestedName: tab.title,
          currentPath: customIn.value.trim() || tab.customSavePath || ''
        }).catch(err => ({ error: String(err) }));
        if (!picked || picked.canceled) return;
        if (picked.error) { C.toast(picked.error); return; }
        if (picked.mode === 'web') {
          if (!customIn.value.trim()) customIn.value = picked.suggestedPath || tab.title;
          customIn.focus();
          customIn.select();
        } else if (picked.path) {
          customIn.value = picked.path;
        }
        syncButtons();
        return;
      }
      if (e.target.id === 'ideSavePathBtn') {
        const p = customIn.value.trim();
        if (!p) return;
        close();
        await writeTabToCustomPath(tab, p);
      }
    });

    wrap.addEventListener('dblclick', async e => {
      const row = e.target.closest('[data-pick-id]');
      if (row) await saveFolder(row.dataset.pickId);
    });

    qIn.addEventListener('input', renderRows);
    customIn.addEventListener('input', syncButtons);
    customIn.addEventListener('keydown', async e => {
      if (e.key === 'Enter' && customIn.value.trim()) {
        e.preventDefault();
        const p = customIn.value.trim();
        close();
        await writeTabToCustomPath(tab, p);
      } else if (e.key === 'Escape') {
        e.stopPropagation();
        close();
      }
    });
    qIn.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
    return true;
  }

  function newTab(overrides = {}) {
    const tab = defaultTab(overrides);
    state.tabs.push(tab);
    state.activeId = tab.id;
    lastRun = null;
    persist();
    if (mounted) syncAll();
    return tab;
  }

  function switchTab(id) {
    if (!state.tabs.some(t => t.id === id) || state.activeId === id) return;
    state.activeId = id;
    lastRun = null;
    persist();
    if (mounted) syncAll();
  }

  function closeTab(id) {
    if (state.tabs.length <= 1) return;
    const idx = state.tabs.findIndex(t => t.id === id);
    if (idx < 0) return;
    state.tabs.splice(idx, 1);
    if (state.activeId === id) {
      state.activeId = state.tabs[Math.max(0, idx - 1)].id;
    }
    lastRun = null;
    persist();
    if (mounted) syncAll();
  }

  async function openProblem(problemId, opts = {}) {
    if (!problemId) return;
    if (C && C.st && C.st.view !== 'ide') C.setView('ide');

    const existing = !opts.autoNew && state.tabs.find(t => t.linkedProblemId === problemId);
    if (existing) {
      state.activeId = existing.id;
      state.showStatement = true;
      stmtCache = null;
      persist();
      if (mounted) syncAll();
      return;
    }

    const probRes = await api.inv('ide-get-problem', problemId).catch(() => null);
    const prob = probRes && !probRes.error ? (probRes.item || probRes) : null;
    const cleanFiles = (probRes && !probRes.error && probRes.files) ? probRes.files : {};
    let lang = 'cpp';
    let code = STARTERS.cpp;
    if (!opts.autoNew) {
      const order = ['cpp', 'c', 'py'];
      const hit = order.find(k => cleanFiles[k] != null && String(cleanFiles[k]).trim());
      if (hit) {
        lang = hit;
        code = cleanFiles[hit];
      }
    }
    const probName = (prob && prob.name) || opts.name || problemId.split('/').pop() || 'problem';
    const tabTitle = `${probName.slice(0, 26).trim()}.${extFor(lang)}`;
    state.showStatement = true;
    stmtCache = prob;
    newTab({
      title: tabTitle,
      lang,
      code,
      savedCode: code,
      linkedProblemId: problemId,
      linkedTitle: probName,
      customSavePath: '',
      customDisplayPath: '',
      dirty: false
    });
    if (cm) cm.focus();
  }

  function bindEvents(host) {
    host.addEventListener('click', e => {
      const g = s => e.target.closest(s);
      let x;
      if ((x = g('[data-ide-close]'))) {
        e.stopPropagation();
        closeTab(x.dataset.ideClose);
        return;
      }
      if ((x = g('[data-ide-tab]'))) {
        switchTab(x.dataset.ideTab);
        return;
      }
      if ((x = g('[data-ide-rtab]'))) {
        state.runnerTab = x.dataset.ideRtab === 'tests' ? 'tests' : 'io';
        state.runnerOpen = true;
        persist();
        applyRunnerHeight();
        renderRunner();
        return;
      }
      if ((x = g('[data-ide-copy]'))) {
        const which = x.dataset.ideCopy;
        let val = '';
        if (which === 'stdin') val = state.stdin || '';
        else if (which === 'stdout') val = (lastRun && lastRun.runs && lastRun.runs[0] && lastRun.runs[0].stdout) || '';
        else if (which === 'stderr') {
          const parts = [];
          if (lastRun && lastRun.compilerLog) parts.push(lastRun.compilerLog);
          if (lastRun && lastRun.runs && lastRun.runs[0] && lastRun.runs[0].stderr) parts.push(lastRun.runs[0].stderr);
          val = parts.join('\n').trim();
        }
        navigator.clipboard.writeText(val).then(() => C && C.toast(T().copied || 'Copied')).catch(() => {});
        return;
      }
      if ((x = g('[data-ide-jump]'))) {
        jumpToDiagnostic(+x.dataset.ideJump, +x.dataset.ideCol);
        return;
      }
      if ((x = g('[data-ide-ai]'))) {
        askAi();
        return;
      }
      if ((x = g('[data-stmt-nav]'))) {
        if (!stmtCache || !stmtCache.imgs) return;
        stmtIdx = Math.max(0, Math.min(stmtCache.imgs.length - 1, stmtIdx + Number(x.dataset.stmtNav)));
        stmtZoom = 1;
        renderStatementPane();
        return;
      }
      if ((x = g('[data-stmt-zoom]'))) {
        const v = x.dataset.stmtZoom;
        stmtZoom = v === 'reset' ? 1 : Math.max(0.5, Math.min(3, +(stmtZoom + Number(v)).toFixed(2)));
        renderStatementPane();
        return;
      }
      if ((x = g('[data-tc-dup]'))) {
        const src = state.tests.find(tc => tc.id === x.dataset.tcDup);
        if (!src) return;
        state.tests.push({
          id: 'tc_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
          name: `${src.name} (copy)`,
          input: src.input,
          expected: src.expected
        });
        persist();
        renderRunner();
        return;
      }
      if ((x = g('[data-tc-del]'))) {
        if (state.tests.length <= 1) return;
        state.tests = state.tests.filter(tc => tc.id !== x.dataset.tcDel);
        persist();
        renderRunner();
        return;
      }
      if ((x = g('[data-ide-act]'))) {
        const act = x.dataset.ideAct;
        if (act === 'new-tab') return newTab();
        if (act === 'run-io') return run('io');
        if (act === 'run-batch') return run('batch');
        if (act === 'cycle-timeout') { state.timeoutMs = TIMEOUTS[(TIMEOUTS.indexOf(state.timeoutMs) + 1) % TIMEOUTS.length]; persist(); renderRunner(); return; }
        if (act === 'save-as') return saveCurrent(true);
        if (act === 'toggle-stmt') { state.showStatement = !state.showStatement; persist(); renderToolbar(); renderStatementPane(); setTimeout(() => { if (cm) cm.refresh(); }, 30); return; }
        if (act === 'refresh-stmt') { const tab = curTab(); if (tab && tab.linkedProblemId) refreshStatementData(tab.linkedProblemId); return; }
        if (act === 'unlink') {
          const tab = curTab();
          if (tab) {
            tab.linkedProblemId = '';
            tab.linkedTitle = '';
            tab.customSavePath = '';
            tab.customDisplayPath = '';
            stmtCache = null;
            persist();
            renderTabbar();
            renderToolbar();
            renderStatementPane();
            updateStatusBar();
          }
          return;
        }
        if (act === 'toggle-runner') { state.runnerOpen = !state.runnerOpen; persist(); applyRunnerHeight(); renderRunner(); setTimeout(() => { if (cm) cm.refresh(); }, 30); return; }
        if (act === 'add-case') {
          state.tests.push({ id: 'tc_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5), name: `${T().ideCaseLabel || 'Case'} ${state.tests.length + 1}`, input: '', expected: '' });
          persist();
          renderRunner();
          return;
        }
        if (act === 'open-compiler-settings') { if (C && C.openSettings) C.openSettings('hist'); return; }
        if (act === 'close-ai') { aiState.open = false; renderAiPane(); setTimeout(() => { if (cm) cm.refresh(); }, 30); return; }
        if (act === 'copy-ai') { navigator.clipboard.writeText(aiState.text || '').then(() => C && C.toast(T().copied || 'Copied')); return; }
        if (act === 'apply-ai' && aiState.codeBlock) {
          const tab = curTab();
          if (tab) {
            tab.code = aiState.codeBlock;
            syncDirty(tab);
            if (cm) { syncingCm = true; cm.setValue(tab.code); syncingCm = false; }
            persist();
            renderTabbar();
            updateStatusBar();
            if (C) C.toast(T().ideAiApplied || 'Applied');
          }
        }
      }
    });

    host.addEventListener('input', e => {
      const t = e.target;
      if (t.id === 'ideStdin') { state.stdin = t.value; persist(); return; }
      if (t.dataset.tcName) { const tc = state.tests.find(x => x.id === t.dataset.tcName); if (tc) { tc.name = t.value; persist(); } return; }
      if (t.dataset.tcIn) { const tc = state.tests.find(x => x.id === t.dataset.tcIn); if (tc) { tc.input = t.value; persist(); } return; }
      if (t.dataset.tcExp) { const tc = state.tests.find(x => x.id === t.dataset.tcExp); if (tc) { tc.expected = t.value; persist(); } }
    });
  }

  function init(core) {
    C = core;
    api = core.api;
    bindStatusBar();
    if (api && api.on) {
      api.on('history-new', (id, name) => {
        openProblem(id, { autoNew: true, name });
      });
    }
  }

  function show() {
    active = true;
    const app = document.getElementById('app');
    if (app) app.classList.add('ide-active');
    mount();
    updateStatusBar();
    setTimeout(() => { if (cm) cm.refresh(); }, 30);
  }

  function hide() {
    active = false;
    const app = document.getElementById('app');
    if (app) app.classList.remove('ide-active');
  }

  function rerender() {
    if (!mounted) return;
    renderTabbar();
    renderToolbar();
    renderRunner();
    renderStatementPane();
    renderAiPane();
    updateStatusBar();
  }

  function syncTheme() {
    if (cm) setTimeout(() => cm.refresh(), 20);
  }

  return {
    init,
    show,
    hide,
    rerender,
    syncTheme,
    updateStatusBar,
    openProblem,
    newTab,
    run,
    saveCurrent,
    openSaveDialog,
    isActive: () => active
  };
})();
