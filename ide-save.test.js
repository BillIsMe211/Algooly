// Exercises the IDE save flow (Ctrl+S) without a DOM: IDE.saveCurrent() is the same entry point the shortcut calls.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadIde(seedTabs) {
  const store = new Map();
  if (seedTabs) store.set('algooly.ide.v1', JSON.stringify({ tabs: seedTabs, activeId: seedTabs[0].id }));
  const calls = [];
  const toasts = [];
  const win = {};
  const sandbox = {
    window: win,
    localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, v) },
    document: { querySelector: () => null, getElementById: () => null, createElement: () => ({}) },
    requestAnimationFrame: fn => fn(),
    setTimeout, clearTimeout, console
  };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'renderer', 'ide.js'), 'utf8') + '\n;window.__IDE = window.IDE;', sandbox);
  const IDE = win.__IDE;
  const results = { 'h-new': 'folder/main', 'h-write': { ok: true }, 'ide-save-file': { ok: true, path: '/ws/a.cpp', displayPath: 'a.cpp', name: 'a.cpp' } };
  IDE.init({
    api: { inv: async (name, ...args) => { calls.push([name, ...args]); return results[name]; }, on() {} },
    T: () => ({}), esc: s => String(s), toast: m => toasts.push(m)
  });
  return { IDE, calls, toasts, store, results };
}
const tab = extra => Object.assign({ id: 't1', title: 'main.cpp', lang: 'cpp', code: 'int x;', savedCode: 'int x;', linkedProblemId: '', linkedTitle: '', customSavePath: '', customDisplayPath: '', dirty: false }, extra);
const names = calls => calls.map(c => c[0]);

test('unlinked tab: Ctrl+S creates one folder and writes the solution into it', async () => {
  const { IDE, calls } = loadIde([tab({ code: 'int y;', dirty: true })]);
  assert.strictEqual(await IDE.saveCurrent(false), true);
  assert.deepStrictEqual(names(calls), ['h-new', 'h-write']);
  assert.deepStrictEqual(calls[0].slice(1), ['main', null]);
  assert.deepStrictEqual(calls[1].slice(1), ['folder/main', 'cpp', 'int y;']);
});

test('linked tab: Ctrl+S writes straight to its problem folder, no new folder, no dialog', async () => {
  const { IDE, calls } = loadIde([tab({ linkedProblemId: 'cf/1A', linkedTitle: 'Theatre Square', dirty: true })]);
  assert.strictEqual(await IDE.saveCurrent(false), true);
  assert.deepStrictEqual(names(calls), ['h-write']);
  assert.strictEqual(calls[0][1], 'cf/1A');
});

test('custom path wins over the problem folder', async () => {
  const { IDE, calls } = loadIde([tab({ customSavePath: '/ws/a.cpp', customDisplayPath: 'a.cpp' })]);
  assert.strictEqual(await IDE.saveCurrent(false), true);
  assert.deepStrictEqual(names(calls), ['ide-save-file']);
});

test('a second Ctrl+S while the first is in flight does not create a second folder', async () => {
  const { IDE, calls } = loadIde([tab()]);
  const [a, b] = await Promise.all([IDE.saveCurrent(false), IDE.saveCurrent(false)]);
  assert.deepStrictEqual([a, b], [true, false]);
  assert.strictEqual(names(calls).filter(n => n === 'h-new').length, 1);
});

test('a failed write keeps the tab dirty and links nothing', async () => {
  const { IDE, results, toasts, store } = loadIde([tab({ code: 'int z;', dirty: true })]);
  results['h-write'] = { error: 'disk full' };
  assert.strictEqual(await IDE.saveCurrent(false), false);
  assert.match(toasts[0], /disk full/);
  const saved = JSON.parse(store.get('algooly.ide.v1') || 'null');
  assert.ok(!saved || saved.tabs[0].dirty === true);
});

test('save clears the dirty flag and snapshots the saved code', async () => {
  const { IDE, store } = loadIde([tab({ code: 'int y;', dirty: true })]);
  await IDE.saveCurrent(false);
  await new Promise(r => setTimeout(r, 200));
  const t = JSON.parse(store.get('algooly.ide.v1')).tabs[0];
  assert.strictEqual(t.dirty, false);
  assert.strictEqual(t.savedCode, 'int y;');
  assert.strictEqual(t.linkedProblemId, 'folder/main');
});
