/* calc-nonlinear.js — сызықтық емес теңдеулер зертханасы:
   қақ бөлу, хордалар, қозғалмалы хорда, Ньютон, комбинациялық, түрлендірілген Ньютон.
   Әдістер кітаптағы анықтамалар мен тоқтату шарттарына сәйкес жүзеге асырылған. */
(function () {
  "use strict";

  const LabNL = {};
  const MAX = 120;

  const PRESETS = [
    { f: "x^3 - x - 2", a: "1", b: "2", eps: "0.0001", label: "x³−x−2, [1; 2]" },
    { f: "x^3 - 2x - 5", a: "2", b: "3", eps: "0.01", label: "x³−2x−5, [2; 3]" },
    { f: "x^2 - 2", a: "1", b: "2", eps: "0.00001", label: "x²−2 = 0 (√2)" },
    { f: "cos(x) - x", a: "0", b: "1", eps: "0.001", label: "cos x − x, [0; 1]" },
    { f: "exp(x) - 3x", a: "0", b: "1", eps: "0.001", label: "eˣ−3x, [0; 1]" },
    { f: "(x - 1)^3", a: "0", b: "2", eps: "0.001", label: "(x−1)³ — еселі түбір" },
  ];

  const METHODS = [
    { id: "bisect", name: "Қақ бөлу" },
    { id: "chord", name: "Хордалар" },
    { id: "secant", name: "Қозғалмалы хорда" },
    { id: "newton", name: "Ньютон" },
    { id: "combined", name: "Комбинациялық" },
    { id: "newton_m", name: "Түрлендірілген Ньютон" },
  ];

  // «Барлығын салыстыру» режимінде түрлендірілген Ньютон көрсетілмейді:
  // ол тек еселі түбірлерге арналған және m дұрыс болмаса ауытқиды.
  const METHODS_ALL = METHODS.filter((m) => m.id !== "newton_m");

  /* ------------------------------------------------------------------ */
  /*  Нысан                                                              */
  /* ------------------------------------------------------------------ */
  LabNL.html = function () {
    return `
    <div class="lab-grid">
      <form class="lab-form" id="nl-form" novalidate>
        <h3>Теңдеу және параметрлер</h3>
        <label class="field">f(x) =
          <input type="text" id="nl-f" value="x^3 - x - 2" spellcheck="false" autocomplete="off">
          <span class="hint">Мыс.: x^3 - x - 2 · cos(x) - x · exp(x) - 3x · sqrt(x) - 2</span>
        </label>
        <label class="field">f′(x) = <span class="hint">(міндетті емес)</span>
          <input type="text" id="nl-df" placeholder="бос болса — сандық туынды" spellcheck="false" autocomplete="off">
        </label>
        <div class="field-row">
          <label class="field">a <input type="text" id="nl-a" value="1" inputmode="decimal"></label>
          <label class="field">b <input type="text" id="nl-b" value="2" inputmode="decimal"></label>
        </div>
        <div class="field-row">
          <label class="field">ε <input type="text" id="nl-eps" value="0.0001" inputmode="decimal"></label>
          <label class="field">x₀ <span class="hint">авто</span><input type="text" id="nl-x0" placeholder="авто" inputmode="decimal"></label>
        </div>
        <label class="field">Әдіс
          <select id="nl-method">
            <option value="all">Барлығын салыстыру</option>
            <option value="bisect">Қақ бөлу</option>
            <option value="chord">Хордалар (бекітілген ұш)</option>
            <option value="secant">Қозғалмалы хорда (секант)</option>
            <option value="newton">Ньютон (жанамалар)</option>
            <option value="combined">Комбинациялық</option>
            <option value="newton_m">Түрлендірілген Ньютон</option>
          </select>
        </label>
        <label class="field" id="nl-m-wrap" hidden>Түбір еселігі m
          <input type="text" id="nl-m" value="3" inputmode="numeric">
        </label>
        <div class="presets" id="nl-presets">
          ${PRESETS.map((p, i) => `<button type="button" class="preset" data-preset="${i}">${p.label}</button>`).join("")}
        </div>
        <div class="lab-actions">
          <button class="btn primary" type="submit">Есептеу</button>
          <button class="btn" type="button" id="nl-reset">Тазарту</button>
        </div>
        <div class="lab-msg" id="nl-msg"></div>
      </form>

      <div class="lab-output">
        <div class="lab-card">
          <h4>Функция графигі <span class="tag">[a; b] көлеңкеленген · графикке басып ұштарды таңдауға болады</span></h4>
          <div class="lab-plot"><svg id="nl-graph" role="img" aria-label="Функция графигі"></svg></div>
        </div>
        <div class="lab-card">
          <h4>Жинақтылық <span class="tag">қателік, логарифмдік шкала</span></h4>
          <div class="lab-plot"><svg id="nl-conv" role="img" aria-label="Жинақтылық графигі"></svg></div>
        </div>
      </div>
    </div>

    <div class="lab-card" id="nl-result" style="margin-top:22px">
      <h4>Нәтиже <span class="tag" id="nl-tag"></span></h4>
      <div class="lab-stats" id="nl-stats"></div>
      <div id="nl-detail"></div>
    </div>`;
  };

  /* ------------------------------------------------------------------ */
  /*  Әдістер                                                            */
  /* ------------------------------------------------------------------ */
  function safe(f, x) {
    try { const y = f(x); return typeof y === "number" && isFinite(y) ? y : NaN; }
    catch (e) { return NaN; }
  }

  function runBisect(f, a, b, eps) {
    let fa = safe(f, a), fb = safe(f, b);
    const rows = [];
    let n = 0;
    while (n < MAX && (b - a) > 2 * eps) {
      const x = (a + b) / 2, fx = safe(f, x);
      n++;
      rows.push({ n, a, b, x, fx, w: b - a, err: (b - a) / 2 });
      if (!isFinite(fx) || Math.abs(fx) < 1e-15) break;
      if (fa * fx < 0) { b = x; fb = fx; } else { a = x; fa = fx; }
    }
    return { id: "bisect", rows, root: (a + b) / 2, iters: n,
      head: ["n", "aₙ", "bₙ", "xₙ", "f(xₙ)", "bₙ − aₙ"] };
  }

  function runChord(f, a, b, eps) {
    const head = ["n", "aₙ", "bₙ", "xₙ", "f(xₙ)", "|xₙ − xₙ₋₁|"];
    if (safe(f, a) * safe(f, b) > 0) return { id: "chord", rows: [], root: NaN, iters: 0, fixA: null, head };
    const fpp = (x) => Expr.secondDerivative(f, x);
    const fixA = safe(f, a) * fpp(a) > 0;
    const rows = [];
    let xprev = null, n = 0;
    while (n < 60) {
      const fa = safe(f, a), fb = safe(f, b);
      if (!isFinite(fa) || !isFinite(fb) || fb === fa) break;
      const x = a - fa * (b - a) / (fb - fa);
      const d = xprev == null ? NaN : Math.abs(x - xprev);
      n++;
      rows.push({ n, a, b, x, fx: safe(f, x), d });
      if (fixA) b = x; else a = x;
      xprev = x;
      if (n > 1 && d < eps) break;
      if (!isFinite(x)) break;
    }
    return { id: "chord", rows, root: xprev, iters: n, fixA,
      head: ["n", "aₙ", "bₙ", "xₙ", "f(xₙ)", "|xₙ − xₙ₋₁|"] };
  }

  function runSecant(f, x0, x1, eps) {
    const rows = [];
    let n = 0;
    while (n < 60) {
      const f0 = safe(f, x0), f1 = safe(f, x1);
      if (!isFinite(f0) || !isFinite(f1) || Math.abs(f1 - f0) < 1e-16) break;
      const x2 = x1 - f1 * (x1 - x0) / (f1 - f0);
      const d = Math.abs(x2 - x1);
      n++;
      rows.push({ n, x0, x1, x2, fx: safe(f, x2), d });
      x0 = x1; x1 = x2;
      if (!isFinite(x2) || Math.abs(x2) > 1e12) break;
      if (d < eps) break;
    }
    return { id: "secant", rows, root: x1, iters: n,
      head: ["n", "xₙ₋₁", "xₙ", "xₙ₊₁", "f(xₙ₊₁)", "|Δx|"] };
  }

  function runNewton(f, df, x0, eps, m) {
    const rows = [];
    let x = x0, n = 0;
    while (n < 60) {
      const fx = safe(f, x), dx = safe(df, x);
      if (!isFinite(fx) || !isFinite(dx) || Math.abs(dx) < 1e-14) {
        rows.push({ n, x, fx, dx, xn: NaN, d: NaN, bad: true });
        break;
      }
      const xn = x - m * fx / dx;
      const d = Math.abs(xn - x);
      n++;
      rows.push({ n, x, fx, dx, xn, d });
      x = xn;
      if (!isFinite(x) || Math.abs(x) > 1e12) break;
      if (d < eps) break;
    }
    return { id: m === 1 ? "newton" : "newton_m", rows, root: x, iters: n,
      head: ["n", "xₙ", "f(xₙ)", "f′(xₙ)", "xₙ₊₁", "|Δx|"] };
  }

  function runCombined(f, df, a0, b0, eps) {
    let a = Math.min(a0, b0), b = Math.max(a0, b0);
    if (safe(f, a) * safe(f, b) > 0) return null;
    // Жанама f·f″ > 0 болатын ұштан, хорда қарсы ұштан жүргізіледі (§ 15)
    const fpp = Expr.secondDerivative(f, (a + b) / 2);
    const tangB = safe(f, b) * fpp > 0;
    const fppSign = fpp >= 0 ? 1 : -1;
    const rows = [];
    let n = 0;
    while (n < 60 && (b - a) > 2 * eps) {
      const fa = safe(f, a), fb = safe(f, b);
      const e = tangB ? b : a, fe = tangB ? fb : fa, de = safe(df, e);
      if (!isFinite(fa) || !isFinite(fb) || fa === 0 || fb === 0) break;
      const chord = a - fa * (b - a) / (fb - fa);
      const tang = Math.abs(de) < 1e-14 ? NaN : e - fe / de;
      let an = tangB ? chord : tang, bn = tangB ? tang : chord;
      const inside = isFinite(an) && isFinite(bn) && a <= an && an <= bn && bn <= b
        && safe(f, an) * fa >= 0 && safe(f, bn) * fb >= 0;
      if (!inside) { // шарт бұзылса — кесінді қақ бөлінеді, түбір жоғалмайды
        const mid = (a + b) / 2;
        if (fa * safe(f, mid) < 0) { an = a; bn = mid; } else { an = mid; bn = b; }
      }
      n++;
      rows.push({ n, a, b, w: b - a, an, bn, wNew: bn - an });
      a = an; b = bn;
    }
    const root = safe(f, a) === 0 ? a : safe(f, b) === 0 ? b : (a + b) / 2;
    return { id: "combined", rows, root, iters: n, fppSign,
      head: ["n", "aₙ", "bₙ", "bₙ − aₙ", "aₙ₊₁", "bₙ₊₁"] };
  }

  /* Толық есептеу: барлық әдістер + анықтамалық түбір */
  function solveAll(f, df, a, b, eps, x0) {
    const ref = runBisect(f, a, b, 1e-14); // еталон түбір
    const xi = ref.root;
    const out = {};
    out.bisect = runBisect(f, a, b, eps);
    out.chord = runChord(f, a, b, eps);
    out.secant = runSecant(f, x0, x0 === a ? b : a, eps);
    out.newton = runNewton(f, df, x0, eps, 1);
    out.combined = runCombined(f, df, a, b, eps);
    out.newton_m = runNewton(f, df, x0, eps, 3);
    Object.keys(out).forEach((k) => {
      const r = out[k];
      if (!r) return;
      r.err = r.rows.map((row) => {
        const x = row.xn != null ? row.xn : (row.x2 != null ? row.x2 : (row.bn != null ? (row.an + row.bn) / 2 : (row.x != null ? row.x : row.x)));
        const e = Math.abs(x - xi);
        return { x: row.n, y: isFinite(e) ? Math.max(e, 1e-16) : NaN };
      }).filter((p) => isFinite(p.y));
    });
    return { xi, out };
  }

  /* ------------------------------------------------------------------ */
  /*  Кестелер                                                           */
  /* ------------------------------------------------------------------ */
  const fmt = (x, d) => (isFinite(x) ? U.fmt(x, d == null ? 8 : d) : "—");

  function tableHTML(head, rows, align) {
    const al = (j) => (Array.isArray(align) ? (align[j] || "num") : (align || "num"));
    const th = head.map((h, j) => `<th class="${al(j)}">${h}</th>`).join("");
    const body = rows.map((r) => `<tr>${r.map((c, j) => `<td class="${al(j)}">${c}</td>`).join("")}</tr>`).join("");
    return `<div class="lab-table"><table class="tbl"><thead><tr>${th}</tr></thead><tbody>${body}</tbody></table></div>`;
  }

  function detailHTML(r) {
    if (!r) return "";
    const rows = r.rows.map((row) => {
      switch (r.id) {
        case "bisect": return [row.n, fmt(row.a), fmt(row.b), fmt(row.x), fmt(row.fx, 6), fmt(row.w, 6)];
        case "chord": return [row.n, fmt(row.a), fmt(row.b), fmt(row.x), fmt(row.fx, 6), fmt(row.d)];
        case "secant": return [row.n, fmt(row.x0), fmt(row.x1), fmt(row.x2), fmt(row.fx, 6), fmt(row.d)];
        case "newton": case "newton_m": return [row.n, fmt(row.x), fmt(row.fx, 6), fmt(row.dx, 6), fmt(row.xn), fmt(row.d)];
        case "combined": return [row.n, fmt(row.a), fmt(row.b), fmt(row.w, 6), fmt(row.an), fmt(row.bn)];
        default: return [];
      }
    });
    return tableHTML(r.head, rows);
  }

  /* ------------------------------------------------------------------ */
  /*  Mount                                                              */
  /* ------------------------------------------------------------------ */
  LabNL.mount = function (root) {
    if (!root) return;
    const $ = (sel) => root.querySelector(sel);
    const form = $("#nl-form");
    const msg = $("#nl-msg");
    const graph = $("#nl-graph");
    const conv = $("#nl-conv");
    const result = $("#nl-result");
    const methodSel = $("#nl-method");
    const mWrap = $("#nl-m-wrap");

    methodSel.addEventListener("change", () => { mWrap.hidden = methodSel.value !== "newton_m"; });

    // графикке басу арқылы [a; b] ұштарын таңдау
    let graphMap = null;
    graph.addEventListener("click", (e) => {
      if (!graphMap) return;
      const rect = graph.getBoundingClientRect();
      if (!rect.width) return;
      const px = (e.clientX - rect.left) / rect.width * graphMap.W;
      const x = graphMap.toX(px);
      const a = U.num($("#nl-a").value), b = U.num($("#nl-b").value);
      if (!isFinite(a) || !isFinite(b)) return;
      if (x <= (a + b) / 2) $("#nl-a").value = String(+x.toFixed(4)).replace(".", ",");
      else $("#nl-b").value = String(+x.toFixed(4)).replace(".", ",");
      run();
    });

    function showMsg(text, kind) {
      msg.textContent = text;
      msg.className = "lab-msg show " + (kind || "err");
    }
    function clearMsg() { msg.className = "lab-msg"; msg.textContent = ""; }

    function readNum(id) {
      const v = U.num($(id).value);
      if (!isFinite(v)) throw new Error(`${id.replace("#nl-", "")} мәні дұрыс сан емес`);
      return v;
    }

    function run() {
      clearMsg();
      try {
        const fsrc = $("#nl-f").value;
        const f = Expr.compile(fsrc);
        let df, dfSource = "сандық";
        const dsrc = $("#nl-df").value.trim();
        if (dsrc) { df = Expr.compile(dsrc); dfSource = "аналитикалық"; }
        else df = (x) => Expr.derivative(f, x);
        const a = readNum("#nl-a"), b = readNum("#nl-b"), eps = readNum("#nl-eps");
        if (a === b) throw new Error("a мен b бірдей болмауы керек");
        if (!(eps > 0)) throw new Error("ε оң сан болуы керек");
        const lo = Math.min(a, b), hi = Math.max(a, b);
        const x0in = $("#nl-x0").value.trim();
        let x0;
        if (x0in) x0 = U.num(x0in);
        else {
          const fpp0 = Expr.secondDerivative(f, hi);
          x0 = (safe(f, hi) * fpp0 > 0) ? hi : lo;
        }
        const fa = safe(f, lo), fb = safe(f, hi);
        if (!isFinite(fa) || !isFinite(fb)) {
          showMsg("f(a) немесе f(b) мәнін есептеу мүмкін болмады (функция аралықта анықталмаған болуы мүмкін).", "err");
          return;
        }
        if (fa * fb > 0) {
          showMsg("f(a)·f(b) > 0: кесінді ұштарындағы таңбалар бірдей. Түбір бар болса да, бұл әдістер үшін таңба өзгеретін аралық керек — басқа [a; b] таңдаңыз.", "warn");
        }
        const m = methodSel.value === "newton_m" ? Math.max(1, Math.round(readNum("#nl-m"))) : 1;
        const { xi, out } = solveAll(f, df, lo, hi, eps, x0);
        LabNL.last = { xi, out };

        // график
        graphMap = Plot.func(graph, {
          f, a: lo, b: hi,
          iterates: methodSel.value === "all" ? [] : (out[methodSel.value] ? out[methodSel.value].rows.map((r) =>
            r.xn != null ? r.xn : r.x2 != null ? r.x2 : r.bn != null ? (r.an + r.bn) / 2 : r.x) : []),
          color: Plot.COLORS.slate,
        });

        // жинақтылық графигі
        const series = METHODS_ALL.map((mth, i) => {
          const r = out[mth.id];
          if (!r) return null;
          return { name: mth.name, data: r.err, color: Plot.SERIES[i % Plot.SERIES.length] };
        }).filter((s) => s && s.data.length);
        Plot.lines(conv, { series });

        // нәтиже
        const sel = methodSel.value;
        const chosen = sel === "all" ? null : out[sel];
        $("#nl-tag").textContent = sel === "all" ? "барлық әдістер" : METHODS.find((mth) => mth.id === sel).name;
        const stats = [];
        if (sel === "all") {
          stats.push(stat("Эталон түбір ξ", fmt(xi, 10)));
          METHODS_ALL.forEach((mth) => {
            const r = out[mth.id];
            if (r) stats.push(stat(mth.name, `${fmt(r.root, 8)} · ${r.iters} қадам`));
          });
        } else if (chosen) {
          stats.push(stat("Түбір x", fmt(chosen.root, 10)));
          stats.push(stat("Итерация саны", String(chosen.iters)));
          stats.push(stat("|f(x)|", fmt(Math.abs(safe(f, chosen.root)), 6)));
          stats.push(stat("ξ эталоны", fmt(xi, 10)));
        }
        $("#nl-stats").innerHTML = stats.join("");

        let detail = "";
        if (sel === "all") {
          const rows = METHODS_ALL.map((mth) => {
            const r = out[mth.id];
            if (!r) return [mth.name, "—", "—", "жинақталмады"];
            const ok = Math.abs(r.root - xi) < Math.max(1e-6, eps * 10);
            return [mth.name, fmt(r.root, 8), String(r.iters), ok ? "жинақталды" : "—"];
          });
          detail = tableHTML(["Әдіс", "Жуық түбір", "Қадам", "Нәтиже"], rows, "l");
          detail = detail.replace(/class="l">([\d.,−-]+)<\/td>/g, 'class="num">$1</td>');
        } else if (chosen) {
          detail = detailHTML(chosen);
          const notes = [];
          if (sel === "bisect") {
            const need = Math.ceil(Math.log2((hi - lo) / (2 * eps)));
            notes.push(`Теориялық баға: n ≥ log₂((b−a)/2ε) = ${fmt(need, 0)} қадам.`);
          }
          if (sel === "chord") {
            notes.push(chosen.fixA
              ? "Бекітілген ұш: a (f(a)·f″(a) > 0). b ұшы жылжиды."
              : "Бекітілген ұш: b (f(b)·f″(b) > 0). a ұшы жылжиды.");
          }
          if (sel === "newton") {
            notes.push(`Бастапқы жуықтау x₀ = ${fmt(x0, 6)}; туынды: ${dfSource}.`);
          }
          if (sel === "combined") {
            notes.push(chosen.fppSign > 0
              ? "f″ > 0: хорда сол жақ ұшты (a), жанама оң жақ ұшты (b) жаңартады."
              : "f″ < 0: хорда оң жақ ұшты (b), жанама сол жақ ұшты (a) жаңартады.");
          }
          if (notes.length) detail += `<p class="page-sub" style="font-size:14px;margin-top:10px">${notes.map(U.esc).join("<br>")}</p>`;
        }
        $("#nl-detail").innerHTML = detail;
        result.hidden = false;
      } catch (err) {
        showMsg(err.message, "err");
        result.hidden = true;
      }
    }

    function stat(k, v) {
      return `<div class="stat"><div class="k">${U.esc(k)}</div><div class="v">${U.esc(v)}</div></div>`;
    }

    form.addEventListener("submit", (e) => { e.preventDefault(); run(); });
    $("#nl-presets").addEventListener("click", (e) => {
      const btn = e.target.closest(".preset");
      if (!btn) return;
      const p = PRESETS[Number(btn.dataset.preset)];
      $("#nl-f").value = p.f; $("#nl-a").value = p.a; $("#nl-b").value = p.b; $("#nl-eps").value = p.eps;
      $("#nl-df").value = ""; $("#nl-x0").value = "";
      run();
    });
    $("#nl-reset").addEventListener("click", () => {
      $("#nl-f").value = "x^3 - x - 2"; $("#nl-df").value = "";
      $("#nl-a").value = "1"; $("#nl-b").value = "2"; $("#nl-eps").value = "0.0001";
      $("#nl-x0").value = ""; methodSel.value = "all"; mWrap.hidden = true;
      clearMsg(); run();
    });
    run();
  };

  window.LabNL = LabNL;
})();
