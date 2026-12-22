/* generator.js — кездейсоқ есептер генераторы: қателіктер, қақ бөлу,
   жанамалар (Ньютон), хордалар әдістері және Якоби жинақтылық шарты.
   Жауап бірден тексеріледі, шешім қадамдары көрсетіледі, есеп саны сақталады. */
(function () {
  "use strict";

  const STORE = "sea_v4_generator";
  const Generator = {};
  let selected = "random";
  let current = null;
  let state = { ok: 0, total: 0 };
  let counted = false;
  let solved = false;

  /* ---------- көмекшілер ---------- */
  function ri(mn, mx) { return mn + Math.floor(Math.random() * (mx - mn + 1)); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function mf(x, d) { return U.fmt(x, d == null ? 4 : d).replace("-", "−"); }
  function storeKey() { return U.userKey(STORE); }
  function loadState() {
    try {
      const d = JSON.parse(localStorage.getItem(storeKey()) || "null");
      if (d && typeof d === "object") return { ok: Math.max(0, d.ok | 0), total: Math.max(0, d.total | 0) };
    } catch (e) { /* ignore */ }
    return { ok: 0, total: 0 };
  }
  function saveState() {
    try { localStorage.setItem(storeKey(), JSON.stringify(state)); } catch (e) { /* ignore */ }
  }

  /* ---------- 1. Дөңгелектеу қателіктері ---------- */
  function makeRounding() {
    const n = ri(1, 3);
    const int = ri(1, 9);
    const digits = [1, 2, 3, 4, 6, 7, 8, 9];
    const d = [ri(0, 7), ri(0, 7), ri(0, 7), ri(0, 7)].map((i) => digits[i]);
    const X = int * 10000 + d[0] * 1000 + d[1] * 100 + d[2] * 10 + d[3];
    const F = Math.pow(10, 4 - n);
    const rounded = Math.round(X / F);
    const x = X / 10000;
    const xr = rounded / Math.pow(10, n);
    const delta = Math.abs(X - rounded * F) / 10000;
    const rel = delta / x * 100;
    const xStr = int + "," + d.join("");
    const xrStr = U.fmt(xr, n);
    const place = n === 1 ? "ондық үлеске" : n === 2 ? "жүздік үлеске" : "мыңдық үлеске";
    const stem = `<p>${U.tex("x = " + xStr, false)} санын <b>${place}</b> дейін дөңгелектеңіз.</p>
      <p>Абсолюттік қателікті ${U.tex("\\Delta = |x - x_{\\text{д}}|", false)} және салыстырмалы қателікті ${U.tex("\\delta = \\dfrac{\\Delta}{x}\\cdot 100\\%", false)} табыңыз.</p>
      <p class="gen-hintline">Δ-ны 4 таңбаға дейінгі дәлдікпен, ал δ-ны пайызбен (үтір арқылы, мысалы 0,096) енгізіңіз.</p>`;
    const solution = `<p>Дөңгелектелген мән: ${U.tex("x_{\\text{д}} = " + xrStr, false)}.</p>
      <p>Абсолюттік қателік: ${U.tex("\\Delta = |" + xStr + " - " + xrStr + "| = " + mf(delta, 4), false)}.</p>
      <p>Салыстырмалы қателік: ${U.tex("\\delta = \\dfrac{" + mf(delta, 4) + "}{" + xStr + "}\\cdot 100\\% \\approx " + mf(rel, 4) + "\\%", false)}.</p>
      <p class="gen-ansline">Жауабы: Δ = <b>${mf(delta, 4)}</b>; δ ≈ <b>${mf(rel, 3)}%</b>.</p>`;
    return {
      type: "rounding", label: "Қателіктер", stem, solution,
      fields: [
        { key: "delta", label: "Абсолюттік қателік Δ =", kind: "num", expected: delta, tol: 0.00005, ph: "0,0000" },
        { key: "rel", label: "Салыстырмалы қателік δ =", kind: "num", expected: rel, tol: Math.max(0.0006, rel * 0.005), unit: "%", ph: "0,00" },
      ],
    };
  }

  /* ---------- 2. Қақ бөлу: итерация саны ---------- */
  function polyTex(c, d) {
    let s = "x^3";
    if (c === 1) s += " - x";
    else if (c > 1) s += " - " + c + "x";
    s += " - " + d;
    return s;
  }
  function makeBisection() {
    const f = (x, c, d) => x * x * x - c * x - d;
    let a = -1, b = 2, c = 1, d = 2, tries = 0;
    do {
      a = ri(-2, 1);
      b = a + ri(2, 4);
      c = pick([0, 1, 2, 3]);
      d = ri(1, 25);
      tries++;
    } while (!(f(a, c, d) < 0 && f(b, c, d) > 0) && tries < 400);
    if (!(f(a, c, d) < 0 && f(b, c, d) > 0)) { a = -1; b = 2; c = 1; d = 2; }
    const eps = pick([0.1, 0.05, 0.01, 0.001, 0.0001]);
    const ratio = (b - a) / (2 * eps);
    const val = Math.log2(ratio);
    const n = Math.ceil(val - 1e-12);
    const fa = f(a, c, d), fb = f(b, c, d);
    const stem = `<p>${U.tex("f(x) = " + polyTex(c, d), false)} теңдеуінің ${U.tex("[" + a + "; " + b + "]", false)} кесіндісіндегі түбірін <b>қақ бөлу әдісімен</b> ${U.tex("\\varepsilon = " + String(eps).replace(".", ","), false)} дәлдікпен табу үшін ең аз неше итерация қажет?</p>
      <p class="gen-hintline">Жауапты бүтін санмен беріңіз. Қажетті формула: ${U.tex("n \\ge \\log_2 \\dfrac{b-a}{2\\varepsilon}", false)}.</p>`;
    const solution = `<p>Кесінді ұштарындағы мәндер: ${U.tex("f(" + a + ") = " + fa + " < 0", false)}, ${U.tex("f(" + b + ") = " + fb + " > 0", false)} — таңбалары қарама-қарсы.</p>
      <p>Кесінді ұзындығы: ${U.tex("b - a = " + (b - a), false)}. Қақ бөлу әр қадамда кесіндіні екі есе қысқартады, ал жауап ретінде соңғы кесіндінің ортасы алынады, сондықтан</p>
      <p>${U.tex("n \\ge \\log_2 \\dfrac{" + (b - a) + "}{2\\cdot " + String(eps).replace(".", ",") + "} = \\log_2 " + (Math.round(ratio * 1000) / 1000).toString().replace(".", ",") + " \\approx " + mf(val, 3), true)}</p>
      <p class="gen-ansline">Ең аз итерация саны: <b>${n}</b>.</p>`;
    return {
      type: "bisection", label: "Қақ бөлу", stem, solution,
      fields: [{ key: "n", label: "Итерация саны n =", kind: "num", expected: n, tol: 0, ph: "бүтін сан" }],
    };
  }

  /* ---------- 3. Жанамалар (Ньютон) әдісі: x₁ ---------- */
  function makeNewton() {
    let a = ri(10, 99), x0 = Math.round(Math.sqrt(a));
    while (x0 * x0 === a) { a++; x0 = Math.round(Math.sqrt(a)); }
    const fx = x0 * x0 - a;
    const x1 = x0 - fx / (2 * x0);
    const stem = `<p>${U.tex("f(x) = x^2 - " + a, false)} теңдеуі үшін <b>жанамалар (Ньютон) әдісімен</b> ${U.tex("x_0 = " + x0, false)} бастап бірінші жуықтауды ${U.tex("x_1", false)} табыңыз.</p>
      <p class="gen-hintline">${U.tex("x_1 = x_0 - \\dfrac{f(x_0)}{f'(x_0)}", false)}. Жауапты 4 таңбаға дейін дөңгелектеңіз.</p>`;
    const solution = `<p>Туынды: ${U.tex("f'(x) = 2x", false)}, сондықтан ${U.tex("f'(" + x0 + ") = " + (2 * x0), false)}.</p>
      <p>${U.tex("f(x_0) = " + x0 + "^2 - " + a + " = " + fx, false)}.</p>
      <p>${U.tex("x_1 = " + x0 + " - \\dfrac{" + fx + "}{" + (2 * x0) + "} \\approx " + mf(x1, 4), true)}</p>
      <p class="gen-ansline">Жауабы: ${U.tex("x_1 \\approx " + mf(x1, 4), false)}.</p>`;
    return {
      type: "newton", label: "Жанамалар әдісі", stem, solution,
      fields: [{ key: "x1", label: "Бірінші жуықтау x₁ =", kind: "num", expected: x1, tol: 0.00006, ph: "4 таңба" }],
    };
  }

  /* ---------- 4. Хордалар әдісі: x₁ ---------- */
  function makeChord() {
    let root = ri(10, 60);
    let p = Math.floor(Math.sqrt(root));
    if (p * p === root) root++;
    p = Math.floor(Math.sqrt(root));
    const lo = Math.max(1, p - 1), hi = p + 2;
    const fLo = lo * lo - root, fHi = hi * hi - root;
    const x1 = lo - fLo * (hi - lo) / (fHi - fLo);
    const stem = `<p>${U.tex("f(x) = x^2 - " + root, false)} теңдеуінің ${U.tex("[" + lo + "; " + hi + "]", false)} кесіндісіндегі түбірін <b>хордалар әдісімен</b> табуда алғашқы жуықтауды ${U.tex("x_1", false)} есептеңіз.</p>
      <p class="gen-hintline">${U.tex("x_1 = a - \\dfrac{f(a)\\,(b-a)}{f(b)-f(a)}", false)}. Жауапты 4 таңбаға дейін дөңгелектеңіз.</p>`;
    const solution = `<p>${U.tex("f(a) = f(" + lo + ") = " + fLo + ", \\quad f(b) = f(" + hi + ") = " + fHi, false)}. Таңбалары қарама-қарсы, сондықтан хорда осьті кесіндінің ішінде қияды.</p>
      <p>${U.tex("x_1 = " + lo + " - \\dfrac{(" + fLo + ")\\cdot(" + (hi - lo) + ")}{" + fHi + " - (" + fLo + ")} \\approx " + mf(x1, 4), true)}</p>
      <p class="gen-ansline">Жауабы: ${U.tex("x_1 \\approx " + mf(x1, 4), false)}.</p>`;
    return {
      type: "chord", label: "Хордалар әдісі", stem, solution,
      fields: [{ key: "x1", label: "Бірінші жуықтау x₁ =", kind: "num", expected: x1, tol: 0.00006, ph: "4 таңба" }],
    };
  }

  /* ---------- 5. Якоби жинақтылығы: қатаң диагональдік басымдық ---------- */
  function makeDominance() {
    const wantDominant = Math.random() < 0.55;
    let A;
    for (let t = 0; t < 60; t++) {
      A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (i !== j) A[i][j] = ri(1, 9);
      for (let i = 0; i < 3; i++) {
        const s = A[i][0] + A[i][1] + A[i][2];
        A[i][i] = wantDominant ? s + ri(1, 4) : (s >= 2 ? ri(1, s - 1) : 1);
      }
      const ok = [0, 1, 2].every((i) => A[i][i] > (i === 0 ? A[i][1] + A[i][2] : i === 1 ? A[i][0] + A[i][2] : A[i][0] + A[i][1]));
      if (ok === wantDominant) break;
    }
    const sums = A.map((row, i) => (i === 0 ? row[1] + row[2] : i === 1 ? row[0] + row[2] : row[0] + row[1]));
    const isDom = [0, 1, 2].every((i) => A[i][i] > sums[i]);
    const tex = "A = \\begin{pmatrix}" + A.map((r) => r.join(" & ")).join(" \\\\ ") + "\\end{pmatrix}";
    const stem = `<p>Берілген матрица үшін ${U.tex(tex, true)}</p>
      <p>Якоби әдісінің жинақтылығының жеткілікті шарты — <b>қатаң диагональдік басымдық</b>:</p>
      <p>${U.tex("|a_{ii}| > \\sum_{j \\ne i} |a_{ij}|, \\quad i = 1, 2, 3", true)}</p>
      <p>Бұл шарт берілген матрица үшін орындала ма?</p>`;
    const rows = A.map((row, i) => {
      const ok = row[i] > sums[i];
      return `<li>${i + 1}-жол: ${U.tex("|a_{" + (i + 1) + (i + 1) + "}| = " + row[i] + (ok ? " > " : " \\le ") + sums[i] + " = \\sum_{j \\ne " + (i + 1) + "} |a_{" + (i + 1) + "j}|", false)} — ${ok ? "орындалады ✓" : "орындалмайды ✗"}</li>`;
    }).join("");
    const solution = `<ul class="gen-sol-list">${rows}</ul>
      <p>Қатаң диагональдік басымдық барлық үш жолда орындалуы керек. Демек, шарт <b>${isDom ? "орындалады (Иә)" : "орындалмайды (Жоқ)"}</b>.</p>`;
    return {
      type: "dominance", label: "Якоби шарты", stem, solution,
      fields: [{ key: "ans", label: "Қатаң диагональдік басымдық орындала ма?", kind: "choice", expected: isDom ? 0 : 1, choices: ["Иә, орындалады", "Жоқ, орындалмайды"] }],
    };
  }

  const MAKERS = {
    rounding: makeRounding,
    bisection: makeBisection,
    newton: makeNewton,
    chord: makeChord,
    dominance: makeDominance,
  };
  const TYPE_LABELS = {
    rounding: "Қателіктер", bisection: "Қақ бөлу", newton: "Жанамалар (Ньютон)",
    chord: "Хордалар", dominance: "Якоби жинақтылығы",
  };

  /* ---------- интерфейс ---------- */
  function fieldHtml(f) {
    if (f.kind === "choice") {
      return `<div class="gen-field gen-field-choice" data-field="${f.key}">
        <span class="gen-f-label">${U.esc(f.label)}</span>
        <div class="gen-choices" role="radiogroup" aria-label="${U.esc(f.label)}">
          ${f.choices.map((c, i) => `<button type="button" class="gen-choice" data-val="${i}" role="radio" aria-checked="false">${U.esc(c)}</button>`).join("")}
        </div>
        <input type="hidden" data-key="${f.key}" value="">
      </div>`;
    }
    return `<label class="gen-field" data-field="${f.key}">
      <span class="gen-f-label">${U.esc(f.label)}</span>
      <span class="gen-in-wrap">
        <input class="gen-input" type="text" data-key="${f.key}" inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="${U.esc(f.ph || "")}">
        ${f.unit ? `<span class="gen-unit">${U.esc(f.unit)}</span>` : ""}
      </span>
    </label>`;
  }

  function updateScore() {
    const ok = document.getElementById("gen-ok"), tot = document.getElementById("gen-total");
    if (ok) ok.textContent = state.ok;
    if (tot) tot.textContent = state.total;
  }

  function paintProblem() {
    if (!current) return;
    const stem = document.getElementById("gen-stem");
    const fields = document.getElementById("gen-fields");
    const fb = document.getElementById("gen-feedback");
    const sol = document.getElementById("gen-solution");
    if (!stem || !fields) return;
    stem.innerHTML = current.stem;
    fields.innerHTML = current.fields.map(fieldHtml).join("");
    if (fb) { fb.hidden = true; fb.className = "gen-feedback"; fb.innerHTML = ""; }
    if (sol) { sol.hidden = true; sol.innerHTML = ""; }
    counted = false; solved = false;
    const kick = document.getElementById("gen-kicker");
    if (kick) kick.textContent = current.label + " · жаңа есеп";
    const first = U.qs(".gen-input", fields);
    if (first) setTimeout(() => { try { first.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }, 30);
  }

  function newProblem() {
    let type = selected;
    if (type === "random") {
      const keys = Object.keys(MAKERS);
      type = pick(keys);
    }
    current = MAKERS[type]();
    paintProblem();
  }

  function registerAttempt(allCorrect) {
    if (counted) return;
    counted = true;
    state.total++;
    if (allCorrect) state.ok++;
    saveState();
    updateScore();
  }

  function checkProblem() {
    if (!current) return;
    const fieldsBox = document.getElementById("gen-fields");
    const fb = document.getElementById("gen-feedback");
    if (!fieldsBox || !fb) return;
    let allOk = true, missing = false, badFormat = false;
    current.fields.forEach((f) => {
      const wrap = U.qs('[data-field="' + f.key + '"]', fieldsBox);
      const inp = U.qs('[data-key="' + f.key + '"]', wrap);
      wrap.classList.remove("ok", "bad");
      const raw = inp ? inp.value : "";
      if (raw === "" || raw == null) { missing = true; allOk = false; wrap.classList.add("bad"); return; }
      let ok;
      if (f.kind === "choice") {
        ok = String(raw) === String(f.expected);
      } else {
        const v = U.num(raw);
        if (!isFinite(v)) { badFormat = true; allOk = false; wrap.classList.add("bad"); return; }
        ok = Math.abs(v - f.expected) <= (f.tol || 0) + 1e-12;
      }
      wrap.classList.add(ok ? "ok" : "bad");
      if (!ok) allOk = false;
    });
    if (missing && allOk === false) {
      fb.hidden = false; fb.className = "gen-feedback err";
      fb.textContent = "Барлық жауап өрісін толтырыңыз.";
      return;
    }
    if (badFormat) {
      fb.hidden = false; fb.className = "gen-feedback err";
      fb.textContent = "Санды дұрыс енгізіңіз (бөлшек бөлігін үтірмен немесе нүктемен жазыңыз).";
      return;
    }
    registerAttempt(allOk);
    fb.hidden = false;
    if (allOk) {
      solved = true;
      fb.className = "gen-feedback ok";
      fb.innerHTML = `<b>✓ Дұрыс!</b> Жауабыңыз рас. Толық шешімді төменнен көруге болады.`;
      const sol = document.getElementById("gen-solution");
      if (sol) { sol.innerHTML = `<h3>Шешім</h3>${current.solution}`; sol.hidden = false; }
      U.toast("Дұрыс жауап!");
    } else {
      fb.className = "gen-feedback err";
      fb.innerHTML = `<b>✗ Қате.</b> Белгіленген өрістерді тексеріп, қайта көріңіз немесе «Шешімді көрсету» түймесін басыңыз.`;
    }
  }

  function showSolution() {
    if (!current) return;
    registerAttempt(false);
    const sol = document.getElementById("gen-solution");
    const fb = document.getElementById("gen-feedback");
    if (sol) { sol.innerHTML = `<h3>Шешім</h3>${current.solution}`; sol.hidden = false; }
    if (fb && fb.hidden) { fb.hidden = false; fb.className = "gen-feedback info"; fb.innerHTML = `Шешім ашылды. Келесі есепке көшуге болады.`; }
  }

  function renderTypes(app) {
    const box = U.qs("#gen-types", app);
    if (!box) return;
    const items = [["random", "Кездейсоқ"]].concat(Object.keys(MAKERS).map((k) => [k, TYPE_LABELS[k]]));
    box.innerHTML = items.map(([k, label]) => `<button type="button" class="gen-type${k === selected ? " on" : ""}" data-type="${k}" role="tab" aria-selected="${k === selected}">${U.esc(label)}</button>`).join("");
    U.qsa(".gen-type", box).forEach((b) => {
      b.onclick = () => {
        selected = b.dataset.type;
        U.qsa(".gen-type", box).forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-selected", x === b ? "true" : "false"); });
        newProblem();
      };
    });
  }

  function wire(app) {
    renderTypes(app);
    state = loadState();
    updateScore();
    const form = U.qs("#gen-form", app);
    if (form) form.addEventListener("submit", (e) => { e.preventDefault(); checkProblem(); });
    const next = U.qs("#gen-new", app);
    if (next) next.onclick = () => newProblem();
    const show = U.qs("#gen-show", app);
    if (show) show.onclick = () => showSolution();
    const reset = U.qs("#gen-reset", app);
    if (reset) reset.onclick = () => {
      state = { ok: 0, total: 0 }; saveState(); updateScore(); U.toast("Есептеу статистикасы тазаланды");
    };
    const fields = U.qs("#gen-fields", app);
    if (fields) fields.addEventListener("click", (e) => {
      const b = e.target.closest(".gen-choice");
      if (!b) return;
      const wrap = b.closest(".gen-field");
      U.qsa(".gen-choice", wrap).forEach((x) => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-checked", on ? "true" : "false"); });
      const hid = U.qs('input[type="hidden"]', wrap);
      if (hid) hid.value = b.dataset.val;
      wrap.classList.remove("ok", "bad");
    });
    if (fields) fields.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && e.target.classList.contains("gen-input")) { e.preventDefault(); if (form) form.requestSubmit(); }
    });
    newProblem();
  }

  Generator.pageHtml = function () {
    const items = [["random", "Кездейсоқ"]].concat(Object.keys(MAKERS).map((k) => [k, TYPE_LABELS[k]]))
      .map(([k, label]) => `<button type="button" class="gen-type${k === "random" ? " on" : ""}" data-type="${k}" role="tab" aria-selected="${k === "random"}">${U.esc(label)}</button>`).join("");
    return `<div class="page tool-page gen-page" style="--accent:var(--teal)">
      <header class="page-head">
        <p class="kicker">Шексіз жаттығу</p>
        <h1 class="page-title">Есеп генераторы</h1>
        <p class="page-sub">Кездейсоқ коэффициенттермен жаңа есептер құрып, жауабыңызды бірден тексеріңіз. Әр есептің толық шешімі қадам-қадам көрсетіледі.</p>
        <div class="rule-gold"></div>
      </header>
      <div id="gen-app" class="gen-app no-type">
        <div class="gen-bar">
          <div class="gen-types" id="gen-types" role="tablist" aria-label="Есеп түрлері">${items}</div>
          <div class="gen-score">Дұрыс: <b id="gen-ok">0</b> / <span id="gen-total">0</span>
            <button type="button" class="gen-reset" id="gen-reset" title="Статистиканы тазалау">тазалау</button></div>
        </div>
        <div class="gen-card">
          <div class="gen-card-head"><span class="gen-kicker" id="gen-kicker">Жаңа есеп</span><span class="gen-tag">7-нұсқа · интерактив</span></div>
          <div class="gen-stem" id="gen-stem"></div>
          <form class="gen-form" id="gen-form" novalidate autocomplete="off">
            <div class="gen-fields" id="gen-fields"></div>
            <div class="gen-actions">
              <button type="submit" class="btn primary">Тексеру</button>
              <button type="button" class="btn" id="gen-new">Жаңа есеп</button>
              <button type="button" class="btn ghost" id="gen-show">Шешімді көрсету</button>
            </div>
          </form>
          <div class="gen-feedback" id="gen-feedback" role="status" aria-live="polite" hidden></div>
          <div class="gen-solution" id="gen-solution" hidden></div>
        </div>
        <p class="gen-note">Есептер әр ашқанда жаңадан құрылады, сондықтан бір типті шексіз қайталап жаттығуға болады. Дұрыс жауап саны аккаунтыңызға (немесе осы браузерге) сақталады.</p>
      </div>
    </div>`;
  };

  Generator._current = function () { return current; };
  Generator.mount = function (view) {
    const app = U.qs("#gen-app", view);
    if (app) wire(app);
  };

  window.Generator = Generator;
})();
