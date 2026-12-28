// Colors and runs the code samples in lessons.
//
// runPython is a small Python interpreter for the kind of code the lessons teach. It walks
// the program itself instead of using eval, which the site's security policy blocks anyway.
// The rule that matters: it must never show a wrong answer. Anything it doesn't know stops
// with `unsupported`, so the lesson can say so instead of making something up.
//
// Python values are held as: int → BigInt, float → Number, str → String, bool → Boolean,
// None → null, list → Array, and the small classes below for everything else.
window.KVCode = (() => {
  // ── Coloring ──────────────────────────────────────────────────────────────
  const escHtml = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  // Some lessons store "&lt;p&gt;" for "<p>".
  const clean = (t) => String(t == null ? '' : t).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

  function kind(code) {
    const c = clean(code).trim();
    if (/^<[a-z!]/i.test(c)) return 'html';
    if (/^[.#]?[\w-]+(\s*,\s*[.#]?[\w-]+)*\s*\{\s*[\w-]+\s*:[^{}]*\}/.test(c)) return 'css';
    if (/^\s*(let|const|var|function)\s|console\.log|^\s*alert\(|^\s*(if|for|while)\s*\(.*\)\s*\{|=>|;\s*$/m.test(c)) return 'js';
    return 'python';
  }

  const KEYWORDS = {
    python: 'def|for|if|else|elif|while|return|import|from|in|not|and|or|is|True|False|None|class|try|except|finally|raise|with|as|pass|break|continue|lambda|yield|global|async|await',
    js: 'let|const|var|function|return|if|else|for|while|of|in|new|true|false|null|class|break|continue',
  };
  // One pass over the original text, so the coloring can never color its own tags.
  function highlight(code) {
    const src = clean(code), k = kind(src);
    if (k === 'html' || k === 'css') return escHtml(src);
    const comment = k === 'js' ? '\\/\\/[^\\n]*' : '#[^\\n]*';
    const re = new RegExp(`(${comment})|("(?:\\\\.|[^"\\\\\\n])*"|'(?:\\\\.|[^'\\\\\\n])*')|\\b(${KEYWORDS[k]})\\b|\\b([A-Za-z_]\\w*)(?=\\s*\\()`, 'g');
    let out = '', at = 0;
    for (const m of src.matchAll(re)) {
      const color = m[1] ? '#8a97ab;font-style:italic' : m[2] ? '#86efac' : m[3] ? '#c084fc;font-weight:700' : '#67e8f9';
      out += escHtml(src.slice(at, m.index)) + `<span style="color:${color}">${escHtml(m[0])}</span>`;
      at = m.index + m[0].length;
    }
    return out + escHtml(src.slice(at));
  }

  // ── Python values ─────────────────────────────────────────────────────────
  class Tuple { constructor(items) { this.items = items; } }
  class Dict { constructor() { this.map = new Map(); } get(k) { const e = this.map.get(hash(k)); return e && e[1]; } has(k) { return this.map.has(hash(k)); } set(k, v) { const h = hash(k), e = this.map.get(h); if (e) e[1] = v; else this.map.set(h, [k, v]); } del(k) { return this.map.delete(hash(k)); } keys() { return [...this.map.values()].map((e) => e[0]); } values() { return [...this.map.values()].map((e) => e[1]); } entries() { return [...this.map.values()]; } }
  class PySet { constructor(items = []) { this.d = new Dict(); items.forEach((x) => this.d.set(x, true)); } items() { return this.d.keys(); } }
  class Range { constructor(a, b, s) { this.a = a; this.b = b; this.s = s; } list() { const o = []; for (let i = this.a; this.s > 0n ? i < this.b : i > this.b; i += this.s) { o.push(i); if (o.length > 100000) throw new Unsupported('a range that big'); } return o; } }
  class Iter { constructor(items, name) { this.items = items; this.at = 0; this.name = name; } }
  class Func { constructor(name, params, body, env, isExpr) { Object.assign(this, { name, params, body, env, isExpr }); } }
  class Builtin { constructor(name, fn) { this.name = name; this.fn = fn; } }
  class Bound { constructor(self, fn) { this.self = self; this.fn = fn; } }
  class Wrapped { constructor(kind, fn) { this.kind = kind; this.fn = fn; } }
  class Class { constructor(name, bases, attrs) { this.name = name; this.bases = bases; this.attrs = attrs; } mro() { const out = [this]; for (const b of this.bases) for (const c of b.mro()) { const i = out.indexOf(c); if (i > 0) out.splice(i, 1); out.push(c); } return out; } find(k) { for (const c of this.mro()) if (c.attrs.has(k)) return c.attrs.get(k); return undefined; } }
  class Inst { constructor(cls) { this.cls = cls; this.attrs = new Map(); } }
  class Super { constructor(inst, after) { this.inst = inst; this.after = after; } }
  class Module { constructor(name, attrs) { this.name = name; this.attrs = attrs; } }

  class PyErr extends Error { constructor(inst) { super(''); this.inst = inst; } }
  class Unsupported extends Error {}
  class Stop extends Error {}
  class Ctl { constructor(t, v) { this.t = t; this.v = v; } }

  const EXC = {};
  const exc = (name, base) => { EXC[name] = new Class(name, base ? [EXC[base]] : [], new Map()); };
  exc('BaseException'); exc('Exception', 'BaseException');
  for (const n of ['ArithmeticError', 'LookupError', 'ValueError', 'TypeError', 'NameError', 'AttributeError', 'RuntimeError', 'StopIteration', 'ImportError', 'OSError', 'AssertionError', 'EOFError']) exc(n, 'Exception');
  exc('ZeroDivisionError', 'ArithmeticError'); exc('OverflowError', 'ArithmeticError'); exc('IndexError', 'LookupError'); exc('KeyError', 'LookupError');
  exc('NotImplementedError', 'RuntimeError'); exc('RecursionError', 'RuntimeError'); exc('UnboundLocalError', 'NameError'); exc('FileNotFoundError', 'OSError');
  const err = (name, msg) => { const e = new Inst(EXC[name]); e.args = [msg]; return new PyErr(e); };

  const isInt = (v) => typeof v === 'bigint', isNum = (v) => typeof v === 'bigint' || typeof v === 'number' || typeof v === 'boolean';
  const toInt = (v) => typeof v === 'boolean' ? BigInt(v) : v;
  const chars = (s) => Array.from(s);

  function hash(v) {
    if (typeof v === 'boolean') return 'n' + Number(v);
    if (isInt(v)) return 'n' + v;
    if (typeof v === 'number') return Number.isInteger(v) ? 'n' + BigInt(v) : 'n' + v;
    if (typeof v === 'string') return 's' + v;
    if (v === null) return 'None';
    if (v instanceof Tuple) return 't(' + v.items.map((x) => { const h = hash(x); return h.length + ':' + h; }).join(',') + ')';
    if (Array.isArray(v) || v instanceof Dict || v instanceof PySet) throw err('TypeError', `unhashable type: '${typeName(v)}'`);
    if (v instanceof Inst && v.cls.find('__eq__')) throw new Unsupported('custom hashing');
    if (!v.__id) v.__id = ++hash.n;
    return 'o' + v.__id;
  }
  hash.n = 0;

  function typeName(v) {
    if (v === null) return 'NoneType';
    if (typeof v === 'boolean') return 'bool';
    if (isInt(v)) return 'int';
    if (typeof v === 'number') return 'float';
    if (typeof v === 'string') return 'str';
    if (Array.isArray(v)) return 'list';
    if (v instanceof Tuple) return 'tuple';
    if (v instanceof Dict) return v.typeName || 'dict';
    if (v instanceof PySet) return 'set';
    if (v instanceof Range) return 'range';
    if (v instanceof Inst) return v.cls.name;
    if (v instanceof Func) return 'function';
    if (v instanceof Class) return 'type';
    if (v instanceof Iter) return v.name;
    if (v instanceof Module) return 'module';
    return 'builtin_function_or_method';
  }

  function floatStr(n) {
    if (Number.isNaN(n)) return 'nan';
    if (!Number.isFinite(n)) return n > 0 ? 'inf' : '-inf';
    if (Object.is(n, -0)) return '-0.0';
    const a = Math.abs(n);
    if (a !== 0 && (a >= 1e16 || a < 1e-4)) return n.toExponential().replace(/e([+-])(\d)$/, 'e$10$2');
    const s = String(n);
    return /[.e]/.test(s) ? s : s + '.0';
  }
  function strRepr(s) {
    const q = s.includes("'") && !s.includes('"') ? '"' : "'";
    return q + s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/\t/g, '\\t').replace(/\r/g, '\\r').replace(q === "'" ? /'/g : /$^/g, "\\'") + q;
  }

  // ── Reading the program ───────────────────────────────────────────────────
  const syntax = (msg, line) => { const e = err('SyntaxError' in EXC ? 'SyntaxError' : 'Exception', msg); e.syntax = true; e.line = line; return e; };
  const KW = new Set('def for if else elif while return import from in not and or is True False None class try except finally raise with as pass break continue lambda yield global nonlocal async await del assert'.split(' '));
  const OPS = ['**=', '//=', '...', '**', '//', '==', '!=', '<=', '>=', '+=', '-=', '*=', '/=', '%=', '->', ':=', '<<', '>>', '+', '-', '*', '/', '%', '<', '>', '=', '(', ')', '[', ']', '{', '}', ',', ':', '.', ';', '@', '&', '|', '^', '~'];

  function tokenize(src) {
    const toks = [], indents = [0]; let i = 0, line = 1, depth = 0, start = true;
    const push = (t, v) => toks.push({ t, v, line });
    src = src.replace(/\r\n?/g, '\n').replace(/\t/g, '    ');
    while (i < src.length) {
      if (start && !depth) {
        let j = i; while (src[j] === ' ') j++;
        if (src[j] === '\n' || src[j] === '#' || j >= src.length) { while (j < src.length && src[j] !== '\n') j++; i = j + 1; line++; continue; }
        const n = j - i;
        if (n > indents[indents.length - 1]) { indents.push(n); push('INDENT'); }
        while (n < indents[indents.length - 1]) { indents.pop(); push('DEDENT'); }
        if (n !== indents[indents.length - 1]) throw syntax('the spaces at the start of this line do not match', line);
        i = j; start = false;
      }
      const c = src[i];
      if (c === '\n') { if (!depth) { push('NL'); start = true; } i++; line++; continue; }
      if (c === ' ') { i++; continue; }
      if (c === '\\' && src[i + 1] === '\n') { i += 2; line++; continue; }
      if (c === '#') { while (i < src.length && src[i] !== '\n') i++; continue; }
      let m = /^([rRbBfFuU]{0,2})("""|'''|"|')/.exec(src.slice(i, i + 5));
      if (m) {
        const pre = m[1].toLowerCase(), q = m[2]; let j = i + m[0].length, raw = '';
        if (pre.includes('b')) throw new Unsupported('bytes');
        for (;;) {
          if (j >= src.length || (q.length === 1 && src[j] === '\n')) throw syntax('this text is missing its closing quote', line);
          if (src.startsWith(q, j)) break;
          if (src[j] === '\\') { raw += src[j] + src[j + 1]; j += 2; continue; }
          raw += src[j++];
        }
        push(pre.includes('f') ? 'FSTR' : 'STR', pre.includes('f') ? raw : pre.includes('r') ? raw : unescape(raw));
        line += (raw.match(/\n/g) || []).length; i = j + q.length; continue;
      }
      m = /^(\d[\d_]*\.?\d*(?:[eE][+-]?\d+)?|\.\d+)/.exec(src.slice(i, i + 60));
      if (m) { const s = m[0].replace(/_/g, ''); push('NUM', /[.eE]/.test(s) ? Number(s) : BigInt(s)); i += m[0].length; continue; }
      m = /^[\p{L}_][\p{L}\p{N}_]*/u.exec(src.slice(i, i + 80));
      if (m) { push(KW.has(m[0]) ? 'KW' : 'NAME', m[0]); i += m[0].length; continue; }
      const op = OPS.find((o) => src.startsWith(o, i));
      if (!op) throw syntax(`I don't understand "${c}" here`, line);
      if ('([{'.includes(op)) depth++; if (')]}'.includes(op)) depth--;
      push('OP', op); i += op.length;
    }
    if (depth > 0) throw syntax('a bracket was opened but never closed', line);
    if (!start) push('NL');
    while (indents.length > 1) { indents.pop(); push('DEDENT'); }
    push('END'); return toks;
  }
  function unescape(s) {
    return s.replace(/\\(\n|x[0-9a-fA-F]{2}|u[0-9a-fA-F]{4}|.)/g, (all, c) => c === '\n' ? '' : ({ n: '\n', t: '\t', r: '\r', '\\': '\\', "'": "'", '"': '"', 0: '\0' })[c] ?? (/^[xu]./.test(c) ? String.fromCharCode(parseInt(c.slice(1), 16)) : all));
  }

  function parse(src) {
    const toks = tokenize(src); let p = 0;
    const peek = () => toks[p], is = (v) => (toks[p].t === 'OP' || toks[p].t === 'KW') && toks[p].v === v;
    const eat = (v) => is(v) && (p++, true);
    const need = (v) => { if (!eat(v)) throw syntax(`expected '${v}'`, peek().line); };
    const name = () => { if (peek().t !== 'NAME') throw syntax('a name is missing here', peek().line); return toks[p++].v; };
    const N = (k, o) => ({ k, line: peek().line, ...o });

    function block() {
      need(':');
      if (peek().t !== 'NL') return simpleLine();
      p++; if (peek().t !== 'INDENT') throw syntax('the next line needs to be indented', peek().line);
      p++; const out = []; while (peek().t !== 'DEDENT') out.push(...statement()); p++; return out;
    }
    function simpleLine() { const out = [simple()]; while (eat(';')) if (peek().t !== 'NL') out.push(simple()); if (peek().t !== 'NL') throw syntax("this line doesn't make sense to Python", peek().line); p++; return out; }
    function statement() {
      const line = peek().line, v = peek().t === 'KW' || peek().t === 'OP' ? peek().v : '';
      const S = (k, o) => [{ k, line, ...o }];
      if (v === 'if') { p++; const tests = [[named(), block()]]; let other = null; while (eat('elif')) tests.push([named(), block()]); if (eat('else')) other = block(); return S('If', { tests, other }); }
      if (v === 'while') { p++; const test = named(), body = block(); return S('While', { test, body, other: eat('else') ? block() : null }); }
      if (v === 'for') { p++; const target = targets(); need('in'); const iter = exprList(), body = block(); return S('For', { target, iter, body, other: eat('else') ? block() : null }); }
      if (v === 'def') { p++; const n = name(); need('('); const params = paramList(')'); need(')'); if (eat('->')) expr(); return S('Def', { name: n, params, body: block() }); }
      if (v === 'class') { p++; const n = name(), bases = []; if (eat('(')) { while (!is(')')) { bases.push(expr()); if (is('=')) throw new Unsupported('class options'); if (!eat(',')) break; } need(')'); } return S('Class', { name: n, bases, body: block() }); }
      if (v === '@') { const decs = []; while (eat('@')) { decs.push(expr()); if (peek().t !== 'NL') throw syntax('unexpected text after @', line); p++; } const [d] = statement(); if (!['Def', 'Class'].includes(d.k)) throw syntax('@ must sit above a def', line); d.decs = decs; return [d]; }
      if (v === 'try') {
        p++; const body = block(), handlers = []; let other = null, fin = null;
        while (eat('except')) { let type = null, as = null; if (!is(':')) { type = expr(); if (eat('as')) as = name(); } handlers.push({ type, as, body: block() }); }
        if (eat('else')) other = block(); if (eat('finally')) fin = block();
        if (!handlers.length && !fin) throw syntax("try needs an 'except'", line);
        return S('Try', { body, handlers, other, fin });
      }
      if (['with', 'async', 'await', 'yield', 'nonlocal'].includes(v)) throw new Unsupported(v);
      if (peek().t === 'INDENT') throw syntax('this line has extra spaces at the start', line);
      return simpleLine();
    }
    function simple() {
      const line = peek().line, S = (k, o) => ({ k, line, ...o });
      if (eat('pass')) return S('Pass'); if (eat('break')) return S('Break'); if (eat('continue')) return S('Continue');
      if (eat('return')) return S('Return', { value: peek().t === 'NL' || is(';') ? null : exprList() });
      if (eat('raise')) { const value = peek().t === 'NL' ? null : expr(); if (eat('from')) expr(); return S('Raise', { value }); }
      if (eat('global')) { const names = [name()]; while (eat(',')) names.push(name()); return S('Global', { names }); }
      if (eat('assert')) { const test = expr(); return S('Assert', { test, msg: eat(',') ? expr() : null }); }
      if (eat('del')) { const t = [expr()]; while (eat(',')) t.push(expr()); return S('Del', { targets: t }); }
      if (eat('import')) { const mods = []; do { let m = name(); while (eat('.')) m += '.' + name(); mods.push([m, eat('as') ? name() : m.split('.')[0]]); } while (eat(',')); return S('Import', { mods }); }
      if (eat('from')) { let m = name(); while (eat('.')) m += '.' + name(); need('import'); if (is('*')) throw new Unsupported('import *'); const par = eat('('), names = []; do { const n = name(); names.push([n, eat('as') ? name() : n]); } while (eat(',')); if (par) need(')'); return S('From', { mod: m, names }); }
      if (is('yield') || is('await') || is('nonlocal')) throw new Unsupported(peek().v);
      const first = exprList();
      if (eat(':')) { expr(); if (!eat('=')) return S('Pass'); return S('Assign', { targets: [first], value: exprList() }); }
      if (is('=')) { const t = [first]; while (eat('=')) t.push(exprList()); const value = t.pop(); t.forEach(checkTarget); return S('Assign', { targets: t, value }); }
      const m = peek().t === 'OP' && /^(\+|-|\*|\/|%|\*\*|\/\/)=$/.exec(peek().v);
      if (m) { p++; checkTarget(first); return S('Aug', { target: first, op: m[1], value: exprList() }); }
      return S('Expr', { value: first });
    }
    function checkTarget(t) { if (['Name', 'Attr', 'Index'].includes(t.k)) return; if (t.k === 'Star') return checkTarget(t.value); if (t.k === 'Tuple' || t.k === 'List') return t.items.forEach(checkTarget); throw syntax("you can't put a value into that. Did you mean == ?", t.line); }
    function targets() { const items = [target()]; let tuple = false; while (eat(',')) { tuple = true; if (is('in')) break; items.push(target()); } return tuple ? N('Tuple', { items }) : items[0]; }
    function target() { if (eat('(')) { const t = targets(); need(')'); return t; } if (eat('*')) return N('Star', { value: postfix() }); return postfix(); }
    function paramList(end) {
      const out = []; let kwOnly = false;
      while (!is(end)) {
        if (eat('**')) out.push({ name: name(), kw: true });
        else if (eat('*')) { if (is(',')) kwOnly = true; else { out.push({ name: name(), rest: true }); kwOnly = true; } }
        else if (eat('/')) { /* positional-only marker */ }
        else { const q = { name: name(), kwOnly }; if (end === ')' && eat(':')) expr(); if (eat('=')) q.def = expr(); out.push(q); }
        if (!eat(',')) break;
      }
      return out;
    }
    function exprList() {
      const one = () => is('*') ? (p++, N('Star', { value: orOp() })) : named();
      const first = one(); if (!is(',')) { if (first.k === 'Star') throw syntax("can't use * here", first.line); return first; }
      const items = [first]; while (eat(',')) { if (peek().t === 'NL' || is('=') || is(')') || is(':') || is(']') || is('}')) break; items.push(one()); }
      return N('Tuple', { items });
    }
    function named() { const e = expr(); if (is(':=')) { p++; if (e.k !== 'Name') throw syntax('bad :=', e.line); return N('Walrus', { name: e.name, value: expr() }); } return e; }
    function expr() {
      if (is('lambda')) { p++; const params = paramList(':'); need(':'); return N('Lambda', { params, body: expr() }); }
      if (is('yield') || is('await')) throw new Unsupported(peek().v);
      const a = orTest(); if (eat('if')) { const test = orTest(); need('else'); return N('IfExp', { test, a, b: expr() }); } return a;
    }
    function orTest() { let a = andTest(); while (eat('or')) a = N('Or', { a, b: andTest() }); return a; }
    function andTest() { let a = notTest(); while (eat('and')) a = N('And', { a, b: notTest() }); return a; }
    function notTest() { return eat('not') ? N('Not', { a: notTest() }) : compare(); }
    function compare() {
      const first = orOp(), rest = [];
      for (;;) {
        let op = null;
        if (peek().t === 'OP' && ['==', '!=', '<', '>', '<=', '>='].includes(peek().v)) op = toks[p++].v;
        else if (eat('in')) op = 'in'; else if (is('not') && toks[p + 1].v === 'in') { p += 2; op = 'not in'; }
        else if (eat('is')) op = eat('not') ? 'is not' : 'is';
        if (!op) break; rest.push([op, orOp()]);
      }
      return rest.length ? N('Compare', { first, rest }) : first;
    }
    const left = (next, ops) => () => { let a = next(); while (peek().t === 'OP' && ops.includes(peek().v)) { const op = toks[p++].v; a = N('Bin', { op, a, b: next() }); } return a; };
    const arith = left(left(unary, ['*', '/', '//', '%']), ['+', '-']);
    const orOp = left(left(left(left(arith, ['<<', '>>']), ['&']), ['^']), ['|']);
    function unary() { if (is('-') || is('+') || is('~')) { const op = toks[p++].v; return N('Unary', { op, a: unary() }); } return power(); }
    function power() { const a = postfix(); return eat('**') ? N('Bin', { op: '**', a, b: unary() }) : a; }
    function postfix() {
      let e = atom();
      for (;;) {
        if (eat('.')) e = N('Attr', { obj: e, name: name() });
        else if (eat('(')) {
          const args = [], kw = [];
          while (!is(')')) {
            if (eat('**')) kw.push([null, expr()]); else if (eat('*')) args.push(N('Star', { value: expr() }));
            else if (peek().t === 'NAME' && toks[p + 1].t === 'OP' && toks[p + 1].v === '=') { const n = name(); p++; kw.push([n, expr()]); }
            else { const a = named(); args.push(is('for') ? comp('Gen', a) : a); }
            if (!eat(',')) break;
          }
          need(')'); e = N('Call', { fn: e, args, kw });
        } else if (eat('[')) {
          const part = () => is(':') || is(']') ? null : expr();
          let i; const a = is(':') ? null : exprList();
          if (eat(':')) { const b = part(), s = eat(':') ? part() : null; i = N('Slice', { a, b, s }); } else i = a;
          need(']'); e = N('Index', { obj: e, i });
        } else return e;
      }
    }
    function comp(k, item, val) {
      const gens = [];
      while (eat('for')) { const target = targets(); need('in'); const iter = orTest(), ifs = []; while (eat('if')) ifs.push(orTest()); gens.push({ target, iter, ifs }); }
      return N(k, { item, val, gens });
    }
    function atom() {
      const t = peek();
      if (t.t === 'NUM') { p++; return N('Const', { v: t.v }); }
      if (t.t === 'STR' || t.t === 'FSTR') { const parts = []; while (peek().t === 'STR' || peek().t === 'FSTR') { const x = toks[p++]; parts.push(...(x.t === 'STR' ? [x.v] : fstring(x.v, x.line))); } return parts.every((x) => typeof x === 'string') ? N('Const', { v: parts.join('') }) : N('FStr', { parts }); }
      if (t.t === 'NAME') { p++; return { k: 'Name', name: t.v, line: t.line }; }
      if (eat('True')) return N('Const', { v: true }); if (eat('False')) return N('Const', { v: false }); if (eat('None')) return N('Const', { v: null });
      if (eat('...')) return N('Const', { v: null });
      if (eat('(')) { if (eat(')')) return N('Tuple', { items: [] }); if (is('yield')) throw new Unsupported('yield'); let e = exprList(); if (is('for')) e = comp('Gen', e); need(')'); return e; }
      if (eat('[')) {
        const items = []; while (!is(']')) { const e = eat('*') ? N('Star', { value: orOp() }) : named(); if (!items.length && is('for')) { const c = comp('ListComp', e); need(']'); return c; } items.push(e); if (!eat(',')) break; }
        need(']'); return N('List', { items });
      }
      if (eat('{')) {
        if (eat('}')) return N('Dict', { items: [] });
        const items = []; let isDict = null;
        while (!is('}')) {
          if (eat('**')) { isDict = true; items.push([null, orOp()]); }
          else { const a = eat('*') ? N('Star', { value: orOp() }) : expr(); if (isDict === null) isDict = is(':'); if (isDict) { need(':'); const b = expr(); if (!items.length && is('for')) { const c = comp('DictComp', a, b); need('}'); return c; } items.push([a, b]); } else { if (!items.length && is('for')) { const c = comp('SetComp', a); need('}'); return c; } items.push(a); } }
          if (!eat(',')) break;
        }
        need('}'); return isDict ? N('Dict', { items }) : N('Set', { items });
      }
      throw syntax(t.t === 'NL' || t.t === 'END' ? 'this line is not finished' : t.t === 'INDENT' ? 'this line has extra spaces at the start' : `I don't understand '${t.v ?? ''}' here`, t.line);
    }
    function fstring(raw, line) {
      const parts = []; let lit = '', i = 0;
      while (i < raw.length) {
        if (raw.startsWith('{{', i)) { lit += '{'; i += 2; } else if (raw.startsWith('}}', i)) { lit += '}'; i += 2; }
        else if (raw[i] === '\\') { lit += raw.slice(i, i + 2); i += 2; }
        else if (raw[i] === '{') {
          let d = 0, q = '', j = i + 1, colon = -1, bang = -1;
          for (; j < raw.length; j++) { const c = raw[j]; if (q) { if (c === q) q = ''; continue; } if (c === '"' || c === "'") q = c; else if ('([{'.includes(c)) d++; else if (c === '}' && !d) break; else if (')]}'.includes(c)) d--; else if (c === ':' && !d && colon < 0) { colon = j; } else if (c === '!' && raw[j + 1] !== '=' && !d && colon < 0) bang = j; }
          if (j >= raw.length) throw syntax('a { in this text is never closed', line);
          const end = bang > 0 ? bang : colon > 0 ? colon : j; let code = raw.slice(i + 1, end), show = '';
          if (/[^=!<>]=\s*$/.test(code)) { show = code; code = code.replace(/=\s*$/, ''); }
          if (lit) { parts.push(unescape(lit)); lit = ''; } if (show) parts.push(show);
          const spec = colon > 0 ? fstring(raw.slice(colon + 1, j), line) : [];
          const sub = parse(code.trim() + '\n'); if (sub.length !== 1 || sub[0].k !== 'Expr') throw syntax('bad code inside { }', line);
          parts.push({ e: sub[0].value, spec, conv: bang > 0 ? raw[bang + 1] : show && colon < 0 ? 'r' : '' }); i = j + 1;
        } else lit += raw[i++];
      }
      if (lit) parts.push(unescape(lit)); return parts;
    }
    const out = []; while (peek().t !== 'END') { if (peek().t === 'NL') { p++; continue; } out.push(...statement()); } return out;
  }

  // ── Running the program ───────────────────────────────────────────────────
  // opts.input(prompt) returns the typed text, or null to stop. opts.vars are starting values.
  // Returns { out, error, line, missing, unsupported, stopped }.
  function runPython(code, opts = {}) {
    let out = '', steps = 0, depth = 0, line = 0; const maxSteps = opts.maxSteps || 300000;
    const write = (s) => { out += s; if (out.length > 20000) throw new Stop('That printed a lot, so I stopped it.'); };
    const tick = () => { if (++steps > maxSteps) throw new Stop('This code never stops by itself, so I stopped it.'); };

    // names assigned anywhere in a function are local to it, as in Python
    const localsOf = (body) => { const L = new Set(), G = new Set();
      const tgt = (t) => { if (t.k === 'Name') L.add(t.name); else if (t.k === 'Star') tgt(t.value); else if (t.items && t.k !== 'Dict') t.items.forEach(tgt); };
      const walk = (ss) => ss.forEach((s) => { if (s.k === 'Assign') s.targets.forEach(tgt); if (s.k === 'Aug' || s.k === 'For') tgt(s.target); if (s.k === 'Def' || s.k === 'Class') { L.add(s.name); return; } if (s.k === 'Import') s.mods.forEach((m) => L.add(m[1])); if (s.k === 'From') s.names.forEach((m) => L.add(m[1])); if (s.k === 'Global') s.names.forEach((n) => G.add(n)); if (s.tests) s.tests.forEach((t) => walk(t[1])); if (s.handlers) s.handlers.forEach((h) => { if (h.as) L.add(h.as); walk(h.body); }); ['body', 'other', 'fin'].forEach((k) => s[k] && walk(s[k])); });
      walk(body); G.forEach((n) => L.delete(n)); return { L, G }; };

    const globals = { vars: new Map(), parent: null };
    const lookup = (env, n) => { for (let e = env; e; e = e.parent) { if (e.vars.has(n)) return e.vars.get(n); if (e.locals && e.locals.has(n)) throw err('UnboundLocalError', `cannot access local variable '${n}' where it is not associated with a value`); }
      if (n in BUILTINS) return BUILTINS[n]; const x = err('NameError', `name '${n}' is not defined`); x.missing = n; throw x; };
    const store = (env, n, v) => { let e = env; if (e.globals && e.globals.has(n)) e = globals; e.vars.set(n, v); };

    const truthy = (v) => { if (v === null || v === false) return false; if (v === true) return true; if (isInt(v)) return v !== 0n; if (typeof v === 'number') return v !== 0; if (typeof v === 'string' || Array.isArray(v)) return v.length > 0; if (v instanceof Tuple) return v.items.length > 0; if (v instanceof Dict) return v.map.size > 0; if (v instanceof PySet) return v.d.map.size > 0; if (v instanceof Range) return v.list().length > 0; if (v instanceof Inst) { if (v.cls.find('__bool__')) return truthy(method(v, '__bool__', [])); if (v.cls.find('__len__')) return truthy(method(v, '__len__', [])); } return true; };
    const method = (o, n, args) => call(new Bound(o, o.cls.find(n)), args);

    function str(v) {
      if (typeof v === 'string') return v;
      if (v instanceof Inst) { if (v.cls.find('__str__')) return method(v, '__str__', []); if (v.args && !v.cls.find('__repr__')) return v.args.length === 0 ? '' : v.args.length === 1 ? (v.cls.mro().includes(EXC.KeyError) ? repr(v.args[0]) : str(v.args[0])) : repr(new Tuple(v.args)); }
      return repr(v);
    }
    function repr(v) {
      tick();
      if (v === null) return 'None'; if (v === true) return 'True'; if (v === false) return 'False';
      if (isInt(v)) return String(v); if (typeof v === 'number') return floatStr(v); if (typeof v === 'string') return strRepr(v);
      if (Array.isArray(v)) return '[' + v.map((x) => x === v ? '[...]' : repr(x)).join(', ') + ']';
      if (v instanceof Tuple) return '(' + v.items.map(repr).join(', ') + (v.items.length === 1 ? ',' : '') + ')';
      if (v instanceof Dict) { const s = '{' + v.entries().map(([k, x]) => repr(k) + ': ' + repr(x)).join(', ') + '}'; if (v.typeName === 'Counter') return v.map.size ? 'Counter({' + mostCommon(v).map((t) => repr(t.items[0]) + ': ' + repr(t.items[1])).join(', ') + '})' : 'Counter()'; if (v.typeName) throw new Unsupported('showing a ' + v.typeName); return s; }
      if (v instanceof PySet) { const it = v.items(); if (!it.length) return 'set()'; if (it.every((x) => isInt(x) && x >= 0n && x < 8n)) return '{' + it.slice().sort((a, b) => a < b ? -1 : 1).map(repr).join(', ') + '}'; if (it.length > 1) throw new Unsupported('set order'); return '{' + it.map(repr).join(', ') + '}'; }
      if (v instanceof Range) return `range(${v.a}, ${v.b}${v.s === 1n ? '' : ', ' + v.s})`;
      if (v instanceof Inst) { if (v.cls.find('__repr__')) return method(v, '__repr__', []); if (v.args) return v.cls.name + '(' + v.args.map(repr).join(', ') + ')'; return `<${v.cls.userDefined ? '__main__.' : ''}${v.cls.name} object at 0x10a2b3c4d>`; }
      if (v instanceof Class) return `<class '${v.userDefined ? '__main__.' : ''}${v.name}'>`;
      if (v instanceof Builtin && v.type) return `<class '${v.name}'>`;
      if (v instanceof Func) return `<function ${v.name} at 0x10a2b3c4d>`;
      return `<${typeName(v)} object at 0x10a2b3c4d>`;
    }

    function iterate(v) {
      if (Array.isArray(v)) return v; if (typeof v === 'string') return chars(v); if (v instanceof Tuple) return v.items; if (v instanceof Range) return v.list();
      if (v instanceof Dict) return v.keys(); if (v instanceof PySet) { const it = v.items(); if (it.length > 1 && !it.every((x) => isInt(x) && x >= 0n && x < 8n)) throw new Unsupported('set order'); return it.every(isInt) ? it.sort((a, b) => a < b ? -1 : 1) : it; }
      if (v instanceof Iter) { const r = v.items.slice(v.at); v.at = v.items.length; return r; }
      if (v instanceof Inst && (v.cls.find('__iter__') || v.cls.find('__getitem__'))) throw new Unsupported('custom iterators');
      throw err('TypeError', `'${typeName(v)}' object is not iterable`);
    }

    function eq(a, b) {
      if (isNum(a) && isNum(b)) { a = toInt(a); b = toInt(b); return a == b; } // eslint-disable-line eqeqeq
      if (a === b) return true; if (a === null || b === null) return false;
      if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => eq(x, b[i]));
      if (a instanceof Tuple && b instanceof Tuple) return eq(a.items, b.items);
      if (a instanceof Dict && b instanceof Dict) return a.map.size === b.map.size && a.entries().every(([k, v]) => b.has(k) && eq(v, b.get(k)));
      if (a instanceof PySet && b instanceof PySet) return a.d.map.size === b.d.map.size && a.items().every((x) => b.d.has(x));
      if (a instanceof Range && b instanceof Range) return eq(a.list(), b.list());
      if (a instanceof Inst && a.cls.find('__eq__')) return truthy(method(a, '__eq__', [b]));
      return false;
    }
    function less(a, b, op) {
      if (isNum(a) && isNum(b)) return toInt(a) < toInt(b);
      if (typeof a === 'string' && typeof b === 'string') { const x = chars(a), y = chars(b); for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) return x[i].codePointAt(0) < y[i].codePointAt(0); return x.length < y.length; }
      const x = a instanceof Tuple && b instanceof Tuple ? [a.items, b.items] : Array.isArray(a) && Array.isArray(b) ? [a, b] : null;
      if (x) { for (let i = 0; i < Math.min(x[0].length, x[1].length); i++) if (!eq(x[0][i], x[1][i])) return less(x[0][i], x[1][i], op); return x[0].length < x[1].length; }
      if (a instanceof Inst && a.cls.find('__lt__')) return truthy(method(a, '__lt__', [b]));
      if (a instanceof PySet || a instanceof Inst || b instanceof Inst) throw new Unsupported('comparing these');
      throw err('TypeError', `'${op || '<'}' not supported between instances of '${typeName(a)}' and '${typeName(b)}'`);
    }
    function cmp(op, a, b) {
      const dunder = { '<': '__lt__', '>': '__gt__', '<=': '__le__', '>=': '__ge__' }[op];
      if (dunder && a instanceof Inst && a.cls.find(dunder)) return method(a, dunder, [b]);
      switch (op) {
        case '==': return eq(a, b); case '!=': return !eq(a, b);
        case '<': return less(a, b, '<'); case '>': return isNum(a) && isNum(b) ? toInt(a) > toInt(b) : less(b, a, '>') ;
        case '<=': return isNum(a) && isNum(b) ? toInt(a) <= toInt(b) : less(a, b, '<=') || eq(a, b); case '>=': return isNum(a) && isNum(b) ? toInt(a) >= toInt(b) : less(b, a, '>=') || eq(a, b);
        case 'in': return contains(b, a); case 'not in': return !contains(b, a);
        case 'is': return a === b; default: return a !== b;
      }
    }
    function contains(c, x) {
      if (typeof c === 'string') { if (typeof x !== 'string') throw err('TypeError', `'in <string>' requires string as left operand, not ${typeName(x)}`); return c.includes(x); }
      if (c instanceof Dict) return c.has(x); if (c instanceof PySet) return c.d.has(x);
      if (c instanceof Inst && c.cls.find('__contains__')) return truthy(method(c, '__contains__', [x]));
      if (c === null || isNum(c)) throw err('TypeError', `argument of type '${typeName(c)}' is not iterable`);
      return iterate(c).some((y) => eq(x, y));
    }

    const DUNDER = { '+': 'add', '-': 'sub', '*': 'mul', '/': 'truediv', '//': 'floordiv', '%': 'mod', '**': 'pow' };
    function bin(op, a, b) {
      tick();
      if (a instanceof Inst && DUNDER[op] && a.cls.find(`__${DUNDER[op]}__`)) return method(a, `__${DUNDER[op]}__`, [b]);
      if (b instanceof Inst && DUNDER[op] && b.cls.find(`__r${DUNDER[op]}__`)) return method(b, `__r${DUNDER[op]}__`, [a]);
      if (isNum(a) && isNum(b)) {
        a = toInt(a); b = toInt(b); const ints = isInt(a) && isInt(b), x = Number(a), y = Number(b);
        switch (op) {
          case '+': return ints ? a + b : x + y; case '-': return ints ? a - b : x - y; case '*': return ints ? big(a * b) : x * y;
          case '/': if (y === 0) throw err('ZeroDivisionError', ints ? 'division by zero' : 'float division by zero'); return x / y;
          case '//': if (y === 0) throw err('ZeroDivisionError', ints ? 'integer division or modulo by zero' : 'float floor division by zero'); if (ints) { const q = a / b; return a % b !== 0n && (a < 0n) !== (b < 0n) ? q - 1n : q; } return Math.floor(x / y);
          case '%': if (y === 0) throw err('ZeroDivisionError', ints ? 'integer modulo by zero' : 'float modulo'); if (ints) { const r = a % b; return r !== 0n && (r < 0n) !== (b < 0n) ? r + b : r; } { const r = x % y; return r !== 0 && (r < 0) !== (y < 0) ? r + y : r; }
          case '**': if (ints && b >= 0n) { if (b > 5000n) throw new Stop('That number is too big to work out here.'); return big(a ** b); } if (x === 0 && y < 0) throw err('ZeroDivisionError', '0.0 cannot be raised to a negative power'); if (x < 0 && !Number.isInteger(y)) throw new Unsupported('complex numbers'); return x ** y;
          case '&': case '|': case '^': case '<<': case '>>': if (ints) return op === '&' ? a & b : op === '|' ? a | b : op === '^' ? a ^ b : b > 5000n ? (() => { throw new Stop('That number is too big to work out here.'); })() : op === '<<' ? a << b : a >> b;
        }
      }
      if (op === '+') {
        if (typeof a === 'string' && typeof b === 'string') return a + b;
        if (Array.isArray(a) && Array.isArray(b)) return a.concat(b); if (a instanceof Tuple && b instanceof Tuple) return new Tuple(a.items.concat(b.items));
        if (typeof a === 'string') throw err('TypeError', `can only concatenate str (not "${typeName(b)}") to str`);
        if (Array.isArray(a)) throw err('TypeError', `can only concatenate list (not "${typeName(b)}") to list`);
      }
      if (op === '*') { const [s, n] = isNum(b) ? [a, b] : [b, a]; const k = toInt(n); if (isInt(k) && (typeof s === 'string' || Array.isArray(s) || s instanceof Tuple)) { const m = k < 0n ? 0 : Number(k), len = s.items ? s.items.length : s.length; if (len * m > 100000) throw new Stop('That makes something too big to show here.'); if (typeof s === 'string') return s.repeat(m); const o = []; for (let i = 0; i < m; i++) o.push(...(s.items || s)); return s.items ? new Tuple(o) : o; } }
      if (op === '%' && typeof a === 'string') return percent(a, b);
      if (a instanceof PySet && b instanceof PySet) { if (op === '&') return new PySet(a.items().filter((x) => b.d.has(x))); if (op === '|') return new PySet([...a.items(), ...b.items()]); if (op === '-') return new PySet(a.items().filter((x) => !b.d.has(x))); if (op === '^') return new PySet([...a.items().filter((x) => !b.d.has(x)), ...b.items().filter((x) => !a.d.has(x))]); }
      if (a instanceof Dict || b instanceof Dict) if (op === '|' || a.typeName) throw new Unsupported('joining dictionaries');
      throw err('TypeError', `unsupported operand type(s) for ${op === '**' ? '** or pow()' : op}: '${typeName(a)}' and '${typeName(b)}'`);
    }
    const big = (n) => { if ((n < 0n ? -n : n) > 10n ** 2000n) throw new Stop('That number is too big to work out here.'); return n; };
    function percent(f, v) { const a = v instanceof Tuple ? v.items.slice() : [v]; const r = f.replace(/%(?:%|(-?\d*)(?:\.(\d+))?([sdfr]))/g, (m, w, pr, t) => { if (m === '%%') return '%'; if (!a.length) throw err('TypeError', 'not enough arguments for format string'); const x = a.shift(); if (t !== 's' && t !== 'r' && !isNum(x)) throw err('TypeError', `%${t} format: a real number is required, not ${typeName(x)}`); const s = t === 'd' ? String(isInt(toInt(x)) ? toInt(x) : BigInt(Math.trunc(x))) : t === 'f' ? fixed(Number(x), pr === undefined ? 6 : +pr) : t === 'r' ? repr(x) : str(x); return w ? w[0] === '-' ? s.padEnd(+w.slice(1)) : s.padStart(+w) : s; }); if (/%/.test(f.replace(/%(?:%|-?\d*(?:\.\d+)?[sdfr])/g, ''))) throw new Unsupported('this % format'); return r; }

    // Rounds the exact stored value half-to-even, as Python does (toFixed rounds halves up).
    function fixed(x, d) {
      if (!Number.isFinite(x)) return floatStr(x); if (d > 60) throw new Unsupported('that many decimals');
      const neg = x < 0 || Object.is(x, -0); let v = Math.abs(x), e = 0; while (!Number.isInteger(v)) { v *= 2; e++; }
      const num = BigInt(v) * 10n ** BigInt(d), den = 1n << BigInt(e); let q = num / den; const r = (num % den) * 2n; if (r > den || (r === den && q % 2n)) q++;
      const s = String(q).padStart(d + 1, '0'); return (neg ? '-' : '') + (d ? s.slice(0, -d) + '.' + s.slice(-d) : s);
    }
    function format(v, spec) {
      if (!spec) return str(v); if (v instanceof Inst) throw new Unsupported('custom formats');
      const m = /^(?:(.)?([<>^=]))?([+ -])?(#)?(0)?(\d+)?([,_])?(?:\.(\d+))?([a-zA-Z%])?$/su.exec(spec); if (!m || m[4]) throw new Unsupported('this format');
      let [, fill, al, sign, , zero, w, comma, pr, t] = m, s; const num = isNum(v) && !(typeof v === 'boolean' && !t);
      if (num) {
        v = toInt(v); const neg = Number(v) < 0 || Object.is(v, -0);
        if ('bxXo'.includes(t || '-')) { if (!isInt(v)) throw err('ValueError', `Unknown format code '${t}' for object of type 'float'`); s = (neg ? -v : v).toString({ b: 2, x: 16, X: 16, o: 8 }[t]); if (t === 'X') s = s.toUpperCase(); }
        else if (t === 'd' || (isInt(v) && !t)) { if (!isInt(v)) throw err('ValueError', "Unknown format code 'd' for object of type 'float'"); s = String(neg ? -v : v); }
        else if (t === 'f' || t === 'F') s = fixed(Math.abs(Number(v)), pr === undefined ? 6 : +pr); else if (t === '%') s = fixed(Math.abs(Number(v)) * 100, pr === undefined ? 6 : +pr) + '%';
        else if (!t && pr === undefined) s = floatStr(Math.abs(v)); else throw new Unsupported('this number format');
        if (comma) s = s.replace(/^\d+/, (d) => d.replace(/\B(?=(\d{3})+$)/g, comma));
        const sg = neg ? '-' : sign === '+' ? '+' : sign === ' ' ? ' ' : ''; const width = +(w || 0);
        if (zero && !al) return sg + s.padStart(width - sg.length, '0'); if (al === '=') throw new Unsupported('this format');
        s = sg + s; al = al || '>';
      } else { if (t && t !== 's') throw err('ValueError', `Unknown format code '${t}' for object of type '${typeName(v)}'`); if (typeof v !== 'string' && typeof v !== 'boolean') throw err('TypeError', `unsupported format string passed to ${typeName(v)}.__format__`); s = str(v); if (pr !== undefined) s = chars(s).slice(0, +pr).join(''); al = al || '<'; }
      const gap = +(w || 0) - chars(s).length; if (gap <= 0) return s; fill = fill || ' ';
      return al === '<' ? s + fill.repeat(gap) : al === '>' ? fill.repeat(gap) + s : fill.repeat(Math.floor(gap / 2)) + s + fill.repeat(Math.ceil(gap / 2));
    }

    function call(fn, args = [], kw = {}) {
      tick(); if (depth > 180) throw err('RecursionError', 'maximum recursion depth exceeded');
      if (fn instanceof Bound) return call(fn.fn, [fn.self, ...args], kw);
      if (fn instanceof Wrapped) return call(fn.fn, args, kw);
      if (fn instanceof Builtin) return fn.fn(args, kw);
      if (fn instanceof Class) {
        if (fn === BUILTINS.object) return new Inst(fn); if (fn.find('__new__')) throw new Unsupported('__new__');
        const abs = fn.mro().flatMap((c) => c.isABC ? [...fn.mro().flatMap((k) => [...k.attrs.keys()])] : []).filter((k) => fn.find(k) && fn.find(k).isAbstract); if (abs.length) throw err('TypeError', `Can't instantiate abstract class ${fn.name} without an implementation for abstract method${new Set(abs).size > 1 ? 's' : ''} ${[...new Set(abs)].sort().map((x) => `'${x}'`).join(', ')}`);
        const o = new Inst(fn), isExc = fn.mro().includes(EXC.BaseException); if (isExc) o.args = args;
        if (fn.find('__init__')) { if (call(new Bound(o, fn.find('__init__')), args, kw) !== null) throw err('TypeError', '__init__() should return None'); } else if ((args.length || Object.keys(kw).length) && !isExc) throw err('TypeError', `${fn.name}() takes no arguments`);
        return o;
      }
      if (fn instanceof Inst && fn.cls.find('__call__')) return call(new Bound(fn, fn.cls.find('__call__')), args, kw);
      if (!(fn instanceof Func)) throw err('TypeError', `'${typeName(fn)}' object is not callable`);
      const env = { vars: new Map(), parent: fn.env, cls: fn.cls }, P = fn.params, pos = P.filter((q) => !q.rest && !q.kw && !q.kwOnly), rest = P.find((q) => q.rest), kws = P.find((q) => q.kw);
      if (!fn.isExpr) { if (!fn.scan) fn.scan = localsOf(fn.body); env.locals = fn.scan.L; env.globals = fn.scan.G; }
      args.slice(0, pos.length).forEach((a, i) => env.vars.set(pos[i].name, a));
      if (args.length > pos.length) { if (!rest) throw err('TypeError', `${fn.qual || fn.name}() takes ${pos.some((q) => q.def) ? `from ${pos.filter((q) => !q.def).length} to ${pos.length}` : pos.length} positional argument${pos.length === 1 && !pos[0].def ? '' : 's'} but ${args.length} ${args.length === 1 ? 'was' : 'were'} given`); }
      if (rest) env.vars.set(rest.name, new Tuple(args.slice(pos.length)));
      const extra = new Dict();
      for (const k in kw) { const q = P.find((x) => x.name === k && !x.rest && !x.kw); if (q) { if (env.vars.has(k)) throw err('TypeError', `${fn.qual || fn.name}() got multiple values for argument '${k}'`); env.vars.set(k, kw[k]); } else if (kws) extra.set(k, kw[k]); else throw err('TypeError', `${fn.qual || fn.name}() got an unexpected keyword argument '${k}'`); }
      if (kws) env.vars.set(kws.name, extra);
      const miss = []; for (const q of P) if (!q.rest && !q.kw && !env.vars.has(q.name)) { if (q.def) env.vars.set(q.name, q.defv); else miss.push(q.name); }
      if (miss.length) throw err('TypeError', `${fn.qual || fn.name}() missing ${miss.length} required positional argument${miss.length > 1 ? 's' : ''}: ${miss.map((x) => `'${x}'`).join(miss.length > 2 ? ', ' : ' and ')}`);
      depth++; try { if (fn.isExpr) return ev(fn.body, env); const r = exec(fn.body, env); return r && r.t === 'return' ? r.v : null; } finally { depth--; }
    }

    const idx = (i, len, what) => { i = toInt(i); if (!isInt(i)) throw err('TypeError', `${what} indices must be integers or slices, not ${typeName(i)}`); let n = Number(i); if (n < 0) n += len; if (n < 0 || n >= len) throw err('IndexError', `${what === 'string' ? 'string' : what} index out of range`); return n; };
    function sliceIdx(s, len, env) { const g = (e) => e ? ev(e, env) : null; let a = g(s.a), b = g(s.b), st = g(s.s); st = st === null ? 1 : Number(st); if (!st) throw err('ValueError', 'slice step cannot be zero'); const fix = (v, d) => { if (v === null) return d; v = Number(toInt(v)); if (v < 0) v += len; return st > 0 ? Math.min(Math.max(v, 0), len) : Math.min(Math.max(v, -1), len - 1); }; a = fix(a, st > 0 ? 0 : len - 1); b = fix(b, st > 0 ? len : -1); const o = []; for (let i = a; st > 0 ? i < b : i > b; i += st) o.push(i); return o; }
    function index(o, i, env) {
      if (i.k === 'Slice') { const a = typeof o === 'string' ? chars(o) : o instanceof Tuple ? o.items : o instanceof Range ? o.list() : o; if (!Array.isArray(a)) throw err('TypeError', `'${typeName(o)}' object is not subscriptable`); const r = sliceIdx(i, a.length, env).map((n) => a[n]); return typeof o === 'string' ? r.join('') : o instanceof Tuple ? new Tuple(r) : r; }
      const k = ev(i, env);
      if (Array.isArray(o)) return o[idx(k, o.length, 'list')]; if (typeof o === 'string') { const c = chars(o); return c[idx(k, c.length, 'string')]; } if (o instanceof Tuple) return o.items[idx(k, o.items.length, 'tuple')]; if (o instanceof Range) { const l = o.list(); return l[idx(k, l.length, 'range')]; }
      if (o instanceof Dict) { if (o.has(k)) return o.get(k); if (o.typeName === 'Counter') return 0n; if (o.factory) { const v = call(o.factory); o.set(k, v); return v; } throw err('KeyError', k); }
      if (o instanceof Inst && o.cls.find('__getitem__')) return method(o, '__getitem__', [k]);
      throw err('TypeError', `'${typeName(o)}' object is not subscriptable`);
    }

    function assign(t, v, env) {
      if (t.k === 'Name') return store(env, t.name, v);
      if (t.k === 'Attr') { const o = ev(t.obj, env); if (o instanceof Inst || o instanceof Class) { const f = o instanceof Inst && o.cls.find(t.name); if (f instanceof Wrapped && f.kind === 'property') { if (!f.set) throw err('AttributeError', `property '${t.name}' of '${o.cls.name}' object has no setter`); return call(f.set, [o, v]); } o.attrs.set(t.name, v); return; } throw err('AttributeError', `'${typeName(o)}' object has no attribute '${t.name}'`); }
      if (t.k === 'Index') { const o = ev(t.obj, env); if (t.i.k === 'Slice') { if (!Array.isArray(o) || t.i.s) throw new Unsupported('this slice'); const at = sliceIdx({ a: t.i.a, b: null }, o.length, env), end = sliceIdx({ a: t.i.b, b: null }, o.length, env), a = o.length - at.length, b = t.i.b ? o.length - end.length : o.length; o.splice(a, Math.max(0, b - a), ...iterate(v)); return; } const k = ev(t.i, env); if (Array.isArray(o)) { let n; try { n = idx(k, o.length, 'list'); } catch (e) { if (e instanceof PyErr && e.inst.cls === EXC.IndexError) throw err('IndexError', 'list assignment index out of range'); throw e; } o[n] = v; return; } if (o instanceof Dict) return void o.set(k, v); if (o instanceof Inst && o.cls.find('__setitem__')) return void method(o, '__setitem__', [k, v]); throw err('TypeError', `'${typeName(o)}' object does not support item assignment`); }
      if (t.k === 'Tuple' || t.k === 'List') {
        if (v === null || isNum(v)) throw err('TypeError', `cannot unpack non-iterable ${typeName(v)} object`); const a = iterate(v), st = t.items.findIndex((x) => x.k === 'Star'), n = t.items.length;
        if (st < 0) { if (a.length > n) throw err('ValueError', `too many values to unpack (expected ${n})`); if (a.length < n) throw err('ValueError', `not enough values to unpack (expected ${n}, got ${a.length})`); t.items.forEach((x, i) => assign(x, a[i], env)); return; }
        if (a.length < n - 1) throw err('ValueError', `not enough values to unpack (expected at least ${n - 1}, got ${a.length})`); const tail = n - st - 1; t.items.forEach((x, i) => assign(i === st ? x.value : x, i < st ? a[i] : i === st ? a.slice(st, a.length - tail) : a[a.length - (n - i)], env)); return;
      }
      throw new Unsupported('this kind of assignment');
    }

    function comp(e, env, add) { const inner = { vars: new Map(), parent: env }; const go = (i) => { if (i === e.gens.length) { tick(); add(inner); return; } const g = e.gens[i]; for (const x of iterate(ev(g.iter, i ? inner : env)).slice()) { tick(); assign(g.target, x, inner); if (g.ifs.every((c) => truthy(ev(c, inner)))) go(i + 1); } }; go(0); }
    const spread = (items, env) => { const o = []; for (const x of items) if (x.k === 'Star') o.push(...iterate(ev(x.value, env))); else o.push(ev(x, env)); return o; };

    function ev(e, env) {
      tick();
      switch (e.k) {
        case 'Const': return e.v; case 'Name': return lookup(env, e.name);
        case 'FStr': return e.parts.map((q) => { if (typeof q === 'string') return q; let v = ev(q.e, env); if (q.conv === 'r') v = repr(v); else if (q.conv === 's') v = str(v); return format(v, q.spec.length ? ev({ k: 'FStr', parts: q.spec }, env) : ''); }).join('');
        case 'List': return spread(e.items, env); case 'Tuple': return new Tuple(spread(e.items, env)); case 'Set': return new PySet(spread(e.items, env));
        case 'Dict': { const d = new Dict(); for (const [k, v] of e.items) if (k === null) ev(v, env).entries().forEach(([a, b]) => d.set(a, b)); else { const kk = ev(k, env); d.set(kk, ev(v, env)); } return d; }
        case 'ListComp': case 'Gen': { const o = [], was = out; comp(e, env, (n) => o.push(ev(e.item, n))); if (e.k === 'Gen' && out !== was) throw new Unsupported('lazy printing'); return e.k === 'Gen' ? new Iter(o, 'generator') : o; }
        case 'SetComp': { const o = []; comp(e, env, (n) => o.push(ev(e.item, n))); return new PySet(o); }
        case 'DictComp': { const d = new Dict(); comp(e, env, (n) => { const k = ev(e.item, n); d.set(k, ev(e.val, n)); }); return d; }
        case 'And': { const a = ev(e.a, env); return truthy(a) ? ev(e.b, env) : a; } case 'Or': { const a = ev(e.a, env); return truthy(a) ? a : ev(e.b, env); } case 'Not': return !truthy(ev(e.a, env));
        case 'IfExp': return truthy(ev(e.test, env)) ? ev(e.a, env) : ev(e.b, env);
        case 'Walrus': { const v = ev(e.value, env); store(env, e.name, v); return v; }
        case 'Compare': { let a = ev(e.first, env), r = true; for (const [op, be] of e.rest) { const b = ev(be, env); r = cmp(op, a, b); if (!truthy(r)) return r; a = b; } return r; }
        case 'Bin': { const a = ev(e.a, env); return bin(e.op, a, ev(e.b, env)); }
        case 'Unary': { const v = toInt(ev(e.a, env)); if (v instanceof Inst) throw new Unsupported('this operator'); if (!isNum(v) || (e.op === '~' && !isInt(v))) throw err('TypeError', `bad operand type for unary ${e.op}: '${typeName(v)}'`); return e.op === '-' ? -v : e.op === '~' ? ~v : v; }
        case 'Lambda': return makeFunc('<lambda>', e.params, e.body, env, true);
        case 'Attr': return attr(ev(e.obj, env), e.name);
        case 'Index': return index(ev(e.obj, env), e.i, env);
        case 'Call': {
          if (e.fn.k === 'Name' && e.fn.name === 'super' && !e.args.length) { let en = env; while (en && !en.cls) en = en.parent; if (!en) throw err('RuntimeError', 'super(): no arguments'); return new Super(en.vars.values().next().value, en.cls); }
          const fn = ev(e.fn, env), args = spread(e.args, env), kw = {}; for (const [k, v] of e.kw) if (k === null) ev(v, env).entries().forEach(([a, b]) => { kw[a] = b; }); else kw[k] = ev(v, env);
          line = e.line; return call(fn, args, kw);
        }
      }
      throw new Unsupported(e.k);
    }
    function makeFunc(name, params, body, env, isExpr) { let en = env; while (en && en.isClass) en = en.parent; const f = new Func(name, params.map((q) => q.def ? { ...q, defv: ev(q.def, env) } : q), body, en, isExpr); f.attrs = new Map(); return f; }

    // Runs statements. Returns a Ctl for break, continue or return, otherwise undefined.
    function exec(body, env) {
      for (const s of body) {
        tick(); line = s.line; let r;
        switch (s.k) {
          case 'Pass': break; case 'Break': return new Ctl('break'); case 'Continue': return new Ctl('continue'); case 'Return': return new Ctl('return', s.value ? ev(s.value, env) : null);
          case 'Expr': ev(s.value, env); break;
          case 'Assign': { const v = ev(s.value, env); s.targets.forEach((t) => assign(t, v, env)); break; }
          case 'Aug': { let t = s.target; if (t.k !== 'Name') { const o = ev(t.obj, env); t = { ...t, obj: { k: 'Const', v: o } }; if (t.k === 'Index') { if (t.i.k === 'Slice') throw new Unsupported('this slice'); t.i = { k: 'Const', v: ev(t.i, env) }; } } const a = ev(t, env), b = ev(s.value, env); if (a instanceof Inst && DUNDER[s.op] && a.cls.find(`__i${DUNDER[s.op]}__`)) throw new Unsupported('this operator'); if (Array.isArray(a) && s.op === '+') { a.push(...iterate(b)); assign(t, a, env); } else assign(t, bin(s.op, a, b), env); break; }
          case 'If': { let done = false; for (const [c, b] of s.tests) if (truthy(ev(c, env))) { r = exec(b, env); done = true; break; } if (!done && s.other) r = exec(s.other, env); if (r) return r; break; }
          case 'While': { let broke = false; while (truthy(ev(s.test, env))) { tick(); r = exec(s.body, env); if (r) { if (r.t === 'break') { broke = true; break; } if (r.t === 'return') return r; } } if (!broke && s.other) { r = exec(s.other, env); if (r) return r; } break; }
          case 'For': { const it = ev(s.iter, env), live = Array.isArray(it) ? it : iterate(it); let broke = false; const size = it instanceof Dict ? it.map.size : 0; for (let i = 0; i < live.length; i++) { tick(); if (it instanceof Dict && it.map.size !== size) throw err('RuntimeError', 'dictionary changed size during iteration'); assign(s.target, live[i], env); r = exec(s.body, env); if (r) { if (r.t === 'break') { broke = true; break; } if (r.t === 'return') return r; } } if (!broke && s.other) { r = exec(s.other, env); if (r) return r; } break; }
          case 'Def': { let f = makeFunc(s.name, s.params, s.body, env); f.cls = env.isClass ? env.isClass : undefined; f.qual = env.isClass ? env.isClass.name + '.' + s.name : s.name; for (const d of (s.decs || []).slice().reverse()) { if (d.k === 'Attr' && d.name === 'setter') { const pr = lookup(env, d.obj.name), np = new Wrapped('property', pr.fn); np.set = f; f = np; } else f = call(ev(d, env), [f]); } store(env, s.name, f); break; }
          case 'Class': { const bases = s.bases.map((b) => ev(b, env)); if (bases.some((b) => !(b instanceof Class))) throw new Unsupported('this base class'); const c = new Class(s.name, bases, new Map()); c.userDefined = true; const en = { vars: c.attrs, parent: env, isClass: c }; exec(s.body, en); let v = c; for (const d of (s.decs || []).slice().reverse()) v = call(ev(d, env), [v]); store(env, s.name, v); break; }
          case 'Global': break;
          case 'Raise': { if (!s.value) { if (env.handling || globals.handling) throw env.handling || globals.handling; throw err('RuntimeError', 'No active exception to reraise'); } let v = ev(s.value, env); if (v instanceof Class) v = call(v); if (!(v instanceof Inst) || !v.cls.mro().includes(EXC.BaseException)) throw err('TypeError', 'exceptions must derive from BaseException'); throw new PyErr(v); }
          case 'Assert': if (!truthy(ev(s.test, env))) { const e = new Inst(EXC.AssertionError); e.args = s.msg ? [ev(s.msg, env)] : []; throw new PyErr(e); } break;
          case 'Del': for (const t of s.targets) { if (t.k === 'Name') { lookup(env, t.name); env.vars.delete(t.name); } else if (t.k === 'Index' && t.i.k !== 'Slice') { const o = ev(t.obj, env), k = ev(t.i, env); if (Array.isArray(o)) o.splice(idx(k, o.length, 'list'), 1); else if (o instanceof Dict) { if (!o.del(k)) throw err('KeyError', k); } else throw new Unsupported('this del'); } else if (t.k === 'Attr') ev(t.obj, env).attrs.delete(t.name); else throw new Unsupported('this del'); } break;
          case 'Import': for (const [m, as] of s.mods) store(env, as, load(m)); break;
          case 'From': { const m = load(s.mod); for (const [n, as] of s.names) { if (!m.attrs.has(n)) throw new Unsupported(`${s.mod}.${n}`); store(env, as, m.attrs.get(n)); } break; }
          case 'Try': {
            try {
              try { r = exec(s.body, env); if (!r && s.other) r = exec(s.other, env); }
              catch (x) {
                if (!(x instanceof PyErr) || x.syntax) throw x; const h = s.handlers.find((q) => { if (!q.type) return true; const t = ev(q.type, env), ts = t instanceof Tuple ? t.items : [t]; return ts.some((c) => x.inst.cls.mro().includes(c)); }); if (!h) throw x;
                if (h.as) store(env, h.as, x.inst); const was = env.handling; env.handling = x; try { r = exec(h.body, env); } finally { env.handling = was; }
              }
            } finally { if (s.fin) { const f = exec(s.fin, env); if (f) return f; } } // eslint-disable-line no-unsafe-finally
            if (r) return r; break;
          }
          default: throw new Unsupported(s.k);
        }
      }
    }

    // ── Attributes and methods ──
    const noArg = (a, n, name) => { if (a.length > n) throw err('TypeError', `${name}() takes ${n ? `at most ${n}` : 'no'} argument${n === 1 ? '' : 's'} (${a.length} given)`); };
    const needStr = (v, name) => { if (typeof v !== 'string') throw err('TypeError', `${name} expected str, not ${typeName(v)}`); return v; };
    function attr(o, n) {
      if (o instanceof Super) { const m = o.inst.cls.mro(), rest = m.slice(m.indexOf(o.after) + 1); for (const c of rest) if (c.attrs.has(n)) return new Bound(o.inst, c.attrs.get(n)); if (n === '__init__') return new Builtin(n, (a) => { if (o.inst.cls.mro().includes(EXC.BaseException)) o.inst.args = a; return null; }); throw err('AttributeError', `'super' object has no attribute '${n}'`); }
      if (o instanceof Inst) {
        const c = o.cls.find(n); if (c instanceof Wrapped && c.kind === 'property') return call(c.fn, [o]); if (o.attrs.has(n)) return o.attrs.get(n);
        if (c !== undefined) return c instanceof Wrapped ? c.kind === 'static' ? c.fn : new Bound(o.cls, c.fn) : c instanceof Func || (c instanceof Builtin && !c.type) ? new Bound(o, c) : c;
        if (n === '__class__') return o.cls; if (n === 'args' && o.args) return new Tuple(o.args); if (n === '__dict__') { const d = new Dict(); o.attrs.forEach((v, k) => d.set(k, v)); return d; }
        if (o.cls.find('__getattr__')) return method(o, '__getattr__', [n]);
        throw err('AttributeError', `'${o.cls.name}' object has no attribute '${n}'`);
      }
      if (o instanceof Class) { const c = o.find(n); if (c !== undefined) return c instanceof Wrapped ? c.kind === 'class' ? new Bound(o, c.fn) : c.fn : c; if (n === '__name__') return o.name; throw err('AttributeError', `type object '${o.name}' has no attribute '${n}'`); }
      if (o instanceof Module) { if (o.attrs.has(n)) return o.attrs.get(n); throw new Unsupported(`${o.name}.${n}`); }
      if (n === '__name__' && (o instanceof Func || o instanceof Builtin)) return o.name; if (n === '__class__') throw new Unsupported(n);
      const T = typeof o === 'string' ? STR : Array.isArray(o) ? LIST : o instanceof Dict ? DICT : o instanceof PySet ? SET : o instanceof Tuple ? TUPLE : typeof o === 'number' ? FLOAT : null;
      if (T && Object.hasOwn(T, n)) return new Builtin(n, (a, k) => T[n](o, a, k));
      if (o instanceof Dict && o.typeName === 'Counter' && n === 'most_common') return new Builtin(n, (a) => mostCommon(o).slice(0, a.length ? Number(a[0]) : undefined));
      if (o instanceof Builtin || o instanceof Func) throw new Unsupported(`${o.name}.${n}`);
      if ((KNOWN[typeName(o)] || '').split(' ').includes(n)) throw new Unsupported(`${typeName(o)}.${n}`);
      throw err('AttributeError', `'${typeName(o)}' object has no attribute '${n}'`);
    }
    // Real Python methods that aren't built here, so they are never reported as a mistake.
    const KNOWN = { str: 'casefold encode expandtabs format_map isascii isdecimal isidentifier isnumeric isprintable istitle maketrans partition rpartition removeprefix removesuffix rindex rsplit splitlines translate', dict: 'fromkeys popitem elements subtract total', set: 'difference_update intersection_update symmetric_difference symmetric_difference_update isdisjoint frozenset', int: 'bit_length to_bytes real imag numerator denominator conjugate', float: 'hex as_integer_ratio real imag', list: '', deque: 'rotate extendleft' };
    const mostCommon = (d) => d.entries().map(([k, v]) => new Tuple([k, v])).sort((a, b) => a.items[1] > b.items[1] ? -1 : a.items[1] < b.items[1] ? 1 : 0);
    const count = (a, x) => BigInt(a.filter((y) => eq(x, y)).length);
    const find = (s, a, from) => { needStr(a[0], from); if (a.length > 1) throw new Unsupported('find with a start'); const i = s.indexOf(a[0]); return i < 0 ? -1n : BigInt(chars(s.slice(0, i)).length); };
    const strip = (s, a, how) => { if (!a.length || a[0] === null) return how === 'l' ? s.trimStart() : how === 'r' ? s.trimEnd() : s.trim(); const set = new Set(chars(a[0])), c = chars(s); let i = 0, j = c.length; if (how !== 'r') while (i < j && set.has(c[i])) i++; if (how !== 'l') while (j > i && set.has(c[j - 1])) j--; return c.slice(i, j).join(''); };
    const pad = (s, a, how) => { const g = Number(a[0]) - chars(s).length, f = a[1] || ' '; if (g <= 0) return s; if (how === 'l') return s + f.repeat(g); if (how === 'r') return f.repeat(g) + s; const l = Math.floor(g / 2) + (g & Number(a[0]) & 1); return f.repeat(l) + s + f.repeat(g - l); };
    const every = (s, re) => s.length > 0 && chars(s).every((c) => re.test(c));
    const STR = {
      upper: (s) => s.toUpperCase(), lower: (s) => s.toLowerCase(), title: (s) => s.toLowerCase().replace(/\p{L}+/gu, (w) => w[0].toUpperCase() + w.slice(1)), capitalize: (s) => s ? s[0].toUpperCase() + s.slice(1).toLowerCase() : s, swapcase: (s) => chars(s).map((c) => c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()).join(''),
      strip: (s, a) => strip(s, a), lstrip: (s, a) => strip(s, a, 'l'), rstrip: (s, a) => strip(s, a, 'r'),
      split: (s, a, k) => { const sep = a.length ? a[0] : k.sep ?? null, max = a.length > 1 ? Number(a[1]) : k.maxsplit !== undefined ? Number(k.maxsplit) : -1; if (sep === null) { if (max >= 0) throw new Unsupported('split with a limit'); return s.trim() ? s.trim().split(/\s+/) : []; } if (sep === '') throw err('ValueError', 'empty separator'); const p = s.split(sep); return max >= 0 && p.length > max + 1 ? [...p.slice(0, max), p.slice(max).join(sep)] : p; },
      join: (s, a) => iterate(a[0]).map((x, i) => { if (typeof x !== 'string') throw err('TypeError', `sequence item ${i}: expected str instance, ${typeName(x)} found`); return x; }).join(s),
      replace: (s, a) => { if (a.length > 2) { let n = Number(a[2]), r = s, at = 0; while (n-- > 0) { const i = r.indexOf(a[0], at); if (i < 0) break; r = r.slice(0, i) + a[1] + r.slice(i + a[0].length); at = i + a[1].length; } return r; } return s.split(needStr(a[0], 'replace()')).join(needStr(a[1], 'replace()')); },
      startswith: (s, a) => (a[0] instanceof Tuple ? a[0].items : [a[0]]).some((x) => s.startsWith(x)), endswith: (s, a) => (a[0] instanceof Tuple ? a[0].items : [a[0]]).some((x) => s.endsWith(x)),
      find: (s, a) => find(s, a, 'find()'), index: (s, a) => { const i = find(s, a, 'index()'); if (i < 0n) throw err('ValueError', 'substring not found'); return i; }, rfind: (s, a) => { const i = s.lastIndexOf(a[0]); return i < 0 ? -1n : BigInt(chars(s.slice(0, i)).length); },
      count: (s, a) => a[0] === '' ? BigInt(chars(s).length + 1) : BigInt(s.split(needStr(a[0], 'count()')).length - 1),
      isdigit: (s) => every(s, /[0-9]/), isalpha: (s) => every(s, /\p{L}/u), isalnum: (s) => every(s, /[\p{L}\p{N}]/u), isspace: (s) => every(s, /\s/), isupper: (s) => s === s.toUpperCase() && s !== s.toLowerCase(), islower: (s) => s === s.toLowerCase() && s !== s.toUpperCase(),
      zfill: (s, a) => /^[+-]/.test(s) ? s[0] + s.slice(1).padStart(Number(a[0]) - 1, '0') : s.padStart(Number(a[0]), '0'), center: (s, a) => pad(s, a), ljust: (s, a) => pad(s, a, 'l'), rjust: (s, a) => pad(s, a, 'r'),
      format: (s, a, k) => { let n = 0; return s.replace(/\{\{|\}\}|\{([^{}]*)\}/g, (m, body) => { if (m === '{{') return '{'; if (m === '}}') return '}'; const [ref, ...sp] = body.split(':'); if (/[.[!]/.test(ref) || (/\{\d/.test(s) && /\{[}:]/.test(s))) throw new Unsupported('this format'); const v = ref === '' ? a[n++] : /^\d+$/.test(ref) ? a[+ref] : k[ref]; if (v === undefined) throw /^\d*$/.test(ref) ? err('IndexError', 'Replacement index out of range for positional args tuple') : err('KeyError', ref); return format(v, sp.join(':')); }); },
    };
    const FLOAT = { is_integer: (n) => Number.isInteger(n) };
    const TUPLE = { count: (t, a) => count(t.items, a[0]), index: (t, a) => { const i = t.items.findIndex((x) => eq(x, a[0])); if (i < 0) throw err('ValueError', 'tuple.index(x): x not in tuple'); return BigInt(i); } };
    const sortList = (a, k) => { const key = k.key ?? null, rows = a.map((v) => [key === null ? v : call(key, [v]), v]), rev = k.reverse !== undefined && truthy(k.reverse); if (rev) rows.reverse(); rows.sort((x, y) => { tick(); return less(x[0], y[0]) ? -1 : less(y[0], x[0]) ? 1 : 0; }); if (rev) rows.reverse(); return rows.map((r) => r[1]); };
    const LIST = {
      append: (l, a) => { if (a.length !== 1) throw err('TypeError', `list.append() takes exactly one argument (${a.length} given)`); if (l.length > 100000) throw new Stop('That list got too big.'); l.push(a[0]); return null; }, extend: (l, a) => { l.push(...iterate(a[0]).slice()); return null; }, insert: (l, a) => { let i = Number(a[0]); if (i < 0) i = Math.max(0, i + l.length); l.splice(i, 0, a[1]); return null; },
      pop: (l, a) => { if (!l.length) throw err('IndexError', 'pop from empty list'); if (!a.length) return l.pop(); let i = Number(a[0]); if (i < 0) i += l.length; if (i < 0 || i >= l.length) throw err('IndexError', 'pop index out of range'); return l.splice(i, 1)[0]; },
      remove: (l, a) => { const i = l.findIndex((x) => eq(x, a[0])); if (i < 0) throw err('ValueError', 'list.remove(x): x not in list'); l.splice(i, 1); return null; }, clear: (l) => { l.length = 0; return null; }, copy: (l) => l.slice(), reverse: (l) => { l.reverse(); return null; },
      sort: (l, a, k) => { noArg(a, 0, 'sort'); const s = sortList(l, k); l.splice(0, l.length, ...s); return null; }, count: (l, a) => count(l, a[0]), index: (l, a) => { const i = l.findIndex((x) => eq(x, a[0])); if (i < 0) throw err('ValueError', `${repr(a[0])} is not in list`); return BigInt(i); },
    };
    const DICT = {
      keys: (d) => new Iter(d.keys(), 'dict_keys'), values: (d) => new Iter(d.values(), 'dict_values'), items: (d) => new Iter(d.entries().map(([k, v]) => new Tuple([k, v])), 'dict_items'), get: (d, a) => d.has(a[0]) ? d.get(a[0]) : a.length > 1 ? a[1] : null,
      pop: (d, a) => { if (d.has(a[0])) { const v = d.get(a[0]); d.del(a[0]); return v; } if (a.length > 1) return a[1]; throw err('KeyError', a[0]); }, setdefault: (d, a) => { if (!d.has(a[0])) d.set(a[0], a.length > 1 ? a[1] : null); return d.get(a[0]); },
      update: (d, a, k) => { if (d.typeName === 'Counter') throw new Unsupported('Counter.update'); if (a[0] instanceof Dict) a[0].entries().forEach(([x, y]) => d.set(x, y)); else if (a.length) throw new Unsupported('this update'); for (const x in k) d.set(x, k[x]); return null; }, clear: (d) => { d.map.clear(); return null; }, copy: (d) => { const n = new Dict(); n.typeName = d.typeName; n.factory = d.factory; d.entries().forEach(([k, v]) => n.set(k, v)); return n; },
    };
    const SET = { add: (s, a) => { s.d.set(a[0], true); return null; }, remove: (s, a) => { if (!s.d.del(a[0])) throw err('KeyError', a[0]); return null; }, discard: (s, a) => { s.d.del(a[0]); return null; }, clear: (s) => { s.d.map.clear(); return null; }, copy: (s) => new PySet(s.items()), union: (s, a) => new PySet([...s.items(), ...a.flatMap((x) => iterate(x))]), intersection: (s, a) => new PySet(s.items().filter((x) => a.every((y) => contains(y, x)))), difference: (s, a) => new PySet(s.items().filter((x) => !a.some((y) => contains(y, x)))), issubset: (s, a) => s.items().every((x) => contains(a[0], x)), issuperset: (s, a) => iterate(a[0]).every((x) => s.d.has(x)), update: (s, a) => { a.forEach((x) => iterate(x).forEach((y) => s.d.set(y, true))); return null; } };

    // ── Built-in functions ──
    const B = {}, fn = (n, f, type) => { B[n] = new Builtin(n, f); B[n].type = !!type; };
    const len = (v) => { if (typeof v === 'string') return chars(v).length; if (v instanceof Dict) return v.map.size; if (v instanceof PySet) return v.d.map.size; if (Array.isArray(v)) return v.length; if (v instanceof Tuple) return v.items.length; if (v instanceof Range) return v.list().length; if (v instanceof Iter && v.name.startsWith('dict_')) return v.items.length; if (v instanceof Inst && v.cls.find('__len__')) return method(v, '__len__', []); throw err('TypeError', `object of type '${typeName(v)}' has no len()`); };
    const best = (name, better) => (a, k) => { const it = a.length === 1 ? iterate(a[0]) : a; if (!it.length) { if ('default' in k) return k.default; throw err('ValueError', `${name}() iterable argument is empty`); } const key = (v) => k.key ? call(k.key, [v]) : v; let b = it[0], bk = key(b); for (const v of it.slice(1)) { const vk = key(v); if (better(vk, bk)) { b = v; bk = vk; } } return b; };
    const parseIntPy = (s, base) => { const t = s.trim().replace(/(\d)_(?=\d)/g, '$1'); if (base === 10 && /^[+-]?\d+$/.test(t)) return BigInt(t.replace('+', '')); if (base !== 10) { const n = parseInt(t.replace(/^0[xbo]/i, ''), base); if (/^[+-]?(0[xbo])?[0-9a-z]+$/i.test(t) && !Number.isNaN(n) && n.toString(base) === t.toLowerCase().replace(/^0[xbo]/, '').replace(/^0+(?=.)/, '')) return BigInt(n); } throw err('ValueError', `invalid literal for int() with base ${base}: ${strRepr(s)}`); };
    fn('print', (a, k) => { if (k.file) throw new Unsupported('print to a file'); write(a.map(str).join(k.sep ?? ' ') + (k.end ?? '\n')); return null; });
    fn('input', (a) => { const q = a.length ? str(a[0]) : ''; const v = opts.input ? opts.input(q, out) : null; if (v === null || v === undefined) throw new Stop('Stopped, because nothing was typed in.'); write(q + v + '\n'); return String(v); });
    fn('len', (a) => { if (a.length !== 1) throw err('TypeError', `len() takes exactly one argument (${a.length} given)`); const n = len(a[0]); return typeof n === 'bigint' ? n : BigInt(n); });
    fn('range', (a) => { a = a.map((x) => { x = toInt(x); if (!isInt(x)) throw err('TypeError', `'${typeName(x)}' object cannot be interpreted as an integer`); return x; }); if (!a.length) throw err('TypeError', 'range expected at least 1 argument, got 0'); if (a[2] === 0n) throw err('ValueError', 'range() arg 3 must not be zero'); return a.length === 1 ? new Range(0n, a[0], 1n) : new Range(a[0], a[1], a[2] ?? 1n); }, 1);
    fn('int', (a) => { if (!a.length) return 0n; const v = a[0]; if (typeof v === 'string') return parseIntPy(v, a.length > 1 ? Number(a[1]) : 10); if (typeof v === 'number') { if (Number.isNaN(v)) throw err('ValueError', 'cannot convert float NaN to integer'); if (!Number.isFinite(v)) throw err('OverflowError', 'cannot convert float infinity to integer'); return BigInt(Math.trunc(v)); } if (isNum(v)) return toInt(v); throw err('TypeError', `int() argument must be a string, a bytes-like object or a real number, not '${typeName(v)}'`); }, 1);
    fn('float', (a) => { if (!a.length) return 0; const v = a[0]; if (typeof v === 'string') { const t = v.trim(); if (/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(t)) return Number(t); if (/^[+-]?(inf|infinity)$/i.test(t)) return t[0] === '-' ? -Infinity : Infinity; if (/^nan$/i.test(t)) return NaN; throw err('ValueError', `could not convert string to float: ${strRepr(v)}`); } if (isNum(v)) return Number(v); throw err('TypeError', `float() argument must be a string or a real number, not '${typeName(v)}'`); }, 1);
    fn('str', (a) => a.length ? str(a[0]) : '', 1); fn('repr', (a) => repr(a[0])); fn('bool', (a) => a.length ? truthy(a[0]) : false, 1);
    fn('list', (a) => a.length ? iterate(a[0]).slice() : [], 1); fn('tuple', (a) => new Tuple(a.length ? iterate(a[0]).slice() : []), 1); fn('set', (a) => new PySet(a.length ? iterate(a[0]) : []), 1);
    fn('dict', (a, k) => { const d = new Dict(); if (a[0] instanceof Dict) a[0].entries().forEach(([x, y]) => d.set(x, y)); else if (a.length) iterate(a[0]).forEach((p) => { const [x, y] = iterate(p); d.set(x, y); }); for (const x in k) d.set(x, k[x]); return d; }, 1);
    fn('type', (a) => { if (a.length !== 1) throw new Unsupported('type()'); const v = a[0]; if (v instanceof Inst) return v.cls; const t = B[typeName(v)]; if (t) return t; const c = new Builtin(typeName(v), () => { throw new Unsupported('that type'); }); c.type = true; return c; }, 1);
    fn('abs', (a) => { const v = toInt(a[0]); if (!isNum(v)) throw err('TypeError', `bad operand type for abs(): '${typeName(v)}'`); return v < 0 ? -v : v; });
    fn('max', best('max', (x, y) => cmp('>', x, y))); fn('min', best('min', (x, y) => cmp('<', x, y)));
    fn('sum', (a, k) => iterate(a[0]).reduce((x, y) => bin('+', x, y), a.length > 1 ? a[1] : k.start ?? 0n));
    fn('round', (a, k) => { const v = toInt(a[0]), n = a.length > 1 ? a[1] : k.ndigits ?? null; if (!isNum(v)) throw err('TypeError', `type ${typeName(v)} doesn't define __round__ method`); if (isInt(v)) { if (n !== null && n < 0n) throw new Unsupported('round to tens'); return v; } if (n === null) return BigInt(fixed(v, 0)); if (n < 0n) throw new Unsupported('round to tens'); return Number(fixed(v, Number(n))); });
    fn('sorted', (a, k) => sortList(iterate(a[0]), k)); fn('reversed', (a) => new Iter(iterate(a[0]).slice().reverse(), 'reversed'));
    fn('enumerate', (a, k) => { let i = a.length > 1 ? a[1] : k.start ?? 0n; return new Iter(iterate(a[0]).map((x) => new Tuple([i++, x])), 'enumerate'); });
    fn('zip', (a, k) => { if (k.strict) throw new Unsupported('strict zip'); const l = a.map((x) => iterate(x)); return new Iter(l.length ? Array.from({ length: Math.min(...l.map((x) => x.length)) }, (_, i) => new Tuple(l.map((x) => x[i]))) : [], 'zip'); });
    fn('map', (a) => { const l = a.slice(1).map((x) => iterate(x)), was = out; const it = new Iter(Array.from({ length: Math.min(...l.map((x) => x.length)) }, (_, i) => call(a[0], l.map((x) => x[i]))), 'map'); if (out !== was) { out = was; throw new Unsupported('lazy printing'); } return it; });
    fn('filter', (a) => new Iter(iterate(a[1]).filter((x) => truthy(a[0] === null ? x : call(a[0], [x]))), 'filter'));
    fn('any', (a) => iterate(a[0]).some(truthy)); fn('all', (a) => iterate(a[0]).every(truthy));
    const isType = (v, t) => t instanceof Tuple ? t.items.some((x) => isType(v, x)) : t instanceof Class ? v instanceof Inst && v.cls.mro().includes(t) || t === B.object : t instanceof Builtin && t.type ? t.name === typeName(v) || (t.name === 'int' && typeof v === 'boolean') || (t.name === 'dict' && v instanceof Dict) : (() => { throw err('TypeError', 'isinstance() arg 2 must be a type, a tuple of types, or a union'); })();
    fn('isinstance', (a) => isType(a[0], a[1])); fn('issubclass', (a) => { if (!(a[0] instanceof Class && a[1] instanceof Class)) throw new Unsupported('issubclass'); return a[0].mro().includes(a[1]); });
    fn('hasattr', (a) => { try { attr(a[0], a[1]); return true; } catch (e) { if (e instanceof PyErr && e.inst.cls === EXC.AttributeError) return false; throw e; } });
    fn('getattr', (a) => { try { return attr(a[0], a[1]); } catch (e) { if (a.length > 2 && e instanceof PyErr && e.inst.cls === EXC.AttributeError) return a[2]; throw e; } }); fn('setattr', (a) => { assign({ k: 'Attr', obj: { k: 'Const', v: a[0] }, name: a[1] }, a[2], globals); return null; });
    fn('callable', (a) => a[0] instanceof Func || a[0] instanceof Builtin || a[0] instanceof Bound || a[0] instanceof Class || (a[0] instanceof Inst && !!a[0].cls.find('__call__')));
    fn('ord', (a) => { if (typeof a[0] !== 'string' || chars(a[0]).length !== 1) throw err('TypeError', 'ord() expected a character'); return BigInt(a[0].codePointAt(0)); }); fn('chr', (a) => String.fromCodePoint(Number(a[0])));
    fn('divmod', (a) => new Tuple([bin('//', a[0], a[1]), bin('%', a[0], a[1])])); fn('pow', (a) => { if (a.length > 2) throw new Unsupported('pow with 3 values'); return bin('**', a[0], a[1]); });
    fn('bin', (a) => (a[0] < 0n ? '-0b' : '0b') + (a[0] < 0n ? -a[0] : a[0]).toString(2)); fn('hex', (a) => (a[0] < 0n ? '-0x' : '0x') + (a[0] < 0n ? -a[0] : a[0]).toString(16));
    fn('iter', (a) => { if (a[0] instanceof Iter) return a[0]; return new Iter(iterate(a[0]), 'iterator'); }); fn('next', (a) => { const it = a[0]; if (!(it instanceof Iter)) { if (it instanceof Inst) throw new Unsupported('custom iterators'); throw err('TypeError', `'${typeName(it)}' object is not an iterator`); } if (it.at < it.items.length) return it.items[it.at++]; if (a.length > 1) return a[1]; const e = new Inst(EXC.StopIteration); e.args = []; throw new PyErr(e); });
    fn('property', (a) => new Wrapped('property', a[0])); fn('staticmethod', (a) => new Wrapped('static', a[0])); fn('classmethod', (a) => new Wrapped('class', a[0]));
    for (const n of ['open', 'eval', 'exec', 'compile', 'id', 'hash', 'vars', 'dir', 'help', 'globals', 'locals', 'format', 'bytes', 'bytearray', 'frozenset', 'complex', 'slice', 'super', 'oct', 'ascii', 'memoryview', 'delattr', 'exit', 'quit', '__import__']) fn(n, () => { throw new Unsupported(n); });
    B.object = new Class('object', [], new Map()); Object.assign(B, EXC); B.__name__ = '__main__';
    const BUILTINS = Object.assign(Object.create(null), B);

    // ── Modules ──
    const mod = (name, o) => new Module(name, new Map(Object.entries(o).map(([k, v]) => [k, typeof v === 'function' ? new Builtin(k, v) : v])));
    const flt = (v) => { if (!isNum(v)) throw err('TypeError', `must be real number, not ${typeName(v)}`); return Number(v); };
    const rnd = opts.random || Math.random, pick = (n) => Math.floor(rnd() * n);
    const MODS = {
      math: () => mod('math', { pi: Math.PI, e: Math.E, inf: Infinity, tau: 2 * Math.PI, sqrt: (a) => { const x = flt(a[0]); if (x < 0) throw err('ValueError', 'math domain error'); return Math.sqrt(x); }, floor: (a) => BigInt(Math.floor(flt(a[0]))), ceil: (a) => BigInt(Math.ceil(flt(a[0]))), trunc: (a) => BigInt(Math.trunc(flt(a[0]))), fabs: (a) => Math.abs(flt(a[0])), pow: (a) => flt(a[0]) ** flt(a[1]), sin: (a) => Math.sin(flt(a[0])), cos: (a) => Math.cos(flt(a[0])), radians: (a) => flt(a[0]) * (Math.PI / 180), hypot: (a) => Math.hypot(...a.map(flt)), factorial: (a) => { if (a[0] < 0n) throw err('ValueError', 'factorial() not defined for negative values'); if (a[0] > 500n) throw new Stop('That number is too big to work out here.'); let r = 1n; for (let i = 2n; i <= a[0]; i++) r *= i; return r; }, gcd: (a) => { let [x, y] = a; while (y) [x, y] = [y, x % y]; return x < 0n ? -x : x; } }),
      random: () => mod('random', { randint: (a) => { if (a[0] > a[1]) throw err('ValueError', `empty range for randrange() (${a[0]}, ${a[1] + 1n}, ${a[1] - a[0] + 1n})`); return a[0] + BigInt(pick(Number(a[1] - a[0]) + 1)); }, random: () => rnd(), uniform: (a) => flt(a[0]) + (flt(a[1]) - flt(a[0])) * rnd(), seed: () => { throw new Unsupported('random.seed'); }, choice: (a) => { const l = iterate(a[0]); if (!l.length) throw err('IndexError', 'Cannot choose from an empty sequence'); return l[pick(l.length)]; }, randrange: (a) => { const r = B.range.fn(a).list(); return r[pick(r.length)]; }, shuffle: (a) => { const l = a[0]; for (let i = l.length - 1; i > 0; i--) { const j = pick(i + 1); [l[i], l[j]] = [l[j], l[i]]; } return null; }, sample: (a) => { const l = iterate(a[0]).slice(), o = []; if (Number(a[1]) > l.length) throw err('ValueError', 'Sample larger than population or is negative'); for (let i = 0; i < Number(a[1]); i++) o.push(l.splice(pick(l.length), 1)[0]); return o; } }),
      time: () => mod('time', { sleep: () => null, time: () => Date.now() / 1000 + 0.0001, perf_counter: () => performance.now() / 1000 + 0.0001 }),
      collections: () => mod('collections', { Counter: (a) => { const d = new Dict(); d.typeName = 'Counter'; if (a[0] instanceof Dict) a[0].entries().forEach(([k, v]) => d.set(k, v)); else if (a.length) iterate(a[0]).forEach((x) => d.set(x, (d.get(x) ?? 0n) + 1n)); return d; }, defaultdict: (a) => { const d = new Dict(); d.typeName = 'defaultdict'; d.factory = a[0] ?? null; return d; } }),
      functools: () => mod('functools', { reduce: (a) => { const l = iterate(a[1]).slice(); if (a.length < 3 && !l.length) throw err('TypeError', 'reduce() of empty iterable with no initial value'); let r = a.length > 2 ? a[2] : l.shift(); for (const x of l) r = call(a[0], [r, x]); return r; }, wraps: () => new Builtin('wraps', (b) => b[0]) }),
      abc: () => { const ABC = new Class('ABC', [], new Map()); ABC.isABC = true; return new Module('abc', new Map([['ABC', ABC], ['abstractmethod', new Builtin('abstractmethod', (a) => { a[0].isAbstract = true; return a[0]; })]])); },
      string: () => mod('string', { ascii_lowercase: 'abcdefghijklmnopqrstuvwxyz', ascii_uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', ascii_letters: 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ', digits: '0123456789', punctuation: '!"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~' }),
    };
    const loaded = {}; const load = (m) => { if (!Object.hasOwn(MODS, m)) throw new Unsupported(m); return loaded[m] = loaded[m] || MODS[m](); };

    try {
      const program = parse(clean(code) + '\n');
      for (const [k, v] of Object.entries(opts.vars || {})) { const [s] = parse(v + '\n'); globals.vars.set(k, ev(s.value, globals)); }
      exec(program, globals);
      const state = [...globals.vars].map(([k, v]) => { if (v instanceof Func || v instanceof Class || v instanceof Inst || v instanceof Module) return null; try { return k + '=' + repr(v); } catch { return null; } });
      return { out, state: state.includes(null) ? null : state.sort().join('\n') };
    } catch (e) {
      if (e instanceof Unsupported) return { out, unsupported: e.message };
      if (e instanceof Stop) return { out, stopped: e.message };
      if (e instanceof RangeError) return { out, stopped: 'This code goes too deep for me to run here.' };
      if (e instanceof PyErr) { if (e.syntax) return { out, error: 'SyntaxError: ' + e.inst.args[0], line: e.line }; let msg; try { msg = str(e.inst); } catch { msg = ''; } return { out, error: e.inst.cls.name + (msg ? ': ' + msg : ''), line, missing: e.missing }; }
      return { out, unsupported: 'this code' };
    }
  }

  // Lessons often show one piece of a program, like "if score > 5:". Give the names it needs
  // a sensible starting value so it can really run, and tell the kid what those values are.
  function guess(name, code) {
    const n = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), has = (re) => new RegExp(re.replace(/@/g, `\\b${n}\\b`)).test(code);
    const key = new RegExp(`\\b${n}\\[\\s*(['"])(\\w+)\\1\\s*\\]`).exec(code);
    if (has('@\\s*\\(')) return null;                                    // a function someone else wrote
    if (key) return `{'${key[2]}': 100}`;
    if (has('@\\.(items|keys|values|get)\\(')) return "{'a': 1, 'b': 2}";
    if (has('@\\.sort\\(|sum\\(@\\)|(max|min|sorted)\\(@\\)') || /^num(ber)?s$|scores|prices/.test(name)) return '[3, 1, 2]';
    if (has('@\\[|@\\.append|len\\(@\\)|in @\\s*:|@\\.(pop|remove|insert)')) return "['gem', 'key']";
    if (has('@\\.[a-z]+\\(')) return "'hello'";
    const eq = new RegExp(`\\b${n}\\b\\s*(?:==|!=)\\s*(['"][^'"]*['"]|-?\\d+)`).exec(code); if (eq) return eq[1];
    if (has("['\"]\\s+in @") || /^(msg|name|text|word|message|greeting)$/.test(name)) return /^name$/.test(name) ? "'Sam'" : (/(['"])([^'"]*)\1\s+in\s/.exec(code) || [])[2] ? `'tell me a ${/(['"])([^'"]*)\1\s+in\s/.exec(code)[2]}'` : "'hello'";
    if (has('(if|while|and|or|not)\\s+@\\s*(:|and|or|$)')) return 'True';
    if (has('while @\\s*<|while @\\s*!=')) return '0';
    return '10';
  }
  function runLesson(code, opts = {}) {
    const vars = { ...(opts.vars || {}) }, src = clean(code); let r;
    for (let i = 0; i < 6; i++) {
      r = runPython(src, { ...opts, vars });
      if (!r.missing || r.missing in vars) break;
      const g = guess(r.missing, src); if (g === null) break; vars[r.missing] = g;
    }
    return { ...r, vars };
  }

  // Do these two orders of the same lines do exactly the same thing? (x = 5 / y = 10 can go
  // either way round.) Only says yes when both run cleanly and there is something to compare.
  function sameResult(linesA, linesB) {
    if (kind(linesA.join('\n')) !== 'python') return false;
    const run = (l) => { let n = 0; return runPython(l.join('\n'), { input: () => String(++n), random: () => 0.5 }); };
    const a = run(linesA), b = run(linesB), fine = (r) => !r.error && !r.unsupported && !r.stopped;
    if (!fine(a) || !fine(b) || a.out !== b.out) return false;
    return a.state === null || b.state === null ? a.out !== '' : a.state === b.state && (a.out !== '' || a.state !== '');
  }

  return { sameResult, clean, kind, highlight, runPython, runLesson, escHtml };
})();
