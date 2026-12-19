/* plot.js — SVG графиктер (функция графигі, жинақтылық қисықтары) */
(function () {
  "use strict";

  const C = {
    ink: "#17202C", muted: "#6B7785", grid: "#E6DFD2", hair: "#DDD5C6",
    gold: "#A98548", teal: "#2F6F68", terra: "#A65A3A", slate: "#2C4A5E",
    green: "#4C8A5F", paper: "#FCFBF7",
  };
  const SERIES_COLORS = [C.slate, C.terra, C.teal, C.gold, C.green, "#7A5C9E"];

  const Plot = { COLORS: C, SERIES: SERIES_COLORS };

  function niceStep(range, count) {
    const raw = range / Math.max(1, count);
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const norm = raw / mag;
    let step;
    if (norm <= 1) step = 1;
    else if (norm <= 2) step = 2;
    else if (norm <= 2.5) step = 2.5;
    else if (norm <= 5) step = 5;
    else step = 10;
    return step * mag;
  }

  function ticks(min, max, count) {
    const step = niceStep(max - min, count || 5);
    const start = Math.ceil(min / step) * step;
    const out = [];
    for (let v = start; v <= max + step * 1e-6; v += step) {
      out.push(Math.abs(v) < step * 1e-6 ? 0 : v);
    }
    return out;
  }

  function fmtTick(v, step) {
    const decimals = Math.max(0, -Math.floor(Math.log10(step)) + (step < 1 ? 1 : 0));
    let s = v.toFixed(Math.min(6, decimals));
    if (s.indexOf(".") !== -1) s = s.replace(/0+$/, "").replace(/\.$/, "");
    return s === "-0" ? "0" : s.replace(".", ",");
  }

  function svgEl(tag, attrs) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    if (attrs) Object.keys(attrs).forEach((k) => el.setAttribute(k, attrs[k]));
    return el;
  }

  Plot.func = function (svg, opts) {
    const o = Object.assign({
      f: (x) => x, a: 0, b: 1, iterates: [], color: C.slate,
      W: 760, H: 340, xLabel: "x", yLabel: "f(x)", showZero: true,
    }, opts);
    const W = o.W, H = o.H;
    const m = { l: 54, r: 18, t: 18, b: 40 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.innerHTML = "";

    const padX = Math.max((o.b - o.a) * 0.15, 0.1);
    const x0 = o.a - padX, x1 = o.b + padX;
    let ymin = Infinity, ymax = -Infinity;
    const samples = [];
    const N = 320;
    for (let i = 0; i <= N; i++) {
      const x = x0 + (x1 - x0) * i / N;
      const y = o.f(x);
      samples.push([x, y]);
      if (isFinite(y)) { ymin = Math.min(ymin, y); ymax = Math.max(ymax, y); }
    }
    if (!isFinite(ymin)) { ymin = -1; ymax = 1; }
    if (ymax - ymin < 1e-9) { ymax += 1; ymin -= 1; }
    // тым үлкен ауытқуларды қиып тастау (полиномдар үшін)
    const padY = (ymax - ymin) * 0.1;
    ymin -= padY; ymax += padY;
    if (o.minY != null) ymin = o.minY;
    if (o.maxY != null) ymax = o.maxY;

    const X = (x) => m.l + (x - x0) / (x1 - x0) * iw;
    const Y = (y) => m.t + ih - (y - ymin) / (ymax - ymin) * ih;

    // тор
    const xt = ticks(x0, x1, 6), yt = ticks(ymin, ymax, 5);
    const xStep = xt.length > 1 ? xt[1] - xt[0] : 1;
    const yStep = yt.length > 1 ? yt[1] - yt[0] : 1;
    xt.forEach((v) => {
      svg.appendChild(svgEl("line", { x1: X(v), x2: X(v), y1: m.t, y2: m.t + ih, stroke: C.grid, "stroke-width": 1 }));
      const t = svgEl("text", { x: X(v), y: H - 18, "text-anchor": "middle", fill: C.muted, "font-size": 11, "font-family": "PT Sans, sans-serif" });
      t.textContent = fmtTick(v, xStep);
      svg.appendChild(t);
    });
    yt.forEach((v) => {
      svg.appendChild(svgEl("line", { x1: m.l, x2: m.l + iw, y1: Y(v), y2: Y(v), stroke: C.grid, "stroke-width": 1 }));
      const t = svgEl("text", { x: m.l - 8, y: Y(v) + 4, "text-anchor": "end", fill: C.muted, "font-size": 11, "font-family": "PT Sans, sans-serif" });
      t.textContent = fmtTick(v, yStep);
      svg.appendChild(t);
    });

    // [a; b] аралығы
    if (o.showZero) {
      svg.appendChild(svgEl("rect", {
        x: X(o.a), y: m.t, width: Math.max(1, X(o.b) - X(o.a)), height: ih,
        fill: o.color, opacity: 0.08,
      }));
      [o.a, o.b].forEach((v) => {
        svg.appendChild(svgEl("line", { x1: X(v), x2: X(v), y1: m.t, y2: m.t + ih, stroke: o.color, "stroke-dasharray": "4 4", "stroke-width": 1.2, opacity: .65 }));
      });
    }

    // осьтер
    const yZero = (ymin < 0 && ymax > 0) ? Y(0) : m.t + ih;
    svg.appendChild(svgEl("line", { x1: m.l, x2: m.l + iw, y1: yZero, y2: yZero, stroke: C.ink, "stroke-width": 1.4 }));
    svg.appendChild(svgEl("line", { x1: m.l, x2: m.l, y1: m.t, y2: m.t + ih, stroke: C.hair, "stroke-width": 1 }));

    // қисық
    let d = "", pen = false;
    samples.forEach(([x, y]) => {
      if (!isFinite(y) || y < ymin - (ymax - ymin) || y > ymax + (ymax - ymin)) { pen = false; return; }
      d += (pen ? "L" : "M") + X(x).toFixed(2) + " " + Y(y).toFixed(2) + " ";
      pen = true;
    });
    svg.appendChild(svgEl("path", { d, fill: "none", stroke: o.color, "stroke-width": 2.2, "stroke-linejoin": "round", "stroke-linecap": "round" }));

    // итерация нүктелері
    const shown = new Set();
    o.iterates.forEach((x, idx) => {
      if (!isFinite(x) || x < x0 || x > x1) return;
      const key = x.toFixed(6);
      if (shown.has(key)) return;
      shown.add(key);
      const cx = X(x), cy = yZero;
      const g = svgEl("g", {});
      g.appendChild(svgEl("circle", { cx, cy, r: 4.4, fill: o.color, stroke: C.paper, "stroke-width": 1.6 }));
      const t = svgEl("title", {});
      t.textContent = `x${idx} = ${x}`;
      g.appendChild(t);
      svg.appendChild(g);
    });

    // таңбалар
    const xl = svgEl("text", { x: m.l + iw, y: H - 2, "text-anchor": "end", fill: C.muted, "font-size": 11.5, "font-family": "PT Sans, sans-serif", "font-style": "italic" });
    xl.textContent = o.xLabel;
    svg.appendChild(xl);
    const yl = svgEl("text", { x: m.l - 40, y: m.t + 2, "text-anchor": "start", fill: C.muted, "font-size": 11.5, "font-family": "PT Sans, sans-serif", "font-style": "italic" });
    yl.textContent = o.yLabel;
    svg.appendChild(yl);
    return { X, Y, x0, x1, ymin, ymax, W, m, iw,
      toX: (px) => x0 + (px - m.l) / iw * (x1 - x0) };
  };

  Plot.lines = function (svg, opts) {
    const o = Object.assign({
      series: [], xLabel: "Итерация", yLabel: "Қателік (log₁₀ шкала)",
      W: 760, H: 300, yLog: true, floor: 1e-16,
    }, opts);
    const W = o.W, H = o.H;
    const m = { l: 60, r: 20, t: o.series.length > 4 ? 46 : 30, b: 42 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.innerHTML = "";

    const all = o.series.flatMap((s) => s.data.filter((p) => isFinite(p.y)));
    const xs = all.map((p) => p.x), ys = all.map((p) => o.yLog ? Math.log10(Math.max(o.floor, Math.abs(p.y))) : p.y);
    if (!xs.length) return;
    const x0 = Math.min(...xs);
    let x1 = Math.max(...xs);
    if (x1 - x0 < 1e-9) x1 = x0 + 1;
    let y0 = Math.min(...ys), y1 = Math.max(...ys);
    if (y1 - y0 < 1e-9) { y0 -= 1; y1 += 1; }
    const padY = (y1 - y0) * 0.12; y0 -= padY; y1 += padY;
    const X = (x) => m.l + (x - x0) / Math.max(1e-9, x1 - x0) * iw;
    const Y = (y) => m.t + ih - (y - y0) / (y1 - y0) * ih;

    const xt = ticks(x0, x1, 6), yt = ticks(y0, y1, 5);
    const xStep = xt.length > 1 ? xt[1] - xt[0] : 1;
    const yStep = yt.length > 1 ? yt[1] - yt[0] : 1;
    xt.forEach((v) => {
      svg.appendChild(svgEl("line", { x1: X(v), x2: X(v), y1: m.t, y2: m.t + ih, stroke: C.grid }));
      const t = svgEl("text", { x: X(v), y: H - 18, "text-anchor": "middle", fill: C.muted, "font-size": 11, "font-family": "PT Sans, sans-serif" });
      t.textContent = fmtTick(v, xStep);
      svg.appendChild(t);
    });
    yt.forEach((v) => {
      svg.appendChild(svgEl("line", { x1: m.l, x2: m.l + iw, y1: Y(v), y2: Y(v), stroke: C.grid }));
      const t = svgEl("text", { x: m.l - 8, y: Y(v) + 4, "text-anchor": "end", fill: C.muted, "font-size": 11, "font-family": "PT Sans, sans-serif" });
      t.textContent = o.yLog ? fmtTick(v, yStep) : fmtTick(v, yStep);
      svg.appendChild(t);
    });
    svg.appendChild(svgEl("line", { x1: m.l, x2: m.l + iw, y1: m.t + ih, y2: m.t + ih, stroke: C.ink, "stroke-width": 1.3 }));
    svg.appendChild(svgEl("line", { x1: m.l, x2: m.l, y1: m.t, y2: m.t + ih, stroke: C.ink, "stroke-width": 1.3 }));

    o.series.forEach((s, si) => {
      const color = s.color || SERIES_COLORS[si % SERIES_COLORS.length];
      let d = "", pen = false;
      s.data.forEach((p) => {
        if (!isFinite(p.y)) { pen = false; return; }
        const y = o.yLog ? Math.log10(Math.max(o.floor, Math.abs(p.y))) : p.y;
        d += (pen ? "L" : "M") + X(p.x).toFixed(2) + " " + Y(y).toFixed(2) + " ";
        pen = true;
      });
      svg.appendChild(svgEl("path", { d, fill: "none", stroke: color, "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round", opacity: .95 }));
      s.data.forEach((p) => {
        if (!isFinite(p.y)) return;
        const y = o.yLog ? Math.log10(Math.max(o.floor, Math.abs(p.y))) : p.y;
        const c = svgEl("circle", { cx: X(p.x), cy: Y(y), r: 2.6, fill: color });
        const t = svgEl("title", {});
        t.textContent = `${s.name}: n=${p.x}, ${p.y}`;
        c.appendChild(t);
        svg.appendChild(c);
      });
    });

    // легенда (қажет болса екінші қатарға оралады)
    let lx = m.l + 4, ly = 10;
    o.series.forEach((s, si) => {
      const color = s.color || SERIES_COLORS[si % SERIES_COLORS.length];
      const wName = s.name.length * 6.6 + 40;
      if (lx + wName > W - 10) { lx = m.l + 4; ly += 16; }
      const g = svgEl("g", {});
      g.appendChild(svgEl("rect", { x: lx, y: ly, width: 14, height: 4, rx: 2, fill: color }));
      const t = svgEl("text", { x: lx + 20, y: ly + 6, fill: C.muted, "font-size": 11.5, "font-family": "PT Sans, sans-serif" });
      t.textContent = s.name;
      g.appendChild(t);
      svg.appendChild(g);
      lx += wName;
    });

    const xl = svgEl("text", { x: m.l + iw, y: H - 2, "text-anchor": "end", fill: C.muted, "font-size": 11.5, "font-family": "PT Sans, sans-serif" });
    xl.textContent = o.xLabel;
    svg.appendChild(xl);
    const yl = svgEl("text", { x: 6, y: m.t, "text-anchor": "start", fill: C.muted, "font-size": 11.5, "font-family": "PT Sans, sans-serif" });
    yl.textContent = o.yLabel;
    svg.appendChild(yl);
  };

  window.Plot = Plot;
})();
