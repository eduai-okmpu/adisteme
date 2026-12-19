/* expr.js — қауіпсіз математикалық өрнек талдағышы (eval-сыз)
   Қолдайды: + − * / ^, жақшалар, |...|, x айнымалысы, тұрақтылар (pi, e),
   функциялар: sin cos tan exp ln log sqrt abs. «2x», «3(x+1)» сияқты жасырын көбейту. */
(function () {
  "use strict";

  const FUNCS = {
    sin: Math.sin, cos: Math.cos, tan: Math.tan, exp: Math.exp,
    ln: Math.log, log: Math.log10, sqrt: Math.sqrt, abs: Math.abs,
  };
  const CONSTS = { pi: Math.PI, "π": Math.PI, e: Math.E };
  const SUP = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁻": "-", "⁺": "+" };

  function preprocess(src) {
    let s = String(src);
    s = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+/g, (m) => "^(" + m.split("").map((c) => SUP[c]).join("") + ")");
    s = s.replace(/[−–]/g, "-").replace(/[·×]/g, "*").replace(/÷/g, "/");
    s = s.replace(/√/g, "sqrt");
    return s;
  }

  function tokenize(src) {
    const s = preprocess(src);
    const toks = [];
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (/[0-9]/.test(c) || (c === "." && /[0-9]/.test(s[i + 1] || ""))) {
        let j = i, dot = false;
        while (j < s.length && (/[0-9]/.test(s[j]) || (s[j] === "." && !dot && /[0-9]/.test(s[j + 1] || "")))) {
          if (s[j] === ".") dot = true;
          j++;
        }
        toks.push({ t: "num", v: parseFloat(s.slice(i, j)) });
        i = j; continue;
      }
      if (c === "," && /[0-9]/.test(s[i + 1] || "") && toks.length && toks[toks.length - 1].t === "num") {
        // «2,5» ондық үтірі
        let j = i + 1;
        while (j < s.length && /[0-9]/.test(s[j])) j++;
        const prev = toks[toks.length - 1];
        prev.v = parseFloat(String(prev.v) + "." + s.slice(i + 1, j));
        i = j; continue;
      }
      if (/[a-zA-Zα-ωπ]/.test(c)) {
        let j = i;
        while (j < s.length && /[a-zA-Zα-ωπ]/.test(s[j])) j++;
        toks.push({ t: "id", v: s.slice(i, j) });
        i = j; continue;
      }
      if ("+-*/^()|".includes(c)) { toks.push({ t: c }); i++; continue; }
      throw new Error(`«${c}» таңбасы түсініксіз`);
    }
    toks.push({ t: "eof" });
    return toks;
  }

  function parse(src) {
    const toks = tokenize(src);
    let p = 0;
    const peek = () => toks[p];
    const next = () => toks[p++];
    const expect = (t) => {
      if (peek().t !== t) throw new Error(`«${t === "eof" ? "өрнектің соңы" : t}» күтілді`);
      return next();
    };

    function expr() {
      let node = term();
      while (peek().t === "+" || peek().t === "-") {
        const op = next().t;
        const rhs = term();
        const l = node;
        node = op === "+" ? (x) => l(x) + rhs(x) : (x) => l(x) - rhs(x);
      }
      return node;
    }

    function startsPrimary(t) {
      return t.t === "num" || t.t === "id" || t.t === "(";
    }

    function term() {
      let node = unary();
      for (;;) {
        const t = peek().t;
        if (t === "*" || t === "/") {
          next();
          const rhs = unary();
          const l = node;
          node = t === "*" ? (x) => l(x) * rhs(x) : (x) => l(x) / rhs(x);
        } else if (startsPrimary(peek())) {
          // жасырын көбейту: 2x, 3(x+1), x sin(x)
          const rhs = power();
          const l = node;
          node = (x) => l(x) * rhs(x);
        } else break;
      }
      return node;
    }

    function unary() {
      if (peek().t === "-") { next(); const v = unary(); return (x) => -v(x); }
      if (peek().t === "+") { next(); return unary(); }
      return power();
    }

    function power() {
      const base = primary();
      if (peek().t === "^") {
        next();
        const exp = unary(); // оң жақтан біріктіру: 2^3^2 = 2^(3^2)
        return (x) => Math.pow(base(x), exp(x));
      }
      return base;
    }

    function primary() {
      const t = peek();
      if (t.t === "num") { next(); const v = t.v; return () => v; }
      if (t.t === "id") {
        next();
        const name = t.v;
        if (name in CONSTS) { const v = CONSTS[name]; return () => v; }
        if (name === "x") return (x) => x;
        if (name in FUNCS) {
          const fn = FUNCS[name];
          if (peek().t === "(") {
            next(); const arg = expr(); expect(")");
            return (x) => fn(arg(x));
          }
          const arg = power();
          return (x) => fn(arg(x));
        }
        throw new Error(`«${name}» белгісіз атау`);
      }
      if (t.t === "(") { next(); const v = expr(); expect(")"); return v; }
      if (t.t === "|") { next(); const v = expr(); expect("|"); return (x) => Math.abs(v(x)); }
      throw new Error("өрнек күтілді");
    }

    const fn = expr();
    expect("eof");
    return fn;
  }

  const Expr = {
    compile(src) {
      if (!String(src).trim()) throw new Error("өрнек бос");
      const f = parse(src);
      // сынау
      const probe = f(0.123);
      if (typeof probe !== "number") throw new Error("өрнек сандық мән бермейді");
      return f;
    },
    derivative(f, x, h) {
      const step = h || 1e-6 * Math.max(1, Math.abs(x));
      return (f(x + step) - f(x - step)) / (2 * step);
    },
    secondDerivative(f, x, h) {
      const step = h || 1e-4 * Math.max(1, Math.abs(x));
      return (f(x + step) - 2 * f(x) + f(x - step)) / (step * step);
    },
  };

  window.Expr = Expr;
})();
