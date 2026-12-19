/* calc-systems.js — САТЖ зертханасы: Якоби және Зейдель әдістері,
   диагональдік басымдық, q коэффициенті, спектрлік радиус, қателік графигі */
(function () {
  "use strict";

  const LabSLAE = {};

  const PRESETS = [
    { n: 3, A: [[4, 0.24, -0.08], [0.09, 3, -0.15], [0.04, -0.08, 4]], b: [8, 9, 20], eps: "0.000001", label: "Кітап мысалы (3×3)" },
    { n: 2, A: [[4, 1], [1, 3]], b: [9, 8], eps: "0.0001", label: "2×2 жүйе" },
    { n: 3, A: [[10, -1, 2], [-1, 11, -1], [2, -1, 10]], b: [6, 25, -11], eps: "0.0001", label: "10/11/10 жүйе" },
    { n: 2, A: [[1, 4], [2, 1]], b: [9, 7], eps: "0.001", label: "Реті дұрыс емес 2×2" },
    { n: 3, A: [[5, -1, 1], [1, 4, -1], [2, 1, 6]], b: [4, 6, 10], eps: "0.000001", label: "5/4/6 жүйе" },
  ];

  /* ------------------------------------------------------------------ */
  /*  Нысан                                                              */
  /* ------------------------------------------------------------------ */
  LabSLAE.html = function () {
    return `
    <div class="lab-grid">
      <form class="lab-form" id="sl-form" novalidate>
        <h3>Жүйе және параметрлер</h3>
        <div class="field-row">
          <label class="field">Өлшем n
            <select id="sl-n">${[2, 3, 4, 5, 6].map((k) => `<option value="${k}"${k === 3 ? " selected" : ""}>${k} × ${k}</option>`).join("")}</select>
          </label>
          <label class="field">ε
            <input type="text" id="sl-eps" value="0.000001" inputmode="decimal">
          </label>
        </div>
        <label class="field">Әдіс
          <select id="sl-method">
            <option value="both">Якоби және Зейдель (салыстыру)</option>
            <option value="jacobi">Якоби</option>
            <option value="seidel">Зейдель</option>
          </select>
        </label>
        <div class="matrix-label">A матрицасы және b векторы</div>
        <div id="sl-matrix" class="matrix-grid" style="grid-template-columns:repeat(4,minmax(0,1fr))"></div>
        <div class="presets" id="sl-presets">
          ${PRESETS.map((p, i) => `<button type="button" class="preset" data-preset="${i}">${p.label}</button>`).join("")}
        </div>
        <div class="lab-actions">
          <button class="btn primary" type="submit">Шешу</button>
          <button class="btn" type="button" id="sl-reorder" title="Диагональдік басымдықты жақсарту үшін жолдарды реттеу">Жолдарды реттеу</button>
          <button class="btn" type="button" id="sl-reset">Тазарту</button>
        </div>
        <div class="lab-msg" id="sl-msg"></div>
      </form>

      <div class="lab-output">
        <div class="lab-card">
          <h4>Жинақтылық <span class="tag">‖x⁽ᵏ⁾ − x*‖∞, лог. шкала</span></h4>
          <div class="lab-plot"><svg id="sl-conv" role="img" aria-label="Жинақтылық графигі"></svg></div>
        </div>
        <div class="lab-card">
          <h4>Диагональдік басымдық <span class="tag">|aᵢᵢ| &gt; Σ|aᵢⱼ|</span></h4>
          <div id="sl-dom" class="prose" style="font-size:14px"></div>
        </div>
      </div>
    </div>

    <div class="lab-card" id="sl-result" style="margin-top:22px">
      <h4>Нәтиже <span class="tag" id="sl-tag"></span></h4>
      <div class="lab-stats" id="sl-stats"></div>
      <div id="sl-detail"></div>
    </div>`;
  };

  /* ------------------------------------------------------------------ */
  /*  Сызықтық алгебра                                                   */
  /* ------------------------------------------------------------------ */
  function gauss(A, b) {
    const n = A.length;
    const M = A.map((row, i) => row.slice().concat([b[i]]));
    for (let i = 0; i < n; i++) {
      let p = i;
      for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
      if (Math.abs(M[p][i]) < 1e-14) return null;
      [M[i], M[p]] = [M[p], M[i]];
      for (let r = i + 1; r < n; r++) {
        const f = M[r][i] / M[i][i];
        for (let c = i; c <= n; c++) M[r][c] -= f * M[i][c];
      }
    }
    const x = new Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) {
      let s = M[i][n];
      for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j];
      x[i] = s / M[i][i];
    }
    return x;
  }

  const maxAbs = (v) => v.reduce((m, x) => Math.max(m, Math.abs(x)), 0);

  function jacobiB(A) {
    const n = A.length;
    return (v) => {
      const w = new Array(n);
      for (let i = 0; i < n; i++) {
        let s = 0;
        for (let j = 0; j < n; j++) if (j !== i) s += A[i][j] * v[j];
        w[i] = -s / A[i][i];
      }
      return w;
    };
  }

  function seidelB(A) {
    const n = A.length;
    return (v) => {
      // w = U v, содан кейін (D+L) y = −w
      const w = new Array(n).fill(0);
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) w[i] += A[i][j] * v[j];
      const y = new Array(n).fill(0);
      for (let i = 0; i < n; i++) {
        let s = -w[i];
        for (let j = 0; j < i; j++) s -= A[i][j] * y[j];
        y[i] = s / A[i][i];
      }
      return y;
    };
  }

  function spectralRadius(Bfun, n) {
    let v = new Array(n).fill(1);
    let last = 0;
    for (let k = 0; k < 300; k++) {
      const w = Bfun(v);
      const nw = maxAbs(w);
      if (!isFinite(nw) || nw === 0) return nw;
      v = w.map((x) => x / nw);
      last = nw;
    }
    return maxAbs(Bfun(v));
  }

  /* ------------------------------------------------------------------ */
  /*  Итерациялар                                                         */
  /* ------------------------------------------------------------------ */
  function iterate(A, b, eps, method, xstar, q) {
    const n = A.length;
    const tol = q < 1 ? (1 - q) / q * eps : eps;
    let x = new Array(n).fill(0);
    const rows = [];
    let diverged = false;
    for (let k = 1; k <= 400; k++) {
      const old = x.slice();
      if (method === "jacobi") {
        x = old.map((_, i) => {
          let s = b[i];
          for (let j = 0; j < n; j++) if (j !== i) s -= A[i][j] * old[j];
          return s / A[i][i];
        });
      } else {
        for (let i = 0; i < n; i++) {
          let s = b[i];
          for (let j = 0; j < n; j++) if (j !== i) s -= A[i][j] * x[j];
          x[i] = s / A[i][i];
        }
      }
      const d = maxAbs(x.map((v, i) => v - old[i]));
      const err = maxAbs(x.map((v, i) => v - xstar[i]));
      rows.push({ k, x: x.slice(), d, err });
      if (!isFinite(d)) { diverged = true; break; }
      if (d > 1e12) { diverged = true; break; }
      if (d <= tol) break;
    }
    return { rows, diverged, x };
  }

  /* ------------------------------------------------------------------ */
  /*  Mount                                                              */
  /* ------------------------------------------------------------------ */
  LabSLAE.mount = function (root) {
    if (!root) return;
    const $ = (s) => root.querySelector(s);
    const matrixBox = $("#sl-matrix");
    const msg = $("#sl-msg");
    const nSel = $("#sl-n");

    function showMsg(text, kind) { msg.textContent = text; msg.className = "lab-msg show " + (kind || "err"); }
    function clearMsg() { msg.textContent = ""; msg.className = "lab-msg"; }

    function buildMatrix(A, b) {
      const n = Number(nSel.value);
      matrixBox.style.gridTemplateColumns = `repeat(${n + 1}, minmax(0,1fr))`;
      const cells = [];
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          const v = A && A[i] ? A[i][j] : (i === j ? 4 : 0);
          cells.push(`<input class="sl-a" data-i="${i}" data-j="${j}" value="${v}" inputmode="decimal" aria-label="a${i + 1}${j + 1}">`);
        }
        const bv = b ? b[i] : 0;
        cells.push(`<input class="sl-b" data-i="${i}" value="${bv}" inputmode="decimal" aria-label="b${i + 1}" style="border-color:var(--gold);background:#FFFCF4">`);
      }
      matrixBox.innerHTML = cells.join("");
    }

    function readSystem() {
      const n = Number(nSel.value);
      const A = [], b = [];
      for (let i = 0; i < n; i++) {
        A.push([]);
        for (let j = 0; j < n; j++) {
          const inp = matrixBox.querySelector(`.sl-a[data-i="${i}"][data-j="${j}"]`);
          const v = U.num(inp.value);
          if (!isFinite(v)) throw new Error(`a${i + 1}${j + 1} мәні дұрыс сан емес`);
          A[i].push(v);
        }
        const bv = U.num(matrixBox.querySelector(`.sl-b[data-i="${i}"]`).value);
        if (!isFinite(bv)) throw new Error(`b${i + 1} мәні дұрыс сан емес`);
        b.push(bv);
      }
      return { n, A, b };
    }

    const fmt = (x, d) => (isFinite(x) ? U.fmt(x, d == null ? 6 : d) : "—");
    const stat = (k, v) => `<div class="stat"><div class="k">${U.esc(k)}</div><div class="v">${U.esc(v)}</div></div>`;

    function dominanceHTML(A) {
      return A.map((row, i) => {
        const diag = Math.abs(row[i]);
        const sum = row.reduce((s, v, j) => s + (j === i ? 0 : Math.abs(v)), 0);
        const ok = diag > sum;
        return `<div style="margin:3px 0;color:${ok ? "#3E7A50" : "#A34A33"}">
          ${ok ? "✓" : "✗"} ${i + 1}-жол: |a${i + 1}${i + 1}| = ${fmt(diag, 4)} ${ok ? ">" : "≤"} Σ|a${i + 1}ⱼ| = ${fmt(sum, 4)}
        </div>`;
      }).join("");
    }

    function run() {
      clearMsg();
      try {
        const { n, A, b } = readSystem();
        const eps = U.num($("#sl-eps").value);
        if (!(eps > 0)) throw new Error("ε оң сан болуы керек");
        for (let i = 0; i < n; i++) {
          if (Math.abs(A[i][i]) < 1e-14) throw new Error(`a${i + 1}${i + 1} = 0: диагональде нөл. «Жолдарды реттеу» немесе теңдеулер ретін өзгертіңіз.`);
        }
        const xstar = gauss(A, b);
        if (!xstar) throw new Error("Матрица ерекше (det A = 0): жүйенің жалғыз шешімі жоқ болуы мүмкін.");
        const q = Math.max(...A.map((row, i) => row.reduce((s, v, j) => s + (j === i ? 0 : Math.abs(v)), 0) / Math.abs(row[i])));
        const dominant = A.every((row, i) => Math.abs(row[i]) > row.reduce((s, v, j) => s + (j === i ? 0 : Math.abs(v)), 0));
        if (!dominant) showMsg("Диагональдік басымдық жоқ: жинақтылық кепілденбейді (ρ(B) < 1 болса жинақталуы мүмкін). «Жолдарды реттеу» батырмасын қолданып көріңіз.", "warn");
        else showMsg("Диагональдік басымдық бар: екі әдіс те кез келген бастапқы жуықтаудан жинақталады.", "ok");

        $("#sl-dom").innerHTML = dominanceHTML(A);

        const methods = $("#sl-method").value === "both" ? ["jacobi", "seidel"] : [$("#sl-method").value];
        const results = {};
        methods.forEach((m) => { results[m] = iterate(A, b, eps, m, xstar, q); });

        const rhoJ = spectralRadius(jacobiB(A), n);
        const rhoS = spectralRadius(seidelB(A), n);

        // график
        const series = methods.map((m) => ({
          name: m === "jacobi" ? "Якоби" : "Зейдель",
          color: m === "jacobi" ? Plot.COLORS.slate : Plot.COLORS.terra,
          data: results[m].rows.map((r) => ({ x: r.k, y: Math.max(r.err, 1e-17) })),
        })).filter((s) => s.data.length);
        Plot.lines($("#sl-conv"), { series });

        // статистика
        $("#sl-tag").textContent = methods.map((m) => m === "jacobi" ? "Якоби" : "Зейдель").join(" + ");
        $("#sl-stats").innerHTML = [
          stat("Шешім x*", xstar.map((v) => fmt(v, 5)).join("; ")),
          stat("q коэффициенті", fmt(q, 6)),
          stat("ρ(B) Якоби", fmt(rhoJ, 6)),
          stat("ρ(B) Зейдель", fmt(rhoS, 6)),
          ...methods.map((m) => stat((m === "jacobi" ? "Якоби" : "Зейдель") + " қадам", results[m].diverged ? "жинақталмады" : String(results[m].rows.length))),
        ].join("");

        // кестелер
        let html = "";
        methods.forEach((m) => {
          const r = results[m];
          const head = ["k"].concat(xstar.map((_, i) => `x${i + 1}`)).concat(["‖Δx‖∞", "‖x−x*‖∞"]);
          const rows = r.rows.slice(-40).map((row) =>
            [row.k].concat(row.x.map((v) => fmt(v, 6))).concat([fmt(row.d, 3), fmt(row.err, 3)]));
          html += `<h4 style="margin-top:18px;font-family:var(--sans);font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:var(--ink-2)">
            ${m === "jacobi" ? "Якоби әдісі" : "Зейдель әдісі"}
            <span style="font-family:var(--sans);font-weight:400;letter-spacing:0;text-transform:none;color:var(--muted)">
              ${r.diverged ? "— жинақталмады (қателік шексіз өседі)" : `— ${r.rows.length} итерацияда ‖Δx‖∞ ≤ ${fmt((q < 1 ? (1 - q) / q * eps : eps), 4)}`}
            </span></h4>`;
          html += `<div class="lab-table"><table class="tbl"><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead>
            <tbody>${rows.map((row) => `<tr>${row.map((c, j) => `<td class="${j === 0 ? "c" : "num"}">${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
        });
        $("#sl-detail").innerHTML = html;
      } catch (err) {
        showMsg(err.message, "err");
      }
    }

    nSel.addEventListener("change", () => buildMatrix(null, null));
    $("#sl-form").addEventListener("submit", (e) => { e.preventDefault(); run(); });
    $("#sl-presets").addEventListener("click", (e) => {
      const btn = e.target.closest(".preset");
      if (!btn) return;
      const p = PRESETS[Number(btn.dataset.preset)];
      nSel.value = String(p.n);
      $("#sl-eps").value = p.eps;
      buildMatrix(p.A, p.b);
      run();
    });
    $("#sl-reorder").addEventListener("click", () => {
      try {
        const { A, b } = readSystem();
        const score = (row, i) => Math.abs(row[i]) - row.reduce((s, v, j) => s + (j === i ? 0 : Math.abs(v)), 0);
        const idx = A.map((_, i) => i).sort((i, j) => score(A[j], j) - score(A[i], i));
        buildMatrix(idx.map((i) => A[i]), idx.map((i) => b[i]));
        showMsg("Жолдар диагональдік басымдық жақсаратындай реттелді.", "ok");
      } catch (err) { showMsg(err.message, "err"); }
    });
    $("#sl-reset").addEventListener("click", () => {
      nSel.value = "3";
      $("#sl-eps").value = "0.000001";
      $("#sl-method").value = "both";
      buildMatrix(null, null);
      clearMsg();
      $("#sl-dom").innerHTML = "";
      $("#sl-conv").innerHTML = "";
      $("#sl-stats").innerHTML = "";
      $("#sl-detail").innerHTML = "";
      $("#sl-tag").textContent = "";
    });

    buildMatrix(PRESETS[0].A, PRESETS[0].b);
    run();
  };

  window.LabSLAE = LabSLAE;
})();
