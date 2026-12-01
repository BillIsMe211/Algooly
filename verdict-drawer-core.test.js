const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const Module = require('node:module');

const {
  filterPendingScreenshotProblems,
  detectCodeLang,
  formatElapsedClock,
  buildVerdictSubmission,
  normalizeSolExt,
  buildLibraryMarkdown
} = require('./verdict-drawer-core');
const { buildProgressLog, syncProgressLog, formatDailyReportExport } = require('./progress-log');

test('filterPendingScreenshotProblems selects only uncompleted screenshot problems ordered newest first', () => {
  const sample = [
    {
      id: '2026-04-01/solved-one',
      name: 'Solved One',
      createdAt: 5000,
      img: { name: 'problem.png', url: '/img/1.png', rot: 0 },
      imgs: [{ name: 'problem.png', url: '/img/1.png', rot: 0 }],
      solved: true,
      hasSol: false,
      verdicts: []
    },
    {
      id: '2026-04-01/has-verdict',
      name: 'Failed Already',
      createdAt: 6000,
      img: { name: 'problem.png', url: '/img/2.png', rot: 0 },
      imgs: [{ name: 'problem.png', url: '/img/2.png', rot: 0 }],
      solved: false,
      hasSol: false,
      verdicts: ['WA']
    },
    {
      id: '2026-04-01/has-code',
      name: 'Has Code Already',
      createdAt: 7000,
      img: { name: 'problem.png', url: '/img/3.png', rot: 0 },
      imgs: [{ name: 'problem.png', url: '/img/3.png', rot: 0 }],
      solved: false,
      hasSol: true,
      verdicts: []
    },
    {
      id: '2026-04-01/no-image',
      name: 'Text Only',
      createdAt: 8000,
      img: null,
      imgs: [],
      solved: false,
      hasSol: false,
      verdicts: []
    },
    {
      id: '2026-04-01/pending-older',
      name: 'Older Shot',
      createdAt: 2000,
      img: { name: 'problem.png', url: '/img/4.png', rot: 90 },
      imgs: [{ name: 'problem.png', url: '/img/4.png', rot: 90 }],
      solved: false,
      hasSol: false,
      verdicts: [],
      meta: { title: 'Two Sum', site: 'codeforces', rating: 1200, complexity: '' }
    },
    {
      id: '2026-04-01/pending-newer',
      name: 'Newer Shot',
      createdAt: 9000,
      img: { name: 'problem.png', url: '/img/5.png', rot: 0 },
      imgs: [{ name: 'problem.png', url: '/img/5.png', rot: 0 }],
      solved: false,
      hasSol: false,
      verdicts: [],
      meta: { title: 'Tree Queries', site: 'atcoder', ratingEstimate: 1600, complexity: 'O(n)' }
    }
  ];

  const filtered = filterPendingScreenshotProblems(sample, 10);
  assert.equal(filtered.length, 2);
  assert.equal(filtered[0].id, '2026-04-01/pending-newer');
  assert.equal(filtered[0].name, 'Tree Queries');
  assert.equal(filtered[0].site, 'atcoder');
  assert.equal(filtered[0].thumbUrl, '/img/5.png');
  assert.equal(filtered[1].id, '2026-04-01/pending-older');
  assert.equal(filtered[1].thumbRot, 90);
});

test('detectCodeLang and formatElapsedClock behave accurately', () => {
  assert.equal(detectCodeLang('#include <bits/stdc++.h>\nint main() {}', 'py'), 'cpp');
  assert.equal(detectCodeLang('import sys\ndef solve():\n    print(1)', 'cpp'), 'py');
  assert.equal(detectCodeLang('   ', 'py'), 'py');
  assert.equal(detectCodeLang('   ', 'cpp'), 'cpp');

  assert.equal(formatElapsedClock(0), '00:00');
  assert.equal(formatElapsedClock(125000), '02:05');
  assert.equal(formatElapsedClock(3665000), '01:01:05');
});

