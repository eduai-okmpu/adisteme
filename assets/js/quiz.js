/* quiz.js — интерактивті тесттер: жауапты бірден тексеру, ұпай, қайта бастау,
   нәтижені localStorage-та сақтау (оқу прогресімен байланысты). */
(function () {
  "use strict";

  const LET = ["а", "б", "в", "г"];
  const STORE = "sea_v6_quiz";
  /* 4-нұсқадағы дұрыс жауаптардың индекстері: сақталған нәтижені көшіру үшін.
     null — сұрақ толық ауысқан, сондықтан жауап көшірілмейді. */
  const OLD_STORE = "sea_v4_quiz";
  const OLD_KEYS = [[null, 2, 0, 0], [0, 1, 0, 1], [null, 1, 1, 1], [0, 1, 1, 1], [2, null, 1, null], [0, 0, 0, 1]];
  const Quiz = {};
  function storeKey() { return U.userKey(STORE); }

  function loadAll() {
    try {
      const cur = localStorage.getItem(storeKey());
      if (cur == null) return migrate();
      return JSON.parse(cur) || {};
    } catch (e) { return {}; }
  }
  /* Нұсқалардың реті өзгерді: бұрын дұрыс жауап берген сұрақ дұрыс болып қалады */
  function migrate() {
    let old = {};
    try { old = JSON.parse(localStorage.getItem(U.userKey(OLD_STORE)) || "{}") || {}; } catch (e) { return {}; }
    const out = {};
    (window.QUIZ || []).forEach((t, ti) => {
      const sel = old[t.title];
      if (!Array.isArray(sel) || !sel.length) return;
      out[t.title] = t.questions.map((q, qi) => {
        const v = sel[qi], k = OLD_KEYS[ti] && OLD_KEYS[ti][qi];
        if (v == null || v < 0 || k == null) return -1;
        return v === k ? q.correct : (q.correct + 1) % q.options.length;
      });
    });
    saveAll(out);
    return out;
  }
  function saveAll(obj) {
    try { localStorage.setItem(storeKey(), JSON.stringify(obj)); } catch (e) { /* ignore */ }
  }
  function saveState(title, sel) {
    const all = loadAll();
    all[title] = sel;
    saveAll(all);
    if (window.Progress) Progress.onQuiz();
  }

  Quiz.block = function (b) {
    if (!b.questions) {
      const src = (window.QUIZ || []).find((t) => t.title === b.title || t.chapter === String(b.title).split(".")[0]);
      b = Object.assign({}, b, { questions: src ? src.questions : [] });
    }
    const wrap = U.el("section", { class: "quiz", "data-n": b.title });
    const head = `
      <div class="quiz-head">
        <span class="quiz-title">${U.esc(b.title)}</span>
        <span class="quiz-badge">${b.questions.length} сұрақ · жауабы бірден тексеріледі</span>
      </div>`;
    wrap.innerHTML = head;

    const list = U.el("ol", { class: "quiz-list" });
    const states = b.questions.map(() => ({ answered: false, correct: false, choice: -1 }));
    const saved = loadAll()[b.title] || [];

    b.questions.forEach((q, qi) => {
      const li = U.el("li", { class: "quiz-q", "data-qi": qi });
      li.appendChild(U.el("p", { class: "q-stem" }, `<span class="q-body">${U.rich(q.q)}</span>`));
      const opts = U.el("div", { class: "q-options" });
      q.options.forEach((opt, oi) => {
        const btn = U.el("button", {
          type: "button", class: "q-opt", "data-oi": oi,
          "aria-label": LET[oi] + ") " + U.plain(opt),
        }, `<span class="q-let">${LET[oi]}</span><span class="q-text">${U.rich(opt)}</span>`);
        btn.addEventListener("click", () => answer(qi, oi));
        opts.appendChild(btn);
      });
      li.appendChild(opts);
      li.appendChild(U.el("div", { class: "q-feedback" }));
      list.appendChild(li);
    });
    wrap.appendChild(list);

    const foot = U.el("div", { class: "quiz-foot" });
    foot.innerHTML = `
      <span class="quiz-score">Дұрыс: 0 / ${b.questions.length}</span>
      <span class="quiz-bar"><i></i></span>
      <button class="btn ghost quiz-reset" type="button">Қайтадан</button>`;
    wrap.appendChild(foot);

    function update(emit) {
      const done = states.filter((s) => s.answered);
      const ok = states.filter((s) => s.correct).length;
      wrap.dataset.ok = ok;
      wrap.dataset.total = b.questions.length;
      wrap.dataset.done = done.length;
      foot.querySelector(".quiz-score").textContent = `Дұрыс: ${ok} / ${b.questions.length}`;
      foot.querySelector(".quiz-bar i").style.width = (done.length / Math.max(1, b.questions.length) * 100) + "%";
      if (emit !== false) wrap.dispatchEvent(new CustomEvent("quiz-update", { bubbles: true }));
    }

    function apply(qi, oi, silent) {
      const q = b.questions[qi];
      const li = list.querySelector(`[data-qi="${qi}"]`);
      const btns = U.qsa(".q-opt", li);
      const fb = li.querySelector(".q-feedback");
      const st = states[qi];
      const isCorrect = oi === q.correct;
      st.answered = true;
      st.correct = isCorrect;
      st.choice = oi;
      btns.forEach((btn, i) => {
        btn.disabled = true;
        if (i === q.correct) btn.classList.add("correct");
        else if (i === oi) btn.classList.add("wrong");
        else btn.classList.add("dim");
      });
      if (isCorrect) {
        fb.className = "q-feedback ok";
        fb.textContent = "✓ Дұрыс!";
      } else {
        fb.className = "q-feedback err";
        fb.textContent = `✗ Дұрыс емес. Дұрыс жауап: ${LET[q.correct]})`;
      }
      if (!silent) saveState(b.title, states.map((s) => (s.answered ? s.choice : -1)));
    }

    function answer(qi, oi) {
      if (states[qi].answered) return;
      apply(qi, oi, false);
      update(true);
    }

    function reset() {
      states.forEach((s) => { s.answered = false; s.correct = false; s.choice = -1; });
      U.qsa(".quiz-q", wrap).forEach((li) => {
        U.qsa(".q-opt", li).forEach((btn) => {
          btn.disabled = false;
          btn.classList.remove("correct", "wrong", "dim");
        });
        const fb = li.querySelector(".q-feedback");
        fb.className = "q-feedback";
        fb.textContent = "";
      });
      saveState(b.title, []);
      update(true);
    }

    /* Сақталған жауаптарды қалпына келтіру */
    saved.forEach((oi, qi) => {
      if (oi >= 0 && qi < b.questions.length) apply(qi, oi, true);
    });

    foot.querySelector(".quiz-reset").addEventListener("click", reset);
    wrap._reset = reset;
    update(false);
    return wrap;
  };

  /* Барлық тесттердің жалпы ұпайын есептеу */
  Quiz.globalScore = function (root) {
    let ok = 0, total = 0, done = 0;
    U.qsa(".quiz", root).forEach((qz) => {
      ok += Number(qz.dataset.ok || 0);
      total += Number(qz.dataset.total || 0);
      done += Number(qz.dataset.done || 0);
    });
    return { ok, total, done };
  };

  /* Жалпы тест нәтижесі (барлық тарау бойынша, сақталған деректен) */
  Quiz.overall = function () {
    const all = loadAll();
    let total = 0, ok = 0, done = 0;
    (window.QUIZ || []).forEach((t) => {
      const sel = all[t.title] || [];
      t.questions.forEach((q, qi) => {
        total += 1;
        const v = sel[qi];
        if (v != null && v >= 0) { done += 1; if (v === q.correct) ok += 1; }
      });
    });
    return { total, ok, done };
  };

  /* Сақтау қабатының көмекші интерфейсі (прогрес тақтасы үшін) */
  Quiz._load = loadAll;
  Quiz._clear = function () {
    try { localStorage.removeItem(storeKey()); } catch (e) { /* ignore */ }
    if (window.Progress) Progress.onQuiz();
  };

  window.Quiz = Quiz;
})();
