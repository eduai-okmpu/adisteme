/* util.js — ортақ көмекшілер: бай мәтінді талдау, қауіпсіздік, DOM, тост, көшіру */
(function () {
  "use strict";

  const U = {};

  U.esc = function (s) {
    return String(s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  };

  /* richtext.py логикасының JS көшірмесі:
     **қалың**, _{төменгі индекс}, ^{жоғарғы индекс}, _x, ^x */
  U.parseRich = function (text) {
    const out = [];
    let buf = [];
    let bold = false;
    let state = { b: false, sub: false, sup: false };
    const flush = () => {
      if (buf.length) { out.push({ text: buf.join(""), ...state }); buf = []; }
    };
    let i = 0;
    const n = text.length;
    while (i < n) {
      const c = text[i];
      if (c === "$") {
        const j = text.indexOf("$", i + 1);
        if (j > i + 1) {
          flush();
          out.push({ text: text.slice(i + 1, j), b: bold, sub: false, sup: false, tex: true });
          i = j + 1; continue;
        }
      }
      if (c === "*" && i + 1 < n && text[i + 1] === "*") {
        flush(); bold = !bold; state = { b: bold, sub: false, sup: false };
        i += 2; continue;
      }
      if ((c === "_" || c === "^") && i + 1 < n) {
        const isSub = c === "_";
        const base = { b: bold, sub: false, sup: false };
        if (text[i + 1] === "{") {
          const j = text.indexOf("}", i + 2);
          if (j !== -1 && j > i + 2) {
            flush();
            out.push({ text: text.slice(i + 2, j), ...base, sub: isSub, sup: !isSub });
            i = j + 1; continue;
          }
        } else if (/[0-9A-Za-z]/.test(text[i + 1])) {
          flush();
          out.push({ text: text[i + 1], ...base, sub: isSub, sup: !isSub });
          i += 2; continue;
        }
      }
      buf.push(c);
      i += 1;
    }
    flush();
    return out;
  };

  /* Мәтіндегі (6.3), 2.3-сурет, 2.1-кесте сілтемелерін якорьге айналдырады. */
  U.linkify = function (escapedHtml) {
    const known = U.anchorSet || new Set();
    const wrap = (display, id) => {
      if (!known.has(id)) return display;
      return `<a class="xref" href="#/goto/${id}">${display}</a>`;
    };
    return escapedHtml
      .replace(/\((\d{1,2}\.\d{1,2})\)/g, (m, num) => wrap(m, "eq-" + num.replace(".", "_")))
      .replace(/(\d{1,2}\.\d{1,2})-(сурет|кесте)/g, (m, num, kind) =>
        wrap(m, (kind === "сурет" ? "fig-" : "tbl-") + num.replace(".", "_")));
  };

  U.rich = function (text) {
    return U.parseRich(text).map((s0, idx, list) => {
      const seg = list[idx];
      if (seg.tex) {
        // формуладан кейінгі тыныс белгісі келесі жолға жалғыз түспеуі үшін формуламен бірге теріледі
        const nx = list[idx + 1], m = nx && !nx.tex && /^[.,;:]/.exec(nx.text);
        if (m) list[idx + 1] = Object.assign({}, nx, { text: nx.text.slice(1) });
        return U.tex(seg.text + (m ? "{" + m[0] + "}" : ""), false);
      }
      let e = U.linkify(U.esc(seg.text));
      if (seg.sub) e = `<sub>${e}</sub>`;
      if (seg.sup) e = `<sup>${e}</sup>`;
      if (seg.b) e = `<strong>${e}</strong>`;
      return e;
    }).join("");
  };

  /* LaTeX → қарапайым мәтін (іздеу, alt және aria-label үшін) */
  const TEX_SYM = {
    cdot: "·", times: "×", le: "≤", ge: "≥", ne: "≠", approx: "≈", to: "→", pm: "±", in: "∈",
    Delta: "Δ", delta: "δ", varepsilon: "ε", xi: "ξ", pi: "π", rho: "ρ", lambda: "λ", eta: "η",
    infty: "∞", sum: "Σ", ldots: "…", cdots: "…", dots: "…", quad: " ", qquad: " ", Rightarrow: "⇒",
    lvert: "|", rvert: "|", lVert: "‖", rVert: "‖", cos: "cos", sin: "sin", log: "log", ln: "ln",
    max: "max", min: "min", det: "det", left: "", right: "", displaystyle: "", ast: "*",
  };
  U.texPlain = function (tex) {
    let s = String(tex).replace(/\{,\}/g, ",").replace(/\\[,;:! ]/g, " ").replace(/\\%/g, "%");
    let prev;
    do {
      prev = s;
      s = s.replace(/\\d?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, "($1)/($2)")
        .replace(/\\sqrt\s*(?:\[([^\]]*)\])?\s*\{([^{}]*)\}/g, "√($2)")
        .replace(/\\(?:text|mathrm|begin|end|operatorname)\{([^{}]*)\}/g, " ")
        .replace(/([_^])\{([^{}]*)\}/g, "$2");
    } while (s !== prev);
    return s.replace(/\\([A-Za-z]+)/g, (m, k) => (k in TEX_SYM ? TEX_SYM[k] : " "))
      .replace(/[{}\\_^&]/g, "").replace(/\s+/g, " ").trim();
  };

  U.plain = function (text) {
    return U.parseRich(text).map((s) => (s.tex ? U.texPlain(s.text) : s.text)).join("");
  };

  U.el = function (tag, attrs, html) {
    const node = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach((k) => {
      if (k === "class") node.className = attrs[k];
      else if (k === "dataset") Object.assign(node.dataset, attrs[k]);
      else if (k.startsWith("on") && typeof attrs[k] === "function") node.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] != null) node.setAttribute(k, attrs[k]);
    });
    if (html != null) node.innerHTML = html;
    return node;
  };

  U.qs = (sel, root) => (root || document).querySelector(sel);
  U.qsa = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  /* Аккаунтқа тәуелді localStorage кілті: кірген пайдаланушыда «кілт@id»,
     қонақта — базалық кілт. Прогресс пен тест нәтижелері әр аккаунтқа жеке. */
  U.userKey = function (base) {
    let uid = null;
    try {
      if (window.Account && Account.current) {
        const u = Account.current();
        uid = u && u.id ? u.id : null;
      }
    } catch (e) { /* ignore */ }
    return uid ? base + "@" + uid : base;
  };

  /* ---------- форматтау ---------- */
  U.fmt = function (x, d) {
    if (typeof x !== "number" || !isFinite(x)) return "—";
    d = d == null ? 6 : d;
    let s = x.toFixed(d);
    if (s.indexOf(".") !== -1) s = s.replace(/0+$/, "").replace(/\.$/, "");
    if (s === "-0") s = "0";
    return s.replace(".", ",");
  };
  U.sci = function (x) {
    if (typeof x !== "number" || !isFinite(x) || x === 0) return U.fmt(x, 6);
    const e = Math.floor(Math.log10(Math.abs(x)));
    const m = x / Math.pow(10, e);
    return `${U.fmt(m, 4)}·10<sup>${e}</sup>`;
  };
  U.num = function (s) {
    const t = String(s).trim().replace(/\s+/g, "").replace(",", ".");
    if (!t) return NaN;
    return Number(t);
  };

  /* ---------- тост ---------- */
  let toastTimer = null;
  U.toast = function (msg) {
    const t = document.getElementById("toast");
    if (!t) return;
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 2200);
  };

  U.copyText = function (text, okMsg) {
    const done = () => U.toast(okMsg || "Көшірілді");
    const fallback = () => {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.cssText = "position:fixed;left:-9999px;top:0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); done(); } catch (e) { U.toast("Көшіру мүмкін болмады"); }
      ta.remove();
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else fallback();
  };

  /* ---------- буферге көшіру ---------- */
  U.copy = function (text) {
    U.copyText(text, "LaTeX көшірілді: " + (text.length > 46 ? text.slice(0, 46) + "…" : text));
  };

  /* ---------- KaTeX ---------- */
  U.tex = function (tex, displayMode) {
    if (!window.katex) return `<code>${U.esc(tex)}</code>`;
    try {
      return katex.renderToString(tex, {
        displayMode: !!displayMode, throwOnError: true,
        strict: false, trust: false, output: "htmlAndMathml",
      });
    } catch (err) {
      console.warn("KaTeX:", err.message, "\n  tex:", tex);
      return `<code class="tex-fallback" title="${U.esc(err.message)}">${U.esc(tex)}</code>`;
    }
  };

  window.U = U;
})();
