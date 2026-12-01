const test = require('node:test');
const assert = require('node:assert/strict');
const {
  resolveExecutable,
  detectCompilers,
  parseDiagnostics,
  normalizeJudgeOutput,
  runCode,
  buildAiAssistPrompt
} = require('./code-runner');

test('resolveExecutable rejects unsafe characters and missing binaries', () => {
  assert.equal(resolveExecutable('g++;rm -rf /'), '');
  assert.equal(resolveExecutable('python3 && whoami'), '');
  assert.equal(resolveExecutable('__definitely_missing_compiler_xyz__'), '');
  const py = resolveExecutable('python3') || resolveExecutable('python');
  assert.ok(py && typeof py === 'string');
});

test('detectCompilers finds gcc, g++, and python3 and marks invalid custom override', async () => {
  const det = await detectCompilers();
  assert.equal(det.c.found, true);
  assert.equal(det.cpp.found, true);
  assert.equal(det.py.found, true);

  const bad = await detectCompilers({ cCompilerPath: '/nonexistent/gcc;evil' });
  assert.equal(bad.c.found, false);
  assert.equal(bad.c.invalidCustom, true);
});

test('parseDiagnostics parses C/C++ compiler diagnostics and Python tracebacks', () => {
  const cppLog = 'main.cpp:7:12: error: expected \';\' before \'return\'\nmain.cpp:3:5: warning: unused variable \'x\'';
  const cppDiags = parseDiagnostics(cppLog, 'cpp');
  assert.equal(cppDiags.length, 2);
  assert.deepEqual(cppDiags[0], {
    line: 7,
    col: 12,
    severity: 'error',
    message: "expected ';' before 'return'"
  });
  assert.equal(cppDiags[1].severity, 'warning');

  const pyLog = 'Traceback (most recent call last):\n  File "/tmp/main.py", line 4, in <module>\n    print(1/0)\nZeroDivisionError: division by zero';
  const pyDiags = parseDiagnostics(pyLog, 'py');
  assert.equal(pyDiags.length, 1);
  assert.equal(pyDiags[0].line, 4);
  assert.match(pyDiags[0].message, /ZeroDivisionError/);
});

test('normalizeJudgeOutput normalizes CRLF, trailing spaces, and trailing newlines', () => {
  assert.equal(normalizeJudgeOutput('1 2  \r\n3   \n\n'), '1 2\n3');
});

test('runCode executes C++17 with stdin/stdout and batch AC/WA verdicts', async () => {
  const code = `#include <iostream>
int main() {
  int a, b;
  if (std::cin >> a >> b) std::cout << (a + b) << "\\n";
  return 0;
}`;
  const ioRes = await runCode({ lang: 'cpp', code, mode: 'io', stdin: '19 23\n', timeoutMs: 3000 });
  assert.equal(ioRes.ok, true);
  assert.equal(ioRes.status, 'OK');
  assert.equal(ioRes.runs[0].stdout.trim(), '42');
  assert.equal(ioRes.runs[0].exitCode, 0);

  const batchRes = await runCode({
    lang: 'cpp',
    code,
    mode: 'batch',
    tests: [
      { id: '1', name: 'Sample 1', input: '3 4\n', expected: '7\n' },
      { id: '2', name: 'Sample 2', input: '10 20\n', expected: '99\n' }
    ],
    timeoutMs: 3000
  });
  assert.equal(batchRes.ok, true);
  assert.equal(batchRes.runs[0].status, 'AC');
  assert.equal(batchRes.runs[1].status, 'WA');
});

test('runCode executes C17 via gcc', async () => {
  const code = `#include <stdio.h>
int main(void) {
  int x, y;
  if (scanf("%d %d", &x, &y) == 2) printf("%d\\n", x * y);
  return 0;
}`;
  const res = await runCode({ lang: 'c', code, mode: 'io', stdin: '6 7\n', timeoutMs: 3000 });
  assert.equal(res.ok, true);
  assert.equal(res.status, 'OK');
  assert.equal(res.runs[0].stdout.trim(), '42');
});

test('runCode executes Python3 and reports CE, RE, and TLE', async () => {
  const pyOk = await runCode({
    lang: 'py',
    code: 'a, b = map(int, input().split())\nprint(a - b)\n',
    mode: 'io',
    stdin: '15 4\n',
    timeoutMs: 3000
  });
  assert.equal(pyOk.status, 'OK');
  assert.equal(pyOk.runs[0].stdout.trim(), '11');

  const cppCe = await runCode({
    lang: 'cpp',
    code: 'int main() { return undeclared_var; }',
    mode: 'io',
    timeoutMs: 3000
  });
  assert.equal(cppCe.status, 'CE');
  assert.ok(cppCe.diagnostics.length >= 1);

  const pyRe = await runCode({
    lang: 'py',
    code: 'raise ValueError("boom")',
    mode: 'io',
    timeoutMs: 3000
  });
  assert.equal(pyRe.runs[0].status, 'RE');
  assert.ok(pyRe.diagnostics.some(d => d.line === 1));

  const cppTle = await runCode({
    lang: 'cpp',
    code: 'int main() { while (true) {} }',
    mode: 'io',
    timeoutMs: 600
  });
  assert.equal(cppTle.runs[0].status, 'TLE');
});

test('buildAiAssistPrompt builds bounded debug prompt', () => {
  const prompt = buildAiAssistPrompt({
    action: 'debug',
    lang: 'c',
    code: 'int main(){return 0;}',
    diagnostics: [{ line: 1, col: 1, severity: 'error', message: 'sample err' }],
    problemContext: { title: 'Two Sum', site: 'Codeforces' }
  });
  assert.match(prompt, /Language: C \(C17\)/);
  assert.match(prompt, /Two Sum \(Codeforces\)/);
  assert.match(prompt, /- Line 1: sample err/);
});