test('buildVerdictSubmission computes exact Time-to-AC on AC and records non-AC verdicts cleanly', () => {
  const shotAt = new Date('2026-04-02T10:00:00').getTime();
  const submittedAt = shotAt + 14 * 60 * 1000 + 22 * 1000;

  const ac = buildVerdictSubmission({
    createdAt: shotAt,
    submittedAt,
    verdict: 'AC',
    complexity: 'O(n log n)',
    code: '#include <bits/stdc++.h>\nusing namespace std;\nint main(){ return 0; }',
    lang: 'cpp',
    existingMeta: { createdAt: shotAt }
  });

  assert.equal(ac.verdict, 'AC');
  assert.equal(ac.timeToAcMs, 862000);
  assert.equal(ac.ext, 'cpp');
  assert.equal(ac.writeCode, true);
  assert.deepEqual(ac.metaPatch, {
    complexity: 'O(n log n)',
    solved: true,
    solvedAt: submittedAt,
    firstSolvedAt: submittedAt,
    timeToAcMs: 862000
  });

  const wa = buildVerdictSubmission({
    createdAt: shotAt,
    submittedAt,
    verdict: 'WA',
    complexity: 'O(n^2)',
    code: '',
    lang: 'py',
    existingMeta: { verdicts: ['TLE'] }
  });
  assert.equal(wa.verdict, 'WA');
  assert.equal(wa.timeToAcMs, null);
  assert.equal(wa.writeCode, false);
  assert.deepEqual(wa.metaPatch, {
    complexity: 'O(n^2)',
    verdicts: ['WA', 'TLE']
  });

  assert.throws(() => buildVerdictSubmission({ createdAt: shotAt, verdict: 'CE' }), /Invalid verdict/);
});

