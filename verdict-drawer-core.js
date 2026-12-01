const ALL_QV_VERDICTS = ['AC', 'WA', 'TLE', 'RTE', 'MLE'];
const FAIL_VERDICTS = ['WA', 'TLE', 'RTE', 'MLE'];
const WRITE_SOL_EXTENSIONS = ['cpp', 'py', 'java', 'js', 'ts', 'kt', 'rs', 'go', 'cs', 'c', 'txt'];

function normalizeSolExt(filename) {
  const m = /\.([a-z0-9]+)$/i.exec(String(filename || '').trim());
  const raw = m ? m[1].toLowerCase() : '';
  if (!raw) return 'cpp';
  if (raw === 'cc' || raw === 'cxx' || raw === 'h' || raw === 'hpp') return 'cpp';
  if (raw === 'mjs') return 'js';
  if (raw === 'md') return 'txt';
  return WRITE_SOL_EXTENSIONS.includes(raw) ? raw : 'txt';
}

function solLangLabel(ext) {
  return {
    cpp: 'C++', cc: 'C++', cxx: 'C++', c: 'C', py: 'Python',
    java: 'Java', js: 'JS', ts: 'TS', kt: 'Kotlin', rs: 'Rust',
    go: 'Go', cs: 'C#', txt: 'Text'
  }[String(ext || '').toLowerCase()] || String(ext || '').toUpperCase();
}

function buildLibraryMarkdown(items) {
  const list = Array.isArray(items) ? items : [];
  const lines = ['# Algooly Algorithm Library', '', `_Exported ${list.length} item${list.length === 1 ? '' : 's'}_`, ''];
  for (const it of list) {
    if (!it || typeof it !== 'object') continue;
    const title = (it.names && (it.names.en || it.names.vi || Object.values(it.names)[0])) || it.id || 'Untitled';
    lines.push(`## ${title}`);
    const meta = [];
    if (it.cat) meta.push(`Category: ${it.cat}`);
    if (it.level) meta.push(`Level: ${it.level}`);
    if (it.complexity) meta.push(`Complexity: ${it.complexity}`);
    if (meta.length) lines.push(`_${meta.join(' · ')}_`);
    const sum = it.sum && (it.sum.en || it.sum.vi || Object.values(it.sum)[0]);
    if (sum) lines.push('', String(sum));
    if (it.codes && typeof it.codes === 'object') {
      for (const [lang, arr] of Object.entries(it.codes)) {
        if (!Array.isArray(arr)) continue;
        for (const s of arr) {
          if (!s || typeof s.code !== 'string' || !s.code.trim()) continue;
          lines.push('', `### ${s.name || lang}`, `\`\`\`${lang === 'py' ? 'python' : lang}`, s.code.trimEnd(), '```');
        }
      }
    }
    lines.push('');
  }
  return lines.join('\n');
}

function filterPendingScreenshotProblems(items, limit = 200) {
  const list = Array.isArray(items) ? items : [];
  const cap = Number.isFinite(Number(limit)) && Number(limit) > 0 ? Math.min(500, Math.round(Number(limit))) : 200;

  return list
    .filter(item => {
      if (!item || typeof item !== 'object') return false;
      const hasImage = !!(item.img || (Array.isArray(item.imgs) && item.imgs.length > 0));
      if (!hasImage) return false;
      if (item.solved) return false;
      if (item.hasSol) return false;
      if (Array.isArray(item.verdicts) && item.verdicts.length > 0) return false;
      return true;
    })
    .sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0))
    .slice(0, cap)
    .map(item => {
      const meta = item.meta || {};
      const img = item.img || (Array.isArray(item.imgs) ? item.imgs[0] : null) || {};
      const createdAt = Number(item.createdAt) || Date.now();
      return {
        id: String(item.id || ''),
        name: String(meta.title || item.name || 'Untitled'),
        folderName: String(item.name || ''),
        site: meta.site && !/^unknown$/i.test(meta.site) ? String(meta.site) : '',
        rating: meta.rating || meta.ratingEstimate || null,
        createdAt,
        thumbUrl: String(img.url || ''),
        thumbRot: Number(img.rot) || 0,
        complexity: String(meta.complexity || ''),
        pending: !!meta.pending
      };
    });
}

function detectCodeLang(code, fallback = 'cpp') {
  const src = String(code || '').trim();
  const def = fallback === 'py' ? 'py' : 'cpp';
  if (!src) return def;
  if (/(^|\n)\s*#\s*include\b|\bstd::|\busing\s+namespace\s+std\b|\bint\s+main\s*\(|\bcin\s*>>|\bcout\s*<<|;\s*$/m.test(src)) {
    return 'cpp';
  }
  if (/(^|\n)\s*(def\s+\w+\s*\(|import\s+\w+|from\s+\w+\s+import\b|elif\s+.+:|if\s+__name__\s*==)|\bprint\s*\(|\bsys\.stdin\b/m.test(src)) {
    return 'py';
  }
  return def;
}

function formatElapsedClock(ms) {
  const totalSec = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function buildVerdictSubmission({
  createdAt,
  submittedAt = Date.now(),
  verdict,
  complexity = '',
  code = '',
  lang = '',
  existingMeta = {}
}) {
  const normVerdict = String(verdict || '').trim().toUpperCase();
  if (!ALL_QV_VERDICTS.includes(normVerdict)) {
    throw new Error('Invalid verdict');
  }
  const shotAt = Number(createdAt) || Number(existingMeta && existingMeta.createdAt) || Number(submittedAt) || Date.now();
  const doneAt = Math.max(shotAt, Number(submittedAt) || Date.now());
  const cleanCx = String(complexity || '').trim().slice(0, 120);
  const cleanCode = String(code || '');
  const resolvedLang = detectCodeLang(cleanCode, lang || 'cpp');
  const patch = {};

  if (cleanCx) {
    patch.complexity = cleanCx;
  } else if (existingMeta && existingMeta.complexity) {
    patch.complexity = existingMeta.complexity;
  }

  let timeToAcMs = null;
  if (normVerdict === 'AC') {
    timeToAcMs = Math.max(0, doneAt - shotAt);
    patch.solved = true;
    patch.solvedAt = doneAt;
    patch.firstSolvedAt = (existingMeta && Number(existingMeta.firstSolvedAt)) || doneAt;
    patch.timeToAcMs = timeToAcMs;
  } else {
    const prev = Array.isArray(existingMeta && existingMeta.verdicts) ? existingMeta.verdicts : [];
    const set = new Set([...prev, normVerdict]);
    patch.verdicts = FAIL_VERDICTS.filter(v => set.has(v));
  }

  return {
    verdict: normVerdict,
    submittedAt: doneAt,
    createdAt: shotAt,
    timeToAcMs,
    complexity: cleanCx,
    code: cleanCode,
    ext: resolvedLang,
    writeCode: cleanCode.trim().length > 0,
    metaPatch: patch
  };
}

module.exports = {
  ALL_QV_VERDICTS,
  FAIL_VERDICTS,
  WRITE_SOL_EXTENSIONS,
  normalizeSolExt,
  solLangLabel,
  buildLibraryMarkdown,
  filterPendingScreenshotProblems,
  detectCodeLang,
  formatElapsedClock,
  buildVerdictSubmission
};
