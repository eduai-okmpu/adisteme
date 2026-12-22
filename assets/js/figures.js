/* figures.js — кітаптағы 25 суреттің интерактивті SVG виджеттері.
   Сыртқы кітапханасыз: графиктер, блок-схемалар, геометриялық схемалар.
   Әр виджетте: параметр басқару, сүйреу, масштабтау/жылжыту, көрсеткіштер,
   «Түпнұсқа сурет» ауыстырғышы. */
(function () {
  "use strict";

  const NS = "http://www.w3.org/2000/svg";
  const C = {
    ink: "#17202C", ink2: "#33404E", muted: "#6B7785", grid: "#E8E1D3", hair: "#DDD5C6",
    gold: "#A98548", goldD: "#8E6C36", goldSoft: "#F4EBD6", goldL: "#EBD5A6",
    teal: "#2F6F68", tealD: "#1F5C56", tealSoft: "#DCEBE7",
    terra: "#A65A3A", terraD: "#8B4227", terraSoft: "#F6E0D5",
    navy: "#1E3144", slate: "#2C4A5E", green: "#4C8A5F", red: "#B4472E",
    paper: "#FCFBF7", card: "#FFFDF9", soft: "#F6F2E9", violet: "#7A5C9E", blue: "#2C6E9B"
  };
  const SUP = { "-": "⁻", "+": "⁺", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
  const SUBD = { "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄", "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉" };
  function sup(n) { return String(n).split("").map((c) => SUP[c] || c).join(""); }
  function sub(n) { return String(n).split("").map((c) => SUBD[c] || c).join(""); }
  function num(x, d) { return U.fmt(x, d == null ? 4 : d); }
  function sci(x, d) {
    if (typeof x !== "number" || !isFinite(x)) return "—";
    const a = Math.abs(x);
    if (a === 0) return "0";
    const dd = d == null ? 4 : d;
    // бекітілген жазба тек айтарлықтай цифрлар сақталғанда ғана (әйтпесе «0,00» шығады)
    if (a >= Math.pow(10, -dd) && a < 1e4) return U.fmt(x, dd);
    const e = Math.floor(Math.log10(a) + 1e-12);
    const m = x / Math.pow(10, e);
    return U.fmt(m, d == null ? 2 : d) + "·10" + sup(e);
  }
  function pow10(e) { return "10" + sup(e); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function log10(x) { return Math.log(x) / Math.LN10; }

  /* ---------- DOM/SVG көмекшілері ---------- */
  function S(tag, attrs, parent) {
    const el = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) {
      const v = attrs[k];
      if (v != null && v !== false) el.setAttribute(k, v);
    }
    if (parent) parent.appendChild(el);
    return el;
  }
  function txtStyle(a) {
    let st = "";
    if (a.fill) st += "fill:" + a.fill + ";";
    if (a.size) st += "font-size:" + a.size + "px;";
    if (a.weight) st += "font-weight:" + a.weight + ";";
    if (a.font) st += "font-family:" + a.font + ";";
    return st;
  }
  /* SVG мәтіні: CSS ережесінен басым болу үшін түс/өлшем inline style арқылы */
  function T(parent, x, y, str, attrs) {
    const a = Object.assign({ x, y, "text-anchor": "middle", "dominant-baseline": "middle" }, attrs || {});
    const st = txtStyle(a);
    ["fill", "size", "weight", "font"].forEach((k) => delete a[k]);
    const el = S("text", a, parent);
    if (st) el.setAttribute("style", st);
    el.textContent = str;
    return el;
  }
  function el(tag, cls, html) {
    const d = document.createElement(tag);
    if (cls) d.className = cls;
    if (html != null) d.innerHTML = html;
    return d;
  }

  /* ---------- сандық әдістер (кітап мысалдары үшін) ---------- */
  const fBis = (x) => x * x * x - x - 2;            // 2–5-тараулардағы негізгі функция
  const fpBis = (x) => 3 * x * x - 1;
  const fIso = (x) => x * x * x - 3 * x + 1;        // 2.1-сурет
  const fBad = (x) => x * x * x - 2 * x + 2;        // 4.3-сурет
  const fpBad = (x) => 3 * x * x - 2;
  const XI = 1.5213797068045676;                    // x³ − x − 2 = 0 түбірі
  function bisSeq(f, a, b, n) {
    const rows = [];
    for (let k = 0; k < n; k++) {
      const c = (a + b) / 2, fa = f(a), fb = f(b), fc = f(c);
      const row = { k: k + 1, a, b, c, fa, fb, fc, len: b - a };
      rows.push(row);
      if (fa * fc < 0) b = c; else a = c;
    }
    return rows;
  }
  function chordSeq(f, a, b, n) {
    const rows = [];
    let fb = f(b);
    for (let k = 0; k < n; k++) {
      const fa = f(a);
      const c = a - fa * (b - a) / (fb - fa);
      rows.push({ k: k + 1, a, b, c, fa, fb });
      a = c;
    }
    return rows;
  }
  function newtSeq(f, fp, x0, n) {
    const xs = [x0];
    let x = x0;
    for (let k = 0; k < n; k++) {
      const d = fp(x);
      if (!isFinite(d) || Math.abs(d) < 1e-14) break;
      x = x - f(x) / d;
      if (!isFinite(x) || Math.abs(x) > 1e6) { xs.push(NaN); break; }
      xs.push(x);
    }
    return xs;
  }
  function combSeq(f, fp, a, b, n) {
    const rows = [];
    for (let k = 0; k < n; k++) {
      const fa = f(a), fb = f(b);
      const an = a - fa * (b - a) / (fb - fa);
      const bn = b - fb / fp(b);
      rows.push({ k: k + 1, a, b, an, bn, mid: (an + bn) / 2 });
      a = an; b = bn;
    }
    return rows;
  }
  function runBis(f, a, b, n) { // соңғы [a,b] және c-лар
    const cs = [];
    for (let k = 0; k < n; k++) {
      const c = (a + b) / 2;
      cs.push(c);
      if (f(a) * f(c) < 0) b = c; else a = c;
    }
    return { cs, a, b };
  }
  function genTicks(min, max, n) {
    const span = max - min;
    if (!(span > 0) || !isFinite(span)) return [min];
    const raw = span / (n || 6);
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const norm = raw / mag;
    const step = (norm < 1.5 ? 1 : norm < 3 ? 2.5 : norm < 7 ? 5 : 10) * mag;
    const start = Math.ceil(min / step - 1e-9) * step;
    const out = [];
    for (let t = start, i = 0; t <= max + step * 1e-7 && i < 60; t += step, i++) {
      out.push(Math.abs(t) < step * 1e-9 ? 0 : +t.toPrecision(12));
    }
    return out;
  }
  function stepDecimals(step) {
    if (!(step > 0) || !isFinite(step)) return 2;
    let d = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
    d = Math.min(d, 8);
    // 2.5 тәрізді қадамдарға қосымша ондық белгі қажет
    const s = step * Math.pow(10, d);
    if (Math.abs(s - Math.round(s)) > 1e-6 && d < 8) d += 1;
    return d;
  }
  function tickText(t, d) {
    if (t === 0) return "0";
    if (Math.abs(t) >= 1e5) return sci(t, 1);
    return U.fmt(t, d);
  }

  /* ==========================================================================
     Plot — интерактивті график: домен, тор, белгілер, сызықтар, сүйреу,
     дөңгелекпен масштабтау, жылжыту, екі рет басу — бастапқы көрініс.
     ========================================================================== */
  let UID = 0;
  class Plot {
    constructor(host, dom, opt) {
      opt = opt || {};
      this.id = "pl" + (++UID);
      this.w = opt.w || 720;
      this.h = opt.h || 400;
      this.pad = Object.assign({ l: 58, r: 22, t: 30, b: 48 }, opt.pad || {});
      this.pw = this.w - this.pad.l - this.pad.r;
      this.ph = this.h - this.pad.t - this.pad.b;
      this.home = { x0: dom.x0, x1: dom.x1, y0: dom.y0, y1: dom.y1 };
      this.v = { x0: dom.x0, x1: dom.x1, y0: dom.y0, y1: dom.y1 };
      this.zoomable = opt.zoom !== false;
      this.onPick = opt.onPick || null;
      this.axis = { xlabel: "", ylabel: "", xticks: null, yticks: null, xfmt: null, yfmt: null, grid: true, xd: null, yd: null };
      this.render = null;
      this._mk = {};
      const svg = this.svg = S("svg", { viewBox: `0 0 ${this.w} ${this.h}`, class: "w-svg", preserveAspectRatio: "xMidYMid meet", role: "img" }, host);
      const defs = S("defs", {}, svg);
      this.clipId = this.id + "-clip";
      const cp = S("clipPath", { id: this.clipId }, defs);
      S("rect", { x: this.pad.l - 3, y: this.pad.t - 14, width: this.pw + 6, height: this.ph + 20 }, cp);
      this.gGrid = S("g", {}, svg);
      this.gAx = S("g", {}, svg);
      this.gDyn = S("g", { "clip-path": `url(#${this.clipId})` }, svg);
      this.gTop = S("g", {}, svg);
      this._bind();
    }
    X(x) { return this.pad.l + (x - this.v.x0) / (this.v.x1 - this.v.x0) * this.pw; }
    Y(y) { return this.pad.t + (this.v.y1 - y) / (this.v.y1 - this.v.y0) * this.ph; }
    invX(px) { return this.v.x0 + (px - this.pad.l) / this.pw * (this.v.x1 - this.v.x0); }
    invY(py) { return this.v.y1 - (py - this.pad.t) / this.ph * (this.v.y1 - this.v.y0); }
    cfg(a) { Object.assign(this.axis, a || {}); return this; }
    pt(evt) {
      const m = this.svg.getScreenCTM();
      let px = 0, py = 0;
      if (m) {
        const p = this.svg.createSVGPoint();
        p.x = evt.clientX; p.y = evt.clientY;
        const q = p.matrixTransform(m.inverse());
        px = q.x; py = q.y;
      }
      return { px, py, x: this.invX(px), y: this.invY(py) };
    }
    /* ---- стиль ---- */
    st(o, defStroke) {
      o = o || {};
      const a = { fill: o.fill || "none" };
      const stroke = o.stroke === undefined ? defStroke : o.stroke;
      if (stroke) { a.stroke = stroke; a["stroke-width"] = o.w == null ? 2.2 : o.w; }
      if (o.dash) a["stroke-dasharray"] = o.dash;
      if (o.op != null) a.opacity = o.op;
      if (o.cap) a["stroke-linecap"] = o.cap;
      if (o.join) a["stroke-linejoin"] = o.join;
      if (o.cls) a.class = o.cls;
      if (o.style) a.style = o.style;
      return a;
    }
    /* ---- примитивтер (gDyn ішінде, клиптелген) ---- */
    path(d, o, parent) { return S("path", Object.assign({ d }, this.st(o, C.slate)), parent || this.gDyn); }
    line(x1, y1, x2, y2, o) {
      o = o || {};
      return S("line", Object.assign({ x1: this.X(x1), y1: this.Y(y1), x2: this.X(x2), y2: this.Y(y2) }, this.st(o, C.muted)), this.gDyn);
    }
    pline(pts, o) { // экрандық px нүктелер тізбегі
      let d = "";
      pts.forEach((p, i) => { d += (i ? "L" : "M") + p[0].toFixed(2) + " " + p[1].toFixed(2); });
      return this.path(d, o);
    }
    seg(pts, o) {
      if (pts.length < 2) return null;
      return this.pline(pts.map((p) => [this.X(p[0]), this.Y(p[1])]), o);
    }
    curve(fn, o) {
      o = o || {};
      const a = Math.max(this.v.x0, o.x0 == null ? -Infinity : o.x0);
      const b = Math.min(this.v.x1, o.x1 == null ? Infinity : o.x1);
      if (!(b > a)) return null;
      const n = o.n || 280;
      const parts = [];
      let cur = [], lastPy = null;
      for (let i = 0; i <= n; i++) {
        const x = a + (b - a) * i / n, y = fn(x);
        if (!isFinite(y)) { if (cur.length) { parts.push(cur); cur = []; } lastPy = null; continue; }
        const px = this.X(x), py = this.Y(y);
        if (lastPy != null && Math.abs(py - lastPy) > this.ph * 1.6) { parts.push(cur); cur = []; }
        cur.push([px, py]); lastPy = py;
      }
      if (cur.length) parts.push(cur);
      const g = S("g", o.cls ? { class: o.cls } : {}, this.gDyn);
      let made = null;
      parts.forEach((pts) => {
        let d = "";
        pts.forEach((p, i) => { d += (i ? "L" : "M") + p[0].toFixed(2) + " " + p[1].toFixed(2); });
        const at = Object.assign({}, o); delete at.cls; delete at.x0; delete at.x1; delete at.n;
        made = S("path", Object.assign({ d }, this.st(at, C.slate)), g);
      });
      return made || g;
    }
    dot(x, y, o) {
      o = o || {};
      if (!isFinite(x) || !isFinite(y)) return null;
      return S("circle", { cx: this.X(x), cy: this.Y(y), r: o.r == null ? 5 : o.r, fill: o.fill || C.slate, stroke: o.stroke === undefined ? C.card : o.stroke, "stroke-width": o.w == null ? 1.6 : o.w, opacity: o.op == null ? 1 : o.op }, o.parent || this.gDyn);
    }
    rect(x0, x1, y0, y1, o) {
      o = o || {};
      const a = { fill: o.fill || C.tealSoft };
      if (o.stroke) { a.stroke = o.stroke; a["stroke-width"] = o.w || 1; }
      if (o.op != null) a.opacity = o.op;
      if (o.rx != null) a.rx = o.rx;
      if (o.dash) a["stroke-dasharray"] = o.dash;
      if (o.cls) a.class = o.cls;
      return S("rect", Object.assign({ x: this.X(x0), y: this.Y(y1), width: Math.max(0, this.X(x1) - this.X(x0)), height: Math.max(0, this.Y(y0) - this.Y(y1)) }, a), o.parent || this.gDyn);
    }
    band(x0, x1, o) { // графиктің бүкіл биіктігіне тік жолақ
      o = o || {};
      const px0 = clamp(this.X(Math.min(x0, x1)), this.pad.l - 2, this.pad.l + this.pw + 2);
      const px1 = clamp(this.X(Math.max(x0, x1)), this.pad.l - 2, this.pad.l + this.pw + 2);
      return S("rect", { x: px0, y: this.pad.t, width: Math.max(0, px1 - px0), height: this.ph, fill: o.fill || C.goldSoft, opacity: o.op == null ? 0.7 : o.op }, o.parent || this.gDyn);
    }
    hband(y0, y1, o) {
      o = o || {};
      const py1 = clamp(this.Y(Math.max(y0, y1)), this.pad.t - 2, this.pad.t + this.ph + 2);
      const py0 = clamp(this.Y(Math.min(y0, y1)), this.pad.t - 2, this.pad.t + this.ph + 2);
      return S("rect", { x: this.pad.l, y: py0, width: this.pw, height: Math.max(0, py1 - py0), fill: o.fill || C.tealSoft, opacity: o.op == null ? 0.6 : o.op }, o.parent || this.gDyn);
    }
    vline(x, o) { return this.line(x, this.v.y0, x, this.v.y1, Object.assign({ w: 1.4, stroke: C.muted, dash: "5 4" }, o)); }
    hline(y, o) { return this.line(this.v.x0, y, this.v.x1, y, Object.assign({ w: 1.4, stroke: C.muted, dash: "5 4" }, o)); }
    /* ---- жоғарғы қабат: жапсырмалар мен тұтқалар (клипсіз) ---- */
    label(x, y, str, o) {
      o = o || {};
      const px = this.X(x) + (o.dx || 0), py = this.Y(y) + (o.dy || 0);
      const a = { "text-anchor": o.anchor || "middle", class: o.cls || "lbl" };
      if (o.fill) a.fill = o.fill;
      if (o.size) a.size = o.size;
      if (o.weight) a.weight = o.weight;
      return T(this.gTop, px, py, str, a);
    }
    labelPx(px, py, str, o) {
      o = o || {};
      const a = { "text-anchor": o.anchor || "middle", class: o.cls || "lbl" };
      if (o.fill) a.fill = o.fill;
      if (o.size) a.size = o.size;
      if (o.weight) a.weight = o.weight;
      return T(this.gTop, px, py, str, a);
    }
    tag(x, y, str, o) { // ақшыл фонды жапсырма
      o = o || {};
      const px = this.X(x) + (o.dx || 0), py = this.Y(y) + (o.dy || 0);
      const size = o.size || 11.5, wpx = str.length * size * 0.58 + 12, hpx = size + 9;
      const ax = o.anchor || "middle";
      const rx = ax === "start" ? px - 5 : ax === "end" ? px - wpx + 5 : px - wpx / 2;
      const g = S("g", {}, this.gTop);
      S("rect", { x: rx, y: py - hpx / 2, width: wpx, height: hpx, rx: 5, fill: o.bg || "rgba(252,251,247,.92)", stroke: o.stroke || C.hair, "stroke-width": 1 }, g);
      T(g, px, py + 0.5, str, { fill: o.fill || C.ink2, size, weight: o.weight || 600, "text-anchor": ax });
      return g;
    }
    arrow(x1, y1, x2, y2, o) {
      o = o || {};
      const col = o.stroke || C.gold;
      const mk = this.marker(col);
      const ln = this.line(x1, y1, x2, y2, o);
      ln.setAttribute("marker-end", `url(#${mk})`);
      return ln;
    }
    marker(color) {
      const key = String(color).replace(/[^a-z0-9]/gi, "");
      if (this._mk[key]) return this._mk[key];
      const id = this.id + "-m" + key;
      const defs = this.svg.querySelector("defs");
      const m = S("marker", { id, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" }, defs);
      S("path", { d: "M0 1 L9 5 L0 9 z", fill: color }, m);
      this._mk[key] = id;
      return id;
    }
    /* ---- тұтқалар (сүйреу) ---- */
    handle(x, y, o) {
      o = o || {};
      const g = S("g", { class: "handle", "data-drag": "1", style: "cursor:grab" }, this.gTop);
      S("circle", { cx: this.X(x), cy: this.Y(y), r: o.ring || 12, fill: "transparent" }, g);
      S("circle", { cx: this.X(x), cy: this.Y(y), r: o.r || 7, fill: o.fill || C.card, stroke: o.color || C.gold, "stroke-width": 2.6 }, g);
      if (o.inner) S("circle", { cx: this.X(x), cy: this.Y(y), r: 2.4, fill: o.color || C.gold }, g);
      g._pt = { x, y };
      return g;
    }
    bindDrag(el, o) {
      el.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 && e.pointerType === "mouse") return;
        e.stopPropagation();
        e.preventDefault();
        try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        if (o.start) o.start(e);
        const move = (ev) => {
          const q = this.pt(ev);
          const x = o.axis === "y" ? 0 : q.x, y = o.axis === "x" ? 0 : q.y;
          if (o.move) o.move(x, y, ev, q);
        };
        const up = (ev) => {
          el.removeEventListener("pointermove", move);
          el.removeEventListener("pointerup", up);
          el.removeEventListener("pointercancel", up);
          if (o.end) o.end(ev);
        };
        el.addEventListener("pointermove", move);
        el.addEventListener("pointerup", up);
        el.addEventListener("pointercancel", up);
      });
    }
    /* ---- тор, осьтер ---- */
    _ticks(min, max, explicit, count) {
      if (explicit && explicit.length) {
        const inr = explicit.filter((t) => t >= min - 1e-9 && t <= max + 1e-9);
        if (inr.length >= 2 || (!inr.length && (max - min) < 32)) return { ticks: inr, explicit: true };
      }
      return { ticks: genTicks(min, max, count || 6), explicit: false };
    }
    drawAxes() {
      const p = this, v = p.v, a = p.axis, pad = p.pad;
      const xt = a.noX ? { ticks: [], explicit: true } : p._ticks(v.x0, v.x1, a.xticks, 7);
      const yt = a.noY ? { ticks: [], explicit: true } : p._ticks(v.y0, v.y1, a.yticks, 5);
      const stepX = xt.ticks.length > 1 ? Math.abs(xt.ticks[1] - xt.ticks[0]) : (v.x1 - v.x0) / 6;
      const stepY = yt.ticks.length > 1 ? Math.abs(yt.ticks[1] - yt.ticks[0]) : (v.y1 - v.y0) / 5;
      const dX = a.xd != null ? a.xd : (xt.explicit ? stepDecimals(stepX) : Math.max(0, stepDecimals(stepX)));
      const dY = a.yd != null ? a.yd : (yt.explicit ? stepDecimals(stepY) : Math.max(0, stepDecimals(stepY)));
      const fx = a.xfmt || ((t) => tickText(t, dX));
      const fy = a.yfmt || ((t) => tickText(t, dY));
      if (a.grid !== false) {
        xt.ticks.forEach((t) => {
          const px = p.X(t);
          if (px < pad.l - 0.5 || px > pad.l + p.pw + 0.5) return;
          S("line", { x1: px, y1: pad.t, x2: px, y2: pad.t + p.ph, class: "grid" }, p.gGrid);
        });
        yt.ticks.forEach((t) => {
          const py = p.Y(t);
          if (py < pad.t - 0.5 || py > pad.t + p.ph + 0.5) return;
          S("line", { x1: pad.l, y1: py, x2: pad.l + p.pw, y2: py, class: "grid" }, p.gGrid);
        });
      }
      // ось сызықтары
      const hasX0 = v.y0 <= 0 && v.y1 >= 0, hasY0 = v.x0 <= 0 && v.x1 >= 0;
      const yA = hasX0 ? p.Y(0) : pad.t + p.ph, xA = hasY0 && !a.noY ? p.X(0) : pad.l;
      S("line", { x1: pad.l, y1: yA, x2: pad.l + p.pw, y2: yA, class: "ax" }, p.gAx);
      if (!a.noY) S("line", { x1: xA, y1: pad.t, x2: xA, y2: pad.t + p.ph, class: "ax" }, p.gAx);
      // белгілер
      xt.ticks.forEach((t) => {
        const px = p.X(t);
        if (px < pad.l - 1 || px > pad.l + p.pw + 1) return;
        S("line", { x1: px, y1: yA, x2: px, y2: yA + 4, stroke: C.muted, "stroke-width": 1.1 }, p.gAx);
        const anchor = px < pad.l + 12 ? "start" : px > pad.l + p.pw - 12 ? "end" : "middle";
        const lab = fx(t);
        if (lab !== "") T(p.gAx, px, pad.t + p.ph + 17, lab, { "text-anchor": anchor, fill: C.muted, size: 11.5 });
      });
      yt.ticks.forEach((t) => {
        const py = p.Y(t);
        if (py < pad.t - 1 || py > pad.t + p.ph + 1) return;
        S("line", { x1: xA - 4, y1: py, x2: xA, y2: py, stroke: C.muted, "stroke-width": 1.1 }, p.gAx);
        T(p.gAx, pad.l - 8, py, fy(t), { "text-anchor": "end", fill: C.muted, size: 11.5 });
      });
      if (a.xlabel) T(p.gAx, pad.l + p.pw, p.h - 9, a.xlabel, { "text-anchor": "end", fill: C.muted, size: 12 });
      if (a.ylabel) T(p.gAx, pad.l - 8, pad.t - 15, a.ylabel, { "text-anchor": "start", fill: C.muted, size: 12 });
    }
    clear() {
      [this.gDyn, this.gTop].forEach((g) => { while (g.firstChild) g.removeChild(g.firstChild); });
    }
    refresh() {
      this.clear();
      [this.gGrid, this.gAx].forEach((g) => { while (g.firstChild) g.removeChild(g.firstChild); });
      this.drawAxes();
      if (this.render) this.render(this);
    }
    resetView() { this.v = { x0: this.home.x0, x1: this.home.x1, y0: this.home.y0, y1: this.home.y1 }; this.refresh(); }
    /* ---- масштабтау, жылжыту, басу ---- */
    _bind() {
      const svg = this.svg;
      if (this.zoomable) {
        svg.addEventListener("wheel", (e) => {
          e.preventDefault();
          const q = this.pt(e);
          const k = e.deltaY > 0 ? 1.14 : 1 / 1.14;
          this.zoomAt(q.x, q.y, k);
        }, { passive: false });
        svg.addEventListener("dblclick", (e) => { e.preventDefault(); this.resetView(); });
      }
      let pan = null;
      svg.addEventListener("pointerdown", (e) => {
        if (e.target.closest && e.target.closest("[data-drag]")) return;
        if (e.pointerType === "mouse" && e.button !== 0) return;
        if (!this.zoomable && !this.onPick) return;
        const q = this.pt(e);
        pan = { px: q.px, py: q.py, sx: q.px, sy: q.py, v: Object.assign({}, this.v), moved: false, id: e.pointerId };
        try { svg.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        if (this.zoomable) svg.style.cursor = "grabbing";
      });
      svg.addEventListener("pointermove", (e) => {
        if (!pan || e.pointerId !== pan.id) return;
        const q = this.pt(e);
        const dx = q.px - pan.px, dy = q.py - pan.py;
        if (Math.abs(q.px - pan.sx) + Math.abs(q.py - pan.sy) > 3) pan.moved = true;
        if (this.zoomable && pan.moved) {
          const sx = (pan.v.x1 - pan.v.x0) / this.pw, sy = (pan.v.y1 - pan.v.y0) / this.ph;
          this.v.x0 = pan.v.x0 - dx * sx; this.v.x1 = pan.v.x1 - dx * sx;
          this.v.y0 = pan.v.y0 + dy * sy; this.v.y1 = pan.v.y1 + dy * sy;
          this.refresh();
        }
      });
      const end = (e) => {
        if (!pan) return;
        const wasClick = !pan.moved;
        pan = null;
        if (this.zoomable) svg.style.cursor = "";
        if (wasClick && this.onPick && e.type === "pointerup") {
          const q = this.pt(e);
          if (q.px >= this.pad.l && q.px <= this.pad.l + this.pw && q.py >= this.pad.t - 8 && q.py <= this.pad.t + this.ph + 8) this.onPick(q.x, q.y);
        }
      };
      svg.addEventListener("pointerup", end);
      svg.addEventListener("pointercancel", end);
    }
    zoomAt(x, y, k) {
      const v = this.v, h = this.home;
      const hsx = h.x1 - h.x0, hsy = h.y1 - h.y0;
      const nsx = clamp((v.x1 - v.x0) * k, hsx * 0.04, hsx * 30);
      const nsy = clamp((v.y1 - v.y0) * k, hsy * 0.04, hsy * 30);
      const rx = (x - v.x0) / (v.x1 - v.x0), ry = (y - v.y0) / (v.y1 - v.y0);
      v.x0 = x - rx * nsx; v.x1 = v.x0 + nsx;
      v.y0 = y - ry * nsy; v.y1 = v.y0 + nsy;
      this.refresh();
    }
  }

  /* ==========================================================================
     Виджет қабықшасы: көрсеткіштер, басқару панелі, «Түпнұсқа сурет»
     ========================================================================== */
  function makeCtx(stage, info) {
    info = info || {};
    const fig = stage.closest("figure.fig");
    const w = el("div", "figw");
    stage.appendChild(w);
    const plotHost = el("div", "w-plot");
    w.appendChild(plotHost);
    const readEl = el("div", "w-read");
    readEl.hidden = true;
    w.appendChild(readEl);
    const noteEl = el("div", "w-note");
    noteEl.hidden = true;
    w.appendChild(noteEl);
    const ctrlEl = el("div", "w-ctrl");
    w.appendChild(ctrlEl);
    let origImg = null;
    const chips = {};
    const ctx = {
      fig, w, plotHost, readEl, noteEl, ctrlEl, chips,
      host() { return plotHost; },
      plot(dom, opt) { return new Plot(plotHost, dom, opt); },
      chipsDef(defs) {
        readEl.hidden = false;
        defs.forEach((d) => {
          const chip = el("span", "w-chip" + (d.cls ? " " + d.cls : ""));
          chip.appendChild(el("span", "k", U.esc(d.l || "")));
          const vv = el("span", "v", d.v == null ? "—" : d.v);
          chip.appendChild(vv);
          readEl.appendChild(chip);
          chips[d.k] = { chip, v: vv };
        });
        return ctx;
      },
      set(k, val, cls) {
        const c = chips[k];
        if (!c) return;
        c.v.textContent = val;
        if (cls !== undefined) c.chip.className = "w-chip" + (cls ? " " + cls : "");
      },
      note(html) {
        if (!html) { noteEl.hidden = true; noteEl.innerHTML = ""; }
        else { noteEl.hidden = false; noteEl.innerHTML = html; }
        return ctx;
      },
      btn(label, fn, cls, parent) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "w-btn" + (cls ? " " + cls : "");
        b.innerHTML = label;
        b.addEventListener("click", (e) => { e.preventDefault(); fn(e); });
        (parent || ctrlEl).appendChild(b);
        return b;
      },
      slider(o) {
        const wrap = el("span", "w-sl");
        const lab = document.createElement("label");
        const id = "wsl" + (++UID);
        const fmt = o.fmt || ((v) => U.fmt(v, 2));
        lab.setAttribute("for", id);
        const render = (v) => { lab.innerHTML = (o.label || "") + " = <b>" + fmt(v) + "</b>"; };
        const inp = document.createElement("input");
        inp.type = "range"; inp.id = id;
        inp.min = o.min; inp.max = o.max; inp.step = o.step == null ? 0.01 : o.step;
        inp.value = o.value;
        inp.setAttribute("aria-label", (o.aria || o.label || "").replace(/<[^>]+>/g, ""));
        inp.addEventListener("input", () => { const v = Number(inp.value); render(v); o.onInput(v); });
        wrap.appendChild(lab); wrap.appendChild(inp);
        (o.parent || ctrlEl).appendChild(wrap);
        render(Number(o.value));
        return {
          el: wrap, input: inp,
          get() { return Number(inp.value); },
          set(v) { inp.value = v; render(Number(v)); }
        };
      },
      seg(items, value, onPick, parent) {
        const box = el("div", "w-seg");
        const btns = [];
        items.forEach((it) => {
          const b = document.createElement("button");
          b.type = "button"; b.textContent = it.l;
          b.addEventListener("click", () => { set(it.v); onPick(it.v); });
          box.appendChild(b); btns.push({ b, v: it.v });
        });
        function set(v) { btns.forEach((o) => o.b.classList.toggle("on", o.v === v)); }
        set(value);
        (parent || ctrlEl).appendChild(box);
        return { el: box, set };
      },
      spacer() { const s = el("span", "w-spacer"); ctrlEl.appendChild(s); return s; },
      orig() {
        ctx.spacer();
        const b = ctx.btn("Түпнұсқа сурет", () => {
          const on = !fig.classList.contains("show-orig");
          if (on) {
            if (!origImg) {
              origImg = document.createElement("img");
              origImg.className = "fig-orig";
              origImg.alt = info.alt || "";
              origImg.loading = "lazy";
              origImg.src = info.src || "";
              stage.appendChild(origImg);
            }
            fig.classList.add("show-orig");
          } else fig.classList.remove("show-orig");
          b.classList.toggle("on", on);
          b.textContent = on ? "◂ Интерактивті нұсқа" : "Түпнұсқа сурет";
        }, "sm ghost w-orig-btn");
        return b;
      }
    };
    return ctx;
  }

  /* Ойнату батырмасы: stepFn әр қадамда state-ті жаңартып, «әлі жалғасады» болса true қайтарады */
  function addPlay(ctx, stepFn, o) {
    o = o || {};
    let timer = null;
    const btn = ctx.btn("▶ Ойнату", toggle, o.cls == null ? "primary" : o.cls);
    function stop() {
      if (timer) { clearInterval(timer); timer = null; }
      btn.textContent = "▶ Ойнату"; btn.classList.remove("on");
    }
    function toggle() {
      if (timer) { stop(); return; }
      if (o.atEnd && o.atEnd() && o.reset) o.reset();
      btn.textContent = "⏸ Тоқтату"; btn.classList.add("on");
      let more = false;
      try { more = stepFn(); } catch (err) { more = false; }
      if (!more) { stop(); return; }
      timer = setInterval(() => { if (stepFn() === false) stop(); }, o.ms || 850);
    }
    return { btn, stop, isPlaying: () => !!timer };
  }

  /* ---------- блок-схемалар үшін кішкентай SVG қозғалтқышы ---------- */
  const NODE_STYLES = {
    dark: { fill: "#1E3144", stroke: "#1E3144", color: "#F6F1E6" },
    light: { fill: "#F6F2E9", stroke: "#C9BFAE", color: "#17202C" },
    dec: { fill: "#EAF2F0", stroke: "#2F6F68", color: "#17202C" },
    gold: { fill: "#FBF6EC", stroke: "#B0925A", color: "#17202C" },
    warn: { fill: "#F7E7DE", stroke: "#D8A58F", color: "#8B4227" },
    teal: { fill: "#DCEBE7", stroke: "#2F6F68", color: "#17202C" }
  };
  const FLOW_COL = { ink: "#8792A0", teal: C.teal, gold: C.gold, terra: C.terra };
  function flowScene(host, o) {
    host.innerHTML = "";
    const uid = ++UID;
    const svg = S("svg", { viewBox: `0 0 ${o.w} ${o.h}`, class: "w-svg w-flow", role: "img" }, host);
    const defs = S("defs", {}, svg);
    const mk = {};
    Object.keys(FLOW_COL).forEach((k) => {
      const id = `fl${uid}-${k}`;
      const m = S("marker", { id, viewBox: "0 0 10 10", refX: 8.6, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" }, defs);
      S("path", { d: "M0 1.4 L9 5 L0 8.6 z", fill: FLOW_COL[k] }, m);
      mk[k] = id;
    });
    const gE = S("g", {}, svg);
    const gN = S("g", {}, svg);
    const edgeEls = {}, nodeEls = {};
    (o.edges || []).forEach((e) => {
      const kind = e.kind || "ink";
      const p = S("path", {
        d: e.d, fill: "none", stroke: FLOW_COL[kind], "stroke-width": e.w || 1.9,
        "stroke-linecap": "round", class: "flow-edge", "data-id": e.id
      }, gE);
      if (!e.noArrow) p.setAttribute("marker-end", `url(#${mk[kind]})`);
      if (e.dash) p.setAttribute("stroke-dasharray", e.dash);
      edgeEls[e.id] = p;
      if (e.label) {
        const a = { "text-anchor": e.anchor || "middle", fill: kind === "ink" ? C.muted : FLOW_COL[kind], size: e.size || 12.5, weight: 600 };
        if (e.rot) a.transform = `rotate(${e.rot} ${e.lx} ${e.ly})`;
        T(gE, e.lx, e.ly, e.label, a);
      }
    });
    (o.nodes || []).forEach((n) => {
      const stl = NODE_STYLES[n.type || "light"];
      const g = S("g", { class: "node", "data-id": n.id, style: "cursor:pointer" }, gN);
      S("rect", { x: n.x, y: n.y, width: n.w, height: n.h, rx: n.rx == null ? 10 : n.rx, fill: stl.fill, stroke: stl.stroke, "stroke-width": n.sw || (n.type === "dec" ? 1.9 : 1.5) }, g);
      const cx = n.x + n.w / 2, cy = n.y + n.h / 2;
      (n.lines || []).forEach((ln, i) => {
        const dy = ln.dy != null ? ln.dy : (n.lines.length === 1 ? 0 : (i - (n.lines.length - 1) / 2) * (ln.gap || 20));
        T(g, cx + (ln.dx || 0), cy + dy, ln.t, {
          "text-anchor": ln.anchor || "middle", fill: ln.fill || stl.color,
          size: ln.size || n.size || 15, weight: ln.weight == null ? (n.weight || 600) : ln.weight
        });
      });
      nodeEls[n.id] = g;
    });
    return {
      svg, nodeEls, edgeEls,
      active(nodeId, edgeId, done) {
        Object.keys(nodeEls).forEach((id) => {
          const g = nodeEls[id];
          g.classList.toggle("hl", id === nodeId);
          g.classList.toggle("done", !!(done && done[id]));
        });
        Object.keys(edgeEls).forEach((id) => edgeEls[id].classList.toggle("hl", id === edgeId));
      },
      onClick(fn) {
        Object.keys(nodeEls).forEach((id) => nodeEls[id].addEventListener("click", () => fn(id)));
      }
    };
  }

  /* ==========================================================================
     1-тарау: қателіктер теориясы
     ========================================================================== */

  /* 1.1-сурет — жуық санның дәл мәннен ауытқуы */
  function wInterval(ctx) {
    const p = ctx.plot({ x0: 0, x1: 10, y0: -1.15, y1: 1.45 }, { w: 720, h: 250, pad: { l: 36, r: 36, t: 26, b: 36 }, zoom: false });
    p.cfg({ noY: true, grid: false, xticks: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], xfmt: (t) => String(t) });
    let a = 4.0, x = 5.2, L = 2.0; // L — шектік абсолюттік қателік Δₐ
    ctx.chipsDef([
      { k: "a", l: "жуық мән a" }, { k: "x", l: "нақты мән x", cls: "terra" },
      { k: "d", l: "нақты қателік |x − a|", cls: "gold" },
      { k: "w", l: "кесінді ені 2Δₐ" }, { k: "rel", l: "шектік δₐ = Δₐ / a", cls: "teal" },
      { k: "v", l: "x = a ± Δₐ", cls: "teal" }
    ]);
    ctx.note("Көк нүктені (жуық мән <b>a</b>) және қызғылт нүктені (нақты мән <b>x</b>) ось бойымен сүйреңіз, шектік қателік <b>Δₐ</b> мәнін жүргізгішпен өзгертіңіз. x = a ± Δₐ жазуы дұрыс болуы үшін нақты мән <b>[a − Δₐ; a + Δₐ]</b> кесіндісінде жатуы керек, яғни |x − a| ≤ Δₐ.");
    ctx.slider({ label: "Δₐ", min: 0.2, max: 3, step: 0.1, value: L, fmt: (v) => num(v, 1), onInput: (v) => { L = v; draw(); } });
    function dim(x1, x2, y, color) {
      p.line(x1, y, x2, y, { stroke: color, w: 1.6 });
      const mid = (x1 + x2) / 2;
      p.arrow(mid, y, x1, y, { stroke: color, w: 1.6 });
      p.arrow(mid, y, x2, y, { stroke: color, w: 1.6 });
      p.line(x1, y - 0.1, x1, y + 0.1, { stroke: color, w: 1.6 });
      p.line(x2, y - 0.1, x2, y + 0.1, { stroke: color, w: 1.6 });
    }
    function draw() {
      p.clear();
      const D = Math.abs(x - a), lo = a - L, hi = a + L, inside = D <= L + 1e-9;
      // сенімділік аралығы [a − Δ; a + Δ]
      p.band(lo, hi, { fill: "#DCE6EC", op: 0.85 });
      p.rect(lo, hi, -0.27, 0.27, { fill: "#C4D6E2", op: 0.95 });
      p.line(lo, -0.55, lo, 0.55, { stroke: C.teal, w: 1.6, dash: "4 3" });
      p.line(hi, -0.55, hi, 0.55, { stroke: C.teal, w: 1.6, dash: "4 3" });
      // 2Δ өлшемі
      const yTop = 0.95;
      p.line(lo, 0.55, lo, yTop + 0.08, { stroke: C.slate, w: 1, dash: "3 3", op: 0.6 });
      p.line(hi, 0.55, hi, yTop + 0.08, { stroke: C.slate, w: 1, dash: "3 3", op: 0.6 });
      dim(lo, hi, yTop, C.slate);
      p.label((lo + hi) / 2, yTop, "2Δₐ = " + num(2 * L, 1), { anchor: "middle", dy: -13, fill: C.ink, size: 12.5, weight: 700 });
      // Δ өлшемі
      const yBot = -0.86;
      dim(a, x, yBot, C.gold);
      if (D > 0.05) p.label((a + x) / 2, yBot, "|x − a| = " + num(D, 2), { dy: 17, fill: C.goldD, size: 12.5, weight: 700 });
      // нүктелер
      p.dot(a, 0, { r: 8.5, fill: C.slate });
      p.dot(x, 0, { r: 8.5, fill: C.terra });
      p.label(a, 0, "жуық мән a", { anchor: "middle", dy: 44, fill: C.slate, size: 12.5, weight: 700 });
      p.label(x, 0, "нақты мән x", { anchor: "middle", dy: -46, fill: C.terraD, size: 12.5, weight: 700 });
      const ha = p.handle(a, 0, { fill: C.slate, color: C.card, r: 8.5, ring: 17 });
      const hx = p.handle(x, 0, { fill: C.terra, color: C.card, r: 8.5, ring: 17 });
      p.bindDrag(ha, { axis: "x", move: (v) => { a = clamp(v, 0.9, 9.1); draw(); } });
      p.bindDrag(hx, { axis: "x", move: (v) => { x = clamp(v, 0.4, 9.6); draw(); } });
      ctx.set("a", num(a, 2)); ctx.set("x", num(x, 2)); ctx.set("d", num(D, 2));
      ctx.set("w", num(2 * L, 1)); ctx.set("rel", num(L / a * 100, 1) + " %");
      ctx.set("v", inside ? "орындалады: |x − a| ≤ Δₐ" : "орындалмайды: |x − a| > Δₐ", inside ? "teal" : "terra");
    }
    p.render = draw;
    p.refresh();
  }

  /* 1.2-сурет — салыстырмалы қателіктің шамаға тәуелділігі */
  function wRelative(ctx) {
    let D = 1, a = 10;
    const p = ctx.plot({ x0: 0, x1: 42, y0: 0, y1: 64 }, {
      w: 720, h: 370, pad: { l: 62, r: 24, t: 28, b: 50 },
      onPick: (x) => { a = clamp(x, 1, 40); slA.set(a); draw(); }
    });
    p.cfg({ xticks: [0, 5, 10, 15, 20, 25, 30, 35, 40], yticks: [0, 10, 20, 30, 40, 50, 60], xlabel: "Өлшенетін шаманың мәні a", ylabel: "Салыстырмалы қателік δ, %" });
    ctx.chipsDef([
      { k: "D", l: "абсолюттік қателік Δ" }, { k: "a", l: "шаманың мәні a" },
      { k: "d", l: "салыстырмалы δ = Δ / a", cls: "teal" }, { k: "p", l: "δ, процент", cls: "terra" }
    ]);
    ctx.note("Абсолюттік қателік <b>Δ</b> тұрақты болғанда шаманың мәні <b>a</b> кішірейген сайын салыстырмалы қателік δ = Δ / a күрт өседі. Нүктені сүйреңіз, графикті басыңыз немесе жүргізгіштерді қолданыңыз.");
    const slD = ctx.slider({ label: "Δ", min: 0.2, max: 5, step: 0.1, value: D, fmt: (v) => num(v, 1), onInput: (v) => { D = v; draw(); } });
    const slA = ctx.slider({ label: "a", min: 1, max: 40, step: 0.1, value: a, fmt: (v) => num(v, 1), onInput: (v) => { a = v; draw(); } });
    function draw() {
      p.clear();
      const f = (t) => 100 * D / t;
      p.curve(f, { x0: 0.4, x1: 42.5, stroke: C.slate, w: 2.8, n: 200 });
      [2, 10, 40].forEach((v) => {
        if (Math.abs(v - a) > 2.2) {
          const yy = f(v);
          if (yy <= p.v.y1) p.dot(v, yy, { r: 4.2, fill: C.slate, stroke: C.card, w: 1.4, op: 0.85 });
        }
      });
      const y = f(a);
      if (y <= p.v.y1) {
        p.line(a, 0, a, y, { stroke: C.gold, w: 1.4, dash: "4 3" });
        p.line(0, y, a, y, { stroke: C.gold, w: 1.4, dash: "4 3" });
        p.dot(a, y, { r: 6.5, fill: C.terra });
        const right = a > 27, above = y < 48;
        p.tag(a, y, "a = " + num(a, 1) + ": " + num(y, 2) + " %", {
          dx: right ? -14 : 15, dy: above ? -24 : 24, anchor: right ? "end" : "start",
          fill: C.terraD, stroke: "#E4C9BC"
        });
        const h = p.handle(a, y, { color: C.terra, fill: C.card, r: 6.5, ring: 16 });
        p.bindDrag(h, { axis: "x", move: (v) => { a = clamp(v, 1, 40); slA.set(a); draw(); } });
      }
      ctx.set("D", num(D, 1)); ctx.set("a", num(a, 1));
      ctx.set("d", num(D / a, 4)); ctx.set("p", num(y, 2) + " %");
    }
    p.render = draw;
    p.refresh();
  }

  /* 1.3-сурет — дұрыс маңызды цифрлар саны мен салыстырмалы қателік */
  function wDigits(ctx) {
    let ld = -3.30103; // δ = 5·10⁻⁴
    const p = ctx.plot({ x0: 0.55, x1: 8.45, y0: -8.4, y1: 0.45 }, {
      w: 720, h: 380, pad: { l: 66, r: 26, t: 28, b: 50 },
      onPick: (x, y) => { ld = clamp(y, -8, -0.1); sl.set(ld); draw(); }
    });
    p.cfg({
      xticks: [1, 2, 3, 4, 5, 6, 7, 8], xd: 0,
      yticks: [0, -1, -2, -3, -4, -5, -6, -7, -8], yfmt: (e) => pow10(e),
      xlabel: "Дұрыс маңызды цифрлар саны n", ylabel: "Салыстырмалы қателік δ"
    });
    const bound = (n) => -0.30103 - n; // lg(0,5·10⁻ⁿ) — жеткілікті шарт (3.2)
    const upper = (n) => 0.69897 - n;  // lg(0,5·10¹⁻ⁿ) — қажетті шарт (3.3)
    ctx.chipsDef([
      { k: "d", l: "берілген қателік δ", cls: "gold" },
      { k: "n", l: "кепілді дұрыс цифр", cls: "teal" },
      { k: "b", l: "жеткілікті шек 0,5·10⁻ⁿ" }, { k: "bval", l: "ең көп дегенде" }
    ]);
    ctx.note("Сары сызық — берілген салыстырмалы қателік <b>δ</b> деңгейі. Төменгі сызықтан (<b>δ = 0,5·10⁻ⁿ</b>) төмен аймақта кемінде <b>n</b> цифрдың дұрыстығына кепілдік бар. Жоғарғы сызықтан (<b>δ = 0,5·10¹⁻ⁿ</b>) жоғары аймақта n цифр дұрыс бола алмайды. Екеуінің арасында Δₐ-ны (3.1) шарты бойынша тексеру қажет: мысалы, a = 9,99, δ = 0,005 болғанда үш емес, екі цифр ғана дұрыс.");
    const sl = ctx.slider({ label: "δ", min: -8, max: -0.1, step: 0.01, value: ld, fmt: (v) => sci(Math.pow(10, v), 2), onInput: (v) => { ld = v; draw(); } });
    function draw() {
      p.clear();
      const g = bound;
      // қисықтан төмен аймақ
      const x0 = p.v.x0, x1 = p.v.x1, N = 50;
      let d = `M${p.X(x0).toFixed(1)} ${p.Y(p.v.y0).toFixed(1)} L${p.X(x1).toFixed(1)} ${p.Y(p.v.y0).toFixed(1)}`;
      for (let i = N; i >= 0; i--) {
        const xx = x0 + (x1 - x0) * i / N, yy = Math.max(p.v.y0, Math.min(p.v.y1, g(xx)));
        d += `L${p.X(xx).toFixed(1)} ${p.Y(yy).toFixed(1)}`;
      }
      d += "Z";
      p.path(d, { fill: C.tealSoft, stroke: "none", op: 0.85 });
      // шектік қисық
      p.seg([[0.5, g(0.5)], [8.5, g(8.5)]], { stroke: C.slate, w: 3 });
      p.seg([[0.5, upper(0.5)], [8.5, upper(8.5)]], { stroke: C.terra, w: 2.2, dash: "7 5" });
      for (let n = 1; n <= 8; n++) p.dot(n, g(n), { r: 4.8, fill: C.slate, stroke: C.card, w: 1.5 });
      // δ деңгейі
      p.hline(ld, { stroke: C.gold, w: 2, dash: "8 4" });
      const nRaw = -0.30103 - ld;
      const nOk = clamp(Math.floor(nRaw + 1e-5), 0, 8), nMax = Math.max(0, Math.floor(0.69897 - ld + 1e-5));
      const xn = clamp(nRaw, p.v.x0 + 0.05, p.v.x1 - 0.05);
      p.vline(xn, { stroke: C.teal, w: 1.4, dash: "4 4" });
      p.dot(xn, ld, { r: 5.5, fill: C.gold, stroke: C.card, w: 1.6 });
      if (nOk >= 1 && nOk <= 8) p.dot(nOk, g(nOk), { r: 9, fill: "none", stroke: C.teal, w: 2.6 });
      p.tag(p.v.x1, Math.min(ld, p.v.y1 - 0.35), "δ = " + sci(Math.pow(10, ld), 2), { dx: -8, dy: -16, anchor: "end", fill: C.goldD, stroke: "#E2D2AF" });
      p.tag(2.1, g(2.1), "δ = 0,5·10⁻ⁿ", { dx: -10, dy: 26, anchor: "middle", fill: C.slate, stroke: "#C9D3DA", bg: "rgba(252,251,247,.9)" });
      p.tag(2.6, upper(2.6), "δ = 0,5·10¹⁻ⁿ", { dx: 14, dy: -14, anchor: "start", fill: C.terraD, stroke: "#E4C9BC", bg: "rgba(252,251,247,.9)" });
      const h = p.handle(p.v.x1, ld, { axis: "y", color: C.gold, fill: C.card, r: 6, ring: 15 });
      p.bindDrag(h, { axis: "y", move: (x, y) => { ld = clamp(y, -8, -0.1); sl.set(ld); draw(); } });
      ctx.set("d", sci(Math.pow(10, ld), 2));
      ctx.set("n", nOk >= 1 ? String(nOk) + " цифр" : "0");
      ctx.set("b", nOk >= 1 ? "0,5·10" + sup(-nOk) : "—");
      ctx.set("bval", nMax + " цифр");
    }
    p.render = draw;
    p.refresh();
  }

  /* 1.4-сурет — жақын сандарды азайтқандағы қателіктің «жарылуы» */
  function wCancel(ctx) {
    const p = ctx.plot({ x0: 0, x1: 150, y0: 0, y1: 3.5 }, { w: 720, h: 360, pad: { l: 30, r: 24, t: 26, b: 48 }, zoom: false });
    p.cfg({ noY: true, xticks: [0, 25, 50, 75, 100, 125, 150], xlabel: "Санның мәні" });
    let a = 123.4, d = 0.5, D = 0.05;
    ctx.chipsDef([
      { k: "a", l: "бірінші сан a ± Δ" }, { k: "b", l: "екінші сан b ± Δ", cls: "teal" },
      { k: "d", l: "айырма d = a − b", cls: "gold" },
      { k: "dd", l: "айырманың қателігі Δ_d = 2Δ", cls: "terra" },
      { k: "rel", l: "салыстырмалы қателік δ = 2Δ / d", cls: "terra" }
    ]);
    ctx.note("Екі жолақтың оң жақ ұштарын сүйреңіз немесе жүргізгіштерді пайдаланыңыз: екі сан бір-біріне жақындаған сайын (айырма <b>d</b> кішірейгенде) абсолюттік қателік 2Δ өзгермесе де, салыстырмалы қателік <b>2Δ / d</b> күрт өседі.");
    const slD = ctx.slider({ label: "айырма d", min: 0.1, max: 10, step: 0.05, value: d, fmt: (v) => num(v, 2), onInput: (v) => { d = v; draw(); } });
    const slE = ctx.slider({ label: "Δ", min: 0.005, max: 0.25, step: 0.005, value: D, fmt: (v) => num(v, 3), onInput: (v) => { D = v; draw(); } });
    function draw() {
      p.clear();
      const b = a - d, dd = 2 * D, rel = dd / d * 100;
      const bar = (v, y0, y1, col) => {
        p.rect(0, v, y0, y1, { fill: col });
        // қателік шекарасы (шамамен ±Δ)
        p.rect(v, v + 1.2, y0 - 0.05, y1 + 0.05, { fill: "none", stroke: C.terra, w: 2.4 });
        p.line(v, y0 - 0.05, v, y1 + 0.05, { stroke: C.terra, w: 3.2 });
      };
      bar(a, 2.18, 2.86, C.slate);
      bar(b, 0.55, 1.23, C.teal);
      p.label(a, 2.52, "a = " + num(a, 2) + " ± " + num(D, 3), { anchor: "end", dx: -12, fill: "#F6F1E6", size: 13.5, weight: 700 });
      p.label(b, 0.89, "b = " + num(b, 2) + " ± " + num(D, 3), { anchor: "end", dx: -12, fill: "#F6F1E6", size: 13.5, weight: 700 });
      const cx = clamp((a + b) / 2 - 4, 48, 96);
      p.label(cx, 1.80, "Айырма: d ± 2Δ = " + num(d, 2) + " ± " + num(dd, 3), { fill: C.terraD, size: 14.5, weight: 700 });
      p.label(cx, 1.54, "Салыстырмалы қателік δ ≈ " + num(rel, rel >= 100 ? 0 : 1) + " %", { fill: rel >= 10 ? C.red : C.ink2, size: 13.5, weight: 700 });
      const ha = p.handle(a, 2.52, { fill: C.slate, color: C.card, r: 7.5, ring: 16 });
      const hb = p.handle(b, 0.89, { fill: C.teal, color: C.card, r: 7.5, ring: 16 });
      p.bindDrag(ha, { axis: "x", move: (v) => { a = clamp(v, 108, 140); draw(); } });
      p.bindDrag(hb, { axis: "x", move: (v, y, ev, q) => {
        const nb = clamp(q.x, 96, a - 0.1);
        d = clamp(a - nb, 0.1, 10); slD.set(d); draw();
      } });
      ctx.set("a", num(a, 2) + " ± " + num(D, 3));
      ctx.set("b", num(b, 2) + " ± " + num(D, 3));
      ctx.set("d", num(d, 2)); ctx.set("dd", num(dd, 3));
      ctx.set("rel", num(rel, rel >= 100 ? 0 : 2) + " %");
    }
    p.render = draw;
    p.refresh();
  }

  /* 1.5-сурет — дөңгелектеу қателіктерінің жинақталуы (0,1-ді n рет қосу) */
  function wSum(ctx) {
    const N = 60000, unit = 1e-9, acc = new Float64Array(N + 1), lim = new Float64Array(N + 1);
    let s = 0, bs = 0;
    for (let i = 1; i <= N; i++) {
      s += 0.1; acc[i] = Math.abs(s - i / 10) / unit;
      // кепілді шек: әр қосудың дөңгелектеу қателігі ulp(s)/2 + 0,1 санының өз қателігі
      bs += Math.pow(2, Math.floor(Math.log2(s)) - 53) + 5.6e-18; lim[i] = bs / unit;
    }
    let n = N;
    const p = ctx.plot({ x0: 0, x1: 60000, y0: -0.6, y1: 16 }, {
      w: 720, h: 380, pad: { l: 64, r: 24, t: 28, b: 50 },
      onPick: (x) => { n = clamp(Math.round(x / 500) * 500, 0, N); sl.set(n); draw(); }
    });
    p.cfg({
      xticks: [0, 10000, 20000, 30000, 40000, 50000, 60000], xfmt: (t) => U.fmt(t, 0),
      yticks: [0, 3, 6, 9, 12, 15], ylabel: "Жинақталған қателік ×10⁻⁹", xlabel: "Қосылғыштар саны n"
    });
    ctx.chipsDef([
      { k: "n", l: "қосылғыштар саны n" },
      { k: "e", l: "нақты жинақталған қателік", cls: "terra" },
      { k: "b", l: "кепілді шек", cls: "gold" },
      { k: "r", l: "қателік / шек" }
    ]);
    ctx.note("0,1 санын <b>n</b> рет қосқандағы нақты қателік |sₙ − 0,1n| (қара қисық) біркелкі өспейді: дөңгелектеулер бірін-бірі ішінара жояды, сондықтан қателік кейде кішірейеді де. Бірақ ол әр қосудың дөңгелектеу қателіктерінің қосындысынан — <b>кепілді шектен</b> (сары штрих) — ешқашан аспайды. Нүктені сүйреңіз, графикті басыңыз немесе «Ойнату» түймесін басыңыз.");
    const sl = ctx.slider({ label: "n", min: 0, max: N, step: 500, value: N, fmt: (v) => U.fmt(v, 0), onInput: (v) => { n = v; draw(); } });
    addPlay(ctx, () => {
      if (n >= N) return false;
      n = Math.min(N, n + 750); sl.set(n); draw();
      return n < N;
    }, { ms: 80, atEnd: () => n >= N, reset: () => { n = 0; sl.set(n); draw(); } });
    const lin = (x) => lim[Math.round(x)];
    function draw() {
      p.clear();
      // кепілді шек
      const lp = [];
      for (let i = 0; i <= N; i += 500) lp.push([i, lim[i]]);
      p.seg(lp, { stroke: C.gold, w: 2.4, dash: "9 5" });
      // нақты қисық
      if (n > 0) {
        const pts = [];
        for (let i = 0; i <= n; i += 500) pts.push([i, acc[i]]);
        pts.push([n, acc[n]]);
        p.seg(pts, { stroke: C.slate, w: 2.1 });
      }
      p.vline(n, { stroke: C.muted, w: 1, dash: "3 4" });
      p.dot(n, lin(n), { r: 5.5, fill: C.gold, stroke: C.card, w: 1.6 });
      p.dot(n, acc[n], { r: 5.8, fill: C.terra });
      p.tag(42000, lin(42000), "кепілді шек", { dx: -12, dy: -18, anchor: "end", fill: C.goldD, stroke: "#E2D2AF" });
      const h = p.handle(n, acc[n], { color: C.terra, fill: C.card, r: 5.8, ring: 16 });
      p.bindDrag(h, { axis: "x", move: (v) => { n = clamp(Math.round(v / 50) * 50, 0, N); sl.set(n); draw(); } });
      ctx.set("n", U.fmt(n, 0));
      ctx.set("e", sci(acc[n] * unit, 2));
      ctx.set("b", sci(lim[n] * unit, 2));
      ctx.set("r", n > 0 ? num(acc[n] / lim[n], 2) : "—");
    }
    p.render = draw;
    p.refresh();
  }

  /* ==========================================================================
     2-тарау: қақ бөлу әдісі
     ========================================================================== */

  /* 2.1-сурет — түбірлерді бөлу (изоляциялау) */
  function wIsolate(ctx) {
    const p = ctx.plot({ x0: -2.25, x1: 2.25, y0: -4.2, y1: 4.2 }, { w: 720, h: 400, pad: { l: 54, r: 24, t: 28, b: 48 } });
    p.cfg({ xticks: [-2, -1, 0, 1, 2], yticks: [-4, -2, 0, 2, 4], xlabel: "x", ylabel: "f(x) = x³ − 3x + 1" });
    const roots = [2 * Math.cos(160 * Math.PI / 180), 2 * Math.cos(80 * Math.PI / 180), 2 * Math.cos(40 * Math.PI / 180)];
    let a = 0, b = 1;
    ctx.chipsDef([
      { k: "a", l: "сол жақ ұш a" }, { k: "b", l: "оң жақ ұш b", cls: "teal" },
      { k: "fa", l: "f(a)" }, { k: "fb", l: "f(b)" },
      { k: "pr", l: "f(a)·f(b) белгісі" }, { k: "v", l: "қорытынды", cls: "teal" }
    ]);
    ctx.note("Қызыл нүктелер — <b>x³ − 3x + 1 = 0</b> теңдеуінің үш түбірі, ал сары тілімдер — оларды бөлетін кесінділер. <b>[a; b]</b> шекараларын ось бойымен сүйреңіз: егер <b>f(a)·f(b) &lt; 0</b> болса, кесіндіде кемінде бір түбір бар.");
    [[-2, -1], [0, 1], [1, 2]].forEach((iv) => {
      const btn = ctx.btn("[" + iv[0] + "; " + iv[1] + "]", () => { a = iv[0]; b = iv[1]; draw(); }, "sm");
    });
    function draw() {
      p.clear();
      const fa = fIso(a), fb = fIso(b), prod = fa * fb, ok = prod < 0;
      // ағымдық кесінді
      p.band(a, b, { fill: ok ? C.tealSoft : C.terraSoft, op: 0.9 });
      p.line(a, p.v.y0, a, p.v.y1, { stroke: ok ? C.teal : C.terra, w: 1.5, dash: "5 4", op: 0.8 });
      p.line(b, p.v.y0, b, p.v.y1, { stroke: ok ? C.teal : C.terra, w: 1.5, dash: "5 4", op: 0.8 });
      // түбірлерді бөлетін тілімдер
      [[-2, -1], [0, 1], [1, 2]].forEach((iv) => p.rect(iv[0], iv[1], -0.26, 0.26, { fill: C.goldL, op: 0.95, rx: 4 }));
      p.rect(a, b, -0.36, 0.36, { fill: ok ? "#9CCAC1" : "#E7B6A3", op: 0.95, rx: 4 });
      // қисық
      p.curve(fIso, { stroke: C.slate, w: 2.8, n: 300 });
      roots.forEach((r, i) => {
        p.dot(r, 0, { r: 5.5, fill: C.red, stroke: C.card, w: 1.5 });
        p.label(r, 0, "x" + sub(i + 1) + "*", { dx: 8, dy: 15, anchor: "start", fill: C.red, size: 12, weight: 700 });
      });
      p.dot(a, fIso(a), { r: 4.2, fill: C.slate, stroke: C.card, w: 1.2, op: 0.9 });
      p.dot(b, fIso(b), { r: 4.2, fill: C.slate, stroke: C.card, w: 1.2, op: 0.9 });
      const ha = p.handle(a, 0, { fill: C.slate, color: C.card, r: 8, ring: 17 });
      const hb = p.handle(b, 0, { fill: C.slate, color: C.card, r: 8, ring: 17 });
      p.bindDrag(ha, { axis: "x", move: (v) => { a = clamp(v, -2.15, b - 0.12); draw(); } });
      p.bindDrag(hb, { axis: "x", move: (v) => { b = clamp(v, a + 0.12, 2.15); draw(); } });
      ctx.set("a", num(a, 2)); ctx.set("b", num(b, 2));
      ctx.set("fa", num(fa, 3)); ctx.set("fb", num(fb, 3));
      ctx.set("pr", prod < 0 ? "< 0" : prod > 0 ? "> 0" : "= 0");
      ctx.set("v", ok ? "түбір бар" : "белгі өзгермейді", ok ? "teal" : "terra");
    }
    p.render = draw;
    p.refresh();
  }

  /* 2.2 және 2.4-суреттер — қақ бөлудің геометриясы мен мысалы */
  function wBisectGeom(ctx, opts) {
    const maxK = opts.maxK;
    const rows = bisSeq(fBis, 1, 2, maxK);
    const ivs = [{ a: 1, b: 2 }];
    rows.forEach((r) => {
      const last = ivs[ivs.length - 1];
      if (r.fa * r.fc < 0) ivs.push({ a: last.a, b: r.c }); else ivs.push({ a: r.c, b: last.b });
    });
    let k = maxK;
    const p = ctx.plot({ x0: 0.95, x1: 2.05, y0: -2.25, y1: 4.9 }, { w: 720, h: 400, pad: { l: 54, r: 24, t: 28, b: 48 } });
    p.cfg({ xticks: [1, 1.25, 1.5, 1.75, 2], yticks: [-2, -1, 0, 1, 2, 3, 4], xlabel: "x", ylabel: "f(x) = x³ − x − 2" });
    const labels = ["x₀", "x₁", "x₂", "x₃", "x₄", "x₅"]; // xₙ — n рет қақ бөлгеннен кейінгі кесіндінің ортасы
    ctx.chipsDef([
      { k: "k", l: "қадам" }, { k: "a", l: "a" }, { k: "b", l: "b", cls: "teal" },
      { k: "c", l: "орта xₙ" , cls: "gold" }, { k: "fc", l: "f(xₙ)" },
      { k: "len", l: "кесінді ені b − a" }, { k: "err", l: "|xₙ − ξ|", cls: "terra" }
    ]);
    ctx.note(opts.example
      ? "<b>f(x) = x³ − x − 2</b>, бастапқы кесінді <b>[1; 2]</b>. Әр қадамда орта нүкте xₙ табылып, f(xₙ) таңбасына қарай жарты кесінді таңдалады. «Ойнату» немесе қадам жүргізгішін қолданыңыз."
      : "Әр қадамда <b>[a; b]</b> кесіндісі қақ бөлінеді: xₙ = (aₙ + bₙ)/2. f(aₙ)·f(xₙ) таңбасына қарай түбір жататын жартысы (жолақ) таңдалады, екінші жартысы лақтырылады. Нүктелерді графиктен бақылаңыз.");
    const sl = ctx.slider({ label: "қадам k", min: 0, max: maxK, step: 1, value: k, fmt: (v) => String(v), onInput: (v) => { k = Math.round(v); draw(); } });
    addPlay(ctx, () => {
      if (k >= maxK) return false;
      k++; sl.set(k); draw();
      return k < maxK;
    }, { ms: 900, atEnd: () => k >= maxK, reset: () => { k = 0; sl.set(0); draw(); } });
    ctx.btn("⟲ Бастау", () => { k = 0; sl.set(0); draw(); }, "sm");
    ctx.btn("Барлығы", () => { k = maxK; sl.set(maxK); draw(); }, "sm");
    const offs = opts.example
      ? [{ dx: -44, dy: 34, anchor: "middle" }, { dx: -8, dy: -28, anchor: "middle" }, { dx: 36, dy: 18, anchor: "start" }, { dx: 26, dy: -44, anchor: "start" }, { dx: -30, dy: 30, anchor: "end" }, { dx: 30, dy: -28, anchor: "start" }]
      : [{ dx: -40, dy: 32, anchor: "middle" }, { dx: -8, dy: -26, anchor: "middle" }, { dx: 34, dy: 16, anchor: "start" }, { dx: 30, dy: -24, anchor: "start" }, { dx: -34, dy: 26, anchor: "end" }, { dx: 30, dy: -22, anchor: "start" }];
    function draw() {
      p.clear();
      const cur = ivs[k], last = k > 0 ? rows[k - 1] : null;
      // ағымдық кесінді
      p.band(cur.a, cur.b, { fill: opts.example ? "#F4E6C8" : C.tealSoft, op: 0.8 });
      p.line(cur.a, p.v.y0, cur.a, p.v.y1, { stroke: C.teal, w: 1.3, dash: "5 4", op: 0.75 });
      p.line(cur.b, p.v.y0, cur.b, p.v.y1, { stroke: C.teal, w: 1.3, dash: "5 4", op: 0.75 });
      p.rect(cur.a, cur.b, -0.34, 0.34, { fill: opts.example ? "#EBD5A6" : "#A9CFC8", op: 0.95, rx: 4 });
      // қисық және бастапқы кесінді
      p.curve(fBis, { stroke: C.slate, w: 2.8, n: 240 });
      p.line(1, 0, 2, 0, { stroke: C.navy, w: 3.2, cap: "butt" });
      p.dot(1, 0, { r: 4.5, fill: C.navy, stroke: C.card, w: 1.2 });
      p.dot(2, 0, { r: 4.5, fill: C.navy, stroke: C.card, w: 1.2 });
      p.label(1, 0, "a₀ = 1", { dy: 28, dx: -2, anchor: "middle", fill: C.ink2, size: 11.5, weight: 700 });
      p.label(2, 0, "b₀ = 2", { dy: 28, dx: 12, anchor: "middle", fill: C.ink2, size: 11.5, weight: 700 });
      // түбір
      p.dot(XI, 0, { r: 4.4, fill: C.red, stroke: C.card, w: 1.2 });
      p.label(XI, 0, "ξ ≈ 1,5214", { dy: 44, dx: -4, anchor: "end", fill: C.red, size: 11.5, weight: 700 });
      // C₁..Cₖ
      rows.slice(0, k).forEach((r, i) => {
        const o = offs[i] || { dx: 0, dy: -24, anchor: "middle" };
        p.line(r.c, 0, r.c, r.fc, { stroke: C.gold, w: 1.3, dash: "4 3" });
        p.dot(r.c, 0, { r: 3.4, fill: C.gold, stroke: C.card, w: 1 });
        p.dot(r.c, r.fc, { r: 5.0, fill: C.gold, stroke: C.card, w: 1.5 });
        p.tag(r.c, r.fc, labels[i] + " = " + num(r.c, 5), { dx: o.dx, dy: o.dy, anchor: o.anchor, fill: C.goldD, stroke: "#E2D2AF" });
      });
      if (last) p.dot(last.c, last.fc, { r: 8.5, fill: "none", stroke: C.gold, w: 2, op: 0.85 });
      ctx.set("k", String(k)); ctx.set("a", num(cur.a, 5)); ctx.set("b", num(cur.b, 5));
      ctx.set("c", last ? labels[k - 1] + " = " + num(last.c, 5) : "—");
      ctx.set("fc", last ? num(last.fc, 4) : "—");
      ctx.set("len", num(cur.b - cur.a, 5));
      ctx.set("err", last ? sci(Math.abs(last.c - XI), 2) : "—");
    }
    p.render = draw;
    p.refresh();
  }

  /* 2.3-сурет — қақ бөлудің жинақтылығы (логарифмдік масштаб) */
  function wBisectConv(ctx) {
    const N = 12;
    const rows = bisSeq(fBis, 1, 2, N + 1);
    // xₙ — n рет қақ бөлгеннен кейінгі кесіндінің ортасы (x₀ = 1,5)
    const cs = rows.map((r) => r.c);
    const err = cs.map((c) => Math.abs(c - XI));
    const bnd = cs.map((_, i) => 0.5 / Math.pow(2, i));
    let k = N, showA = true, showB = true;
    const p = ctx.plot({ x0: -0.55, x1: 12.6, y0: -5.2, y1: 0.12 }, {
      w: 720, h: 390, pad: { l: 62, r: 24, t: 28, b: 50 },
      onPick: (x) => { k = clamp(Math.round(x), 0, N); sl.set(k); draw(); }
    });
    p.cfg({
      xticks: [0, 2, 4, 6, 8, 10, 12], xd: 0,
      yticks: [0, -1, -2, -3, -4], yfmt: (e) => pow10(e),
      xlabel: "Итерация нөмірі n", ylabel: "Қателік (логарифмдік шкала)"
    });
    ctx.chipsDef([
      { k: "k", l: "итерация n" }, { k: "c", l: "жуықтау xₙ" },
      { k: "e", l: "|xₙ − ξ|", cls: "terra" }, { k: "b", l: "теориялық шек", cls: "gold" },
      { k: "cmp", l: "шектен аспай ма?", cls: "teal" }
    ]);
    ctx.note("Нақты қателік <b>|xₙ − ξ|</b> (қара) секіріп отырады, кейде тіпті өседі, бірақ теориялық шектен <b>(b − a)/2ⁿ⁺¹</b> (қызғылт штрих) аспайды. Әр қадамда дәл екі есе кішірейетін — осы шек, сондықтан ол логарифмдік масштабта түзу. Нүктені сүйреңіз немесе графикті басыңыз.");
    const bA = ctx.btn("● Нақты |xₙ − ξ|", () => { showA = !showA; bA.classList.toggle("on", showA); draw(); }, "sm");
    const bB = ctx.btn("● Теориялық шек (b − a)/2ⁿ⁺¹", () => { showB = !showB; bB.classList.toggle("on", showB); draw(); }, "sm");
    bA.classList.add("on"); bB.classList.add("on");
    const sl = ctx.slider({ label: "n", min: 0, max: N, step: 1, value: N, fmt: (v) => String(v), onInput: (v) => { k = Math.round(v); draw(); } });
    addPlay(ctx, () => {
      if (k >= N) return false;
      k++; sl.set(k); draw();
      return k < N;
    }, { ms: 620, atEnd: () => k >= N, reset: () => { k = 0; sl.set(0); draw(); } });
    function draw() {
      p.clear();
      const lg = (v) => Math.log(Math.max(v, 1e-16)) / Math.LN10;
      if (showB) p.seg(bnd.map((v, i) => [i, lg(v)]), { stroke: C.terra, w: 2.3, dash: "8 5" });
      if (showA) {
        p.seg(err.slice(0, k + 1).map((v, i) => [i, lg(v)]), { stroke: C.slate, w: 2.5 });
        for (let i = 0; i <= k; i++) p.dot(i, lg(err[i]), { r: i === k ? 6 : 4.6, fill: C.slate, stroke: C.card, w: 1.5 });
      }
      p.vline(k, { stroke: C.gold, w: 1.3, dash: "4 4" });
      const left = k > 7;
      if (showA) p.tag(k, lg(err[k]), "|xₙ − ξ| = " + sci(err[k], 2), { dx: left ? -10 : 10, dy: 20, anchor: left ? "end" : "start", fill: C.ink, stroke: C.hair, bg: "rgba(252,251,247,.94)" });
      if (showB) p.tag(k, lg(bnd[k]), "шек = " + sci(bnd[k], 2), { dx: left ? -8 : 10, dy: -24, anchor: left ? "end" : "start", fill: C.terraD, stroke: "#E4C9BC", bg: "rgba(252,251,247,.94)" });
      ctx.set("k", String(k)); ctx.set("c", num(cs[k], 7));
      ctx.set("e", sci(err[k], 3)); ctx.set("b", sci(bnd[k], 3));
      ctx.set("cmp", err[k] <= bnd[k] + 1e-15 ? "иә (≤)" : "жоқ", err[k] <= bnd[k] + 1e-15 ? "teal" : "terra");
    }
    p.render = draw;
    p.refresh();
  }

  /* 2.5-сурет — қақ бөлу әдісінің блок-схемасы (қадамдық орындау) */
  function wBisFlow(ctx) {
    const eps = 0.05;
    const trace = [];
    let a = 1, b = 2, c = null, iter = 0, fa = fBis(a), fb = fBis(b);
    const F = (v) => num(v, 5);
    trace.push({ node: "n0", edge: "e0", text: "Бастапқы мәндер енгізілді: a = 1, b = 2, ε = 0,05. f(x) = x³ − x − 2.", a, b, c: null });
    trace.push({ node: "n1", edge: fa * fb < 0 ? "e2" : "e1", text: "f(a)·f(b) = f(1)·f(2) = (" + num(fa, 2) + ")·" + num(fb, 2) + " = " + num(fa * fb, 2) + " < 0 → белгі өзгереді, аралықта түбір бар (Иә).", a, b, c: null });
    for (let guard = 0; guard < 30; guard++) {
      c = (a + b) / 2; iter++;
      trace.push({ node: "n2", edge: "e3", text: "c := (a + b)/2 = (" + F(a) + " + " + F(b) + ")/2 = " + F(c) + ".", a, b, c });
      if (Math.abs(b - a) < 2 * eps) {
        trace.push({ node: "n3", edge: "e4", text: "|b − a| = " + F(b - a) + " < 2ε = " + F(2 * eps) + " → дәлдік жетті (Иә), цикл аяқталады.", a, b, c });
        trace.push({ node: "n7", edge: null, text: "Жауап: ξ ≈ c = " + F(c) + ". Қателік бағасы |ξ − c| ≤ (b − a)/2 = " + F((b - a) / 2) + " < ε = 0,05.", a, b, c });
        break;
      }
      trace.push({ node: "n3", edge: "e5", text: "|b − a| = " + F(b - a) + " ≥ 2ε = " + F(2 * eps) + " → дәлдікке жетпедік (Жоқ), жалғастырамыз.", a, b, c });
      const fc = fBis(c), prod = fa * fc;
      if (prod < 0) {
        trace.push({ node: "n4", edge: "e7", text: "f(a)·f(c) = f(" + F(a) + ")·f(" + F(c) + ") = (" + num(fa, 4) + ")·(" + num(fc, 4) + ") = " + num(prod, 4) + " < 0 → түбір [a; c]-де (Иә), b := c.", a, b, c });
        b = c; fb = fc;
        trace.push({ node: "n5", edge: "eB", text: "b := c = " + F(b) + ". Жаңа кесінді: [" + F(a) + "; " + F(b) + "], ені " + F(b - a) + ". Басына қайтамыз.", a, b, c });
      } else {
        trace.push({ node: "n4", edge: "e8", text: "f(a)·f(c) = (" + num(fa, 4) + ")·(" + num(fc, 4) + ") = " + num(prod, 4) + " > 0 → түбір [c; b]-де (Жоқ), a := c.", a, b, c });
        a = c; fa = fc;
        trace.push({ node: "n6", edge: "eA", text: "a := c = " + F(a) + ". Жаңа кесінді: [" + F(a) + "; " + F(b) + "], ені " + F(b - a) + ". Басына қайтамыз.", a, b, c });
      }
    }
    const nodes = [
      { id: "n0", x: 170, y: 14, w: 360, h: 46, type: "dark", lines: [{ t: "Басы: a, b, ε енгізу" }] },
      { id: "n1", x: 170, y: 88, w: 340, h: 46, type: "dec", lines: [{ t: "f(a) · f(b) < 0 ?" }] },
      { id: "nErr", x: 522, y: 85, w: 166, h: 52, type: "warn", lines: [{ t: "Түбір жоқ", size: 13.5 }, { t: "немесе жалғыз емес", size: 12.5 }] },
      { id: "n2", x: 180, y: 174, w: 320, h: 44, type: "gold", lines: [{ t: "c := (a + b) / 2" }] },
      { id: "n3", x: 170, y: 252, w: 340, h: 46, type: "dec", lines: [{ t: "|b − a| < 2ε ?" }] },
      { id: "n4", x: 170, y: 334, w: 340, h: 46, type: "dec", lines: [{ t: "f(a) · f(c) < 0 ?" }] },
      { id: "n5", x: 62, y: 420, w: 150, h: 44, type: "light", lines: [{ t: "b := c" }] },
      { id: "n6", x: 458, y: 420, w: 150, h: 44, type: "light", lines: [{ t: "a := c" }] },
      { id: "n7", x: 170, y: 520, w: 360, h: 48, type: "dark", lines: [{ t: "Жауап: ξ ≈ c" }] }
    ];
    const edges = [
      { id: "e0", d: "M350 60 L350 88" },
      { id: "e1", d: "M510 111 L522 111", label: "Жоқ", lx: 514, ly: 99, size: 11.5 },
      { id: "e2", d: "M340 134 L340 174", label: "Иә", lx: 352, ly: 154, anchor: "start" },
      { id: "e3", d: "M340 218 L340 252" },
      { id: "e4", d: "M510 275 L556 275 L556 544 L532 544", label: "Иә", lx: 520, ly: 264, anchor: "start" },
      { id: "e5", d: "M340 298 L340 334", label: "Жоқ", lx: 352, ly: 317, anchor: "start" },
      { id: "e7", d: "M250 380 L250 400 L137 400 L137 420", label: "Иә", lx: 262, ly: 392, anchor: "start", size: 11.5 },
      { id: "e8", d: "M430 380 L430 400 L533 400 L533 420", label: "Жоқ", lx: 418, ly: 392, anchor: "end", size: 11.5 },
      { id: "eB", d: "M137 464 L137 492 L46 492 L46 196 L180 196", label: "Қайталау", lx: 30, ly: 330, rot: -90, kind: "teal" },
      { id: "eA", d: "M533 464 L533 492 L46 492", noArrow: true }
    ];
    const host = ctx.host(); host.innerHTML = "";
    const fl = flowScene(host, { w: 700, h: 590, nodes, edges });
    ctx.chipsDef([
      { k: "st", l: "қадам" }, { k: "a", l: "a" }, { k: "b", l: "b", cls: "teal" },
      { k: "c", l: "c", cls: "gold" }, { k: "w", l: "|b − a|" },
      { k: "out", l: "нәтиже", cls: "teal" }
    ]);
    let idx = 0;
    function apply() {
      const st = trace[idx];
      const done = {};
      trace.slice(0, idx).forEach((s) => { done[s.node] = true; });
      fl.active(st.node, st.edge, done);
      ctx.note("<b>Қадам " + (idx + 1) + "/" + trace.length + ":</b> " + st.text);
      ctx.set("st", (idx + 1) + " / " + trace.length);
      ctx.set("a", F(st.a)); ctx.set("b", F(st.b));
      ctx.set("c", st.c == null ? "—" : F(st.c));
      ctx.set("w", F(Math.abs(st.b - st.a)));
      ctx.set("out", st.node === "n7" ? "ξ ≈ " + F(st.c) : "—");
    }
    addPlay(ctx, () => {
      if (idx >= trace.length - 1) return false;
      idx++; apply();
      return idx < trace.length - 1;
    }, { ms: 980, atEnd: () => idx >= trace.length - 1, reset: () => { idx = 0; apply(); } });
    ctx.btn("Қадам →", () => { if (idx < trace.length - 1) { idx++; apply(); } }, "sm");
    ctx.btn("⟲ Бастау", () => { idx = 0; apply(); }, "sm");
    fl.onClick((id) => {
      if (id === "nErr") {
        ctx.note("<b>Түбір жоқ / жалғыз емес:</b> егер f(a)·f(b) ≥ 0 болса (Жоқ тармағы), берілген кесіндіде түбір жоқ немесе олар бірнешеу болуы мүмкін — қақ бөлу қолданылмайды. Біздің мысалда f(1)·f(2) = −8 &lt; 0, сондықтан бұл тармақ орындалмайды.");
        return;
      }
      const j = trace.findIndex((s) => s.node === id);
      if (j >= 0) { idx = j; apply(); }
    });
    ctx.note("<b>Блок-схема:</b> түйіндерді басып, сол қадамға өтуге болады. «Ойнату» немесе «Қадам →» арқылы алгоритмнің f(x) = x³ − x − 2, [1; 2], ε = 0,05 үшін орындалуын қадағалаңыз.");
    ctx.set("st", "1 / " + trace.length); ctx.set("a", "1"); ctx.set("b", "2"); ctx.set("c", "—"); ctx.set("w", "1"); ctx.set("out", "—");
    apply();
  }

  /* ==========================================================================
     3-тарау: хордалар әдісі
     ========================================================================== */

  /* 3.1-сурет — хордалар әдісінің геометриялық мәні */
  function wChordGeom(ctx) {
    let a = 1.0, b = 2.0;
    const p = ctx.plot({ x0: 0.85, x1: 2.22, y0: -3.4, y1: 4.8 }, { w: 720, h: 400, pad: { l: 54, r: 26, t: 28, b: 48 } });
    p.cfg({ xticks: [1, 1.25, 1.5, 1.75, 2], yticks: [-3, -2, -1, 0, 1, 2, 3, 4], xlabel: "x", ylabel: "f(x) = x³ − x − 2" });
    ctx.chipsDef([
      { k: "a", l: "сол ұш a" }, { k: "b", l: "оң ұш b", cls: "teal" },
      { k: "x1", l: "хорданың Ox-пен қиылысуы x₁", cls: "gold" },
      { k: "err", l: "|x₁ − ξ|", cls: "terra" }, { k: "fa", l: "f(a)" }, { k: "fb", l: "f(b)" },
      { k: "v", l: "шарт", cls: "teal" }
    ]);
    ctx.note("A және B нүктелерін қисық бойымен сүйреңіз: <b>AB</b> хордасы Ox осін <b>x₁</b> нүктесінде қияды. f(a)·f(b) &lt; 0 болса, x₁ нүктесі [a; b] кесіндісінің ішінде жатады. Қисықтың өзі осьті <b>ξ</b> нүктесінде қияды; кесінді қысқарған сайын хорда қисыққа жақындап, x₁ мен ξ арасы азаяды.");
    function draw() {
      p.clear();
      const fa = fBis(a), fb = fBis(b), ok = fa * fb < 0;
      const x1 = Math.abs(fb - fa) > 1e-12 ? a - fa * (b - a) / (fb - fa) : NaN;
      p.band(Math.min(a, b), Math.max(a, b), { fill: C.goldSoft, op: 0.75 });
      p.curve(fBis, { stroke: C.slate, w: 2.8, n: 240 });
      p.line(a, 0, a, fa, { stroke: C.muted, w: 1.1, dash: "3 4", op: 0.7 });
      p.line(b, 0, b, fb, { stroke: C.muted, w: 1.1, dash: "3 4", op: 0.7 });
      // хорда
      if (isFinite(x1)) {
        const lo = Math.min(a, b), hi = Math.max(a, b);
        p.line(a, fa, b, fb, { stroke: C.gold, w: 2.4 });
        if (x1 < lo) p.line(a, fa, x1, 0, { stroke: C.gold, w: 1.4, dash: "5 4", op: 0.8 });
        if (x1 > hi) p.line(b, fb, x1, 0, { stroke: C.gold, w: 1.4, dash: "5 4", op: 0.8 });
        p.dot(x1, 0, { r: 6.5, fill: C.gold, stroke: C.card, w: 1.6 });
        const right = x1 > 1.85;
        p.tag(x1, 0, "x₁ = " + num(x1, 5), { dx: right ? -8 : 8, dy: 30, anchor: right ? "end" : "start", fill: C.goldD, stroke: "#E2D2AF" });
      }
      // A, B нүктелері
      p.dot(a, fa, { r: 6.8, fill: C.slate, stroke: C.card, w: 1.8 });
      p.dot(b, fb, { r: 6.8, fill: C.slate, stroke: C.card, w: 1.8 });
      p.tag(a, fa, "A", { dx: a < 1.2 ? 14 : -16, dy: 4, anchor: "start", fill: C.slate, stroke: "#C9D3DA" });
      p.tag(b, fb, "B", { dx: b > 2.05 ? -14 : 16, dy: 4, anchor: b > 2.05 ? "end" : "start", fill: C.slate, stroke: "#C9D3DA" });
      // түбір
      p.dot(XI, 0, { r: 4.6, fill: C.red, stroke: C.card, w: 1.3 });
      p.label(XI, 0, "ξ ≈ 1,5214", { anchor: "start", dx: -2, dy: 58, fill: C.red, size: 11.5, weight: 700 });
      // тұтқалар
      const ha = p.handle(a, fa, { fill: C.slate, color: C.gold, r: 6.8, ring: 17 });
      const hb = p.handle(b, fb, { fill: C.slate, color: C.gold, r: 6.8, ring: 17 });
      p.bindDrag(ha, { axis: "x", move: (v) => { a = clamp(v, 0.86, b - 0.1); draw(); } });
      p.bindDrag(hb, { axis: "x", move: (v) => { b = clamp(v, a + 0.1, 2.2); draw(); } });
      ctx.set("a", num(a, 3)); ctx.set("b", num(b, 3));
      ctx.set("x1", isFinite(x1) ? num(x1, 5) : "—");
      ctx.set("err", isFinite(x1) ? sci(Math.abs(x1 - XI), 2) : "—");
      ctx.set("fa", num(fa, 3)); ctx.set("fb", num(fb, 3));
      ctx.set("v", ok ? "f(a)·f(b) < 0 — түбір бар" : "f(a)·f(b) > 0 — шарт орындалмайды", ok ? "teal" : "terra");
    }
    p.render = draw;
    p.refresh();
  }

  /* 3.2-сурет — бекітілетін ұшты таңдау ережесі (4 жағдай) */
  function wChordCases(ctx) {
    let conv = true, rise = true; // f'' > 0, f(a) < 0
    const host = ctx.host();
    const svg = S("svg", { viewBox: "0 0 720 400", class: "w-svg", role: "img" }, host);
    ctx.chipsDef([
      { k: "c", l: "f″ белгісі" }, { k: "r", l: "f(a) белгісі" },
      { k: "fix", l: "бекітілетін ұш", cls: "terra" }, { k: "mov", l: "жылжитын ұш", cls: "teal" },
      { k: "rule", l: "ереже", cls: "gold" }
    ]);
    ctx.note("Төрт жағдайдың төртеуінде де ортақ қағида: <b>бекітілетін ұш</b> — f пен f″ таңбалары бірдей болатын ұш (<b>f·f″ &gt; 0</b>). Сол ұшта хорданың бір шеті қозғалмайды, ал екінші шеті (көк нүкте) түбір жаққа біртіндеп жылжиды. Жағдайды ауыстырып көріңіз.");
    const seg1 = ctx.seg([{ v: 1, l: "f″ > 0 (дөңес)" }, { v: 0, l: "f″ < 0 (ойыс)" }], 1, (v) => { conv = !!v; draw(); });
    const seg2 = ctx.seg([{ v: 1, l: "f(a) < 0" }, { v: 0, l: "f(a) > 0" }], 1, (v) => { rise = !!v; draw(); });
    const X0 = 86, X1 = 482, YT = 54, YB = 334, V0 = 0.42;
    const PX = (u) => X0 + u * (X1 - X0);
    const PY = (v) => YB - v * (YB - YT);
    function vOf(u) {
      if (rise && conv) return u * u;
      if (rise && !conv) return 2 * u - u * u;
      if (!rise && conv) return (1 - u) * (1 - u);
      return 1 - u * u;
    }
    function draw() {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      const zeroY = PY(V0);
      // негізгі аумақ
      S("rect", { x: X0 - 22, y: YT - 22, width: X1 - X0 + 44, height: YB - YT + 44, fill: C.paper }, svg);
      // нөл сызығы
      S("line", { x1: X0 - 22, y1: zeroY, x2: X1 + 10, y2: zeroY, stroke: C.muted, "stroke-width": 1.3 }, svg);
      T(svg, X0 - 30, zeroY, "0", { fill: C.muted, size: 11, "text-anchor": "end" });
      // қисық
      let d = "";
      for (let i = 0; i <= 60; i++) {
        const u = i / 60;
        d += (i ? "L" : "M") + PX(u).toFixed(1) + " " + PY(vOf(u)).toFixed(1);
      }
      S("path", { d, fill: "none", stroke: C.slate, "stroke-width": 2.8, "stroke-linecap": "round", "stroke-linejoin": "round" }, svg);
      // шеткі нүктелер
      const vA = vOf(0), vB = vOf(1);
      const ax = PX(0), ay = PY(vA), bx = PX(1), by = PY(vB);
      // хорда
      S("line", { x1: ax, y1: ay, x2: bx, y2: by, stroke: C.gold, "stroke-width": 2.2 }, svg);
      // хорданың нөлмен қиылысуы
      const uInt = (V0 - vA) / (vB - vA);
      S("circle", { cx: PX(uInt), cy: zeroY, r: 4.6, fill: C.gold, stroke: C.card, "stroke-width": 1.4 }, svg);
      T(svg, PX(uInt), zeroY + 20, "x₁", { fill: C.goldD, size: 12, weight: 700 });
      // түбір
      let uRoot = 0.5;
      for (let i = 0; i <= 80; i++) { const u = i / 80; if (vOf(u) >= V0) { uRoot = u; break; } }
      S("circle", { cx: PX(uRoot), cy: zeroY, r: 4, fill: C.red, stroke: C.card, "stroke-width": 1.2 }, svg);
      T(svg, PX(uRoot), zeroY - 18, "ξ", { fill: C.red, size: 12.5, weight: 700 });
      // қисықтағы A және B нүктелері
      S("circle", { cx: ax, cy: ay, r: 6, fill: C.slate, stroke: C.card, "stroke-width": 1.6 }, svg);
      S("circle", { cx: bx, cy: by, r: 6, fill: C.slate, stroke: C.card, "stroke-width": 1.6 }, svg);
      T(svg, ax + (ay < zeroY ? -16 : 16), ay + (ay < zeroY ? -12 : 14), "A(a; f(a))", { fill: C.slate, size: 11.5, weight: 700, "text-anchor": ay < zeroY ? "end" : "start" });
      T(svg, bx + (by < zeroY ? -16 : 16), by + (by < zeroY ? -14 : 0), "B(b; f(b))", { fill: C.slate, size: 11.5, weight: 700, "text-anchor": by < zeroY ? "end" : "start" });
      // бекітілетін ұш: f·f'' > 0
      const fA = rise ? -1 : 1, fB = rise ? 1 : -1, f2 = conv ? 1 : -1;
      const fixed = fA * f2 > 0 ? "a" : "b";
      const fx = fixed === "a" ? ax : bx, fy = fixed === "a" ? ay : by;
      S("circle", { cx: fx, cy: fy, r: 9, fill: C.terra, stroke: C.card, "stroke-width": 2.2 }, svg);
      S("circle", { cx: fx, cy: fy, r: 14, fill: "none", stroke: C.terra, "stroke-width": 1.6, opacity: 0.55 }, svg);
      const tAnchor = fixed === "a" ? "start" : "end";
      const tx = fix0(fx, fixed === "a" ? 16 : -16);
      function fix0(v, dlt) { return v + dlt; }
      const tagY = fixed === "a" ? ay + (ay < zeroY ? -34 : 34) : by + (by < zeroY ? -34 : 34);
      const tw = 170, th = 24;
      const rx = fixed === "a" ? tx - 4 : tx - tw + 4;
      S("rect", { x: rx, y: tagY - th / 2, width: tw, height: th, rx: 6, fill: C.terraSoft, stroke: "#E0B8A3", "stroke-width": 1 }, svg);
      T(svg, rx + tw / 2, tagY + 0.5, "бекітілген ұш: f·f″ > 0", { fill: C.terraD, size: 11.5, weight: 700 });
      // оң жақ ақпарат панелі
      S("rect", { x: 552, y: 46, width: 156, height: 302, rx: 14, fill: C.soft, stroke: C.hair, "stroke-width": 1 }, svg);
      T(svg, 566, 72, "БЕКІТІЛЕДІ", { fill: C.muted, size: 10.5, weight: 700, "text-anchor": "start" });
      T(svg, 566, 118, fixed, { fill: C.teal, size: 52, weight: 700, "text-anchor": "start" });
      T(svg, 624, 112, fixed === "a" ? "ұш" : "ұш", { fill: C.muted, size: 12, "text-anchor": "start" });
      T(svg, 566, 160, "өйткені", { fill: C.muted, size: 11.5, "text-anchor": "start" });
      T(svg, 566, 184, "f(" + fixed + ")·f″(" + fixed + ") > 0", { fill: C.ink, size: 13, weight: 700, "text-anchor": "start" });
      S("line", { x1: 566, y1: 206, x2: 694, y2: 206, stroke: C.hair, "stroke-width": 1, "stroke-dasharray": "3 3" }, svg);
      T(svg, 566, 230, "ЖЫЛЖИТЫН ҰШ", { fill: C.muted, size: 10.5, weight: 700, "text-anchor": "start" });
      const other = fixed === "a" ? "b" : "a";
      T(svg, 566, 264, other, { fill: C.slate, size: 30, weight: 700, "text-anchor": "start" });
      T(svg, 594, 268, "f(" + other + ")·f″(" + other + ") < 0", { fill: C.late || C.ink2, size: 11.5, "text-anchor": "start" });
      T(svg, 566, 300, "Хорда түбірге осы", { fill: C.muted, size: 11, "text-anchor": "start" });
      T(svg, 566, 316, "жақтан жуықтайды", { fill: C.muted, size: 11, "text-anchor": "start" });
      T(svg, 566, 334, "f″ " + (conv ? "> 0" : "< 0") + " · f(a) " + (rise ? "< 0" : "> 0"), { fill: C.goldD, size: 11.5, weight: 700, "text-anchor": "start" });
      // көрсеткіштер
      ctx.set("c", conv ? "f″ > 0 (дөңес)" : "f″ < 0 (ойыс)");
      ctx.set("r", rise ? "f(a) < 0" : "f(a) > 0");
      ctx.set("fix", fixed + " нүктесі (қызыл)");
      ctx.set("mov", other + " нүктесі (көк)");
      ctx.set("rule", "f·f″ > 0 → " + fixed + " бекітіледі");
    }
    draw();
  }

  /* 3.3-сурет — хордалар әдісінің дәйекті жуықтаулары x₁…x₅ */
  function wChordIter(ctx) {
    const maxK = 5;
    const rows = chordSeq(fBis, 1, 2, maxK);
    let k = maxK;
    const p = ctx.plot({ x0: 0.93, x1: 2.08, y0: -2.5, y1: 4.8 }, { w: 720, h: 400, pad: { l: 54, r: 26, t: 28, b: 48 } });
    p.cfg({ xticks: [1, 1.25, 1.5, 1.75, 2], yticks: [-2, -1, 0, 1, 2, 3, 4], xlabel: "x", ylabel: "f(x) = x³ − x − 2" });
    ctx.chipsDef([
      { k: "k", l: "қадам" }, { k: "x", l: "жуықтау xₖ", cls: "terra" },
      { k: "fx", l: "f(xₖ)" }, { k: "err", l: "|xₖ − ξ|", cls: "gold" },
      { k: "step", l: "|xₖ − xₖ₋₁|" }, { k: "rat", l: "қатынас |xₖ−ξ| / |xₖ₋₁−ξ|", cls: "teal" }
    ]);
    ctx.note("Бекітілетін ұш <b>b = 2</b>: f(2)·f″(2) = 4·12 &gt; 0. Әр хорда алдыңғы xₖ₋₁ нүктесі мен B нүктесін қосады да, Ox осін жаңа <b>xₖ</b> нүктесінде қияды. Тізбек түбірге бір жақтан (сол жақтан) жинақталады. Қадам жүргізгішін немесе «Ойнатуды» қолданыңыз.");
    const sl = ctx.slider({ label: "қадам k", min: 0, max: maxK, step: 1, value: k, fmt: (v) => String(v), onInput: (v) => { k = Math.round(v); draw(); } });
    addPlay(ctx, () => {
      if (k >= maxK) return false;
      k++; sl.set(k); draw();
      return k < maxK;
    }, { ms: 950, atEnd: () => k >= maxK, reset: () => { k = 0; sl.set(0); draw(); } });
    ctx.btn("⟲ Бастау", () => { k = 0; sl.set(0); draw(); }, "sm");
    ctx.btn("Барлығы", () => { k = maxK; sl.set(maxK); draw(); }, "sm");
    function draw() {
      p.clear();
      p.curve(fBis, { stroke: C.slate, w: 2.8, n: 240 });
      // бекітілген B нүктесі
      p.dot(2, 4, { r: 6.5, fill: C.navy, stroke: C.card, w: 1.8 });
      p.tag(2, 4, "B: b = 2 (бекітілген)", { dx: -10, dy: -16, anchor: "end", fill: C.navy, stroke: "#C5CED6" });
      for (let i = 0; i < k; i++) {
        const r = rows[i], last = i === k - 1;
        const ax = r.a, ay = fBis(r.a);
        // хорда: (a, f(a)) → (2, 4)
        p.line(ax, ay, r.b, 4, { stroke: C.gold, w: last ? 2.3 : 1.5, op: last ? 1 : 0.55 });
        // A нүктесі
        if (i < k - 1) p.dot(ax, ay, { r: 3.2, fill: C.slate, stroke: C.card, w: 1, op: 0.75 });
        // x_i осьте
        p.line(r.c, 0, r.c, fBis(r.c), { stroke: C.terra, w: 1, dash: "3 3", op: 0.65 });
        p.dot(r.c, 0, { r: last ? 6.2 : 3.8, fill: C.terra, stroke: C.card, w: last ? 1.6 : 1.1 });
        p.label(r.c, 0, "x" + sub(i + 1), { dy: 22 + (i % 3) * 19, dx: i === 0 ? -5 : 5, anchor: i === 0 ? "end" : "start", fill: C.terraD, size: 11.5, weight: 700 });
      }
      // түбір
      p.dot(XI, 0, { r: 4.5, fill: C.red, stroke: C.card, w: 1.3 });
      p.label(XI, 0, "ξ ≈ 1,5214", { dy: 88, dx: 6, anchor: "start", fill: C.red, size: 11.5, weight: 700 });
      const cur = k > 0 ? rows[k - 1] : null;
      ctx.set("k", String(k));
      ctx.set("x", cur ? num(cur.c, 6) : "—");
      ctx.set("fx", cur ? num(fBis(cur.c), 5) : "—");
      ctx.set("err", cur ? sci(Math.abs(cur.c - XI), 2) : "—");
      ctx.set("step", cur ? (k > 1 ? sci(Math.abs(cur.c - rows[k - 2].c), 2) : sci(Math.abs(cur.c - 1), 2)) : "—");
      ctx.set("rat", cur && k > 1 ? num(Math.abs(cur.c - XI) / Math.abs(rows[k - 2].c - XI), 3) : "—");
    }
    p.render = draw;
    p.refresh();
  }

  /* 3.4-сурет — қақ бөлу, хордалар және қозғалмалы хорда әдістерін салыстыру */
  function wChordConv(ctx) {
    const N = 12;
    const bis = Array.from({ length: N + 13 }, (_, i) => Math.pow(2, -(i + 1))); // кепілді шек (b − a)/2ⁿ⁺¹
    const ch = [Math.abs(1 - XI)].concat(chordSeq(fBis, 1, 2, 24).map((r) => Math.abs(r.c - XI)));
    const sx = [2, 1.5];
    for (let i = 1; i < 5; i++) {
      const u = sx[i - 1], v = sx[i], fu = fBis(u), fv = fBis(v);
      sx.push(v - fv * (v - u) / (fv - fu));
    }
    const se = sx.map((x) => Math.abs(x - XI));
    const M = [
      { id: "b", l: "қақ бөлу (шек)", e: bis, col: C.teal, dk: C.tealD, on: true },
      { id: "c", l: "хордалар", e: ch, col: C.gold, dk: C.goldD, on: true },
      { id: "s", l: "қозғалмалы хорда", e: se, col: C.terra, dk: C.terraD, on: true }
    ];
    let k = N;
    const p = ctx.plot({ x0: -0.4, x1: 12.5, y0: -9.4, y1: 0.4 }, {
      w: 720, h: 390, pad: { l: 62, r: 26, t: 28, b: 50 },
      onPick: (x) => { k = clamp(Math.round(x), 0, N); sl.set(k); draw(); }
    });
    p.cfg({
      xticks: [0, 2, 4, 6, 8, 10, 12], xd: 0,
      yticks: [0, -2, -4, -6, -8], yfmt: (e) => pow10(e),
      xlabel: "Итерация нөмірі n", ylabel: "Қателік (логарифмдік шкала)"
    });
    ctx.chipsDef([
      { k: "k", l: "n" }, { k: "b", l: "қақ бөлу шегі", cls: "teal" },
      { k: "c", l: "хордалар |xₙ − ξ|", cls: "gold" }, { k: "s", l: "қозғалмалы хорда |xₙ − ξ|", cls: "terra" },
      { k: "need", l: "ε = 10⁻⁴ үшін қадам саны" }
    ]);
    ctx.note("Бекітілген ұшты хордалар әдісі (алтын) сызықтық жинақталады: әр қадамда қателік шамамен 3,5 есе кішірейеді (қатынасы ≈ 0,29). Қақ бөлудің кепілді шегі (көк) әр қадамда 2 есе азаяды. Екі ұшы да жаңаратын қозғалмалы хорда әдісінің (қызғылт, x₀ = 2, x₁ = 1,5) реті ≈ 1,618, сондықтан ол ең жылдам. Нүктені сүйреңіз немесе графикті басыңыз.");
    M.forEach((m) => {
      const b = ctx.btn("● " + m.l, () => { m.on = !m.on; b.classList.toggle("on", m.on); draw(); }, "sm");
      b.classList.add("on");
    });
    const sl = ctx.slider({ label: "n", min: 0, max: N, step: 1, value: N, fmt: (v) => String(v), onInput: (v) => { k = Math.round(v); draw(); } });
    addPlay(ctx, () => {
      if (k >= N) return false;
      k++; sl.set(k); draw();
      return k < N;
    }, { ms: 600, atEnd: () => k >= N, reset: () => { k = 0; sl.set(0); draw(); } });
    const lg = (v) => Math.log(Math.max(v, 1e-15)) / Math.LN10;
    const steps = (arr) => arr.findIndex((v) => v <= 1e-4);
    function draw() {
      p.clear();
      M.forEach((m) => {
        if (!m.on) return;
        const n = Math.min(k, m.e.length - 1), last = m.id !== "s" || k <= n;
        p.seg(m.e.slice(0, n + 1).map((v, i) => [i, lg(v)]), { stroke: m.col, w: 2.5 });
        for (let i = 0; i <= n; i++) p.dot(i, lg(m.e[i]), { r: i === n && last ? 6 : 4.2, fill: m.col, stroke: C.card, w: 1.5 });
      });
      p.vline(k, { stroke: C.muted, w: 1.2, dash: "4 4" });
      const at = (e) => (k < e.length ? sci(e[k], 2) : "< 10⁻⁹");
      ctx.set("k", String(k)); ctx.set("b", at(bis)); ctx.set("c", at(ch)); ctx.set("s", at(se));
      ctx.set("need", "қақ бөлу " + steps(bis) + " · хорда " + steps(ch) + " · қозғалмалы хорда " + (steps(se) - 1));
    }
    p.render = draw;
    p.refresh();
  }

  /* ==========================================================================
     4-тарау: жанамалар (Ньютон) әдісі
     ========================================================================== */

  /* 4.1-сурет — Ньютон әдісінің геометриялық мәні */
  function wNewtonGeom(ctx) {
    let x0 = 2.0;
    const p = ctx.plot({ x0: 0.9, x1: 2.3, y0: -2.7, y1: 5.2 }, { w: 720, h: 400, pad: { l: 54, r: 26, t: 28, b: 48 } });
    p.cfg({ xticks: [1, 1.25, 1.5, 1.75, 2, 2.25], yticks: [-2, -1, 0, 1, 2, 3, 4, 5], xlabel: "x", ylabel: "f(x) = x³ − x − 2" });
    ctx.chipsDef([
      { k: "x0", l: "бастапқы жуықтау x₀" }, { k: "f", l: "f(x₀)" }, { k: "fp", l: "f′(x₀)" },
      { k: "x1", l: "келесі жуықтау x₁", cls: "terra" }, { k: "err", l: "|x₁ − ξ|", cls: "gold" },
      { k: "step", l: "|x₁ − x₀|" }
    ]);
    ctx.note("Қисықтағы <b>x₀</b> нүктесін сүйреңіз: ол нүктедегі <b>жанама</b> Ox осін <b>x₁ = x₀ − f(x₀) / f′(x₀)</b> нүктесінде қияды. «x₀ ← x₁» батырмасы Ньютон итерациясын қайталайды — жуықтаулар ξ түбіріне тез жақындайды.");
    const sl = ctx.slider({ label: "x₀", min: 1.0, max: 2.2, step: 0.01, value: x0, fmt: (v) => num(v, 3), onInput: (v) => { x0 = v; draw(); } });
    const bStep = ctx.btn("x₀ ← x₁ (келесі қадам)", () => {
      const n1 = step(x0);
      if (isFinite(n1) && n1 > 0.85 && n1 < 2.3) { x0 = n1; sl.set(x0); draw(); }
    }, "sm");
    ctx.btn("⟲ x₀ = 2", () => { x0 = 2; sl.set(2); draw(); }, "sm");
    function step(x) { const d = fpBis(x); return d !== 0 ? x - fBis(x) / d : NaN; }
    function draw() {
      p.clear();
      const fx = fBis(x0), fp = fpBis(x0), x1 = step(x0);
      p.curve(fBis, { stroke: C.slate, w: 2.8, n: 240 });
      p.line(x0, 0, x0, fx, { stroke: C.muted, w: 1.2, dash: "4 4", op: 0.75 });
      // жанама
      if (isFinite(x1)) {
        const tailX = x1 + (x1 - x0) * 0.14, tailY = -fx * 0.14;
        p.seg([[x0, fx], [x1, 0], [tailX, tailY]], { stroke: C.gold, w: 2.4 });
        p.dot(x1, 0, { r: 6.5, fill: C.terra, stroke: C.card, w: 1.6 });
        const right = x1 > 2.02 || Math.abs(x1 - XI) < 0.02;
        p.tag(x1, 0, "x₁ = " + num(x1, 5), { dx: 8, dy: 30, anchor: "start", fill: C.terraD, stroke: "#E4C9BC" });
      }
      p.dot(x0, fx, { r: 6.8, fill: C.slate, stroke: C.card, w: 1.8 });
      p.tag(x0, fx, "x₀", { dx: x0 > 2.05 ? -16 : 16, dy: -14, anchor: x0 > 2.05 ? "end" : "start", fill: C.slate, stroke: "#C9D3DA" });
      p.dot(x0, 0, { r: 4.2, fill: C.slate, stroke: C.card, w: 1.2 });
      p.label(x0, 0, "x₀ = " + num(x0, 3), { dy: 34, dx: -4, anchor: "end", fill: C.slate, size: 11.5, weight: 700 });
      // түбір
      p.dot(XI, 0, { r: 4.6, fill: C.red, stroke: C.card, w: 1.3 });
      p.label(XI, 0, "ξ ≈ 1,5214", { dy: 58, dx: 2, anchor: "middle", fill: C.red, size: 11.5, weight: 700 });
      const h = p.handle(x0, fx, { fill: C.slate, color: C.gold, r: 6.8, ring: 17 });
      p.bindDrag(h, { axis: "x", move: (v) => { x0 = clamp(v, 1.0, 2.2); sl.set(x0); draw(); } });
      ctx.set("x0", num(x0, 3)); ctx.set("f", num(fx, 4)); ctx.set("fp", num(fp, 4));
      ctx.set("x1", isFinite(x1) ? num(x1, 6) : "—");
      ctx.set("err", isFinite(x1) ? sci(Math.abs(x1 - XI), 2) : "—");
      ctx.set("step", isFinite(x1) ? num(Math.abs(x1 - x0), 5) : "—");
    }
    p.render = draw;
    p.refresh();
  }

  /* 4.2-сурет — Ньютон мен қақ бөлудің жинақтылығын салыстыру */
  function wNewtonConv(ctx) {
    const N = 6;
    const xs = newtSeq(fBis, fpBis, 2.0, N).slice(0, N + 1);
    const eN = xs.map((x) => Math.max(Math.abs(x - XI), 1e-16));
    const eB = Array.from({ length: N + 1 }, (_, i) => Math.pow(2, -(i + 1))); // кепілді шек (b − a)/2ⁿ⁺¹
    let k = N, showN = true, showB = true;
    const p = ctx.plot({ x0: -0.4, x1: 6.4, y0: -17.2, y1: 0.8 }, {
      w: 720, h: 400, pad: { l: 64, r: 26, t: 28, b: 50 },
      onPick: (x) => { k = clamp(Math.round(x), 0, N); sl.set(k); draw(); }
    });
    p.cfg({
      xticks: [0, 1, 2, 3, 4, 5, 6], xd: 0,
      yticks: [0, -2, -4, -6, -8, -10, -12, -14, -16], yfmt: (e) => pow10(e),
      xlabel: "Итерация нөмірі n", ylabel: "Қателік (логарифмдік шкала)"
    });
    ctx.chipsDef([
      { k: "k", l: "итерация n" }, { k: "x", l: "Ньютон xₙ" },
      { k: "en", l: "Ньютон |xₙ − ξ|", cls: "gold" }, { k: "eb", l: "қақ бөлу шегі", cls: "teal" },
      { k: "note", l: "бақылау" }
    ]);
    ctx.note("Ньютон әдісі (x₀ = 2, алтын) квадраттық жинақталады: дұрыс цифрлар саны әр қадамда шамамен екі еселенеді — 4-қадамда қателік ≈ 3·10⁻⁹, 5-қадамда машиналық дәлдікке жетеді. Қақ бөлудің кепілді шегі (көк) әр қадамда екі есе ғана азаяды. Нүктені сүйреңіз немесе графикті басыңыз.");
    const bN = ctx.btn("● Ньютон әдісі", () => { showN = !showN; bN.classList.toggle("on", showN); draw(); }, "sm");
    const bB = ctx.btn("● Қақ бөлу (шек)", () => { showB = !showB; bB.classList.toggle("on", showB); draw(); }, "sm");
    bN.classList.add("on"); bB.classList.add("on");
    const sl = ctx.slider({ label: "n", min: 0, max: N, step: 1, value: N, fmt: (v) => String(v), onInput: (v) => { k = Math.round(v); draw(); } });
    addPlay(ctx, () => {
      if (k >= N) return false;
      k++; sl.set(k); draw();
      return k < N;
    }, { ms: 760, atEnd: () => k >= N, reset: () => { k = 0; sl.set(0); draw(); } });
    const lg = (v) => Math.log(Math.max(v, 1e-17)) / Math.LN10;
    const fmtE = (v) => v <= 1e-15 ? "< 10⁻¹⁶" : sci(v, 2);
    function draw() {
      p.clear();
      if (showB) {
        p.seg(eB.slice(0, k + 1).map((v, i) => [i, lg(v)]), { stroke: C.teal, w: 2.5 });
        for (let i = 0; i <= k; i++) p.dot(i, lg(eB[i]), { r: i === k ? 6 : 4.4, fill: C.teal, stroke: C.card, w: 1.5 });
      }
      if (showN) {
        p.seg(eN.slice(0, k + 1).map((v, i) => [i, lg(v)]), { stroke: C.gold, w: 2.6 });
        for (let i = 0; i <= k; i++) p.dot(i, lg(eN[i]), { r: i === k ? 6.2 : 4.6, fill: C.gold, stroke: C.card, w: 1.5 });
      }
      p.vline(k, { stroke: C.muted, w: 1.2, dash: "4 4" });
      const left = k > 3;
      if (showN) p.tag(k, lg(eN[k]), "Ньютон: " + fmtE(eN[k]), { dx: left ? -10 : 12, dy: -22, anchor: left ? "end" : "start", fill: C.goldD, stroke: "#E2D2AF", bg: "rgba(252,251,247,.94)" });
      if (showB) p.tag(k, lg(eB[k]), "қақ бөлу шегі: " + sci(eB[k], 2), { dx: left ? -10 : 12, dy: 22, anchor: left ? "end" : "start", fill: C.tealD, stroke: "#BFD8D3", bg: "rgba(252,251,247,.94)" });
      ctx.set("k", String(k)); ctx.set("x", num(xs[k], 8));
      ctx.set("en", fmtE(eN[k])); ctx.set("eb", sci(eB[k], 2));
      ctx.set("note", k <= 1 ? "қателік 0,48 → 0,11" : k <= 2 ? "0,009" : k <= 3 ? "6·10⁻⁵" : k === 4 ? "3·10⁻⁹ — 9 цифр" : k === 5 ? "машиналық дәлдік" : "машиналық дәлдік");
    }
    p.render = draw;
    p.refresh();
  }

  /* 4.3-сурет — нашар бастапқы жуықтау: 0 → 1 → 0 циклі */
  function wNewtonBad(ctx) {
    let x0 = 0;
    const p = ctx.plot({ x0: -2.1, x1: 1.7, y0: -2.3, y1: 5.4 }, {
      w: 720, h: 400, pad: { l: 54, r: 26, t: 28, b: 48 },
      onPick: (x) => { x0 = clamp(x, -1.5, 1.25); sl.set(x0); draw(); }
    });
    p.cfg({ xticks: [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5], yticks: [-2, -1, 0, 1, 2, 3, 4, 5], xlabel: "x", ylabel: "f(x) = x³ − 2x + 2" });
    ctx.chipsDef([
      { k: "x0", l: "x₀" }, { k: "x1", l: "x₁", cls: "terra" }, { k: "x2", l: "x₂", cls: "teal" },
      { k: "x3", l: "x₃" }, { k: "x4", l: "x₄" }, { k: "v", l: "тәртіп", cls: "terra" }
    ]);
    ctx.note("<b>f(x) = x³ − 2x + 2</b> теңдеуінің нақты түбірі біреу (ξ ≈ −1,7693), бірақ <b>x₀ = 0</b> болғанда Ньютон тізбегі <b>0 → 1 → 0 → 1 …</b> 2-цикліне түседі: жанама 0-ден 1-ге, 1-ден қайта 0-ге апарады. x₀-ді сүйреп немесе жүргізгішті жылжытып, басқа бастапқы жуықтауларды тексеріңіз.");
    const sl = ctx.slider({ label: "x₀", min: -1.5, max: 1.25, step: 0.005, value: x0, fmt: (v) => num(v, 3), onInput: (v) => { x0 = v; draw(); } });
    ctx.btn("x₀ = 0 (цикл)", () => { x0 = 0; sl.set(0); draw(); }, "sm");
    ctx.btn("x₀ = −1,5 (жинақталады)", () => { x0 = -1.5; sl.set(-1.5); draw(); }, "sm");
    ctx.btn("x₀ = 0,8 (алысқа секіреді)", () => { x0 = 0.8; sl.set(0.8); draw(); }, "sm");
    const F = (v) => isFinite(v) ? num(v, 5) : "∞";
    function draw() {
      p.clear();
      const xs = newtSeq(fBad, fpBad, x0, 4);
      const fx = fBad(x0);
      const x1 = xs.length > 1 ? xs[1] : NaN;
      p.curve(fBad, { stroke: C.slate, w: 2.8, n: 260 });
      // жанама x₀ нүктесінде
      if (isFinite(xs[0]) && isFinite(fx)) {
        p.line(x0, 0, x0, fx, { stroke: C.muted, w: 1.1, dash: "3 4", op: 0.7 });
        if (isFinite(x1)) {
          const tailX = x1 + (x1 - x0) * 0.12, tailY = -fx * 0.12;
          p.seg([[x0, fx], [x1, 0], [tailX, tailY]], { stroke: C.gold, w: 2.3 });
        }
        p.dot(x0, fx, { r: 6.8, fill: C.slate, stroke: C.card, w: 1.8 });
        p.tag(x0, fx, "x₀ = " + num(x0, 3), { dx: x0 > 0.7 ? -14 : 14, dy: -16, anchor: x0 > 0.7 ? "end" : "start", fill: C.slate, stroke: "#C9D3DA" });
      }
      // тізбек нүктелері осьте
      const cols = [C.navy, C.terra, C.teal, C.slate, C.goldD];
      for (let i = Math.min(xs.length - 1, 4); i >= 0; i--) {
        const xv = xs[i];
        if (!isFinite(xv) || Math.abs(xv) > 1e6) continue;
        if (xv < p.v.x0 - 0.2 || xv > p.v.x1 + 0.2) continue;
        const isCur = i === 0;
        p.dot(xv, 0, { r: isCur ? 6 : 5.2, fill: cols[i], stroke: C.card, w: 1.5 });
        // x₀ қисықтағы белгімен қайталанбас үшін осьте тек нүктені белгілейміз
        if (isCur) continue;
        p.label(xv, 0, "x" + sub(i) + " = " + num(xv, 3), {
          dy: 24 + i * 18, dx: 8, anchor: "start",
          fill: cols[i], size: 11.5, weight: 700
        });
      }
      // түбір
      const root = -1.7692923542386314;
      p.dot(root, 0, { r: 4.4, fill: C.red, stroke: C.card, w: 1.2 });
      p.label(root, 0, "ξ", { dy: -16, dx: -4, fill: C.red, size: 12, weight: 700 });
      const h = p.handle(x0, fx, { fill: C.slate, color: C.gold, r: 6.8, ring: 17 });
      p.bindDrag(h, { axis: "x", move: (v) => { x0 = clamp(v, -1.5, 1.25); sl.set(x0); draw(); } });
      // тәртіпті анықтау
      let verdict, cls = "terra";
      const last = xs[xs.length - 1];
      if (!isFinite(last) || Math.abs(last) > 1e6) verdict = "алшақтайды";
      else if (xs.length > 2 && Math.abs(xs[2] - xs[0]) < 1e-6) verdict = "2-цикл: x₀ → x₁ → x₀";
      else if (xs.length > 1 && Math.abs(xs[1] - xs[0]) < 1e-9) verdict = "қозғалмайтын нүкте";
      else if (Math.abs(fBad(xs[xs.length - 1])) < 1e-6) { verdict = "жинақталады: ξ ≈ " + num(xs[xs.length - 1], 5); cls = "teal"; }
      else verdict = "4 қадамда жинақталмады";
      ctx.set("x0", F(xs[0])); ctx.set("x1", F(xs[1])); ctx.set("x2", F(xs[2]));
      ctx.set("x3", F(xs[3])); ctx.set("x4", F(xs[4]));
      ctx.set("v", verdict, cls);
    }
    p.render = draw;
    p.refresh();
  }

  /* ==========================================================================
     5-тарау: комбинациялық әдіс
     ========================================================================== */

  /* 5.1-сурет — комбинациялық әдістің геометриялық мәні */
  function wCombined(ctx) {
    let a = 1.0, b = 2.0;
    const p = ctx.plot({ x0: 0.9, x1: 2.1, y0: -2.7, y1: 5.0 }, { w: 720, h: 400, pad: { l: 54, r: 26, t: 28, b: 48 } });
    p.cfg({ xticks: [1, 1.25, 1.5, 1.75, 2], yticks: [-2, -1, 0, 1, 2, 3, 4, 5], xlabel: "x", ylabel: "f(x) = x³ − x − 2" });
    ctx.chipsDef([
      { k: "a", l: "сол ұш a" }, { k: "b", l: "оң ұш b", cls: "teal" },
      { k: "a1", l: "хорда нүктесі a₁", cls: "gold" }, { k: "b1", l: "жанама нүктесі b₁", cls: "teal" },
      { k: "w", l: "кесінді ені [a₁; b₁]", cls: "gold" }, { k: "v", l: "жаңа кесінді", cls: "teal" }
    ]);
    ctx.note("A нүктесінен <b>хорда</b> (алтын) жүргізіледі — ол Ox осін <b>a₁</b> нүктесінде қияды. B нүктесінен <b>жанама</b> (көк) жүргізіледі — ол Ox осін <b>b₁</b> нүктесінде қияды. Жаңа кесінді <b>[a₁; b₁]</b> ескі [a; b] кесіндісінің ішінде жатыр және екі жақтан да қысқарған. A және B нүктелерін сүйреп көріңіз.");
    function draw() {
      p.clear();
      const fa = fBis(a), fb = fBis(b);
      const a1 = a - fa * (b - a) / (fb - fa);
      const b1 = b - fb / fpBis(b);
      const ok = Math.abs(fb - fa) > 1e-12 && (a1 >= a - 0.01) && (b1 <= b + 0.01) && a1 < b1;
      // бастапқы және жаңа кесінділер
      p.band(a, b, { fill: C.goldSoft, op: 0.55 });
      if (isFinite(a1) && isFinite(b1)) p.band(a1, b1, { fill: C.tealSoft, op: 0.85 });
      p.curve(fBis, { stroke: C.slate, w: 2.8, n: 240 });
      p.rect(a, b, -0.24, 0.24, { fill: C.goldL, op: 0.9, rx: 4 });
      if (isFinite(a1) && isFinite(b1)) p.rect(a1, b1, -0.36, 0.36, { fill: "#9CCAC1", op: 0.95, rx: 4 });
      // түбір
      p.dot(XI, 0, { r: 4.4, fill: C.red, stroke: C.card, w: 1.2 });
      p.label(XI, 0, "ξ", { dx: 0, dy: -18, fill: C.red, size: 12.5, weight: 700 });
      // хорда A–B
      if (isFinite(a1)) {
        let xc = a - (b - a) * 0.08, yc = fBis(xc);
        p.seg([[xc, yc], [b, fb]], { stroke: C.gold, w: 2.2, op: 0.9 });
        p.line(a, 0, a, fa, { stroke: C.muted, w: 1, dash: "3 4", op: 0.65 });
        p.dot(a1, 0, { r: 6.2, fill: C.gold, stroke: C.card, w: 1.6 });
        p.tag(a1, 0, "a₁ = " + num(a1, 4), { dx: -10, dy: 28, anchor: "end", fill: C.goldD, stroke: "#E2D2AF" });
        // хорданың оське түсірілген нүктесі
        const yC = fa + (fb - fa) * (a1 - a) / (b - a);
        p.line(a1, 0, a1, Math.max(0, yC), { stroke: C.gold, w: 1, dash: "2 3", op: 0.5 });
      }
      // жанама B нүктесінде
      if (isFinite(b1)) {
        const sl = fpBis(b);
        const x2 = clamp(b1 + (b1 - b) * 0.16, p.v.x0 - 0.02, p.v.x1 + 0.02);
        const y2 = fb + sl * (x2 - b);
        p.seg([[b, fb], [x2, y2]], { stroke: C.teal, w: 2.2, op: 0.9 });
        p.line(b, 0, b, fb, { stroke: C.muted, w: 1, dash: "3 4", op: 0.65 });
        p.dot(b1, 0, { r: 6.2, fill: C.teal, stroke: C.card, w: 1.6 });
        p.tag(b1, 0, "b₁ = " + num(b1, 4), { dx: 10, dy: 28, anchor: "start", fill: C.tealD, stroke: "#BFD8D3" });
      }
      // A және B нүктелері
      const hA = p.handle(a, fa, { fill: C.slate, color: C.gold, r: 6.6, ring: 17 });
      const hB = p.handle(b, fb, { fill: C.navy, color: C.teal, r: 6.6, ring: 17 });
      p.tag(a, fa, "A", { dx: -15, dy: 4, anchor: "end", fill: C.slate, stroke: "#C9D3DA" });
      p.tag(b, fb, "B", { dx: -15, dy: -4, anchor: "end", fill: C.navy, stroke: "#C5CED6" });
      p.bindDrag(hA, { axis: "x", move: (v) => { a = clamp(v, 0.93, b - 0.1); draw(); } });
      p.bindDrag(hB, { axis: "x", move: (v) => { b = clamp(v, a + 0.1, 2.07); draw(); } });
      ctx.set("a", num(a, 3)); ctx.set("b", num(b, 3));
      ctx.set("a1", isFinite(a1) ? num(a1, 5) : "—");
      ctx.set("b1", isFinite(b1) ? num(b1, 5) : "—");
      ctx.set("w", isFinite(b1 - a1) ? sci(b1 - a1, 2) : "—");
      ctx.set("v", ok ? "f(a₁) < 0 < f(b₁), [a₁; b₁] ⊂ [a; b]" : "кесінді тарылмайды — басқа ұштарды таңдаңыз", ok ? "teal" : "terra");
    }
    p.render = draw;
    p.refresh();
  }

  /* 5.2-сурет — комбинациялық әдістің алғашқы қадамдары */
  function wCombinedIter(ctx) {
    const maxK = 4;
    const rows = combSeq(fBis, fpBis, 1, 2, maxK);
    // әр қадамның кесінділері
    const segs = [{ a: 1, b: 2 }];
    rows.forEach((r) => segs.push({ a: r.an, b: r.bn }));
    let k = maxK;
    const p = ctx.plot({ x0: 0.95, x1: 2.05, y0: -2.5, y1: 4.9 }, { w: 720, h: 400, pad: { l: 54, r: 26, t: 28, b: 48 } });
    p.cfg({ xticks: [1, 1.25, 1.5, 1.75, 2], yticks: [-2, -1, 0, 1, 2, 3, 4], xlabel: "x", ylabel: "f(x) = x³ − x − 2" });
    ctx.chipsDef([
      { k: "k", l: "қадам" }, { k: "a", l: "aₖ", cls: "gold" }, { k: "b", l: "bₖ", cls: "teal" },
      { k: "w", l: "кесінді ені bₖ − aₖ" }, { k: "m", l: "орта xₖ = (aₖ + bₖ)/2", cls: "gold" },
      { k: "e", l: "|xₖ − ξ|", cls: "terra" }
    ]);
    ctx.note("Әр қадамда <b>[aₖ; bₖ]</b> кесіндісінің сол ұшы хордамен (алтын), оң ұшы жанамамен (көк) жаңарады. Ені тез кішіреп, тізбек түбірге квадраттық жылдамдықпен жақындайды. Қадам жүргізгішін, «Ойнатуды» пайдаланыңыз немесе графикті басыңыз.");
    const sl = ctx.slider({ label: "қадам k", min: 0, max: maxK, step: 1, value: k, fmt: (v) => String(v), onInput: (v) => { k = Math.round(v); draw(); } });
    addPlay(ctx, () => {
      if (k >= maxK) return false;
      k++; sl.set(k); draw();
      return k < maxK;
    }, { ms: 1000, atEnd: () => k >= maxK, reset: () => { k = 0; sl.set(0); draw(); } });
    ctx.btn("⟲ Бастау", () => { k = 0; sl.set(0); draw(); }, "sm");
    ctx.btn("Барлығы", () => { k = maxK; sl.set(maxK); draw(); }, "sm");
    function draw() {
      p.clear();
      p.curve(fBis, { stroke: C.slate, w: 2.8, n: 240 });
      // барлық кесінділер (ағымдағысы ерекшеленеді)
      for (let i = 0; i <= k; i++) {
        const s = segs[i], cur = i === k;
        const col = i === 0 ? C.goldL : i % 2 ? "#9CCAC1" : "#7FB8AD";
        p.rect(s.a, s.b, cur ? -0.34 : -0.2, cur ? 0.34 : 0.2, { fill: col, op: cur ? 0.95 : 0.6, rx: 3 });
      }
      // ағымдағы кесінді жолағы
      const cur = segs[k];
      p.band(cur.a, cur.b, { fill: k === 0 ? "#F4E6C8" : C.tealSoft, op: 0.55 });
      // соңғы қадамның сызықтары
      if (k > 0) {
        const r = rows[k - 1];
        const fa = fBis(r.a), fb = fBis(r.b);
        // хорда (a, f(a)) → (b, f(b))
        p.seg([[r.a, fa], [r.b, fb]], { stroke: C.gold, w: 2.2 });
        p.dot(r.an, 0, { r: 6, fill: C.gold, stroke: C.card, w: 1.6 });
        // жанама (b, f(b)) → (bn, 0)
        const slp = fpBis(r.b);
        const x2 = r.bn + (r.bn - r.b) * 0.12;
        p.seg([[r.b, fb], [x2, fb + slp * (x2 - r.b)]], { stroke: C.teal, w: 2.2 });
        p.dot(r.bn, 0, { r: 6, fill: C.teal, stroke: C.card, w: 1.6 });
        // орта нүкте
        const mid = (r.an + r.bn) / 2;
        p.line(mid, 0, mid, fBis(mid), { stroke: C.gold, w: 1.2, dash: "3 3", op: 0.8 });
        p.dot(mid, fBis(mid), { r: 4.6, fill: C.gold, stroke: C.card, w: 1.4 });
        p.line(r.an, 0, r.an, fBis(r.an), { stroke: C.gold, w: 1, dash: "3 4", op: 0.55 });
        p.line(r.bn, 0, r.bn, fBis(r.bn), { stroke: C.teal, w: 1, dash: "3 4", op: 0.55 });
        // жапсырмалар
        const w1 = r.bn - r.an;
        p.tag(r.an, 0, "a" + sub(k) + " = " + num(r.an, w1 < 0.01 ? 6 : 4), { dx: -10, dy: 26, anchor: "end", fill: C.goldD, stroke: "#E2D2AF" });
        p.tag(r.bn, 0, "b" + sub(k) + " = " + num(r.bn, w1 < 0.01 ? 6 : 4), { dx: 10, dy: 44, anchor: "start", fill: C.tealD, stroke: "#BFD8D3" });
        if (k <= 2) p.tag(mid, fBis(mid), "x" + sub(k), { dx: 14, dy: -18, anchor: "start", fill: C.goldD, stroke: "#E2D2AF" });
      }
      // түбір
      p.dot(XI, 0, { r: 4.6, fill: C.red, stroke: C.card, w: 1.3 });
      p.label(XI, 0, "ξ ≈ 1,5214", { dy: k >= 3 ? 72 : 88, dx: 4, anchor: "start", fill: C.red, size: 11.5, weight: 700 });
      // көрсеткіштер
      const r = k > 0 ? rows[k - 1] : null;
      const ca = r ? r.an : 1, cb = r ? r.bn : 2, mid = (ca + cb) / 2;
      ctx.set("k", String(k));
      ctx.set("a", num(ca, k >= 2 ? 6 : 4)); ctx.set("b", num(cb, k >= 2 ? 7 : 5));
      ctx.set("w", sci(cb - ca, 3));
      ctx.set("m", num(mid, 8));
      ctx.set("e", sci(Math.abs(mid - XI), 2));
    }
    p.render = draw;
    p.refresh();
  }

  /* 5.3-сурет — төрт әдісті салыстыру */
  function wMethodsCompare(ctx) {
    const N = 12;
    const seqs = {};
    // әр әдістің k = 0..N нүктелеріндегі қателіктері
    const eBis = Array.from({ length: N + 1 }, (_, i) => Math.pow(2, -(i + 1))); // кепілді шек (b − a)/2ⁿ⁺¹
    const eCh = [Math.abs(1.0 - XI)].concat(chordSeq(fBis, 1, 2, N).map((r) => Math.abs(r.c - XI)));
    const newt = newtSeq(fBis, fpBis, 2.0, N);
    const eNw = newt.slice(0, N + 1).map((x) => Math.abs(x - XI));
    // жеткілікті дәлдікке жеткенде (fa = fb = 0) формула 0/0 береді — қателікті 0 деп аламыз
    const fin = (v) => (isFinite(v) ? Math.abs(v) : 0);
    const eCm = [0.5].concat(combSeq(fBis, fpBis, 1, 2, N).map((r) => fin((r.bn - r.an) / 2))); // кепілді шек (bₙ − aₙ)/2
    const M = [
      { id: "bis", l: "Қақ бөлу (шек)", col: C.teal, e: eBis, dash: null, need: null },
      { id: "ch", l: "Хордалар", col: C.gold, e: eCh, dash: "7 4", need: null },
      { id: "nw", l: "Ньютон", col: C.terra, e: eNw, dash: null, need: null },
      { id: "cm", l: "Комбинациялық (шек)", col: C.navy, e: eCm, dash: "3 3", need: null }
    ];
    const show = { bis: true, ch: true, nw: true, cm: true };
    let k = N, le = -6;
    const p = ctx.plot({ x0: -0.3, x1: 12.3, y0: -17.4, y1: 0.9 }, {
      w: 720, h: 400, pad: { l: 64, r: 26, t: 28, b: 50 },
      onPick: (x) => { k = clamp(Math.round(x), 0, N); slK.set(k); draw(); }
    });
    p.cfg({
      xticks: [0, 2, 4, 6, 8, 10, 12], xd: 0,
      yticks: [0, -2, -4, -6, -8, -10, -12, -14, -16], yfmt: (e) => pow10(e),
      xlabel: "Итерация нөмірі n", ylabel: "Қателік (логарифмдік шкала)"
    });
    ctx.chipsDef([
      { k: "k", l: "итерация n" }, { k: "e", l: "нүктедегі ең кіші қателік" },
      { k: "need", l: "ε жету үшін қажет қадам", cls: "gold" },
      { k: "eps", l: "берілген дәлдік ε", cls: "teal" }
    ]);
    ctx.note("Төрт әдістің қателік қисықтары (логарифмдік масштаб): <b>қақ бөлу</b> (көк, тұтас) — ең баяу; <b>хордалар</b> (алтын, штрих) — орташа; <b>Ньютон</b> (қызғылт) және <b>комбинациялық</b> (көкшіл, нүктелі) — ең жылдам. Қақ бөлу мен комбинациялық әдіс үшін кепілді шек, қалғандары үшін нақты қателік салынған. Сары көлденең сызық — ε дәлдік деңгейі. Қисықтарды қосып/өшіріп, ε мен n-ді өзгертіңіз.");
    // қажетті қадамдар саны (5.2-кестемен бірдей: қақ бөлу мен комбинациялық — кепілді шек, қалғандары — нақты қателік)
    function counts(eps) {
      const nBis = Math.ceil(Math.log2(1 / (2 * eps)));
      const b = 2, fb = fBis(b);
      let c = 1, nCh = 0;
      while (Math.abs(c - XI) > eps && nCh < 500) { c = c - fBis(c) * (b - c) / (fb - fBis(c)); nCh++; }
      let x = 2, nNw = 0;
      while (Math.abs(x - XI) > eps && nNw < 100) { x = x - fBis(x) / fpBis(x); nNw++; }
      let ca = 1, cb = 2, nCm = 0;
      while (Math.abs(cb - ca) > 2 * eps && nCm < 100) {
        const fa = fBis(ca), fbv = fBis(cb);
        const an = ca - fa * (cb - ca) / (fbv - fa), bn = cb - fbv / fpBis(cb);
        ca = an; cb = bn; nCm++;
      }
      return { bis: nBis, ch: nCh, nw: nNw, cm: nCm };
    }
    M.forEach((m) => {
      const b = ctx.btn("● " + m.l, () => { show[m.id] = !show[m.id]; b.classList.toggle("on", show[m.id]); draw(); }, "sm");
      b.classList.add("on");
      m.btn = b;
    });
    const slK = ctx.slider({ label: "n", min: 0, max: N, step: 1, value: k, fmt: (v) => String(v), onInput: (v) => { k = Math.round(v); draw(); } });
    const slE = ctx.slider({ label: "ε", min: -10, max: -2, step: 1, value: le, fmt: (v) => pow10(v), onInput: (v) => { le = Math.round(v); draw(); } });
    addPlay(ctx, () => {
      if (k >= N) return false;
      k++; slK.set(k); draw();
      return k < N;
    }, { ms: 620, atEnd: () => k >= N, reset: () => { k = 0; slK.set(0); draw(); } });
    const lg = (v) => Math.log(Math.max(v, 1e-17)) / Math.LN10;
    function draw() {
      p.clear();
      const eps = Math.pow(10, le), cnt = counts(eps);
      // ε сызығы
      p.hline(le, { stroke: C.gold, w: 1.8, dash: "8 4" });
      p.tag(12.2, le, "ε = " + pow10(le), { dx: -4, dy: -15, anchor: "end", fill: C.goldD, stroke: "#E2D2AF", bg: "rgba(252,251,247,.95)" });
      // қисықтар
      let minE = 1;
      M.forEach((m) => {
        m.need = cnt[m.id];
        if (!show[m.id]) return;
        const pts = [];
        for (let i = 0; i <= k; i++) pts.push([i, lg(m.e[i])]);
        p.seg(pts, { stroke: m.col, w: 2.4, dash: m.dash || undefined });
        for (let i = 0; i <= k; i++) p.dot(i, lg(m.e[i]), { r: i === k ? 5.8 : 3.8, fill: m.col, stroke: C.card, w: 1.4 });
        minE = Math.min(minE, m.e[k]);
      });
      p.vline(k, { stroke: C.muted, w: 1.1, dash: "4 4" });
      // ағымдағы нүктелердің жапсырмалары (ең жылдам әдіс жоғары, т.б. — тек атау)
      ctx.set("k", String(k));
      ctx.set("e", sci(minE, 2));
      ctx.set("eps", "ε = " + pow10(le));
      ctx.set("need", "қақ бөлу " + cnt.bis + " · хорда " + cnt.ch + " · Ньютон " + cnt.nw + " · комбинация " + cnt.cm);
    }
    p.render = draw;
    p.refresh();
  }

  /* ==========================================================================
     6-тарау: сызықтық алгебралық теңдеулер жүйесі (Якоби, Зейдель)
     ========================================================================== */

  function mixCol(c1, c2, t) {
    const h = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
    const a = h(c1), b = h(c2);
    t = clamp(t, 0, 1);
    return "rgb(" + a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(",") + ")";
  }
  function numS(v, d) { return num(v, d).replace("-", "−"); }
  function vecTxt(x, d) { return "(" + x.map((v) => num(v, d)).join("; ") + ")"; }

  /* 6.1-сурет — 2×2 жүйенің геометриялық көрінісі және итерациялық траекториялар */
  function wSlaeGeom(ctx) {
    const XS = [19 / 11, 23 / 11]; // x* = (1,7273; 2,0909)
    let x0 = [0, 0], k = 2;
    const p = ctx.plot({ x0: -0.25, x1: 3.05, y0: -0.25, y1: 3.05 }, {
      w: 640, h: 540, pad: { l: 52, r: 22, t: 26, b: 48 },
      onPick: (x, y) => { x0 = [clamp(x, 0.05, 2.95), clamp(y, 0.05, 2.95)]; sl.set(k); draw(); }
    });
    p.cfg({
      xticks: [0, 0.5, 1, 1.5, 2, 2.5, 3], yticks: [0, 0.5, 1, 1.5, 2, 2.5, 3],
      xlabel: "x₁", ylabel: "x₂"
    });
    ctx.chipsDef([
      { k: "k", l: "қадам k" },
      { k: "j", l: "Якоби x⁽ᵏ⁾", cls: "teal" }, { k: "s", l: "Зейдель x⁽ᵏ⁾", cls: "terra" },
      { k: "ej", l: "‖x⁽ᵏ⁾ − x*‖∞ (Якоби)" }, { k: "es", l: "‖x⁽ᵏ⁾ − x*‖∞ (Зейдель)" }
    ]);
    ctx.note("Көк түзу — <b>4x₁ + x₂ = 9</b>, алтын түзу — <b>x₁ + 3x₂ = 8</b>; олардың қиылысуы <b>x* = (1,7273; 2,0909)</b> — жүйенің дәл шешімі. Бастапқы <b>x⁽⁰⁾</b> нүктесін сүйреңіз немесе графикті басыңыз: Якоби (көк) және Зейдель (қызғылт) траекториялары «баспалдақ» түрінде x*-ға жақындайды. Зейдель жаңа x₁ мәнін бірден қолданады; бұл жүйеде ол тезірек жинақталады, бірақ жеке итерацияда әрқашан дәлірек болуы міндетті емес.");
    const sl = ctx.slider({ label: "қадам k", min: 0, max: 8, step: 1, value: k, fmt: (v) => String(v), onInput: (v) => { k = Math.round(v); draw(); } });
    addPlay(ctx, () => {
      if (k >= 8) return false;
      k++; sl.set(k); draw();
      return k < 8;
    }, { ms: 800, atEnd: () => k >= 8, reset: () => { k = 0; sl.set(0); draw(); } });
    ctx.btn("⟲ Бастау", () => { x0 = [0, 0]; k = 0; sl.set(0); draw(); }, "sm");
    function jStep(x) { return [(9 - x[1]) / 4, (8 - x[0]) / 3]; }
    function sStep(x) { const x1 = (9 - x[1]) / 4; return [x1, (8 - x1) / 3]; }
    function star(x, y, r, fill) {
      const pts = [];
      for (let i = 0; i < 10; i++) {
        const rr = i % 2 ? r * 0.44 : r, a = -Math.PI / 2 + i * Math.PI / 5;
        pts.push([p.X(x) + rr * Math.cos(a), p.Y(y) + rr * Math.sin(a)]);
      }
      S("path", { d: "M" + pts.map((q) => q[0].toFixed(1) + " " + q[1].toFixed(1)).join("L") + "Z", fill, stroke: C.card, "stroke-width": 1.3 }, p.gTop);
    }
    function draw() {
      p.clear();
      // түзулер: 4x₁ + x₂ = 9 (көк), x₁ + 3x₂ = 8 (алтын)
      p.curve((x) => (9 - 4 * x), { stroke: C.blue, w: 2.8, n: 80 });
      p.curve((x) => (8 - x) / 3, { stroke: C.gold, w: 2.8, n: 80 });
      p.tag(1.52, 2.92, "4x₁ + x₂ = 9", { dx: 12, dy: 2, anchor: "start", fill: C.blue, stroke: "#C3D6E4", bg: "rgba(252,251,247,.92)" });
      p.tag(0.18, 2.607, "x₁ + 3x₂ = 8", { dx: 4, dy: -14, anchor: "start", fill: C.goldD, stroke: "#E2D2AF", bg: "rgba(252,251,247,.92)" });
      // траекториялар
      const PJ = [x0.slice()], PS = [x0.slice()];
      for (let i = 0; i < k; i++) { PJ.push(jStep(PJ[i])); PS.push(sStep(PS[i])); }
      function pathOf(P, col) {
        const pts = [];
        for (let i = 1; i <= k; i++) {
          // «баспалдақ»: алдымен x₁ жаңарады (көлденең), содан кейін x₂ (тік)
          pts.push([P[i - 1][0], P[i - 1][1]], [P[i][0], P[i - 1][1]], [P[i][0], P[i][1]]);
        }
        if (pts.length > 2) p.seg(pts, { stroke: col, w: 1.8, op: 0.8 });
      }
      pathOf(PJ, C.teal); pathOf(PS, C.terra);
      // аралық нүктелер
      for (let i = 1; i <= k; i++) {
        p.dot(PJ[i][0], PJ[i][1], { r: i === k ? 5.4 : 3.2, fill: C.teal, stroke: C.card, w: 1.2, op: i === k ? 1 : 0.75 });
        p.dot(PS[i][0], PS[i][1], { r: i === k ? 5.4 : 3.2, fill: C.terra, stroke: C.card, w: 1.2, op: i === k ? 1 : 0.75 });
      }
      // дәл шешім
      star(XS[0], XS[1], 9, C.gold);
      p.tag(XS[0], XS[1], "x* = (1,7273; 2,0909)", { dx: -12, dy: 30, anchor: "end", fill: C.goldD, stroke: "#E2D2AF", bg: "rgba(252,251,247,.95)" });
      // ағымдағы нүктелер
      const cj = PJ[k], cs = PS[k];
      p.dot(cj[0], cj[1], { r: 6.2, fill: C.teal, stroke: C.card, w: 1.6 });
      p.dot(cs[0], cs[1], { r: 6.2, fill: C.terra, stroke: C.card, w: 1.6 });
      if (k > 0) {
        const dj = Math.hypot(cj[0] - cs[0], cj[1] - cs[1]);
        p.tag(cj[0], cj[1], "Якоби", { dx: dj < 0.12 ? 16 : 10, dy: dj < 0.12 ? 30 : 18, anchor: "start", fill: C.tealD, stroke: "#BFD8D3" });
        p.tag(cs[0], cs[1], "Зейдель", { dx: dj < 0.12 ? -16 : -10, dy: dj < 0.12 ? -30 : -18, anchor: "end", fill: C.terraD, stroke: "#E4C9BC" });
      }
      // бастапқы нүкте
      const h = p.handle(x0[0], x0[1], { fill: C.navy, color: C.gold, r: 6.6, ring: 17 });
      p.bindDrag(h, { move: (x, y) => { x0 = [clamp(x, 0.05, 2.95), clamp(y, 0.05, 2.95)]; draw(); } });
      p.tag(x0[0], x0[1], "x⁽⁰⁾", { dx: x0[0] > 2.2 ? -14 : 14, dy: x0[1] > 2.4 ? 18 : -18, anchor: x0[0] > 2.2 ? "end" : "start", fill: C.navy, stroke: "#C5CED6" });
      // көрсеткіштер
      const ej = Math.max(Math.abs(cj[0] - XS[0]), Math.abs(cj[1] - XS[1]));
      const es = Math.max(Math.abs(cs[0] - XS[0]), Math.abs(cs[1] - XS[1]));
      ctx.set("k", String(k));
      ctx.set("j", vecTxt(cj, 4)); ctx.set("s", vecTxt(cs, 4));
      ctx.set("ej", sci(ej, 2)); ctx.set("es", sci(es, 2));
    }
    p.render = draw;
    p.refresh();
  }

  /* 6.2-сурет — жинақтылық коэффициенті q-ға қателіктің тәуелділігі */
  function wSpectral(ctx) {
    const KMAX = 15, EMIN = -8, EMAX = -1;
    const presets = [
      { q: 0.9, col: C.terra, l: "q = 0,9" },
      { q: 0.5, col: C.slate, l: "q = 0,5" },
      { q: 0.1, col: C.teal, l: "q = 0,1" }
    ];
    let q = 0.5, k = 6, le = -4;
    const p = ctx.plot({ x0: -0.4, x1: 15.45, y0: -8.45, y1: 0.45 }, {
      w: 720, h: 385, pad: { l: 62, r: 24, t: 28, b: 50 },
      onPick: (x) => { k = clamp(Math.round(x), 0, KMAX); slK.set(k); draw(); }
    });
    p.cfg({
      xticks: [0, 3, 6, 9, 12, 15], xd: 0,
      yticks: [0, -1, -2, -3, -4, -5, -6, -7, -8], yfmt: (e) => pow10(e),
      xlabel: "Итерация нөмірі k", ylabel: "Қателік еₖ (логарифмдік шкала)"
    });
    ctx.chipsDef([
      { k: "q", l: "жинақтылық коэффициенті q", cls: "gold" },
      { k: "k", l: "итерация k" }, { k: "qk", l: "qᵏ" },
      { k: "eps", l: "берілген дәлдік ε", cls: "teal" },
      { k: "need", l: "ε-ға жету үшін қажет k", cls: "gold" },
      { k: "v", l: "k қадамындағы жағдай", cls: "teal" }
    ]);
    ctx.note("Қателік еₖ ≤ e₀·qᵏ заңымен кішірейеді. <b>q неғұрлым кіші болса</b>, соғұрлым тез жинақталады: q = 0,1 үшін 4 қадам жеткілікті, ал q = 0,9 үшін 88 қадам қажет (ε = 10⁻⁴). Қисықты немесе жүргізгішті сүйреңіз, q пресеттерін басыңыз, графикті басыңыз.")
    const btns = presets.map((ps) => ctx.btn(ps.l, () => { q = ps.q; slQ.set(q); draw(); }, "sm"));
    const slQ = ctx.slider({ label: "q", min: 0.05, max: 0.95, step: 0.05, value: q, fmt: (v) => num(v, 2), onInput: (v) => { q = v; draw(); } });
    const slK = ctx.slider({ label: "k", min: 0, max: KMAX, step: 1, value: k, fmt: (v) => String(v), onInput: (v) => { k = Math.round(v); draw(); } });
    const slE = ctx.slider({ label: "ε", min: EMIN, max: EMAX, step: 1, value: le, fmt: (v) => pow10(v), onInput: (v) => { le = Math.round(v); draw(); } });
    addPlay(ctx, () => {
      if (k >= KMAX) return false;
      k++; slK.set(k); draw();
      return k < KMAX;
    }, { ms: 420, atEnd: () => k >= KMAX, reset: () => { k = 0; slK.set(0); draw(); } });
    const lg = (v) => Math.log(Math.max(v, 1e-17)) / Math.LN10;
    function y0Clamp() { return -8.45; }
    function draw() {
      p.clear();
      const eps = Math.pow(10, le), lq = log10(q);
      const need = Math.max(1, Math.ceil(Math.log(eps) / Math.log(q) - 1e-12));
      // пресеттер (ағымдағы q-дан өзгешелері ғана)
      presets.forEach((ps, i) => {
        btns[i].classList.toggle("on", Math.abs(q - ps.q) < 1e-9);
        if (Math.abs(q - ps.q) < 0.025) return;
        const lqp = log10(ps.q);
        p.seg([[0, 0], [KMAX, KMAX * lqp]], { stroke: ps.col, w: 1.8, dash: "6 4", op: 0.55 });
        // белгіні сызық көріністен шығатын нүктенің жанына қоямыз (құлап кетпес үшін)
        const kk = Math.min(KMAX, Math.max(1, (y0Clamp() + 0.32) / lqp));
        const yy = kk * lqp;
        p.tag(kk, yy, "q = " + num(ps.q, 1), { dx: kk >= KMAX ? -6 : 8, dy: kk >= KMAX ? 24 : -12, anchor: kk >= KMAX ? "end" : "start", fill: ps.col, stroke: C.hair, bg: "rgba(252,251,247,.9)", size: 11 });
      });
      // ε деңгейі
      p.hline(le, { stroke: C.gold, w: 1.9, dash: "8 4" });
      p.tag(0.05, le, "ε = " + pow10(le), { dx: 8, dy: -16, anchor: "start", fill: C.goldD, stroke: "#E2D2AF", bg: "rgba(252,251,247,.95)" });
      // егер қажетті k көрініске сыятын болса — белгілейміз
      if (need <= KMAX) {
        p.line(need, p.v.y0, need, le, { stroke: C.gold, w: 1.4, dash: "4 4", op: 0.85 });
        p.dot(need, le, { r: 6, fill: C.gold, stroke: C.card, w: 1.6 });
        p.tag(need, le, "k = " + need, { dx: need > 10 ? -8 : 8, dy: 20, anchor: need > 10 ? "end" : "start", fill: C.goldD, stroke: "#E2D2AF", bg: "rgba(252,251,247,.95)" });
      }
      // ағымдағы q қисығы
      p.seg([[0, 0], [KMAX, KMAX * lq]], { stroke: C.navy, w: 3 });
      for (let i = 0; i <= KMAX; i++) {
        const yy = i * lq;
        if (yy < p.v.y0 - 0.1) break;
        p.dot(i, yy, { r: i === k ? 6.4 : 3.6, fill: i === k ? C.gold : C.navy, stroke: C.card, w: 1.4, op: i <= k ? 1 : 0.55 });
      }
      p.vline(k, { stroke: C.muted, w: 1.1, dash: "4 4" });
      const qk = Math.pow(q, k), reached = k >= need;
      ctx.set("q", num(q, 2));
      ctx.set("k", String(k));
      ctx.set("qk", sci(qk, 3));
      ctx.set("eps", pow10(le));
      ctx.set("need", need + " қадам");
      ctx.set("v", reached ? "qᵏ ≤ ε — дәлдікке жеттік" : "qᵏ > ε — әлі жетпедік", reached ? "teal" : "gold");
    }
    p.render = draw;
    p.refresh();
  }

  /* 6.3-сурет — Зейдель әдісінің блок-схемасы (қадамдық орындалу) */
  function wSeidelFlow(ctx) {
    const A = [[4, 0.24, -0.08], [0.09, 3, -0.15], [0.04, -0.08, 4]], B = [8, 9, 20];
    function stepS(x) {
      const y = x.slice();
      for (let i = 0; i < 3; i++) {
        let s = B[i];
        for (let j = 0; j < 3; j++) if (j !== i) s -= A[i][j] * y[j];
        y[i] = s / A[i][i];
      }
      return y;
    }
    let le = -5;
    let trace = [], idx = 0;
    const nodes = [
      { id: "s0", x: 170, y: 14, w: 360, h: 46, type: "dark", lines: [{ t: "Басы: A, b, ε, x⁽⁰⁾ енгізу" }] },
      { id: "s1", x: 250, y: 86, w: 200, h: 40, type: "light", lines: [{ t: "k := 0" }] },
      { id: "s2", x: 92, y: 150, w: 516, h: 92, type: "gold", lines: [
        { t: "i = 1, 2, …, n үшін (Зейдель формуласы):", dy: -22, size: 13, weight: 600, fill: C.ink2 },
        { t: "xᵢ⁽ᵏ⁺¹⁾ = (bᵢ − ∑ⱼ<ᵢ aᵢⱼxⱼ⁽ᵏ⁺¹⁾ − ∑ⱼ>ᵢ aᵢⱼxⱼ⁽ᵏ⁾) / aᵢᵢ", dy: 14, size: 15, weight: 700, fill: C.ink }
      ] },
      { id: "s3", x: 160, y: 286, w: 380, h: 46, type: "dec", lines: [{ t: "‖x⁽ᵏ⁺¹⁾ − x⁽ᵏ⁾‖ < ε ?" }] },
      { id: "s4", x: 250, y: 396, w: 200, h: 40, type: "light", lines: [{ t: "k := k + 1" }] },
      { id: "s5", x: 170, y: 496, w: 360, h: 48, type: "dark", lines: [{ t: "Жауап: x⁽ᵏ⁺¹⁾" }] }
    ];
    const edges = [
      { id: "e0", d: "M350 60 L350 86" },
      { id: "e1", d: "M350 126 L350 150" },
      { id: "e2", d: "M350 242 L350 286" },
      { id: "e3", d: "M350 332 L350 396", label: "Жоқ", lx: 362, ly: 366, anchor: "start", size: 12 },
      { id: "e4", d: "M250 416 L52 416 L52 196 L92 196", kind: "teal", label: "Қайталау", lx: 36, ly: 306, rot: -90, size: 12 },
      { id: "e5", d: "M540 309 L612 309 L612 520 L530 520", label: "Иә", lx: 556, ly: 297, anchor: "start", size: 12 }
    ];
    const host = ctx.host(); host.innerHTML = "";
    const fl = flowScene(host, { w: 700, h: 562, nodes, edges });
    ctx.chipsDef([
      { k: "st", l: "қадам" }, { k: "k", l: "k" },
      { k: "x", l: "x⁽ᵏ⁾" }, { k: "d", l: "‖x⁽ᵏ⁾ − x⁽ᵏ⁻¹⁾‖∞" },
      { k: "eps", l: "ε", cls: "teal" }, { k: "out", l: "нәтиже", cls: "teal" }
    ]);
    function build(eps) {
      const epsTxt = "10" + sup(Math.round(log10(eps)));
      let x = [0, 0, 0], it = 0, first = true;
      const t = [];
      t.push({ node: "s0", edge: "e0", text: "Бастапқы мәндер енгізілді: A үшінші ретті матрица, b = (8; 9; 20)ᵀ, ε = " + epsTxt + ", x⁽⁰⁾ = (0; 0; 0).", k: 0, x: x.slice(), d: null });
      t.push({ node: "s1", edge: "e1", text: "Итерация санауышы нөлге қойылды: k := 0.", k: 0, x: x.slice(), d: null });
      while (it < 20) {
        it++;
        const xn = stepS(x);
        let d = 0;
        for (let i = 0; i < 3; i++) d = Math.max(d, Math.abs(xn[i] - x[i]));
        t.push({ node: "s2", edge: "e2", text: "k = " + (it - 1) + ": Зейдель формуласы бойынша x⁽" + it + "⁾ = " + vecTxt(xn, 6) + " есептелді (x₁ жаңа мәні x₂ есептеуге бірден қолданылады).", k: it - 1, x: xn.slice(), d });
        const ok = d < eps;
        t.push({ node: "s3", edge: ok ? "e5" : "e3", text: "‖x⁽" + it + "⁾ − x⁽" + (it - 1) + "⁾‖∞ = " + sci(d, 2) + (ok ? " < " : " ≥ ") + "ε = " + epsTxt + " → шарт " + (ok ? "орындалды (Иә) — циклден шығамыз." : "орындалмады (Жоқ) — жалғастырамыз."), k: it - 1, x: xn.slice(), d });
        if (ok) {
          t.push({ node: "s5", edge: null, text: "Жауап: x⁽" + it + "⁾ = " + vecTxt(xn, 6) + ". " + it + " итерацияда ‖Δx‖ < ε шарты орындалды.", k: it, x: xn.slice(), d });
          break;
        }
        x = xn;
        t.push({ node: "s4", edge: "e4", text: "k := k + 1 = " + it + ". Бақылау шарты орындалмады — 2-қадамға (формулаға) қайтамыз.", k: it, x: x.slice(), d });
        first = false;
      }
      return t;
    }
    function apply() {
      const st = trace[idx];
      const done = {};
      trace.slice(0, idx).forEach((s) => { done[s.node] = true; });
      fl.active(st.node, st.edge, done);
      ctx.note("<b>Қадам " + (idx + 1) + "/" + trace.length + ":</b> " + st.text);
      ctx.set("st", (idx + 1) + " / " + trace.length);
      ctx.set("k", String(st.k));
      ctx.set("x", vecTxt(st.x, 6));
      ctx.set("d", st.d == null ? "—" : sci(st.d, 2));
      ctx.set("eps", "10" + sup(le));
      ctx.set("out", st.node === "s5" ? vecTxt(st.x, 6) : "—");
    }
    const sl = ctx.slider({ label: "ε", min: -7, max: -1, step: 1, value: le, fmt: (v) => pow10(v), onInput: (v) => { le = Math.round(v); trace = build(Math.pow(10, le)); idx = 0; apply(); } });
    addPlay(ctx, () => {
      if (idx >= trace.length - 1) return false;
      idx++; apply();
      return idx < trace.length - 1;
    }, { ms: 820, atEnd: () => idx >= trace.length - 1, reset: () => { idx = 0; apply(); } });
    ctx.btn("Қадам →", () => { if (idx < trace.length - 1) { idx++; apply(); } }, "sm");
    ctx.btn("⟲ Бастау", () => { idx = 0; apply(); }, "sm");
    fl.onClick((id) => {
      let j = trace.map((s) => s.node).lastIndexOf(id);
      if (id === "s0") j = 0; else if (id === "s1") j = 1;
      if (j >= 0) { idx = j; apply(); }
    });
    trace = build(Math.pow(10, le));
    apply();
  }

  /* 6.4-сурет — Якоби және Зейдель әдістерінің жинақтылығын салыстыру */
  function wSlaeConv(ctx) {
    const A = [[4, 0.24, -0.08], [0.09, 3, -0.15], [0.04, -0.08, 4]], B = [8, 9, 20];
    const XSTAR = [1.9091982810999195, 3.194964416843296, 5.044807305525867];
    const N = 10;
    function jac(x) {
      return A.map((row, i) => { let s = B[i]; for (let j = 0; j < 3; j++) if (j !== i) s -= row[j] * x[j]; return s / row[i]; });
    }
    function seid(x) {
      const y = x.slice();
      for (let i = 0; i < 3; i++) { let s = B[i]; for (let j = 0; j < 3; j++) if (j !== i) s -= A[i][j] * y[j]; y[i] = s / A[i][i]; }
      return y;
    }
    const eJ = [Infinity], eS = [Infinity];
    let xj = [0, 0, 0], xs = [0, 0, 0];
    for (let k = 1; k <= N; k++) {
      xj = jac(xj); xs = seid(xs);
      eJ.push(Math.max(...xj.map((v, i) => Math.abs(v - XSTAR[i]))));
      eS.push(Math.max(...xs.map((v, i) => Math.abs(v - XSTAR[i]))));
    }
    // k=0 нүктесі (x⁽⁰⁾ = 0)
    eJ[0] = Math.max(...XSTAR.map(Math.abs));
    eS[0] = eJ[0];
    let k = N, showJ = true, showS = true;
    const p = ctx.plot({ x0: 0.4, x1: 10.6, y0: -17.2, y1: -0.4 }, {
      w: 720, h: 385, pad: { l: 64, r: 24, t: 28, b: 50 },
      onPick: (x) => { k = clamp(Math.round(x), 0, N); sl.set(k); draw(); }
    });
    p.cfg({
      xticks: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], xd: 0,
      yticks: [0, -2, -4, -6, -8, -10, -12, -14, -16], yfmt: (e) => pow10(e),
      xlabel: "Итерация нөмірі k", ylabel: "‖x⁽ᵏ⁾ − x*‖∞ (логарифмдік шкала)"
    });
    ctx.chipsDef([
      { k: "k", l: "итерация k" },
      { k: "j", l: "Якоби қателігі", cls: "teal" }, { k: "s", l: "Зейдель қателігі", cls: "terra" },
      { k: "need", l: "ε = 10⁻⁶ жету үшін қадам", cls: "gold" }
    ]);
    ctx.note("Екі әдіс те жинақталады, бірақ <b>Зейдель</b> (қызғылт) әр қадамда жаңа мәндерді бірден қолданып, <b>Якобиге</b> (көк) қарағанда бұл жүйеде екі есеге жуық тезірек жинақталады: ε = 10⁻⁶ дәлдікке Якоби 6 қадамда, Зейдель 4 қадамда жетеді. Нүктені сүйреңіз немесе графикті басыңыз.")
    const bJ = ctx.btn("● Якоби әдісі", () => { showJ = !showJ; bJ.classList.toggle("on", showJ); draw(); }, "sm");
    const bS = ctx.btn("● Зейдель әдісі", () => { showS = !showS; bS.classList.toggle("on", showS); draw(); }, "sm");
    bJ.classList.add("on"); bS.classList.add("on");
    const sl = ctx.slider({ label: "k", min: 0, max: N, step: 1, value: k, fmt: (v) => String(v), onInput: (v) => { k = Math.round(v); draw(); } });
    addPlay(ctx, () => {
      if (k >= N) return false;
      k++; sl.set(k); draw();
      return k < N;
    }, { ms: 760, atEnd: () => k >= N, reset: () => { k = 0; sl.set(0); draw(); } });
    const lg = (v) => Math.log(Math.max(v, 1e-17)) / Math.LN10;
    const steps = (e) => { for (let i = 1; i <= N; i++) if (e[i] <= 1e-6) return i; return ">" + N; };
    function draw() {
      p.clear();
      if (showJ) {
        p.seg(eJ.slice(0, k + 1).map((v, i) => [i, lg(v)]), { stroke: C.teal, w: 2.5 });
        for (let i = 0; i <= k; i++) p.dot(i, lg(eJ[i]), { r: i === k ? 6 : 4.3, fill: C.teal, stroke: C.card, w: 1.5 });
      }
      if (showS) {
        p.seg(eS.slice(0, k + 1).map((v, i) => [i, lg(v)]), { stroke: C.terra, w: 2.5 });
        for (let i = 0; i <= k; i++) p.dot(i, lg(eS[i]), { r: i === k ? 6 : 4.3, fill: C.terra, stroke: C.card, w: 1.5 });
      }
      p.vline(k, { stroke: C.muted, w: 1.1, dash: "4 4" });
      const left = k > 6;
      if (showJ) p.tag(k, lg(eJ[k]), "Якоби: " + sci(eJ[k], 2), { dx: left ? -10 : 12, dy: -22, anchor: left ? "end" : "start", fill: C.tealD, stroke: "#BFD8D3", bg: "rgba(252,251,247,.94)" });
      if (showS) p.tag(k, lg(eS[k]), "Зейдель: " + sci(eS[k], 2), { dx: left ? -10 : 12, dy: 22, anchor: left ? "end" : "start", fill: C.terraD, stroke: "#E4C9BC", bg: "rgba(252,251,247,.94)" });
      ctx.set("k", String(k));
      ctx.set("j", sci(eJ[k], 3)); ctx.set("s", sci(eS[k], 3));
      ctx.set("need", "Якоби " + steps(eJ) + " · Зейдель " + steps(eS));
    }
    p.render = draw;
    p.refresh();
  }

  /* 6.5-сурет — матрица элементтерінің «жылу картасы» және диагональдік басымдық */
  function wMatrix(ctx) {
    const A = [[4, 0.24, -0.08], [0.09, 3, -0.15], [0.04, -0.08, 4]];
    let k = 1;
    const host = ctx.host();
    const svg = S("svg", { viewBox: "0 0 720 392", class: "w-svg", role: "img" }, host);
    ctx.chipsDef([
      { k: "kc", l: "масштаб k (бүйір элементтер)" },
      { k: "q", l: "q = max Σⱼ≠ᵢ|aᵢⱼ| / |aᵢᵢ|", cls: "gold" },
      { k: "v", l: "диагональдік басымдық", cls: "teal" }
    ]);
    ctx.note("Ұяшықтың қанықтығы матрица элементінің модулін білдіреді: <b>диагональ</b> элементтері (4, 3, 4) әрқашан басым болып тұрады, ал <b>k</b> жүргізгіші бүйір элементтерді үлкейтеді. Егер қандай да бір жолда |aᵢᵢ| ≤ Σⱼ≠ᵢ|aᵢⱼ| болса, диагональдік басымдық бұзылып, q ≥ 1 болады — Якоби мен Зейдель әдістерінің жинақтылығына кепілдік жоғалады.");
    const sl = ctx.slider({ label: "k (бүйір элементтер)", min: 0, max: 14, step: 0.5, value: k, fmt: (v) => num(v, 1), onInput: (v) => { k = v; draw(); } });
    ctx.btn("k = 1 (бастапқы)", () => { k = 1; sl.set(1); draw(); }, "sm");
    ctx.btn("k = 12,5 (шекара)", () => { k = 12.5; sl.set(12.5); draw(); }, "sm");
    function draw() {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      const M = A.map((row, i) => row.map((v, j) => (i === j ? v : v * k)));
      const sums = M.map((row, i) => row.reduce((s, v, j) => s + (j === i ? 0 : Math.abs(v)), 0));
      const q = Math.max(...sums.map((s, i) => s / Math.abs(M[i][i])));
      const pass = sums.every((s, i) => Math.abs(M[i][i]) > s + 1e-9);
      const border = !pass && sums.every((s, i) => Math.abs(M[i][i]) >= s - 1e-9);
      const colOf = (v) => {
        const t = Math.pow(clamp(Math.abs(v) / 4.3, 0, 1), 0.85);
        return { fill: mixCol("#FFFDF9", "#2C4A5E", t), t };
      };
      // ---- матрица торы
      const gx = 70, gy = 46, cw = 78, ch = 62;
      ["x₁", "x₂", "x₃"].forEach((s, j) => T(svg, gx + j * cw + cw / 2, gy - 16, s, { fill: C.ink2, size: 13, weight: 700 }));
      M.forEach((row, i) => {
        T(svg, gx - 14, gy + i * ch + ch / 2, "i = " + (i + 1), { "text-anchor": "end", fill: C.muted, size: 12, weight: 600 });
        row.forEach((v, j) => {
          const c = colOf(v);
          S("rect", { x: gx + j * cw + 2, y: gy + i * ch + 2, width: cw - 4, height: ch - 4, rx: 8, fill: c.fill, stroke: C.paper, "stroke-width": 2 }, svg);
          T(svg, gx + j * cw + cw / 2, gy + i * ch + ch / 2 + 1, numS(v, 2), { fill: c.t > 0.52 ? "#F6F1E6" : C.ink, size: 15, weight: 700 });
          if (i === j) S("rect", { x: gx + j * cw + 2, y: gy + i * ch + 2, width: cw - 4, height: ch - 4, rx: 8, fill: "none", stroke: C.gold, "stroke-width": 2.4 }, svg);
        });
      });
      T(svg, gx, gy + 3 * ch + 22, "Алтын жиек — диагональ элементтері aᵢᵢ (өзгермейді).", { "text-anchor": "start", fill: C.goldD, size: 11.5, weight: 600 });
      T(svg, gx, gy + 3 * ch + 42, "Бүйір элементтер: k·aᵢⱼ, i ≠ j.", { "text-anchor": "start", fill: C.muted, size: 11.5 });
      T(svg, gx, gy + 3 * ch + 62, "Толық матрица:", { "text-anchor": "start", fill: C.muted, size: 11.5 });
      T(svg, gx, gy + 3 * ch + 82, "A = [[" + M[0].map((v) => numS(v, 2)).join(", ") + "],", { "text-anchor": "start", fill: C.ink2, size: 11.5 });
      T(svg, gx + 20, gy + 3 * ch + 98, "[" + M[1].map((v) => numS(v, 2)).join(", ") + "],", { "text-anchor": "start", fill: C.ink2, size: 11.5 });
      T(svg, gx + 20, gy + 3 * ch + 114, "[" + M[2].map((v) => numS(v, 2)).join(", ") + "]]", { "text-anchor": "start", fill: C.ink2, size: 11.5 });

      // ---- оң панель: жолдар бойынша салыстыру
      const px = 356, pwid = 318, smax = Math.max(4.2, ...sums);
      T(svg, px, 32, "Диагональдік басымдық тексеруі", { "text-anchor": "start", fill: C.ink, size: 13.5, weight: 700 });
      sums.forEach((s, i) => {
        const y0 = 52 + i * 88, diag = Math.abs(M[i][i]);
        const ok = diag > s + 1e-9, bd = !ok && diag >= s - 1e-9;
        S("rect", { x: px, y: y0, width: pwid, height: 76, rx: 10, fill: C.card, stroke: ok ? "#CFE1DE" : "#ECD3C7", "stroke-width": 1.2 }, svg);
        T(svg, px + 12, y0 + 16, (i + 1) + "-жол", { "text-anchor": "start", fill: C.muted, size: 11.5, weight: 700 });
        // диагональ жолағы
        const w1 = 150 * diag / smax, w2 = 150 * s / smax;
        S("rect", { x: px + 12, y: y0 + 27, width: Math.max(w1, 2), height: 11, rx: 4, fill: C.teal }, svg);
        T(svg, px + 12 + Math.max(w1, 2) + 8, y0 + 33, "|a" + sub(i + 1) + sub(i + 1) + "| = " + numS(diag, 2), { "text-anchor": "start", fill: C.tealD, size: 11.5, weight: 700 });
        // бүйір қосынды жолағы
        S("rect", { x: px + 12, y: y0 + 44, width: Math.max(w2, 2), height: 11, rx: 4, fill: C.terra }, svg);
        T(svg, px + 12 + Math.max(w2, 2) + 8, y0 + 50, "Σⱼ≠" + sub(i + 1) + "|a" + sub(i + 1) + "ⱼ| = " + numS(s, 2), { "text-anchor": "start", fill: C.terraD, size: 11.5, weight: 700 });
        T(svg, px + pwid - 12, y0 + 16, ok ? "✓ басым" : bd ? "≈ шекара" : "✗ әлсіз", { "text-anchor": "end", fill: ok ? C.tealD : C.terraD, size: 11.5, weight: 700 });
      });
      // ---- қорытынды q
      const qv = q;
      T(svg, px, 336, "q = max Σⱼ≠ᵢ|aᵢⱼ| / |aᵢᵢ| = " + num(qv, 3), { "text-anchor": "start", fill: C.ink, size: 13.5, weight: 700 });
      S("rect", { x: px, y: 350, width: pwid, height: 30, rx: 8, fill: pass ? "#EBF2F0" : "#F8EDE7", stroke: pass ? "#CFE1DE" : "#ECD3C7", "stroke-width": 1 }, svg);
      T(svg, px + pwid / 2, 366, pass ? "q < 1 → Якоби мен Зейдель жинақталады" : border ? "q = 1 → шекаралық жағдай, кепілдік жоқ" : "q > 1 → жинақтылыққа кепілдік жоқ", { fill: pass ? C.tealD : C.terraD, size: 12.5, weight: 700 });
      // көрсеткіштер
      ctx.set("kc", num(k, 1));
      ctx.set("q", num(q, 3));
      const verdict = pass ? "орындалады (q < 1)" : border ? "шекаралық (q = 1)" : "бұзылған (q > 1)";
      ctx.set("v", verdict, pass ? "teal" : border ? "gold" : "terra");
    }
    draw();
  }

  /* ==========================================================================
     Тіркелу: 25 сурет кілті → жасаушы функция
     ========================================================================== */
  const MAKERS = {
    f1_1_interval: wInterval,
    f1_2_relative: wRelative,
    f1_3_digits: wDigits,
    f1_4_cancel: wCancel,
    f1_5_sum: wSum,
    f2_1_isolate: wIsolate,
    f2_2_bisect_geom: (ctx) => wBisectGeom(ctx, { maxK: 6, example: false }),
    f2_3_bisect_conv: wBisectConv,
    f2_5_bisect_example: (ctx) => wBisectGeom(ctx, { maxK: 4, example: true }),
    f2_4_flow: wBisFlow,
    f3_1_chord_geom: wChordGeom,
    f3_3_chord_cases: wChordCases,
    f3_2_chord_iter: wChordIter,
    f3_4_chord_vs_bisect: wChordConv,
    f4_1_newton_geom: wNewtonGeom,
    f4_3_newton_conv: wNewtonConv,
    f4_4_newton_bad: wNewtonBad,
    f5_1_combined: wCombined,
    f5_2_combined_iter: wCombinedIter,
    f5_3_methods_compare: wMethodsCompare,
    f6_1_slae_geom: wSlaeGeom,
    f6_5_spectral: wSpectral,
    f6_4_seidel_flow: wSeidelFlow,
    f6_2_slae_conv: wSlaeConv,
    f6_3_matrix: wMatrix
  };

  const Figures = {
    has(key) { return Object.prototype.hasOwnProperty.call(MAKERS, key); },
    keys() { return Object.keys(MAKERS); },
    mount(stage, key, info) {
      const mk = MAKERS[key];
      if (!mk) throw new Error("Белгісіз сурет кілті: " + key);
      stage.innerHTML = "";
      const ctx = makeCtx(stage, info || {});
      mk(ctx);
      ctx.orig();
      return ctx;
    }
  };
  window.Figures = Figures;
})();