test('Quick Verdict AC submission flows directly into Progress Log and daily .md report', () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'algooly-qv-test-'));
  try {
    const shotAt = new Date('2026-04-02T09:15:00').getTime();
    const submittedAt = shotAt + 750000; // 12m 30s
    const sub = buildVerdictSubmission({
      createdAt: shotAt,
      submittedAt,
      verdict: 'AC',
      complexity: 'O(n log n)',
      code: '#include <bits/stdc++.h>\nint main(){return 0;}',
      lang: 'cpp',
      existingMeta: { createdAt: shotAt }
    });

    const items = [{
      id: '2026-04-02/cf-round-x',
      name: 'cf-round-x',
      day: '2026-04-02',
      createdAt: shotAt,
      solved: sub.metaPatch.solved,
      solvedAt: sub.metaPatch.solvedAt,
      firstSolvedAt: sub.metaPatch.firstSolvedAt,
      timeToAcMs: sub.timeToAcMs,
      verdicts: [],
      sols: [{ name: 'solution.' + sub.ext, size: sub.code.length, mtime: submittedAt }],
      meta: {
        title: 'CF Round X',
        site: 'codeforces',
        complexity: sub.metaPatch.complexity,
        rating: 1400,
        study: null
      }
    }];

    const log = buildProgressLog(items);
    assert.equal(log.summary.totalSolved, 1);
    assert.equal(log.summary.avgTimeToAcMs, 750000);
    assert.equal(log.days[0].problems[0].timeToAcMs, 750000);
    assert.equal(log.days[0].problems[0].complexity, 'O(n log n)');

    syncProgressLog(items, tmpRoot);
    const mdPath = path.join(tmpRoot, 'progress-log', '2026-04-02.md');
    const md = fs.readFileSync(mdPath, 'utf8');
    assert.match(md, /cf-round-x/);
    assert.match(md, /O\(n log n\)/);
    assert.match(md, /12m 30s/);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('verdict-preload cleans up IPC listeners cleanly without leaks', () => {
  const listeners = new Map();
  let exposed = null;
  const fakeElectron = {
    contextBridge: { exposeInMainWorld: (k, api) => { if (k === 'qv') exposed = api; } },
    ipcRenderer: {
      invoke: async ch => ({ ch }),
      send: () => {},
      on: (ch, fn) => {
        if (!listeners.has(ch)) listeners.set(ch, new Set());
        listeners.get(ch).add(fn);
      },
      removeListener: (ch, fn) => {
        if (listeners.has(ch)) listeners.get(ch).delete(fn);
      },
      removeAllListeners: ch => {
        listeners.delete(ch);
      }
    }
  };
  const origLoad = Module._load;
  Module._load = function (request, parent, isMain) {
    if (request === 'electron') return fakeElectron;
    return origLoad.apply(this, arguments);
  };
  try {
    delete require.cache[require.resolve('./verdict-preload')];
    require('./verdict-preload');
  } finally {
    Module._load = origLoad;
  }

  assert.ok(exposed);
  const off1 = exposed.on('qv-open', () => {});
  const off2 = exposed.on('qv-refresh', () => {});
  assert.equal(listeners.get('qv-open').size, 1);
  assert.equal(listeners.get('qv-refresh').size, 1);

  off1();
  assert.equal(listeners.get('qv-open').size, 0);
  exposed.removeAll();
  assert.equal(listeners.has('qv-refresh'), false);
});

test('main.js destroys Quick Verdict Drawer on close/blur and CSS avoids heavy GPU effects', () => {
  const mainSrc = fs.readFileSync(path.join(__dirname, 'main.js'), 'utf8');
  assert.match(mainSrc, /function closeVerdictDrawer\(\)\s*\{[\s\S]*?removeAllListeners\('blur'\)[\s\S]*?w\.destroy\(\)/);
  assert.match(mainSrc, /n\.on\('blur', closeVerdictDrawer\)/);
  assert.match(mainSrc, /app\.on\('will-quit',[\s\S]*?closeVerdictDrawer\(\)/);
  // Single module-level IPC registration
  assert.equal((mainSrc.match(/ipcMain\.handle\('qv-list'/g) || []).length, 1);
  assert.equal((mainSrc.match(/ipcMain\.handle\('qv-submit'/g) || []).length, 1);
  assert.equal((mainSrc.match(/ipcMain\.on\('qv-close'/g) || []).length, 1);

  const cssSrc = fs.readFileSync(path.join(__dirname, 'renderer/verdict-drawer.css'), 'utf8');
  // Check actual CSS declarations (ignoring comments)
  const cssNoComments = cssSrc.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.equal(/backdrop-filter\s*:/i.test(cssNoComments), false);
  assert.equal(/box-shadow\s*:/i.test(cssNoComments), false);
});

test('buildProgressLog ignores post-AC solution file mtime drift on later days', () => {
  const solvedAt = new Date('2026-11-29T14:00:00').getTime();
  const createdAt = solvedAt - 560398;
  const restoredNextDay = new Date('2026-11-30T10:07:28').getTime();

  const log = buildProgressLog([{
    id: '2026-11-29/1985D',
    name: '1985D - Manhattan Circle',
    day: '2026-11-29',
    createdAt,
    solved: true,
    solvedAt,
    firstSolvedAt: solvedAt,
    timeToAcMs: 560398,
    verdicts: [],
    sols: [{ name: 'solution.cpp', size: 120, mtime: restoredNextDay }],
    meta: { title: '1985D - Manhattan Circle', site: 'codeforces', complexity: 'O(n log n)' }
  }], restoredNextDay);

  assert.equal(log.days.length, 1);
  assert.equal(log.days[0].date, '2026-11-29');
  assert.equal(log.days[0].solved, 1);
  assert.equal(log.days[0].attempted, 1);
  assert.equal(log.summary.latestComparison, null);
});

test('multi-format helpers normalize extensions and format exports cleanly', () => {
  assert.equal(normalizeSolExt('main.rs'), 'rs');
  assert.equal(normalizeSolExt('sol.hpp'), 'cpp');
  assert.equal(normalizeSolExt('notes.md'), 'txt');
  assert.equal(normalizeSolExt('weird.unknown'), 'txt');

  const mdLib = buildLibraryMarkdown([{ names: { en: 'Binary Search' }, cat: 'basic', level: 1, codes: { cpp: [{ name: 'bs.cpp', code: 'int l=0;' }] } }]);
  assert.match(mdLib, /## Binary Search/);
  assert.match(mdLib, /```cpp/);

  const rep = { date: '2026-11-30', solved: 1, attempted: 2, activeMs: 60000, avgTimeToAcMs: 30000, fastestTimeToAcMs: 30000, verdicts: { AC: 1, WA: 1, TLE: 0, RTE: 0, MLE: 0 }, problems: [{ id: '1', name: 'A', site: 'cf', daySolved: true, verdicts: [], langs: ['cpp'], timeToAcMs: 30000, complexity: 'O(1)' }], markdown: '# Day' };
  const csvOut = formatDailyReportExport({ days: [rep], summary: {} }, '2026-11-30', 'csv');
  assert.equal(csvOut.ext, 'csv');
  assert.match(csvOut.content, /^date,problem,status,verdicts,/);
  const jsonOut = formatDailyReportExport({ days: [rep], summary: {} }, '2026-11-30', 'json');
  assert.equal(JSON.parse(jsonOut.content).date, '2026-11-30');
});
