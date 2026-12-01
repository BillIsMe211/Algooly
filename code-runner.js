const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn, execFile } = require('child_process');

const MAX_OUTPUT_BYTES = 1024 * 1024;
const COMPILE_TIMEOUT_MS = 15000;

const WIN_MINGW_BINS = [
  'C:\\msys64\\ucrt64\\bin',
  'C:\\msys64\\mingw64\\bin',
  'C:\\MinGW\\bin',
  'C:\\TDM-GCC-64\\bin'
];

function isExecutableFile(p) {
  try {
    const st = fs.statSync(p);
    if (!st.isFile()) return false;
    if (process.platform !== 'win32') fs.accessSync(p, fs.constants.X_OK);
    return true;
  } catch (e) {
    return false;
  }
}

function resolveExecutable(candidate) {
  const raw = typeof candidate === 'string' ? candidate.trim() : '';
  if (!raw || /[;&|`$<>!\r\n]/.test(raw)) return '';
  if (raw.includes('/') || raw.includes('\\') || path.isAbsolute(raw)) {
    const abs = path.resolve(raw);
    return isExecutableFile(abs) ? abs : '';
  }
  const exts = process.platform === 'win32'
    ? (process.env.PATHEXT ? process.env.PATHEXT.split(';').filter(Boolean) : ['.exe', '.cmd', '.bat'])
    : [''];
  const dirs = String(process.env.PATH || '').split(path.delimiter).filter(Boolean);
  if (process.platform === 'win32') dirs.push(...WIN_MINGW_BINS);
  for (const dir of dirs) {
    const base = path.join(dir, raw);
    if (isExecutableFile(base)) return base;
    for (const ext of exts) {
      if (ext && !raw.toLowerCase().endsWith(ext.toLowerCase())) {
        const withExt = base + ext.toLowerCase();
        if (isExecutableFile(withExt)) return withExt;
      }
    }
  }
  return '';
}

function probeVersion(binPath) {
  return new Promise(resolve => {
    if (!binPath) return resolve(null);
    try {
      execFile(binPath, ['--version'], { shell: false, timeout: 2500, windowsHide: true }, (err, stdout, stderr) => {
        if (err && err.code === 'ENOENT') return resolve(null);
        const text = String(stdout || stderr || '').trim();
        const firstLine = text.split(/\r?\n/)[0] || path.basename(binPath);
        resolve({ found: true, path: binPath, version: firstLine.slice(0, 120) });
      });
    } catch (e) {
      resolve(null);
    }
  });
}

async function findFirstCompiler(candidates, customPath = '') {
  const custom = typeof customPath === 'string' ? customPath.trim() : '';
  if (custom) {
    const resolvedCustom = resolveExecutable(custom);
    const info = await probeVersion(resolvedCustom);
    if (info) return { ...info, custom: true };
    return { found: false, path: custom, version: '', custom: true, invalidCustom: true };
  }
  for (const name of candidates) {
    const resolved = resolveExecutable(name);
    if (!resolved) continue;
    const info = await probeVersion(resolved);
    if (info) return { ...info, custom: false };
  }
  return { found: false, path: '', version: '', custom: false };
}

async function detectCompilers(cfg = {}) {
  const [c, cpp, py] = await Promise.all([
    findFirstCompiler(['gcc', 'clang', 'cc'], cfg.cCompilerPath),
    findFirstCompiler(['g++', 'clang++', 'c++'], cfg.cppCompilerPath),
    findFirstCompiler(['python3', 'python', 'py'], cfg.pythonPath)
  ]);
  return { c, cpp, py };
}

function parseDiagnostics(stderr, lang, srcName = '') {
  const text = String(stderr || '');
  const diags = [];
  if (!text.trim()) return diags;

  if (lang === 'py') {
    const lines = text.split(/\r?\n/);
    let lastLine = 1;
    let lastMsg = '';
    for (let i = 0; i < lines.length; i++) {
      const m = /File\s+"([^"]+)",\s+line\s+(\d+)/.exec(lines[i]);
      if (m) {
        if (!srcName || m[1].endsWith(srcName) || m[1] === '<string>') {
          lastLine = Math.max(1, Number(m[2]) || 1);
        }
      }
    }
    for (let i = lines.length - 1; i >= 0; i--) {
      const trimmed = lines[i].trim();
      if (trimmed && !trimmed.startsWith('File ') && !trimmed.startsWith('^') && !trimmed.startsWith('~')) {
        lastMsg = trimmed;
        break;
      }
    }
    if (lastMsg) {
      diags.push({ line: lastLine, col: 1, severity: 'error', message: lastMsg });
    }
    return diags;
  }

  const re = /^(?:[A-Za-z]:)?([^:\r\n]+):(\d+):(?:(\d+):)?\s*(fatal error|error|warning|note):\s*(.+)$/gm;
  const matchedUser = [];
  const all = [];
  let m;
  while ((m = re.exec(text)) && all.length < 60) {
    const filePart = m[1].trim();
    const item = {
      line: Math.max(1, Number(m[2]) || 1),
      col: Math.max(1, Number(m[3]) || 1),
      severity: m[4].includes('error') ? 'error' : m[4] === 'warning' ? 'warning' : 'note',
      message: m[5].trim()
    };
    all.push(item);
    if (!srcName || path.basename(filePart) === srcName || filePart === '<stdin>') {
      matchedUser.push(item);
    }
  }
  return (matchedUser.length ? matchedUser : all).slice(0, 40);
}

function normalizeJudgeOutput(str) {
  return String(str || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map(line => line.replace(/[ \t]+$/g, ''))
    .join('\n')
    .replace(/\n+$/g, '');
}

function killProcessTree(proc) {
  if (!proc || proc.killed) return;
  try {
    if (process.platform === 'win32') {
      execFile('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { shell: false, windowsHide: true }, () => {});
    } else {
      try {
        process.kill(-proc.pid, 'SIGKILL');
      } catch (e) {
        proc.kill('SIGKILL');
      }
    }
  } catch (e) {
    try { proc.kill('SIGKILL'); } catch (_) {}
  }
}

function runProcess({ cmd, args, cwd, stdin = '', timeoutMs = 2000, maxOutput = MAX_OUTPUT_BYTES }) {
  return new Promise(resolve => {
    let stdout = '';
    let stderr = '';
    let outBytes = 0;
    let errBytes = 0;
    let outTrunc = false;
    let errTrunc = false;
    let timedOut = false;
    let settled = false;
    const startNs = process.hrtime.bigint();
    let proc;

    try {
      proc = spawn(cmd, args, {
        cwd,
        shell: false,
        windowsHide: true,
        detached: process.platform !== 'win32',
        env: { ...process.env, LC_ALL: 'C', PYTHONIOENCODING: 'utf-8' }
      });
    } catch (e) {
      return resolve({
        exitCode: -1,
        signal: null,
        timedOut: false,
        timeMs: 0,
        stdout: '',
        stderr: String((e && e.message) || e)
      });
    }

    const done = (code, signal) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      const elapsedMs = Math.max(0, Math.round(Number(process.hrtime.bigint() - startNs) / 1e6));
      if (outTrunc) stdout += '\n...[stdout truncated]';
      if (errTrunc) stderr += '\n...[stderr truncated]';
      resolve({
        exitCode: typeof code === 'number' ? code : (timedOut ? 124 : -1),
        signal: signal || null,
        timedOut,
        timeMs: elapsedMs,
        stdout,
        stderr
      });
    };

    const timer = setTimeout(() => {
      timedOut = true;
      killProcessTree(proc);
    }, timeoutMs);

    proc.stdout.on('data', chunk => {
      if (outTrunc) return;
      const room = maxOutput - outBytes;
      if (chunk.length <= room) {
        stdout += chunk.toString('utf8');
        outBytes += chunk.length;
      } else {
        stdout += chunk.subarray(0, Math.max(0, room)).toString('utf8');
        outBytes = maxOutput;
        outTrunc = true;
        killProcessTree(proc);
      }
    });

    proc.stderr.on('data', chunk => {
      if (errTrunc) return;
      const room = maxOutput - errBytes;
      if (chunk.length <= room) {
        stderr += chunk.toString('utf8');
        errBytes += chunk.length;
      } else {
        stderr += chunk.subarray(0, Math.max(0, room)).toString('utf8');
        errBytes = maxOutput;
        errTrunc = true;
      }
    });

    proc.on('error', err => {
      stderr += (stderr ? '\n' : '') + String((err && err.message) || err);
      done(-1, null);
    });
    proc.on('close', (code, signal) => done(code, signal));

    proc.stdin.on('error', () => {});
    proc.stdin.end(String(stdin || ''));
  });
}

async function runCode({ lang = 'cpp', code = '', mode = 'io', stdin = '', tests = [], timeoutMs = 2000, cfg = {} }) {
  const cleanLang = lang === 'c' ? 'c' : lang === 'py' ? 'py' : 'cpp';
  const source = String(code || '');
  if (source.length > 500000) {
    return { ok: false, status: 'CE', compilerLog: 'Source exceeds 500 KB limit.', diagnostics: [], runs: [] };
  }
  const limitMs = Math.max(200, Math.min(30000, Math.round(Number(timeoutMs) || 2000)));
  const compilers = await detectCompilers(cfg);
  const tool = compilers[cleanLang];
  if (!tool || !tool.found) {
    const label = cleanLang === 'c' ? 'gcc' : cleanLang === 'cpp' ? 'g++' : 'python3 / python';
    return {
      ok: false,
      status: 'NO_COMPILER',
      compiler: label,
      customInvalid: !!(tool && tool.invalidCustom),
      compilerLog: '',
      diagnostics: [],
      runs: []
    };
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'algooly-run-'));
  const srcName = cleanLang === 'c' ? 'main.c' : cleanLang === 'py' ? 'main.py' : 'main.cpp';
  const srcPath = path.join(tmpDir, srcName);
  const binName = process.platform === 'win32' ? 'main.exe' : 'main';
  const binPath = path.join(tmpDir, binName);

  try {
    fs.writeFileSync(srcPath, source, 'utf8');
    let compilerLog = '';
    let compileTimeMs = 0;

    if (cleanLang === 'c' || cleanLang === 'cpp') {
      const flags = cleanLang === 'c'
        ? ['-std=c17', '-O2', '-Wall', '-fno-diagnostics-color', srcPath, '-o', binPath]
        : ['-std=c++17', '-O2', '-Wall', '-fno-diagnostics-color', srcPath, '-o', binPath];
      const comp = await runProcess({ cmd: tool.path, args: flags, cwd: tmpDir, timeoutMs: COMPILE_TIMEOUT_MS });
      compilerLog = [comp.stderr, comp.stdout].filter(Boolean).join('\n').trim();
      compileTimeMs = comp.timeMs;
      const diagnostics = parseDiagnostics(compilerLog, cleanLang, srcName);
      if (comp.timedOut || comp.exitCode !== 0 || !fs.existsSync(binPath)) {
        return {
          ok: false,
          status: 'CE',
          compiler: tool.version || path.basename(tool.path),
          compilerLog: compilerLog || (comp.timedOut ? 'Compilation timed out.' : 'Compilation failed.'),
          compileTimeMs,
          diagnostics,
          runs: []
        };
      }
      var execCmd = binPath;
      var execArgs = [];
      var compileDiags = diagnostics;
    } else {
      var execCmd = tool.path;
      var execArgs = [srcPath];
      var compileDiags = [];
    }

    if (mode === 'batch') {
      const cases = (Array.isArray(tests) ? tests : []).slice(0, 100);
      const runs = [];
      for (let idx = 0; idx < cases.length; idx++) {
        const tc = cases[idx] || {};
        const res = await runProcess({
          cmd: execCmd,
          args: execArgs,
          cwd: tmpDir,
          stdin: String(tc.input || ''),
          timeoutMs: limitMs
        });
        let status = 'WA';
        if (res.timedOut) status = 'TLE';
        else if (res.exitCode !== 0) status = 'RE';
        else if (normalizeJudgeOutput(res.stdout) === normalizeJudgeOutput(tc.expected || '')) status = 'AC';
        if (cleanLang === 'py' && res.stderr && !compileDiags.length) {
          compileDiags = parseDiagnostics(res.stderr, 'py', srcName);
        }
        runs.push({
          id: tc.id || `tc_${idx + 1}`,
          name: tc.name || `Case ${idx + 1}`,
          status,
          exitCode: res.exitCode,
          timeMs: res.timeMs,
          stdout: res.stdout,
          stderr: res.stderr,
          expected: String(tc.expected || '')
        });
      }
      return {
        ok: true,
        status: 'OK',
        compiler: tool.version || path.basename(tool.path),
        compilerLog,
        compileTimeMs,
        diagnostics: compileDiags,
        runs
      };
    }

    const res = await runProcess({
      cmd: execCmd,
      args: execArgs,
      cwd: tmpDir,
      stdin: String(stdin || ''),
      timeoutMs: limitMs
    });
    if (cleanLang === 'py' && res.stderr && !compileDiags.length) {
      compileDiags = parseDiagnostics(res.stderr, 'py', srcName);
    }
    const runStatus = res.timedOut ? 'TLE' : res.exitCode !== 0 ? 'RE' : 'OK';
    return {
      ok: true,
      status: 'OK',
      compiler: tool.version || path.basename(tool.path),
      compilerLog,
      compileTimeMs,
      diagnostics: compileDiags,
      runs: [{
        id: 'io',
        name: 'stdin',
        status: runStatus,
        exitCode: res.exitCode,
        timeMs: res.timeMs,
        stdout: res.stdout,
        stderr: res.stderr,
        expected: ''
      }]
    };
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (e) {}
  }
}

function buildAiAssistPrompt({ lang = 'cpp', code = '', diagnostics = [], problemContext = {} }) {
  const cleanLang = lang === 'c' ? 'C (C17)' : lang === 'py' ? 'Python 3' : 'C++17';
  const instruction = 'Find the root cause of the compile/runtime/logic errors below and provide a clear fix with corrected code.';
  const parts = [`Task: ${instruction}`, `Language: ${cleanLang}`];
  if (problemContext && problemContext.title) {
    parts.push(`Problem: ${String(problemContext.title).slice(0, 200)}${problemContext.site ? ` (${String(problemContext.site).slice(0, 60)})` : ''}`);
  }
  const diags = Array.isArray(diagnostics) ? diagnostics.slice(0, 12) : [];
  if (diags.length) {
    parts.push('Diagnostics / Errors:\n' + diags.map(d => `- Line ${d.line}: ${d.message}`).join('\n'));
  }
  parts.push('Code:\n```' + (lang === 'py' ? 'python' : lang === 'c' ? 'c' : 'cpp') + '\n' + String(code || '').slice(0, 16000) + '\n```');
  parts.push('Reply concisely in Markdown. If you provide updated code, put the full corrected solution inside one fenced code block.');
  return parts.join('\n\n');
}

module.exports = {
  resolveExecutable,
  detectCompilers,
  parseDiagnostics,
  normalizeJudgeOutput,
  runCode,
  buildAiAssistPrompt
};
