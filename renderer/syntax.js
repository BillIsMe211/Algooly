// Built-in syntax highlighter for C++ and Python. Emits highlight.js class names so the palette in styles.css applies.
// Self-contained on purpose: coloring must not depend on which highlight.js build happens to sit in vendor/.
window.Syntax = (() => {
  const set = s => new Set(s.split(' '));
  const LANG = {
    cpp: {
      kw: set('alignas alignof and and_eq asm auto bitand bitor break case catch class compl concept const consteval constexpr constinit const_cast continue co_await co_return co_yield decltype default delete do dynamic_cast else enum explicit export extern final for friend goto if inline mutable namespace new noexcept not not_eq operator or or_eq override private protected public register reinterpret_cast requires return sizeof static static_assert static_cast struct switch template this thread_local throw try typedef typeid typename union using virtual volatile while xor xor_eq'),
      ty: set('int long short char bool float double void unsigned signed wchar_t size_t ssize_t int8_t int16_t int32_t int64_t uint8_t uint16_t uint32_t uint64_t __int128 string wstring string_view vector deque list array map multimap set multiset unordered_map unordered_set unordered_multimap pair tuple stack queue priority_queue bitset optional variant complex valarray istream ostream stringstream ifstream ofstream mt19937 mt19937_64 random_device ll ull ld pii pll'),
      bi: set('cin cout cerr clog endl flush printf scanf sprintf sscanf fprintf fscanf puts gets getchar putchar fopen fclose fflush freopen min max swap sort stable_sort reverse fill iota accumulate lower_bound upper_bound binary_search unique next_permutation prev_permutation make_pair make_tuple move forward tie get ios sync_with_stdio abs sqrt pow floor ceil log log2 exp sin cos atan2 memset memcpy memcmp strlen strcmp malloc free rand srand time clock assert exit gcd lcm __gcd __builtin_popcount __builtin_clz __builtin_ctz count find begin end rbegin rend size empty push_back pop_back emplace_back front back insert erase clear to_string stoi stoll stod getline nth_element partial_sum adjacent_difference shuffle max_element min_element'),
      lit: set('true false nullptr NULL INT_MAX INT_MIN LLONG_MAX LLONG_MIN')
    },
    py: {
      kw: set('and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case'),
      ty: set('int str float bool list dict set tuple frozenset bytes bytearray complex object type range'),
      bi: set('print len input open sum min max abs sorted map filter enumerate zip any all reversed iter next round pow divmod chr ord hex bin oct id isinstance issubclass hash repr format vars dir getattr setattr hasattr callable slice super exit quit sys heapq deque defaultdict Counter'),
      lit: set('True False None')
    }
  };
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const sp = (c, s) => `<span class="hljs-${c}">${esc(s)}</span>`;
  const str = s => `<span class="hljs-string">${s.split(/(\\(?:x[0-9a-fA-F]{2}|u[0-9a-fA-F]{4}|[0-7]{1,3}|[\s\S]))/).map((p, i) => i % 2 ? `<span class="hljs-char escape_">${esc(p)}</span>` : esc(p)).join('')}</span>`;
  const R = {
    ws: /\s+/y, id: /[A-Za-z_]\w*/y, num: /0[xX][0-9a-fA-F']+[uUlL]*|0[bB][01'_]+|(?:\d[\d'_]*\.?[\d'_]*|\.\d[\d'_]*)(?:[eE][+-]?\d+)?[uUlLfFjJ]*/y,
    cstr: /"(?:\\[\s\S]|[^"\\\n])*"?|'(?:\\[\s\S]|[^'\\\n])*'?/y,
    pstr: /(?:[rRbBfFuU]{1,2})?(?:'''[\s\S]*?(?:'''|$)|"""[\s\S]*?(?:"""|$)|'(?:\\[\s\S]|[^'\\\n])*'?|"(?:\\[\s\S]|[^"\\\n])*"?)/y,
    raw: /R"([^()\\\s]{0,16})\(/y, pre: /#[^\n]*(?:\\\n[^\n]*)*/y, op: /[+\-*/%=<>!&|^~?:]+/y, punct: /[(){}\[\];,.]/y, lc: /\/\/[^\n]*/y, bc: /\/\*[\s\S]*?(?:\*\/|$)/y, pc: /#[^\n]*/y, deco: /@[\w.]+/y
  };
  function html(src, lang) {
    const py = lang === 'py', L = LANG[py ? 'py' : 'cpp'], types = new Set(L.ty), n = src.length;
    if (!py) { // competitive-programming aliases: `using ll = long long;`, `typedef long long ll;`
      for (const m of src.matchAll(/\busing\s+(\w+)\s*=/g)) types.add(m[1]);
      for (const m of src.matchAll(/\btypedef\b[^;{}]*?(\w+)\s*(?:\[[^\]]*\])*\s*;/g)) types.add(m[1]);
    }
    let out = '', i = 0, bol = true, prevWord = '';
    const take = re => { re.lastIndex = i; const m = re.exec(src); return m && m.index === i && m[0].length ? m : null; };
    const emit = (h, txt) => { out += h; i += txt.length; if (txt.indexOf('\n') >= 0) bol = !/\S[^\n]*$/.test(txt.slice(txt.lastIndexOf('\n') + 1)); else bol = false; };
    while (i < n) {
      const c = src[i]; let m;
      if ((m = take(R.ws))) { out += esc(m[0]); i += m[0].length; if (m[0].indexOf('\n') >= 0) bol = true; continue; }
      if (py ? c === '#' : c === '/' && src[i + 1] === '/') { m = take(py ? R.pc : R.lc); emit(sp('comment', m[0]), m[0]); continue; }
      if (!py && c === '/' && src[i + 1] === '*') { m = take(R.bc); emit(sp('comment', m[0]), m[0]); continue; }
      if (!py && c === '#' && bol) {
        m = take(R.pre); const t = m[0], h = /^(#\s*\w+\s*)(<[^>\n]*>|"[^"\n]*")?([\s\S]*)$/.exec(t);
        emit(h ? sp('meta', h[1]) + (h[2] ? sp('string', h[2]) : '') + (h[3] ? sp('meta', h[3]) : '') : sp('meta', t), t); continue;
      }
      if (py && c === '@' && bol) { m = take(R.deco); if (m) { emit(sp('meta', m[0]), m[0]); continue; } }
      if (!py && c === 'R' && (m = take(R.raw))) { const end = src.indexOf(')' + m[1] + '"', i), stop = end < 0 ? n : end + m[1].length + 2, t = src.slice(i, stop); emit(sp('string', t), t); continue; }
      if (c === '"' || c === "'" || (py && /[rRbBfFuU]/.test(c) && (m = take(R.pstr)))) { m = m && m[0] ? m : take(py ? R.pstr : R.cstr); if (m) { emit(str(m[0]), m[0]); continue; } }
      if (/\d/.test(c) || (c === '.' && /\d/.test(src[i + 1] || ''))) { m = take(R.num); if (m) { emit(sp('number', m[0]), m[0]); continue; } }
      if ((m = take(R.id))) {
        const w = m[0]; let cls = '', h;
        if (L.lit.has(w)) cls = 'literal'; else if (L.kw.has(w)) cls = 'keyword'; else if (types.has(w)) cls = 'type'; else if (L.bi.has(w)) cls = 'built_in';
        else if (py && (w === 'self' || w === 'cls')) cls = 'variable language_';
        else if (prevWord === 'class' || prevWord === 'struct' || prevWord === 'enum' || prevWord === 'namespace' && !py) cls = 'title class_';
        else if (py && prevWord === 'def') cls = 'title function_';
        else if (/^\s*\(/.test(src.slice(i + w.length, i + w.length + 12))) cls = 'title function_';
        h = cls ? `<span class="hljs-${cls}">${esc(w)}</span>` : esc(w);
        emit(h, w); prevWord = w; continue;
      }
      if ((m = take(R.op))) { emit(sp('operator', m[0]), m[0]); continue; }
      if ((m = take(R.punct))) { emit(sp('punctuation', m[0]), m[0]); continue; }
      out += esc(c); i++; bol = false;
    }
    return out;
  }
  function check(src, lang, t) { // unbalanced/mismatched brackets and unterminated strings or comments, aware of strings/comments
    const out = [], stack = [], close = { ')': '(', ']': '[', '}': '{' }; let line = 1, col = 1, i = 0, bol = true;
    const adv = () => { if (src[i] === '\n') { line++; col = 1; bol = true; } else { col++; if (!/\s/.test(src[i])) bol = false; } i++; };
    const err = (l, c, msg) => { if (out.length < 20) out.push({ line: l, col: c, msg }); };
    while (i < src.length) {
      const c = src[i], n = src[i + 1], py = lang === 'py';
      if ((py && c === '#') || (!py && c === '/' && n === '/')) { while (i < src.length && src[i] !== '\n') adv(); continue; }
      if (!py && c === '/' && n === '*') { const sl = line, sc = col; adv(); adv(); while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) adv(); if (i >= src.length) err(sl, sc, t.chkOpenComment); else { adv(); adv(); } continue; }
      if (!py && c === '#' && bol) { while (i < src.length && src[i] !== '\n') { if (src[i] === '\\' && src[i + 1] === '\n') adv(); adv(); } continue; } // preprocessor lines: macros may hold unbalanced brackets
      if (!py && c === "'" && /[0-9a-f]/i.test(src[i - 1] || '') && /[0-9a-f]/i.test(n || '')) { adv(); continue; } // 1'000'000
      if (!py && c === 'R' && n === '"' && !/\w/.test(src[i - 1] || '')) { const m = /^R"([^()\\\s]{0,16})\(/.exec(src.slice(i, i + 24)); if (m) { const sl = line, sc = col, end = src.indexOf(')' + m[1] + '"', i); if (end < 0) { err(sl, sc, t.chkOpenStr); break; } while (i < end + m[1].length + 2) adv(); continue; } }
      if (c === '"' || c === "'") {
        const q = py && src.startsWith(c.repeat(3), i) ? c.repeat(3) : c, sl = line, sc = col; let closed = false;
        for (let k = 0; k < q.length; k++) adv();
        while (i < src.length) {
          if (src[i] === '\\') { adv(); if (i < src.length) adv(); continue; }
          if (src.startsWith(q, i)) { for (let k = 0; k < q.length; k++) adv(); closed = true; break; }
          if (q.length === 1 && src[i] === '\n') break;
          adv();
        }
        if (!closed) err(sl, sc, t.chkOpenStr); continue;
      }
      if (c === '(' || c === '[' || c === '{') stack.push({ c, line, col });
      else if (c === ')' || c === ']' || c === '}') { const top = stack.pop(); if (!top) err(line, col, t.chkStray(c)); else if (top.c !== close[c]) err(line, col, t.chkMismatch(top.c, c)); }
      adv();
    }
    stack.forEach(s => err(s.line, s.col, t.chkOpen(s.c)));
    return out.sort((a, b) => a.line - b.line || a.col - b.col);
  }
  return { html, check };
})();
